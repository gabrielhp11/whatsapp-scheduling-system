import twilio from 'twilio';
import { WhatsAppMessage, ApiResponse } from '../types';
import { supabase } from '../config/supabase';
import { DeepSeekService } from './DeepSeekService';
import { AgendamentoService } from './AgendamentoService';

export class TwilioService {
  private client: twilio.Twilio | null = null;
  private deepSeekService: DeepSeekService;
  private agendamentoService: AgendamentoService;
  private whatsappNumber: string;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+1234567890';

    // For development, create mock client if Twilio is not configured
    if (accountSid && authToken && 
        accountSid !== 'your-twilio-account-sid' && 
        authToken !== 'your-twilio-auth-token') {
      try {
        this.client = twilio(accountSid, authToken);
        console.log('✅ Twilio configured successfully');
      } catch (error) {
        console.warn('⚠️  Error creating Twilio client, using mock client:', error);
        this.createMockClient();
      }
    } else {
      console.warn('⚠️  Twilio not configured, using mock client for development');
      this.createMockClient();
    }

    this.deepSeekService = new DeepSeekService();
    this.agendamentoService = new AgendamentoService();
  }

  private createMockClient() {
    this.client = {
      messages: {
        create: async (params: any) => {
          console.log('📱 Mock WhatsApp message sent:', params);
          return { sid: 'mock-message-sid' };
        }
      }
    } as any;
  }

  /**
   * Validate Twilio webhook signature
   */
  validateWebhookSignature(url: string, params: any, signature: string): boolean {
    try {
      return twilio.validateRequest(
        process.env.TWILIO_AUTH_TOKEN!,
        signature,
        url,
        params
      );
    } catch (error) {
      return false;
    }
  }

  /**
   * Process incoming WhatsApp message
   */
  async processIncomingMessage(message: WhatsAppMessage): Promise<ApiResponse> {
    try {
      // Check for duplicate message
      const isDuplicate = await this.checkDuplicateMessage(message.MessageSid);
      if (isDuplicate) {
        return {
          success: false,
          error: 'Duplicate message'
        };
      }

      // Log incoming message
      await this.logMessage(message, 'inbound');

      // Extract phone number and clean it
      const phoneNumber = this.cleanPhoneNumber(message.From);
      
      // Get tenant from phone number
      const tenant = await this.getTenantByPhoneNumber(phoneNumber);
      if (!tenant) {
        return {
          success: false,
          error: 'Tenant not found for this phone number'
        };
      }

      // Process message with DeepSeek
      const nluResult = await this.deepSeekService.processMessage(message.Body, tenant.id);
      
      // Log NLU results
      await this.logMessage({
        ...message,
        step_results: nluResult
      }, 'nlu_processed');

      // Handle different intents
      let response: string;
      switch (nluResult.intent) {
        case 'consultar_preco':
          response = await this.handlePriceInquiry(tenant.id);
          break;
        
        case 'agendar':
          response = await this.handleSchedulingRequest(message, nluResult, tenant.id);
          break;
        
        case 'cancelar':
          response = await this.handleCancellationRequest(message, nluResult, tenant.id);
          break;
        
        case 'reagendar':
          response = await this.handleReschedulingRequest(message, nluResult, tenant.id);
          break;
        
        default:
          response = await this.handleUnknownIntent(tenant.id);
      }

      // Send response
      await this.sendWhatsAppMessage(phoneNumber, response);

      // Log outbound message
      await this.logMessage({
        ...message,
        outbound_payload: { response }
      }, 'outbound');

      return {
        success: true,
        data: { response, nluResult },
        message: 'Message processed successfully'
      };

    } catch (error) {
      // Log error
      await this.logMessage({
        ...message,
        error: error instanceof Error ? error.message : 'Unknown error'
      }, 'error');

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process message'
      };
    }
  }

  /**
   * Check for duplicate message
   */
  private async checkDuplicateMessage(messageSid: string): Promise<boolean> {
    const { data } = await supabase
      .from('logs')
      .select('id')
      .eq('message_sid', messageSid)
      .limit(1);

    return data && data.length > 0;
  }

  /**
   * Clean phone number format
   */
  private cleanPhoneNumber(phone: string): string {
    // Remove whatsapp: prefix and clean number
    return phone.replace('whatsapp:', '').replace(/\D/g, '');
  }

  /**
   * Get tenant by phone number
   */
  private async getTenantByPhoneNumber(phoneNumber: string): Promise<any> {
    const { data } = await supabase
      .from('empresas')
      .select('id, nome, timezone, mensagem_inicial')
      .eq('whatsapp_number', phoneNumber)
      .single();

    return data;
  }

  /**
   * Handle price inquiry
   */
  private async handlePriceInquiry(tenantId: string): Promise<string> {
    const { data: servicos } = await supabase
      .from('servicos')
      .select('nome, preco, duracao_minutes')
      .eq('empresa_id', tenantId);

    if (!servicos || servicos.length === 0) {
      return 'Desculpe, não temos serviços disponíveis no momento.';
    }

    let response = '📋 *Nossos Serviços:*\n\n';
    servicos.forEach(servico => {
      response += `• *${servico.nome}*\n`;
      response += `  💰 R$ ${servico.preco.toFixed(2)}\n`;
      response += `  ⏱️ ${servico.duracao_minutes} minutos\n\n`;
    });

    response += 'Para agendar, envie uma mensagem como:\n';
    response += '"Quero agendar [nome do serviço] para [data e horário]"';

    return response;
  }

  /**
   * Handle scheduling request
   */
  private async handleSchedulingRequest(
    message: WhatsAppMessage, 
    nluResult: any, 
    tenantId: string
  ): Promise<string> {
    try {
      // Check if service exists
      const { data: servico } = await supabase
        .from('servicos')
        .select('*')
        .eq('nome', nluResult.service_name)
        .eq('empresa_id', tenantId)
        .single();

      if (!servico) {
        return 'Desculpe, não encontrei esse serviço. Envie "preços" para ver nossa lista.';
      }

      // Check availability
      const availableSlots = await this.agendamentoService.getAvailableSlots(
        servico.id,
        nluResult.date_time_raw,
        tenantId
      );

      if (availableSlots.length === 0) {
        return 'Desculpe, não há horários disponíveis para essa data. Tente outro dia ou horário.';
      }

      // Create appointment
      const appointment = await this.agendamentoService.createAppointment({
        cliente_id: await this.getOrCreateClient(message.From, tenantId),
        profissional_id: availableSlots[0].profissional_id,
        servico_id: servico.id,
        start_iso: availableSlots[0].start_iso,
        end_iso: availableSlots[0].end_iso,
        tenant_id: tenantId,
        origin_message_sid: message.MessageSid
      });

      if (appointment.success) {
        return `✅ *Agendamento confirmado!*\n\n` +
               `📅 Data: ${new Date(availableSlots[0].start_iso).toLocaleDateString('pt-BR')}\n` +
               `⏰ Horário: ${new Date(availableSlots[0].start_iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}\n` +
               `🔄 Serviço: ${servico.nome}\n\n` +
               `Lembrete será enviado 3 horas antes. Para cancelar, envie "cancelar agendamento".`;
      } else {
        return 'Desculpe, houve um erro ao criar o agendamento. Tente novamente.';
      }

    } catch (error) {
      return 'Desculpe, houve um erro ao processar sua solicitação. Tente novamente.';
    }
  }

  /**
   * Handle cancellation request
   */
  private async handleCancellationRequest(
    message: WhatsAppMessage, 
    nluResult: any, 
    tenantId: string
  ): Promise<string> {
    try {
      const phoneNumber = this.cleanPhoneNumber(message.From);
      
      // Find active appointment
      const { data: agendamento } = await supabase
        .from('agendamentos')
        .select('*')
        .eq('cliente_id', await this.getOrCreateClient(phoneNumber, tenantId))
        .eq('status', 'confirmado')
        .gte('start_iso', new Date().toISOString())
        .order('start_iso', { ascending: true })
        .limit(1)
        .single();

      if (!agendamento) {
        return 'Não encontrei agendamentos ativos para cancelar.';
      }

      // Cancel appointment
      const result = await this.agendamentoService.cancelAppointment(agendamento.id);
      
      if (result.success) {
        return '✅ *Agendamento cancelado com sucesso!*\n\n' +
               'Seu horário foi liberado. Para reagendar, envie uma nova mensagem.';
      } else {
        return 'Desculpe, houve um erro ao cancelar o agendamento. Tente novamente.';
      }

    } catch (error) {
      return 'Desculpe, houve um erro ao processar o cancelamento. Tente novamente.';
    }
  }

  /**
   * Handle rescheduling request
   */
  private async handleReschedulingRequest(
    message: WhatsAppMessage, 
    nluResult: any, 
    tenantId: string
  ): Promise<string> {
    return 'Para reagendar, primeiro cancele o agendamento atual e depois faça uma nova solicitação.';
  }

  /**
   * Handle unknown intent
   */
  private async handleUnknownIntent(tenantId: string): Promise<string> {
    const { data: empresa } = await supabase
      .from('empresas')
      .select('mensagem_inicial')
      .eq('id', tenantId)
      .single();

    return empresa?.mensagem_inicial || 
           'Olá! Como posso ajudá-lo hoje?\n\n' +
           '• Envie "preços" para ver nossos serviços\n' +
           '• Envie "agendar [serviço] para [data/hora]" para marcar um horário\n' +
           '• Envie "cancelar" para cancelar um agendamento';
  }

  /**
   * Get or create client
   */
  private async getOrCreateClient(phoneNumber: string, tenantId: string): Promise<string> {
    const cleanPhone = this.cleanPhoneNumber(phoneNumber);
    
    // Try to find existing client
    const { data: existingClient } = await supabase
      .from('clientes')
      .select('id')
      .eq('telefone', cleanPhone)
      .eq('tenant_id', tenantId)
      .single();

    if (existingClient) {
      return existingClient.id;
    }

    // Create new client
    const { data: newClient } = await supabase
      .from('clientes')
      .insert({
        nome: `Cliente ${cleanPhone.slice(-4)}`,
        telefone: cleanPhone,
        tenant_id: tenantId,
        consent: true,
        created_at: new Date().toISOString()
      })
      .select('id')
      .single();

    return newClient?.id || '';
  }

  /**
   * Send WhatsApp message
   */
  async sendWhatsAppMessage(to: string, body: string): Promise<void> {
    try {
      await this.client.messages.create({
        body,
        from: this.whatsappNumber,
        to: `whatsapp:${to}`
      });
    } catch (error) {
      console.error('Error sending WhatsApp message:', error);
      throw error;
    }
  }

  /**
   * Log message
   */
  private async logMessage(message: any, type: string): Promise<void> {
    try {
      await supabase
        .from('logs')
        .insert({
          inbound_payload: type === 'inbound' ? message : null,
          outbound_payload: type === 'outbound' ? message : null,
          step_results: type === 'nlu_processed' ? message.step_results : null,
          error: type === 'error' ? message.error : null,
          message_sid: message.MessageSid,
          tenant_id: message.tenant_id || 'unknown',
          created_at: new Date().toISOString()
        });
    } catch (error) {
      console.error('Error logging message:', error);
    }
  }
}
