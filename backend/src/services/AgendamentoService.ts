import { supabase } from '../config/supabase';
import { GoogleCalendarService } from './GoogleCalendarService';
import { WaitlistService } from './WaitlistService';
import { N8nService } from './N8nService';
import { TenantService } from './TenantService';
import { Agendamento, ApiResponse, PaginationParams, PaginatedResponse } from '../types';
import moment from 'moment-timezone';

export class AgendamentoService {
  private googleCalendarService: GoogleCalendarService;
  private n8nService: N8nService;
  private tenantService: TenantService;

  constructor() {
    this.googleCalendarService = new GoogleCalendarService();
    this.n8nService = new N8nService();
    this.tenantService = new TenantService();
  }

  /**
   * Create new appointment
   */
  async createAppointment(appointmentData: Partial<Agendamento>): Promise<ApiResponse> {
    try {
      // Validate required fields
      if (!appointmentData.cliente_id || !appointmentData.profissional_id || 
          !appointmentData.servico_id || !appointmentData.start_iso || 
          !appointmentData.end_iso || !appointmentData.tenant_id) {
        return {
          success: false,
          error: 'Missing required fields'
        };
      }

      // Check if time slot is available
      const isAvailable = await this.checkSlotAvailability(
        appointmentData.profissional_id,
        appointmentData.start_iso,
        appointmentData.end_iso,
        appointmentData.tenant_id
      );

      if (!isAvailable) {
        return {
          success: false,
          error: 'Time slot is not available'
        };
      }

      // Create appointment in database
      const { data: appointment, error } = await supabase
        .from('agendamentos')
        .insert({
          ...appointmentData,
          status: 'confirmado',
          created_at: new Date().toISOString()
        })
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      // Create event in Google Calendar
      try {
        const { data: professional } = await supabase
          .from('profissionais')
          .select('calendar_id')
          .eq('id', appointmentData.profissional_id)
          .single();

        if (professional?.calendar_id) {
          const { data: servico } = await supabase
            .from('servicos')
            .select('nome')
            .eq('id', appointmentData.servico_id)
            .single();

          const { data: cliente } = await supabase
            .from('clientes')
            .select('nome')
            .eq('id', appointmentData.cliente_id)
            .single();

          const calendarEvent = await this.googleCalendarService.createEvent(
            professional.calendar_id,
            {
              summary: `Agendamento - ${servico?.nome || 'Serviço'}`,
              description: `Cliente: ${cliente?.nome || 'Cliente'}\nServiço: ${servico?.nome || 'Serviço'}`,
              start: { dateTime: appointmentData.start_iso },
              end: { dateTime: appointmentData.end_iso }
            }
          );

          if (calendarEvent.success && calendarEvent.data?.eventId) {
            // Update appointment with Google event ID
            await supabase
              .from('agendamentos')
              .update({ google_event_id: calendarEvent.data.eventId })
              .eq('id', appointment.id);
          }
        }
      } catch (calendarError) {
        console.error('Error creating Google Calendar event:', calendarError);
        // Don't fail the appointment creation if calendar sync fails
      }

      // Schedule reminder
      await this.scheduleReminder(appointment.id, appointmentData.start_iso);

      // Send welcome message via n8n if this is a new client
      try {
        const { data: cliente } = await supabase
          .from('clientes')
          .select('created_at')
          .eq('id', appointmentData.cliente_id)
          .single();

        if (cliente && this.isNewClient(cliente.created_at)) {
          await this.n8nService.sendWelcomeMessage(
            appointmentData.tenant_id,
            {
              nome: appointmentData.cliente_id, // We'll get the actual name in the n8n workflow
              telefone: appointmentData.cliente_id, // We'll get the actual phone in the n8n workflow
              tenant_whatsapp: appointmentData.tenant_id, // We'll get the actual WhatsApp in the n8n workflow
              mensagem_inicial: 'Bem-vindo! Seu agendamento foi confirmado.'
            }
          );
        }
      } catch (welcomeError) {
        console.error('Error sending welcome message:', welcomeError);
      }

      return {
        success: true,
        data: appointment,
        message: 'Appointment created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create appointment'
      };
    }
  }

  /**
   * Get appointment by ID
   */
  async getAppointmentById(id: string, tenantId: string): Promise<ApiResponse> {
    try {
      const { data: appointment, error } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          profissional:profissionais(nome, especialidade),
          servico:servicos(nome, preco, duracao_minutes)
        `)
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (error || !appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      return {
        success: true,
        data: appointment
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get appointment'
      };
    }
  }

  /**
   * Get appointments with pagination
   */
  async getAppointments(
    tenantId: string,
    params: PaginationParams = { page: 1, limit: 10 }
  ): Promise<ApiResponse<PaginatedResponse<Agendamento>>> {
    try {
      // Mock data for development
      if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
        const mockAppointments = [
          {
            id: '1',
            cliente_id: '1',
            profissional_id: '1',
            servico_id: '1',
            start_iso: new Date().toISOString(),
            end_iso: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            status: 'confirmado',
            tenant_id: tenantId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            cliente: { nome: 'João Silva', telefone: '+5511999999999' },
            profissional: { nome: 'Dr. Carlos', especialidade: 'Clínico Geral' },
            servico: { nome: 'Consulta', preco: 150.00, duracao_minutes: 60 }
          },
          {
            id: '2',
            cliente_id: '2',
            profissional_id: '2',
            servico_id: '2',
            start_iso: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            end_iso: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
            status: 'pendente',
            tenant_id: tenantId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            cliente: { nome: 'Maria Santos', telefone: '+5511888888888' },
            profissional: { nome: 'Dr. Ana', especialidade: 'Cardiologia' },
            servico: { nome: 'Exame', preco: 200.00, duracao_minutes: 120 }
          }
        ];

        return {
          success: true,
          data: {
            data: mockAppointments,
            pagination: {
              page: params.page,
              limit: params.limit,
              total: mockAppointments.length,
              totalPages: 1
            }
          }
        };
      }

      const { page, limit, sortBy = 'start_iso', sortOrder = 'asc' } = params;
      const offset = (page - 1) * limit;

      // Get total count
      const { count } = await supabase
        .from('agendamentos')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);

      // Get appointments
      const { data: appointments, error } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
          profissional:profissionais(nome, especialidade),
          servico:servicos(nome, preco, duracao_minutes)
        `)
        .eq('tenant_id', tenantId)
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1);

      if (error) {
        throw error;
      }

      const totalPages = Math.ceil((count || 0) / limit);

      return {
        success: true,
        data: {
          data: appointments || [],
          pagination: {
            page,
            limit,
            total: count || 0,
            totalPages
          }
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get appointments'
      };
    }
  }

  /**
   * Update appointment
   */
  async updateAppointment(
    id: string,
    updates: Partial<Agendamento>,
    tenantId: string
  ): Promise<ApiResponse> {
    try {
      // Check if appointment exists and belongs to tenant
      const { data: existingAppointment } = await supabase
        .from('agendamentos')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (!existingAppointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      // If changing time, check availability
      if (updates.start_iso || updates.end_iso) {
        const startTime = updates.start_iso || existingAppointment.start_iso;
        const endTime = updates.end_iso || existingAppointment.end_iso;

        const isAvailable = await this.checkSlotAvailability(
          updates.profissional_id || existingAppointment.profissional_id,
          startTime,
          endTime,
          tenantId,
          id // Exclude current appointment from availability check
        );

        if (!isAvailable) {
          return {
            success: false,
            error: 'New time slot is not available'
          };
        }
      }

      // Update appointment in database
      const { data: appointment, error } = await supabase
        .from('agendamentos')
        .update(updates)
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      // Update Google Calendar event if time changed
      if ((updates.start_iso || updates.end_iso) && existingAppointment.google_event_id) {
        try {
          const { data: professional } = await supabase
            .from('profissionais')
            .select('calendar_id')
            .eq('id', appointment.profissional_id)
            .single();

          if (professional?.calendar_id) {
            await this.googleCalendarService.updateEvent(
              professional.calendar_id,
              existingAppointment.google_event_id,
              {
                start: { dateTime: appointment.start_iso },
                end: { dateTime: appointment.end_iso }
              }
            );
          }
        } catch (calendarError) {
          console.error('Error updating Google Calendar event:', calendarError);
        }
      }

      // Reschedule reminder if time changed
      if (updates.start_iso) {
        await this.scheduleReminder(appointment.id, appointment.start_iso);
      }

      return {
        success: true,
        data: appointment,
        message: 'Appointment updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update appointment'
      };
    }
  }

  /**
   * Cancel appointment
   */
  async cancelAppointment(id: string, tenantId: string): Promise<ApiResponse> {
    try {
      // Get appointment details
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (!appointment) {
        return {
          success: false,
          error: 'Appointment not found'
        };
      }

      // Update status to cancelled
      const { error } = await supabase
        .from('agendamentos')
        .update({ status: 'cancelado' })
        .eq('id', id)
        .eq('tenant_id', tenantId);

      if (error) {
        throw error;
      }

      // Delete from Google Calendar
      if (appointment.google_event_id) {
        try {
          const { data: professional } = await supabase
            .from('profissionais')
            .select('calendar_id')
            .eq('id', appointment.profissional_id)
            .single();

          if (professional?.calendar_id) {
            await this.googleCalendarService.deleteEvent(
              professional.calendar_id,
              appointment.google_event_id
            );
          }
        } catch (calendarError) {
          console.error('Error deleting Google Calendar event:', calendarError);
        }
      }

      // Notify waitlist (commented out to avoid circular dependency)
      // await this.waitlistService.notifyWaitlist(
      //   appointment.servico_id,
      //   appointment.start_iso,
      //   tenantId
      // );

      // Send cancellation notification via n8n
      try {
        const { data: servico } = await supabase
          .from('servicos')
          .select('nome')
          .eq('id', appointment.servico_id)
          .single();

        const { data: cliente } = await supabase
          .from('clientes')
          .select('nome, telefone')
          .eq('id', appointment.cliente_id)
          .single();

        const { data: tenant } = await supabase
          .from('empresas')
          .select('whatsapp_number')
          .eq('id', tenantId)
          .single();

        await this.n8nService.sendCancellationNotification(
          tenantId,
          {
            appointment_id: appointment.id,
            cliente_nome: cliente?.nome || 'Cliente',
            cliente_telefone: cliente?.telefone || '',
            servico_nome: servico?.nome || 'Serviço',
            original_date: appointment.start_iso,
            tenant_whatsapp: tenant?.whatsapp_number || '',
            cancellation_reason: 'Cancelado pelo cliente'
          }
        );
      } catch (cancellationError) {
        console.error('Error sending cancellation notification:', cancellationError);
      }

      return {
        success: true,
        message: 'Appointment cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to cancel appointment'
      };
    }
  }

  /**
   * Get available time slots
   */
  async getAvailableSlots(
    serviceId: string,
    dateTimeRaw: string,
    tenantId: string
  ): Promise<Array<{ start_iso: string; end_iso: string; profissional_id: string }>> {
    try {
      // Get service details
      const { data: servico } = await supabase
        .from('servicos')
        .select('duracao_minutes')
        .eq('id', serviceId)
        .eq('empresa_id', tenantId)
        .single();

      if (!servico) {
        return [];
      }

      // Get professionals for this service
      const { data: profissionais } = await supabase
        .from('profissionais')
        .select('id, calendar_id, working_hours')
        .eq('empresa_id', tenantId);

      if (!profissionais || profissionais.length === 0) {
        return [];
      }

      // Parse date/time from raw input
      const parsedDateTime = this.parseDateTime(dateTimeRaw);
      if (!parsedDateTime) {
        return [];
      }

      const availableSlots: Array<{ start_iso: string; end_iso: string; profissional_id: string }> = [];

      for (const profissional of profissionais) {
        if (!profissional.calendar_id || !profissional.working_hours) continue;

        // Get available slots for this professional
        const slots = await this.getProfessionalAvailableSlots(
          profissional.calendar_id,
          parsedDateTime.date,
          profissional.working_hours,
          servico.duracao_minutes
        );

        // Add professional ID to slots
        slots.forEach(slot => {
          availableSlots.push({
            ...slot,
            profissional_id: profissional.id
          });
        });
      }

      return availableSlots;
    } catch (error) {
      console.error('Error getting available slots:', error);
      return [];
    }
  }

  /**
   * Check if a time slot is available
   */
  private async checkSlotAvailability(
    profissionalId: string,
    startTime: string,
    endTime: string,
    tenantId: string,
    excludeAppointmentId?: string
  ): Promise<boolean> {
    try {
      // Check for conflicting appointments
      let query = supabase
        .from('agendamentos')
        .select('id')
        .eq('profissional_id', profissionalId)
        .eq('status', 'confirmado')
        .or(`start_iso.lt.${endTime},end_iso.gt.${startTime}`);

      if (excludeAppointmentId) {
        query = query.neq('id', excludeAppointmentId);
      }

      const { data: conflicts } = await query;

      return !conflicts || conflicts.length === 0;
    } catch (error) {
      console.error('Error checking slot availability:', error);
      return false;
    }
  }

  /**
   * Parse date/time from raw input
   */
  private parseDateTime(dateTimeRaw: string): { date: string; time?: string } | null {
    try {
      const now = moment().tz('America/Sao_Paulo');
      let targetDate = now.clone();

      // Handle relative dates
      if (dateTimeRaw.includes('amanhã') || dateTimeRaw.includes('amanha')) {
        targetDate.add(1, 'day');
      } else if (dateTimeRaw.includes('depois de amanhã') || dateTimeRaw.includes('depois de amanha')) {
        targetDate.add(2, 'days');
      } else if (dateTimeRaw.includes('próxima semana') || dateTimeRaw.includes('proxima semana')) {
        targetDate.add(1, 'week');
      }

      // Handle specific days of the week
      const dayMap: { [key: string]: number } = {
        'segunda': 1, 'terça': 2, 'quarta': 3, 'quinta': 4, 'sexta': 5, 'sábado': 6, 'domingo': 0
      };

      for (const [day, dayNumber] of Object.entries(dayMap)) {
        if (dateTimeRaw.includes(day)) {
          const currentDay = now.day();
          const daysToAdd = (dayNumber - currentDay + 7) % 7;
          targetDate = now.clone().add(daysToAdd, 'days');
          break;
        }
      }

      // Handle specific time
      let targetTime = '09:00'; // Default time
      const timeMatch = dateTimeRaw.match(/(\d{1,2})[h:](\d{2})?/);
      if (timeMatch) {
        const hour = timeMatch[1];
        const minute = timeMatch[2] || '00';
        targetTime = `${hour.padStart(2, '0')}:${minute}`;
      }

      // Set time on target date
      const [hour, minute] = targetTime.split(':').map(Number);
      targetDate.hour(hour).minute(minute).second(0).millisecond(0);

      return {
        date: targetDate.format('YYYY-MM-DD'),
        time: targetTime
      };
    } catch (error) {
      console.error('Error parsing date/time:', error);
      return null;
    }
  }

  /**
   * Get available slots for a specific professional
   */
  private async getProfessionalAvailableSlots(
    calendarId: string,
    date: string,
    workingHours: any,
    serviceDuration: number
  ): Promise<Array<{ start_iso: string; end_iso: string }>> {
    try {
      const dayName = moment(date).format('dddd').toLowerCase();
      const dayWorkingHours = workingHours[dayName];

      if (!dayWorkingHours || dayWorkingHours.length === 0) {
        return [];
      }

      const slots: Array<{ start_iso: string; end_iso: string }> = [];

      for (const period of dayWorkingHours) {
        const periodStart = moment.tz(`${date} ${period.start}`, 'YYYY-MM-DD HH:mm', 'America/Sao_Paulo');
        const periodEnd = moment.tz(`${date} ${period.end}`, 'YYYY-MM-DD HH:mm', 'America/Sao_Paulo');

        // Generate slots based on service duration
        let currentSlot = periodStart.clone();
        while (currentSlot.add(serviceDuration, 'minutes').isBefore(periodEnd)) {
          const slotStart = currentSlot.clone().subtract(serviceDuration, 'minutes');
          const slotEnd = currentSlot.clone();

          slots.push({
            start_iso: slotStart.toISOString(),
            end_iso: slotEnd.toISOString()
          });
        }
      }

      return slots;
    } catch (error) {
      console.error('Error getting professional available slots:', error);
      return [];
    }
  }

  /**
   * Schedule reminder for appointment
   */
  private async scheduleReminder(appointmentId: string, startTime: string): Promise<void> {
    try {
      const reminderTime = moment(startTime).subtract(3, 'hours');
      
      if (reminderTime.isAfter(moment())) {
        // Schedule reminder job (this would integrate with BullMQ or similar)
        console.log(`Scheduling reminder for appointment ${appointmentId} at ${reminderTime.format()}`);
        
        // TODO: Implement actual reminder scheduling
        // await this.reminderQueue.add('send-reminder', {
        //   appointmentId,
        //   reminderTime: reminderTime.toISOString()
        // });
      }
    } catch (error) {
      console.error('Error scheduling reminder:', error);
    }
  }

  /**
   * Smart appointment scheduling with AI recommendations
   */
  async smartScheduleAppointment(
    tenantId: string,
    serviceId: string,
    preferredDate: string,
    preferredTime?: string,
    clientPreferences?: {
      preferredProfessional?: string;
      urgency?: 'low' | 'medium' | 'high';
      flexibility?: 'strict' | 'flexible';
    }
  ): Promise<ApiResponse<{
    recommendedSlots: Array<{ start_iso: string; end_iso: string; profissional_id: string; score: number }>;
    alternativeSlots: Array<{ start_iso: string; end_iso: string; profissional_id: string; score: number }>;
  }>> {
    try {
      // Get tenant configuration
      const tenantResponse = await this.tenantService.getTenantById(tenantId);
      if (!tenantResponse.success || !tenantResponse.data) {
        return {
          success: false,
          error: 'Tenant configuration not found'
        };
      }

      const tenant = tenantResponse.data;
      const targetDate = moment(preferredDate);
      
      // Validate business hours
      if (!tenant.business_hours) {
        return {
          success: false,
          error: 'Business hours not configured'
        };
      }

      // Get available slots for the next 7 days
      const slots = await this.getAvailableSlotsForDateRange(
        serviceId,
        targetDate.format('YYYY-MM-DD'),
        moment(targetDate).add(7, 'days').format('YYYY-MM-DD'),
        tenantId
      );

      // Score slots based on preferences
      const scoredSlots = slots.map(slot => {
        let score = 100;
        
        // Date preference scoring
        const slotDate = moment(slot.start_iso);
        const daysDiff = Math.abs(slotDate.diff(targetDate, 'days'));
        score -= daysDiff * 10; // Prefer closer dates
        
        // Time preference scoring
        if (preferredTime) {
          const slotTime = slotDate.format('HH:mm');
          const timeDiff = Math.abs(moment(slotTime, 'HH:mm').diff(moment(preferredTime, 'HH:mm'), 'minutes'));
          score -= timeDiff / 10; // Prefer closer times
        }
        
        // Professional preference scoring
        if (clientPreferences?.preferredProfessional && 
            slot.profissional_id === clientPreferences.preferredProfessional) {
          score += 20;
        }
        
        // Urgency scoring
        if (clientPreferences?.urgency === 'high') {
          score += 30; // Boost score for urgent requests
        }
        
        return { ...slot, score };
      });

      // Sort by score
      scoredSlots.sort((a, b) => b.score - a.score);

      // Split into recommended and alternative slots
      const recommendedSlots = scoredSlots.slice(0, 3);
      const alternativeSlots = scoredSlots.slice(3, 6);

      return {
        success: true,
        data: {
          recommendedSlots,
          alternativeSlots
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get smart scheduling recommendations'
      };
    }
  }

  /**
   * Get available slots for a date range
   */
  private async getAvailableSlotsForDateRange(
    serviceId: string,
    startDate: string,
    endDate: string,
    tenantId: string
  ): Promise<Array<{ start_iso: string; end_iso: string; profissional_id: string }>> {
    try {
      const { data: servico } = await supabase
        .from('servicos')
        .select('duracao_minutes')
        .eq('id', serviceId)
        .eq('empresa_id', tenantId)
        .single();

      if (!servico) {
        return [];
      }

      const { data: profissionais } = await supabase
        .from('profissionais')
        .select('id, working_hours')
        .eq('empresa_id', tenantId);

      if (!profissionais || profissionais.length === 0) {
        return [];
      }

      const allSlots: Array<{ start_iso: string; end_iso: string; profissional_id: string }> = [];
      const currentDate = moment(startDate);
      const endMoment = moment(endDate);

      while (currentDate.isSameOrBefore(endMoment)) {
        const dateStr = currentDate.format('YYYY-MM-DD');
        
        for (const profissional of profissionais) {
          if (!profissional.working_hours) continue;

          const slots = await this.getProfessionalAvailableSlots(
            dateStr,
            profissional.working_hours,
            servico.duracao_minutes,
            profissional.id
          );

          allSlots.push(...slots);
        }

        currentDate.add(1, 'day');
      }

      return allSlots;
    } catch (error) {
      console.error('Error getting available slots for date range:', error);
      return [];
    }
  }

  /**
   * Get available slots for a specific professional (updated method)
   */
  private async getProfessionalAvailableSlots(
    date: string,
    workingHours: any,
    serviceDuration: number,
    profissionalId: string
  ): Promise<Array<{ start_iso: string; end_iso: string; profissional_id: string }>> {
    try {
      const dayName = moment(date).format('dddd').toLowerCase();
      const dayWorkingHours = workingHours[dayName];

      if (!dayWorkingHours || !dayWorkingHours.is_open || !dayWorkingHours.shifts) {
        return [];
      }

      const slots: Array<{ start_iso: string; end_iso: string; profissional_id: string }> = [];

      for (const shift of dayWorkingHours.shifts) {
        const periodStart = moment.tz(`${date} ${shift.start}`, 'YYYY-MM-DD HH:mm', 'America/Sao_Paulo');
        const periodEnd = moment.tz(`${date} ${shift.end}`, 'YYYY-MM-DD HH:mm', 'America/Sao_Paulo');

        // Generate slots based on service duration
        let currentSlot = periodStart.clone();
        while (currentSlot.add(serviceDuration, 'minutes').isSameOrBefore(periodEnd)) {
          const slotStart = currentSlot.clone().subtract(serviceDuration, 'minutes');
          const slotEnd = currentSlot.clone();

          // Check if this slot conflicts with existing appointments
          const isAvailable = await this.checkSlotAvailability(
            profissionalId,
            slotStart.toISOString(),
            slotEnd.toISOString(),
            'tenant_id_placeholder' // This should be passed from the calling method
          );

          if (isAvailable) {
            slots.push({
              start_iso: slotStart.toISOString(),
              end_iso: slotEnd.toISOString(),
              profissional_id: profissionalId
            });
          }
        }
      }

      return slots;
    } catch (error) {
      console.error('Error getting professional available slots:', error);
      return [];
    }
  }

  /**
   * Check if client is new (created within last 24 hours)
   */
  private isNewClient(createdAt: string): boolean {
    const created = moment(createdAt);
    const now = moment();
    return now.diff(created, 'hours') < 24;
  }

  /**
   * Send follow-up message after appointment completion
   */
  async sendFollowUpMessage(appointmentId: string, tenantId: string): Promise<ApiResponse> {
    try {
      const { data: appointment } = await supabase
        .from('agendamentos')
        .select(`
          *,
          cliente:clientes(nome, telefone),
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

      const { data: tenant } = await supabase
        .from('empresas')
        .select('whatsapp_number')
        .eq('id', tenantId)
        .single();

      await this.n8nService.sendFollowUpMessage(
        tenantId,
        {
          id: appointment.id,
          cliente_nome: appointment.cliente?.nome || 'Cliente',
          cliente_telefone: appointment.cliente?.telefone || '',
          servico_nome: appointment.servico?.nome || 'Serviço',
          tenant_whatsapp: tenant?.whatsapp_number || '',
          feedback_request: true
        }
      );

      return {
        success: true,
        message: 'Follow-up message sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send follow-up message'
      };
    }
  }
}
