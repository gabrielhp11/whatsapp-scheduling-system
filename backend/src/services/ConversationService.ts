import { supabase } from '../config/supabase';
import { AIService, ConversationContext, AIParsedMessage } from './AIService';
import { AgendamentoService } from './AgendamentoService';
import { NotificationService } from './NotificationService';
import { ApiResponse } from '../types';
import moment from 'moment-timezone';

export interface Conversation {
  id: string;
  tenant_id: string;
  client_phone: string;
  client_name?: string;
  current_state: string;
  last_message_at: Date;
  is_active: boolean;
  assigned_to?: string; // staff member ID
  priority: 'low' | 'medium' | 'high';
  tags: string[];
  created_at: Date;
  updated_at: Date;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  message: string;
  sender_type: 'client' | 'bot' | 'staff';
  sender_id?: string;
  timestamp: Date;
  metadata?: any;
}

export class ConversationService {
  private aiService: AIService;
  private notificationService: NotificationService;

  constructor() {
    this.aiService = new AIService();
    this.notificationService = new NotificationService();
  }

  /**
   * Start or continue a conversation
   */
  async handleMessage(
    tenantId: string,
    clientPhone: string,
    message: string,
    staffId?: string
  ): Promise<ApiResponse<{
    response: string;
    conversation_id: string;
    next_action: string;
    requires_human: boolean;
  }>> {
    try {
      // Get or create conversation
      let conversation = await this.getOrCreateConversation(tenantId, clientPhone);
      
      // Parse message with AI
      const parsedMessage = await this.aiService.parseMessage(message, tenantId, conversation.context);
      
      if (!parsedMessage.success || !parsedMessage.data) {
        return {
          success: false,
          error: 'Failed to parse message'
        };
      }

      // Update conversation context
      conversation.context = await this.aiService.updateConversationContext(
        conversation.context,
        message,
        'Processing...',
        parsedMessage.data
      );

      // Generate response
      const response = await this.generateResponse(conversation, parsedMessage.data, message);
      
      // Save message to conversation
      await this.saveMessage(conversation.id, message, 'client');
      await this.saveMessage(conversation.id, response, 'bot');

      // Update conversation state
      await this.updateConversationState(conversation.id, parsedMessage.data, conversation.context);

      // Check if human intervention is needed
      const requiresHuman = parsedMessage.data.requires_human_intervention || 
                           conversation.context.current_state === 'completed';

      if (requiresHuman && staffId) {
        await this.assignConversationToStaff(conversation.id, staffId);
      }

      return {
        success: true,
        data: {
          response,
          conversation_id: conversation.id,
          next_action: parsedMessage.data.next_actions[0] || 'continue',
          requires_human: requiresHuman
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to handle message'
      };
    }
  }

  /**
   * Get or create conversation
   */
  private async getOrCreateConversation(
    tenantId: string,
    clientPhone: string
  ): Promise<{ id: string; context: ConversationContext }> {
    try {
      // Try to get existing conversation
      const { data: existingConversation } = await supabase
        .from('conversations')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('client_phone', clientPhone)
        .eq('is_active', true)
        .order('last_message_at', { ascending: false })
        .limit(1)
        .single();

      if (existingConversation) {
        // Get conversation context
        const context = await this.getConversationContext(existingConversation.id);
        
        // Update last message time
        await supabase
          .from('conversations')
          .update({ last_message_at: new Date().toISOString() })
          .eq('id', existingConversation.id);

        return {
          id: existingConversation.id,
          context
        };
      }

      // Create new conversation
      const { data: newConversation, error } = await supabase
        .from('conversations')
        .insert({
          tenant_id: tenantId,
          client_phone: clientPhone,
          current_state: 'greeting',
          is_active: true,
          priority: 'medium',
          tags: ['new_conversation']
        })
        .select('id')
        .single();

      if (error) throw error;

      // Create initial context
      const context: ConversationContext = {
        tenant_id: tenantId,
        client_phone,
        conversation_history: [],
        current_state: 'greeting',
        pending_data: {}
      };

      return {
        id: newConversation.id,
        context
      };
    } catch (error) {
      throw new Error(`Failed to get or create conversation: ${error}`);
    }
  }

  /**
   * Generate response based on conversation context
   */
  private async generateResponse(
    conversation: { id: string; context: ConversationContext },
    parsedMessage: AIParsedMessage,
    originalMessage: string
  ): Promise<string> {
    try {
      // Handle different intents
      switch (parsedMessage.intent) {
        case 'agendar':
          return await this.handleAppointmentIntent(conversation, parsedMessage);
        
        case 'consultar_preco':
          return await this.handlePriceInquiryIntent(conversation, parsedMessage);
        
        case 'cancelar':
          return await this.handleCancellationIntent(conversation, parsedMessage);
        
        case 'reagendar':
          return await this.handleRescheduleIntent(conversation, parsedMessage);
        
        default:
          return await this.aiService.generatePersonalizedResponse(conversation.context, parsedMessage);
      }
    } catch (error) {
      console.error('Error generating response:', error);
      return "Desculpe, tive um problema ao processar sua mensagem. Pode tentar novamente?";
    }
  }

  /**
   * Handle appointment intent
   */
  private async handleAppointmentIntent(
    conversation: { id: string; context: ConversationContext },
    parsedMessage: AIParsedMessage
  ): Promise<string> {
    const { service_name, date_time, client_name } = parsedMessage.entities;
    
    if (!service_name) {
      return "Que serviço você gostaria de agendar? Temos: corte, coloração, tratamento, etc.";
    }
    
    if (!date_time) {
      return `Perfeito! Você quer agendar ${service_name}. Para qual data seria ideal?`;
    }
    
    if (!client_name) {
      return `Ótimo! ${service_name} para ${moment(date_time).format('DD/MM/YYYY')}. Qual é o seu nome?`;
    }
    
    // All information collected, try to schedule
    try {
      // This would integrate with the appointment service
      return `Perfeito ${client_name}! Vou verificar a disponibilidade para ${service_name} em ${moment(date_time).format('DD/MM/YYYY')}. 
      
Deixe-me confirmar os horários disponíveis para você.`;
    } catch (error) {
      return "Desculpe, tive um problema ao verificar a disponibilidade. Pode tentar novamente?";
    }
  }

  /**
   * Handle price inquiry intent
   */
  private async handlePriceInquiryIntent(
    conversation: { id: string; context: ConversationContext },
    parsedMessage: AIParsedMessage
  ): Promise<string> {
    const { service_name } = parsedMessage.entities;
    
    if (service_name) {
      return `Para ${service_name}, o preço é R$ XX,XX. Gostaria de agendar?`;
    }
    
    return "Temos diferentes serviços com preços variados. Que serviço específico você gostaria de saber o preço?";
  }

  /**
   * Handle cancellation intent
   */
  private async handleCancellationIntent(
    conversation: { id: string; context: ConversationContext },
    parsedMessage: AIParsedMessage
  ): Promise<string> {
    return "Entendo que você precisa cancelar. Vou ajudá-lo com isso. Pode me informar qual agendamento você gostaria de cancelar?";
  }

  /**
   * Handle reschedule intent
   */
  private async handleRescheduleIntent(
    conversation: { id: string; context: ConversationContext },
    parsedMessage: AIParsedMessage
  ): Promise<string> {
    return "Claro! Vou ajudá-lo a reagendar. Pode me informar qual agendamento você gostaria de reagendar?";
  }

  /**
   * Save message to conversation
   */
  private async saveMessage(
    conversationId: string,
    message: string,
    senderType: 'client' | 'bot' | 'staff',
    senderId?: string
  ): Promise<void> {
    try {
      await supabase
        .from('conversation_messages')
        .insert({
          conversation_id: conversationId,
          message,
          sender_type: senderType,
          sender_id: senderId,
          timestamp: new Date().toISOString()
        });
    } catch (error) {
      console.error('Error saving message:', error);
    }
  }

  /**
   * Get conversation context
   */
  private async getConversationContext(conversationId: string): Promise<ConversationContext> {
    try {
      const { data: messages } = await supabase
        .from('conversation_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('timestamp', { ascending: true });

      if (!messages || messages.length === 0) {
        return {
          tenant_id: '',
          client_phone: '',
          conversation_history: [],
          current_state: 'greeting',
          pending_data: {}
        };
      }

      // Build conversation history
      const conversationHistory = messages.map(msg => ({
        timestamp: msg.timestamp,
        message: msg.message,
        response: '', // This would need to be paired with responses
        intent: undefined
      }));

      // Get conversation details
      const { data: conversation } = await supabase
        .from('conversations')
        .select('tenant_id, client_phone, current_state')
        .eq('id', conversationId)
        .single();

      return {
        tenant_id: conversation?.tenant_id || '',
        client_phone: conversation?.client_phone || '',
        conversation_history: conversationHistory,
        current_state: conversation?.current_state as any || 'greeting',
        pending_data: {}
      };
    } catch (error) {
      console.error('Error getting conversation context:', error);
      return {
        tenant_id: '',
        client_phone: '',
        conversation_history: [],
        current_state: 'greeting',
        pending_data: {}
      };
    }
  }

  /**
   * Update conversation state
   */
  private async updateConversationState(
    conversationId: string,
    parsedMessage: AIParsedMessage,
    context: ConversationContext
  ): Promise<void> {
    try {
      await supabase
        .from('conversations')
        .update({
          current_state: context.current_state,
          updated_at: new Date().toISOString()
        })
        .eq('id', conversationId);
    } catch (error) {
      console.error('Error updating conversation state:', error);
    }
  }

  /**
   * Assign conversation to staff member
   */
  private async assignConversationToStaff(conversationId: string, staffId: string): Promise<void> {
    try {
      await supabase
        .from('conversations')
        .update({
          assigned_to: staffId,
          priority: 'high',
          tags: ['human_intervention']
        })
        .eq('id', conversationId);
    } catch (error) {
      console.error('Error assigning conversation to staff:', error);
    }
  }

  /**
   * Get active conversations for a tenant
   */
  async getActiveConversations(tenantId: string): Promise<ApiResponse<Conversation[]>> {
    try {
      const { data: conversations, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .order('last_message_at', { ascending: false });

      if (error) throw error;

      return {
        success: true,
        data: conversations || []
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get active conversations'
      };
    }
  }

  /**
   * Close conversation
   */
  async closeConversation(conversationId: string, tenantId: string): Promise<ApiResponse> {
    try {
      const { error } = await supabase
        .from('conversations')
        .update({
          is_active: false,
          current_state: 'completed',
          updated_at: new Date().toISOString()
        })
        .eq('id', conversationId)
        .eq('tenant_id', tenantId);

      if (error) throw error;

      return {
        success: true,
        message: 'Conversation closed successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to close conversation'
      };
    }
  }
}
