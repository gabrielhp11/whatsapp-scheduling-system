import { DeepSeekService } from './DeepSeekService';
import { TenantService } from './TenantService';
import { ApiResponse, DeepSeekResponse } from '../types';
import moment from 'moment-timezone';

export interface AIParsedMessage {
  intent: 'agendar' | 'consultar_preco' | 'cancelar' | 'reagendar' | 'outro';
  confidence: number;
  entities: {
    service_name?: string;
    professional_name?: string;
    date_time?: string;
    client_name?: string;
    phone_number?: string;
    urgency?: 'low' | 'medium' | 'high';
    flexibility?: 'strict' | 'flexible';
    preferred_time?: string;
    cancellation_reason?: string;
  };
  suggested_responses: string[];
  next_actions: string[];
  requires_human_intervention: boolean;
}

export interface ConversationContext {
  tenant_id: string;
  client_phone: string;
  conversation_history: Array<{
    timestamp: string;
    message: string;
    response: string;
    intent?: string;
  }>;
  current_state: 'greeting' | 'service_selection' | 'date_selection' | 'time_selection' | 'confirmation' | 'completed';
  pending_data: {
    service_id?: string;
    professional_id?: string;
    preferred_date?: string;
    preferred_time?: string;
    client_name?: string;
  };
}

export class AIService {
  private deepSeekService: DeepSeekService;
  private tenantService: TenantService;

  constructor() {
    this.deepSeekService = new DeepSeekService();
    this.tenantService = new TenantService();
  }

  /**
   * Parse and understand user message
   */
  async parseMessage(
    message: string,
    tenantId: string,
    context?: ConversationContext
  ): Promise<ApiResponse<AIParsedMessage>> {
    try {
      // Use DeepSeek to analyze the message
      const deepSeekResponse = await this.deepSeekService.analyzeMessage(message);
      
      if (!deepSeekResponse.success || !deepSeekResponse.data) {
        return {
          success: false,
          error: 'Failed to analyze message with AI'
        };
      }

      const aiResponse = deepSeekResponse.data;
      
      // Parse entities and extract information
      const entities = this.extractEntities(message, aiResponse);
      
      // Generate suggested responses
      const suggestedResponses = this.generateSuggestedResponses(aiResponse.intent, entities, context);
      
      // Determine next actions
      const nextActions = this.determineNextActions(aiResponse.intent, entities, context);
      
      // Check if human intervention is needed
      const requiresHumanIntervention = this.requiresHumanIntervention(aiResponse.intent, entities, context);

      const parsedMessage: AIParsedMessage = {
        intent: aiResponse.intent,
        confidence: aiResponse.confidence,
        entities,
        suggested_responses: suggestedResponses,
        next_actions: nextActions,
        requires_human_intervention: requiresHumanIntervention
      };

      return {
        success: true,
        data: parsedMessage
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to parse message'
      };
    }
  }

  /**
   * Extract entities from message
   */
  private extractEntities(message: string, aiResponse: DeepSeekResponse): AIParsedMessage['entities'] {
    const entities: AIParsedMessage['entities'] = {};

    // Extract service name
    if (aiResponse.service_name) {
      entities.service_name = aiResponse.service_name;
    }

    // Extract professional name
    if (aiResponse.professional) {
      entities.professional_name = aiResponse.professional;
    }

    // Extract date and time
    if (aiResponse.date_time_raw) {
      const parsedDateTime = this.parseDateTime(aiResponse.date_time_raw);
      if (parsedDateTime) {
        entities.date_time = parsedDateTime;
      }
    }

    // Extract client name
    if (aiResponse.client_name) {
      entities.client_name = aiResponse.client_name;
    }

    // Extract phone number (if present in message)
    const phoneMatch = message.match(/(\+?55\s?)?(\d{2}\s?)?(\d{4,5}\s?\-?\d{4})/);
    if (phoneMatch) {
      entities.phone_number = phoneMatch[0].replace(/\s/g, '');
    }

    // Extract urgency from client preferences
    if (aiResponse.client_preferences?.urgency) {
      entities.urgency = aiResponse.client_preferences.urgency;
    }

    // Extract flexibility from client preferences
    if (aiResponse.client_preferences?.flexibility) {
      entities.flexibility = aiResponse.client_preferences.flexibility;
    }

    // Extract preferred time from client preferences
    if (aiResponse.client_preferences?.preferred_time) {
      entities.preferred_time = aiResponse.client_preferences.preferred_time;
    }

    return entities;
  }

  /**
   * Parse date/time from natural language
   */
  private parseDateTime(dateTimeRaw: string): string | undefined {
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
      } else if (dateTimeRaw.includes('hoje')) {
        // Keep today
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

      return targetDate.toISOString();
    } catch (error) {
      console.error('Error parsing date/time:', error);
      return undefined;
    }
  }

  /**
   * Generate suggested responses based on intent and context
   */
  private generateSuggestedResponses(
    intent: string,
    entities: AIParsedMessage['entities'],
    context?: ConversationContext
  ): string[] {
    const responses: string[] = [];

    switch (intent) {
      case 'agendar':
        if (!entities.service_name) {
          responses.push(
            "Que serviço você gostaria de agendar?",
            "Temos os seguintes serviços disponíveis:",
            "Por favor, me diga qual serviço você precisa."
          );
        } else if (!entities.date_time) {
          responses.push(
            "Perfeito! Para qual data você gostaria de agendar?",
            "Que dia seria ideal para você?",
            "Temos vagas disponíveis para esta semana."
          );
        } else {
          responses.push(
            "Excelente! Vou verificar a disponibilidade para você.",
            "Deixe-me confirmar os horários disponíveis.",
            "Vou buscar os melhores horários para seu agendamento."
          );
        }
        break;

      case 'consultar_preco':
        responses.push(
          "Vou verificar os preços dos nossos serviços para você.",
          "Deixe-me buscar as informações de preços.",
          "Temos diferentes opções de preços disponíveis."
        );
        break;

      case 'cancelar':
        responses.push(
          "Entendo que você precisa cancelar. Vou ajudá-lo com isso.",
          "Vou processar o cancelamento para você.",
          "Deixe-me verificar os detalhes do agendamento para cancelar."
        );
        break;

      case 'reagendar':
        responses.push(
          "Claro! Vou ajudá-lo a reagendar.",
          "Vou verificar as opções disponíveis para reagendamento.",
          "Deixe-me buscar horários alternativos para você."
        );
        break;

      default:
        responses.push(
          "Como posso ajudá-lo hoje?",
          "Estou aqui para ajudar com agendamentos, consultas e outras dúvidas.",
          "Pode me explicar melhor o que você precisa?"
        );
    }

    return responses;
  }

  /**
   * Determine next actions based on intent and context
   */
  private determineNextActions(
    intent: string,
    entities: AIParsedMessage['entities'],
    context?: ConversationContext
  ): string[] {
    const actions: string[] = [];

    switch (intent) {
      case 'agendar':
        if (!entities.service_name) {
          actions.push('list_services', 'ask_service_preference');
        } else if (!entities.date_time) {
          actions.push('show_calendar', 'ask_date_preference');
        } else if (!entities.client_name) {
          actions.push('ask_client_name', 'create_client_profile');
        } else {
          actions.push('check_availability', 'confirm_appointment', 'send_confirmation');
        }
        break;

      case 'consultar_preco':
        actions.push('fetch_service_prices', 'show_price_list', 'calculate_total');
        break;

      case 'cancelar':
        actions.push('find_appointment', 'confirm_cancellation', 'process_cancellation');
        break;

      case 'reagendar':
        actions.push('find_appointment', 'show_available_slots', 'confirm_reschedule');
        break;
    }

    return actions;
  }

  /**
   * Check if human intervention is required
   */
  private requiresHumanIntervention(
    intent: string,
    entities: AIParsedMessage['entities'],
    context?: ConversationContext
  ): boolean {
    // High confidence messages usually don't need human intervention
    if (context?.conversation_history && context.conversation_history.length > 5) {
      return true; // Long conversations might need human help
    }

    // Complex requests might need human intervention
    if (intent === 'outro' || entities.urgency === 'high') {
      return true;
    }

    // Missing critical information
    if (intent === 'agendar' && (!entities.service_name || !entities.date_time)) {
      return false; // Bot can handle this
    }

    return false;
  }

  /**
   * Update conversation context
   */
  async updateConversationContext(
    context: ConversationContext,
    message: string,
    response: string,
    parsedMessage: AIParsedMessage
  ): Promise<ConversationContext> {
    const updatedContext: ConversationContext = {
      ...context,
      conversation_history: [
        ...context.conversation_history,
        {
          timestamp: new Date().toISOString(),
          message,
          response,
          intent: parsedMessage.intent
        }
      ]
    };

    // Update current state based on intent and entities
    if (parsedMessage.intent === 'agendar') {
      if (parsedMessage.entities.service_name && !updatedContext.pending_data.service_id) {
        updatedContext.pending_data.service_id = parsedMessage.entities.service_name;
      }
      
      if (parsedMessage.entities.date_time && !updatedContext.pending_data.preferred_date) {
        updatedContext.pending_data.preferred_date = parsedMessage.entities.date_time;
      }
      
      if (parsedMessage.entities.client_name && !updatedContext.pending_data.client_name) {
        updatedContext.pending_data.client_name = parsedMessage.entities.client_name;
      }
    }

    // Update conversation state
    if (updatedContext.pending_data.service_id && updatedContext.pending_data.preferred_date) {
      updatedContext.current_state = 'confirmation';
    } else if (updatedContext.pending_data.service_id) {
      updatedContext.current_state = 'date_selection';
    } else {
      updatedContext.current_state = 'service_selection';
    }

    return updatedContext;
  }

  /**
   * Generate personalized response based on context
   */
  async generatePersonalizedResponse(
    context: ConversationContext,
    parsedMessage: AIParsedMessage
  ): Promise<string> {
    const { client_name, service_id, preferred_date } = context.pending_data;
    
    if (parsedMessage.intent === 'agendar') {
      if (client_name && service_id && preferred_date) {
        return `Perfeito ${client_name}! Vou confirmar seu agendamento para ${service_id} em ${moment(preferred_date).format('DD/MM/YYYY HH:mm')}. 
        
Deixe-me verificar a disponibilidade e confirmar tudo para você.`;
      } else if (service_id && preferred_date) {
        return `Ótimo! Você quer agendar ${service_id} para ${moment(preferred_date).format('DD/MM/YYYY')}. 
        
Qual é o seu nome para completar o agendamento?`;
      } else if (service_id) {
        return `Perfeito! Você quer agendar ${service_id}. 
        
Para qual data seria ideal para você?`;
      } else {
        return `Que ótimo que você quer fazer um agendamento! 
        
Que serviço você gostaria de agendar?`;
      }
    }

    return parsedMessage.suggested_responses[0] || "Como posso ajudá-lo?";
  }
}
