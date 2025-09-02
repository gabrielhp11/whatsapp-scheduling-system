import { supabase } from '../config/supabase';
import { N8nService } from './N8nService';
import { TwilioService } from './TwilioService';
import { ApiResponse } from '../types';
import moment from 'moment-timezone';

export interface NotificationTemplate {
  id: string;
  name: string;
  type: 'appointment_reminder' | 'welcome' | 'follow_up' | 'cancellation' | 'waitlist' | 'custom';
  tenant_id: string;
  content: string;
  variables: string[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface NotificationSchedule {
  id: string;
  tenant_id: string;
  type: string;
  target_id: string; // appointment_id, client_id, etc.
  scheduled_time: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  retry_count: number;
  max_retries: number;
  created_at: Date;
}

export interface NotificationLog {
  id: string;
  tenant_id: string;
  type: string;
  target_id: string;
  recipient: string;
  content: string;
  status: 'success' | 'failed';
  error?: string;
  sent_at: Date;
  delivery_time?: number; // milliseconds
}

export class NotificationService {
  private n8nService: N8nService;
  private twilioService: TwilioService;

  constructor() {
    this.n8nService = new N8nService();
    this.twilioService = new TwilioService();
  }

  /**
   * Schedule appointment reminder
   */
  async scheduleAppointmentReminder(
    tenantId: string,
    appointmentId: string,
    reminderHours: number = 24
  ): Promise<ApiResponse> {
    try {
      // Get appointment details
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          profissional:profissionais(nome),
          servico:servicos(nome)
        `)
        .eq('id', appointmentId)
        .eq('tenant_id', tenantId)
        .single();

      if (!appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      // Calculate reminder time
      const appointmentTime = moment(appointment.start_iso);
      const reminderTime = appointmentTime.subtract(reminderHours, 'hours');

      // Only schedule if reminder time is in the future
      if (reminderTime.isAfter(moment())) {
        // Create notification schedule
        const { error: scheduleError } = await supabase
          .from('notification_schedules')
          .insert({
            tenant_id: tenantId,
            type: 'appointment_reminder',
            target_id: appointmentId,
            scheduled_time: reminderTime.toISOString(),
            status: 'pending',
            retry_count: 0,
            max_retries: 3
          });

        if (scheduleError) {
          throw scheduleError;
        }

        return {
          success: true,
          message: `Reminder scheduled for ${reminderTime.format('YYYY-MM-DD HH:mm')}`
        };
      }

      return {
        success: false,
        error: 'Reminder time has already passed'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to schedule reminder'
      };
    }
  }

  /**
   * Send immediate notification
   */
  async sendImmediateNotification(
    tenantId: string,
    type: string,
    targetId: string,
    recipient: string,
    content: string
  ): Promise<ApiResponse> {
    try {
      const startTime = Date.now();

      // Send via WhatsApp
      const whatsappResult = await this.twilioService.sendWhatsAppMessage(
        recipient,
        content
      );

      // Log notification
      const { error: logError } = await supabase
        .from('notification_logs')
        .insert({
          tenant_id: tenantId,
          type,
          target_id: targetId,
          recipient,
          content,
          status: whatsappResult.success ? 'success' : 'failed',
          error: whatsappResult.error,
          sent_at: new Date().toISOString(),
          delivery_time: Date.now() - startTime
        });

      if (logError) {
        console.error('Error logging notification:', logError);
      }

      // Trigger n8n workflow for additional automation
      try {
        await this.n8nService.triggerWebhook(
          `${process.env.N8N_BASE_URL}/webhook/notification-sent`,
          {
            tenant_id: tenantId,
            type,
            target_id: targetId,
            recipient,
            content,
            whatsapp_result: whatsappResult
          }
        );
      } catch (n8nError) {
        console.error('Error triggering n8n workflow:', n8nError);
      }

      return whatsappResult;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send notification'
      };
    }
  }

  /**
   * Process scheduled notifications
   */
  async processScheduledNotifications(): Promise<ApiResponse> {
    try {
      const now = moment().toISOString();
      
      // Get pending notifications that are due
      const { data: pendingNotifications, error } = await supabase
        .from('notification_schedules')
        .select('*')
        .eq('status', 'pending')
        .lte('scheduled_time', now);

      if (error) {
        throw error;
      }

      if (!pendingNotifications || pendingNotifications.length === 0) {
        return {
          success: true,
          message: 'No pending notifications to process'
        };
      }

      let processedCount = 0;
      let successCount = 0;

      for (const notification of pendingNotifications) {
        try {
          processedCount++;
          
          // Get notification details based on type
          const result = await this.processNotificationByType(notification);
          
          if (result.success) {
            successCount++;
            
            // Update status to sent
            await supabase
              .from('notification_schedules')
              .update({ status: 'sent' })
              .eq('id', notification.id);
          } else {
            // Update retry count and status
            const newRetryCount = notification.retry_count + 1;
            const newStatus = newRetryCount >= notification.max_retries ? 'failed' : 'pending';
            
            await supabase
              .from('notification_schedules')
              .update({ 
                retry_count: newRetryCount,
                status: newStatus
              })
              .eq('id', notification.id);
          }
        } catch (notificationError) {
          console.error(`Error processing notification ${notification.id}:`, notificationError);
          
          // Mark as failed
          await supabase
            .from('notification_schedules')
            .update({ status: 'failed' })
            .eq('id', notification.id);
        }
      }

      return {
        success: true,
        data: {
          processed: processedCount,
          successful: successCount,
          failed: processedCount - successCount
        },
        message: `Processed ${processedCount} notifications (${successCount} successful, ${processedCount - successCount} failed)`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process scheduled notifications'
      };
    }
  }

  /**
   * Process notification based on type
   */
  private async processNotificationByType(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      switch (notification.type) {
        case 'appointment_reminder':
          return await this.sendAppointmentReminder(notification);
        
        case 'welcome_message':
          return await this.sendWelcomeMessage(notification);
        
        case 'follow_up':
          return await this.sendFollowUpMessage(notification);
        
        case 'cancellation':
          return await this.sendCancellationMessage(notification);
        
        case 'waitlist_notification':
          return await this.sendWaitlistNotification(notification);
        
        default:
          return {
            success: false,
            error: `Unknown notification type: ${notification.type}`
          };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process notification'
      };
    }
  }

  /**
   * Send appointment reminder
   */
  private async sendAppointmentReminder(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          profissional:profissionais(nome),
          servico:servicos(nome)
        `)
        .eq('id', notification.target_id)
        .single();

      if (!appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      const reminderContent = `🔔 Lembrete de Agendamento

Olá ${appointment.cliente?.nome}!

Você tem um agendamento amanhã:
📅 Data: ${moment(appointment.start_iso).format('DD/MM/YYYY')}
🕐 Horário: ${moment(appointment.start_iso).format('HH:mm')}
👨‍⚕️ Profissional: ${appointment.profissional?.nome}
💇‍♀️ Serviço: ${appointment.servico?.nome}

Para confirmar ou reagendar, responda esta mensagem.`;

      return await this.sendImmediateNotification(
        notification.tenant_id,
        'appointment_reminder',
        notification.target_id,
        appointment.cliente?.telefone || '',
        reminderContent
      );
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send appointment reminder'
      };
    }
  }

  /**
   * Send welcome message
   */
  private async sendWelcomeMessage(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      const { data: cliente } = await supabase
        .from('clientes')
        .select('nome, telefone')
        .eq('id', notification.target_id)
        .single();

      if (!cliente) {
        return {
          success: false,
          error: 'Client not found'
        };
      }

      const welcomeContent = `🎉 Bem-vindo(a)!

Olá ${cliente.nome}! 

Obrigado por escolher nossos serviços. 
Estamos aqui para ajudar você a agendar seus compromissos de forma simples e rápida.

Para começar, envie uma mensagem com o serviço que deseja agendar.`;

      return await this.sendImmediateNotification(
        notification.tenant_id,
        'welcome_message',
        notification.target_id,
        cliente.telefone,
        welcomeContent
      );
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send welcome message'
      };
    }
  }

  /**
   * Send follow-up message
   */
  private async sendFollowUpMessage(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          servico:servicos(nome)
        `)
        .eq('id', notification.target_id)
        .single();

      if (!appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      const followUpContent = `✨ Como foi sua experiência?

Olá ${appointment.cliente?.nome}!

Esperamos que tenha gostado do serviço: ${appointment.servico?.nome}

Sua opinião é muito importante para nós! 
Responda esta mensagem com sua avaliação ou agende seu próximo serviço.`;

      return await this.sendImmediateNotification(
        notification.tenant_id,
        'follow_up',
        notification.target_id,
        appointment.cliente?.telefone || '',
        followUpContent
      );
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send follow-up message'
      };
    }
  }

  /**
   * Send cancellation message
   */
  private async sendCancellationMessage(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          servico:servicos(nome)
        `)
        .eq('id', notification.target_id)
        .single();

      if (!appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      const cancellationContent = `❌ Agendamento Cancelado

Olá ${appointment.cliente?.nome}!

Seu agendamento para ${appointment.servico?.nome} foi cancelado.

Para reagendar, envie uma nova mensagem. 
Estamos aqui para ajudar!`;

      return await this.sendImmediateNotification(
        notification.tenant_id,
        'cancellation',
        notification.target_id,
        appointment.cliente?.telefone || '',
        cancellationContent
      );
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send cancellation message'
      };
    }
  }

  /**
   * Send waitlist notification
   */
  private async sendWaitlistNotification(notification: NotificationSchedule): Promise<ApiResponse> {
    try {
      const { data: waitlist } = await supabase
        .from('waitlist')
        .select(`
          *,
          servico:servicos(nome)
        `)
        .eq('id', notification.target_id)
        .single();

      if (!waitlist) {
        return {
          success: false,
          error: 'Waitlist entry not found'
        };
      }

      const waitlistContent = `🎯 Vaga Disponível!

Olá! Temos uma vaga disponível para ${waitlist.servico?.nome}!

Para agendar, responda esta mensagem com sua preferência de horário.
As vagas são limitadas!`;

      return await this.sendImmediateNotification(
        notification.tenant_id,
        'waitlist_notification',
        notification.target_id,
        waitlist.phone,
        waitlistContent
      );
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send waitlist notification'
      };
    }
  }

  /**
   * Get notification statistics for a tenant
   */
  async getNotificationStats(tenantId: string): Promise<ApiResponse<{
    total_sent: number;
    total_failed: number;
    success_rate: number;
    average_delivery_time: number;
    recent_notifications: NotificationLog[];
  }>> {
    try {
      // Get total sent notifications
      const { count: totalSent } = await supabase
        .from('notification_logs')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'success');

      // Get total failed notifications
      const { count: totalFailed } = await supabase
        .from('notification_logs')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'failed');

      // Get recent notifications
      const { data: recentNotifications } = await supabase
        .from('notification_logs')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('sent_at', { ascending: false })
        .limit(10);

      // Calculate success rate
      const total = (totalSent || 0) + (totalFailed || 0);
      const successRate = total > 0 ? ((totalSent || 0) / total) * 100 : 0;

      // Calculate average delivery time
      const { data: deliveryTimes } = await supabase
        .from('notification_logs')
        .select('delivery_time')
        .eq('tenant_id', tenantId)
        .eq('status', 'success')
        .not('delivery_time', 'is', null);

      const averageDeliveryTime = deliveryTimes && deliveryTimes.length > 0
        ? deliveryTimes.reduce((sum, log) => sum + (log.delivery_time || 0), 0) / deliveryTimes.length
        : 0;

      return {
        success: true,
        data: {
          total_sent: totalSent || 0,
          total_failed: totalFailed || 0,
          success_rate: Math.round(successRate * 100) / 100,
          average_delivery_time: Math.round(averageDeliveryTime * 100) / 100,
          recent_notifications: recentNotifications || []
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get notification statistics'
      };
    }
  }
}
