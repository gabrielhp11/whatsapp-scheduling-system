import axios, { AxiosInstance } from 'axios';
import { ApiResponse } from '../types';

export interface N8nWebhook {
  id: string;
  name: string;
  url: string;
  tenant_id: string;
  is_active: boolean;
  triggers: string[];
  created_at: Date;
}

export interface N8nWorkflow {
  id: string;
  name: string;
  tenant_id: string;
  is_active: boolean;
  trigger_type: 'webhook' | 'schedule' | 'manual';
  webhook_url?: string;
  cron_expression?: string;
  created_at: Date;
}

export interface N8nExecution {
  id: string;
  workflow_id: string;
  status: 'success' | 'error' | 'running';
  data: any;
  error?: string;
  started_at: Date;
  finished_at?: Date;
}

export class N8nService {
  private readonly n8nBaseUrl: string;
  private readonly n8nApiKey: string;
  private readonly httpClient: AxiosInstance;

  constructor() {
    this.n8nBaseUrl = process.env.N8N_BASE_URL || 'http://localhost:5678';
    this.n8nApiKey = process.env.N8N_API_KEY || '';

    if (!this.n8nBaseUrl) {
      throw new Error('N8N_BASE_URL environment variable is required');
    }

    this.httpClient = axios.create({
      baseURL: this.n8nBaseUrl,
      headers: {
        'X-N8N-API-KEY': this.n8nApiKey,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
  }

  /**
   * Trigger a webhook workflow
   */
  async triggerWebhook(webhookUrl: string, payload: any): Promise<ApiResponse> {
    try {
      const response = await this.httpClient.post(webhookUrl, payload);
      
      return {
        success: true,
        data: response.data,
        message: 'Webhook triggered successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to trigger webhook'
      };
    }
  }

  /**
   * Send appointment reminder via n8n
   */
  async sendAppointmentReminder(
    tenantId: string,
    appointmentData: {
      id: string;
      cliente_nome: string;
      cliente_telefone: string;
      profissional_nome: string;
      servico_nome: string;
      start_iso: string;
      tenant_whatsapp: string;
    }
  ): Promise<ApiResponse> {
    try {
      const reminderPayload = {
        tenant_id: tenantId,
        type: 'appointment_reminder',
        data: appointmentData,
        timestamp: new Date().toISOString()
      };

      // This would typically trigger a specific n8n workflow
      const webhookUrl = `${this.n8nBaseUrl}/webhook/appointment-reminder`;
      const response = await this.httpClient.post(webhookUrl, reminderPayload);

      return {
        success: true,
        data: response.data,
        message: 'Appointment reminder sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send appointment reminder'
      };
    }
  }

  /**
   * Send welcome message to new clients
   */
  async sendWelcomeMessage(
    tenantId: string,
    clientData: {
      nome: string;
      telefone: string;
      tenant_whatsapp: string;
      mensagem_inicial: string;
    }
  ): Promise<ApiResponse> {
    try {
      const welcomePayload = {
        tenant_id: tenantId,
        type: 'welcome_message',
        data: clientData,
        timestamp: new Date().toISOString()
      };

      const webhookUrl = `${this.n8nBaseUrl}/webhook/welcome-message`;
      const response = await this.httpClient.post(webhookUrl, welcomePayload);

      return {
        success: true,
        data: response.data,
        message: 'Welcome message sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send welcome message'
      };
    }
  }

  /**
   * Send follow-up message after appointment
   */
  async sendFollowUpMessage(
    tenantId: string,
    appointmentData: {
      id: string;
      cliente_nome: string;
      cliente_telefone: string;
      servico_nome: string;
      tenant_whatsapp: string;
      feedback_request: boolean;
    }
  ): Promise<ApiResponse> {
    try {
      const followUpPayload = {
        tenant_id: tenantId,
        type: 'follow_up_message',
        data: appointmentData,
        timestamp: new Date().toISOString()
      };

      const webhookUrl = `${this.n8nBaseUrl}/webhook/follow-up`;
      const response = await this.httpClient.post(webhookUrl, followUpPayload);

      return {
        success: true,
        data: response.data,
        message: 'Follow-up message sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send follow-up message'
      };
    }
  }

  /**
   * Send cancellation notification
   */
  async sendCancellationNotification(
    tenantId: string,
    cancellationData: {
      appointment_id: string;
      cliente_nome: string;
      cliente_telefone: string;
      servico_nome: string;
      original_date: string;
      tenant_whatsapp: string;
      cancellation_reason?: string;
    }
  ): Promise<ApiResponse> {
    try {
      const cancellationPayload = {
        tenant_id: tenantId,
        type: 'cancellation_notification',
        data: cancellationData,
        timestamp: new Date().toISOString()
      };

      const webhookUrl = `${this.n8nBaseUrl}/webhook/cancellation`;
      const response = await this.httpClient.post(webhookUrl, cancellationPayload);

      return {
        success: true,
        data: response.data,
        message: 'Cancellation notification sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send cancellation notification'
      };
    }
  }

  /**
   * Send waitlist notification when slot becomes available
   */
  async sendWaitlistNotification(
    tenantId: string,
    waitlistData: {
      id: string;
      phone: string;
      servico_nome: string;
      available_slots: string[];
      tenant_whatsapp: string;
    }
  ): Promise<ApiResponse> {
    try {
      const waitlistPayload = {
        tenant_id: tenantId,
        type: 'waitlist_notification',
        data: waitlistData,
        timestamp: new Date().toISOString()
      };

      const webhookUrl = `${this.n8nBaseUrl}/webhook/waitlist-notification`;
      const response = await this.httpClient.post(webhookUrl, waitlistPayload);

      return {
        success: true,
        data: response.data,
        message: 'Waitlist notification sent successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send waitlist notification'
      };
    }
  }

  /**
   * Get workflow execution status
   */
  async getWorkflowExecution(executionId: string): Promise<ApiResponse<N8nExecution>> {
    try {
      const response = await this.httpClient.get(`/api/v1/executions/${executionId}`);
      
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get workflow execution'
      };
    }
  }

  /**
   * Test n8n connection
   */
  async testConnection(): Promise<ApiResponse> {
    try {
      const response = await this.httpClient.get('/api/v1/health');
      
      return {
        success: true,
        data: response.data,
        message: 'N8N connection successful'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to connect to N8N'
      };
    }
  }

  /**
   * Create a scheduled workflow for recurring tasks
   */
  async createScheduledWorkflow(
    tenantId: string,
    workflowData: {
      name: string;
      cron_expression: string;
      type: 'reminder' | 'cleanup' | 'report';
      config: any;
    }
  ): Promise<ApiResponse<N8nWorkflow>> {
    try {
      const workflowPayload = {
        name: workflowData.name,
        tenant_id: tenantId,
        trigger_type: 'schedule',
        cron_expression: workflowData.cron_expression,
        type: workflowData.type,
        config: workflowData.config,
        is_active: true
      };

      const response = await this.httpClient.post('/api/v1/workflows', workflowPayload);

      return {
        success: true,
        data: response.data,
        message: 'Scheduled workflow created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create scheduled workflow'
      };
    }
  }
}
