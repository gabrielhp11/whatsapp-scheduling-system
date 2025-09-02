import axios from 'axios';
import { DeepSeekResponse, ApiResponse } from '../types';

export class DeepSeekService {
  private apiKey: string;
  private apiUrl: string;

  constructor() {
    this.apiKey = process.env.DEEPSEEK_API_KEY || '';
    this.apiUrl = process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1/chat/completions';

    // For development, allow running without API key
    if (!this.apiKey || this.apiKey === 'your-deepseek-api-key') {
      console.warn('⚠️  DeepSeek API not configured, using fallback parsing for development');
    }
  }

  /**
   * Process message and extract intent and entities
   */
  async processMessage(message: string, tenantId: string): Promise<DeepSeekResponse> {
    return this.analyzeMessage(message, tenantId);
  }

  /**
   * Analyze message and extract intent and entities
   */
  async analyzeMessage(message: string, tenantId: string): Promise<DeepSeekResponse> {
    // For development, use fallback parsing if API is not configured
    if (!this.apiKey || this.apiKey === 'your-deepseek-api-key') {
      console.log('🔄 Using fallback parsing for development');
      return this.fallbackParsing(message);
    }

    try {
      const prompt = this.buildPrompt(message);
      
      const response = await axios.post(
        this.apiUrl,
        {
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content: this.getSystemPrompt()
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.1,
          max_tokens: 1000
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const content = response.data.choices[0].message.content;
      return this.parseResponse(content);

    } catch (error) {
      console.error('DeepSeek API error:', error);
      
      // Fallback to rule-based parsing
      return this.fallbackParsing(message);
    }
  }

  /**
   * Build prompt for DeepSeek
   */
  private buildPrompt(message: string): string {
    return `
Analise a seguinte mensagem de WhatsApp e extraia as informações relevantes:

Mensagem: "${message}"

Extraia e retorne um JSON com:
- intent: agendar, consultar_preco, cancelar, reagendar, ou outro
- service_name: nome do serviço mencionado (se aplicável)
- professional: nome do profissional mencionado (se aplicável)
- date_time_raw: data e hora mencionados (se aplicável)
- timezone: fuso horário (padrão: America/Sao_Paulo)
- client_name: nome do cliente (se mencionado)
- confidence: nível de confiança (0.0 a 1.0)
- entities: outras entidades relevantes

Retorne apenas o JSON válido, sem texto adicional.
    `;
  }

  /**
   * Get system prompt for DeepSeek
   */
  private getSystemPrompt(): string {
    return `Você é um assistente especializado em análise de mensagens de WhatsApp para agendamento de serviços.

Suas responsabilidades:
1. Identificar a intenção da mensagem (agendar, consultar preço, cancelar, reagendar, outro)
2. Extrair entidades como nome do serviço, profissional, data/hora, nome do cliente
3. Retornar um JSON estruturado com todas as informações extraídas
4. Manter alta precisão na extração de datas e horários em português brasileiro
5. Reconhecer variações de linguagem natural para agendamento

Formato de resposta esperado:
{
  "intent": "agendar",
  "service_name": "corte de cabelo",
  "professional": "João",
  "date_time_raw": "amanhã às 14h",
  "timezone": "America/Sao_Paulo",
  "client_name": "Maria",
  "confidence": 0.95,
  "entities": {
    "urgency": "normal",
    "preference": "tarde"
  }
}

Seja preciso e consistente nas respostas.`;
  }

  /**
   * Parse DeepSeek response
   */
  private parseResponse(content: string): DeepSeekResponse {
    try {
      // Try to extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return this.validateAndNormalizeResponse(parsed);
      }
      
      throw new Error('No JSON found in response');
    } catch (error) {
      console.error('Error parsing DeepSeek response:', error);
      return this.fallbackParsing(content);
    }
  }

  /**
   * Validate and normalize response
   */
  private validateAndNormalizeResponse(response: any): DeepSeekResponse {
    const defaultResponse: DeepSeekResponse = {
      intent: 'outro',
      confidence: 0.5,
      entities: {}
    };

    // Validate intent
    if (response.intent && ['agendar', 'consultar_preco', 'cancelar', 'reagendar', 'outro'].includes(response.intent)) {
      defaultResponse.intent = response.intent;
    }

    // Validate confidence
    if (typeof response.confidence === 'number' && response.confidence >= 0 && response.confidence <= 1) {
      defaultResponse.confidence = response.confidence;
    }

    // Add other fields if present
    if (response.service_name) defaultResponse.service_name = response.service_name;
    if (response.professional) defaultResponse.professional = response.professional;
    if (response.date_time_raw) defaultResponse.date_time_raw = response.date_time_raw;
    if (response.timezone) defaultResponse.timezone = response.timezone;
    if (response.client_name) defaultResponse.client_name = response.client_name;
    if (response.entities) defaultResponse.entities = response.entities;

    return defaultResponse;
  }

  /**
   * Fallback parsing when DeepSeek fails
   */
  private fallbackParsing(message: string): DeepSeekResponse {
    const lowerMessage = message.toLowerCase();
    
    // Intent detection
    let intent: DeepSeekResponse['intent'] = 'outro';
    let confidence = 0.7;
    
    if (lowerMessage.includes('agendar') || lowerMessage.includes('marcar') || lowerMessage.includes('horário')) {
      intent = 'agendar';
      confidence = 0.8;
    } else if (lowerMessage.includes('preço') || lowerMessage.includes('valor') || lowerMessage.includes('quanto')) {
      intent = 'consultar_preco';
      confidence = 0.9;
    } else if (lowerMessage.includes('cancelar') || lowerMessage.includes('desmarcar')) {
      intent = 'cancelar';
      confidence = 0.8;
    } else if (lowerMessage.includes('reagendar') || lowerMessage.includes('mudar')) {
      intent = 'reagendar';
      confidence = 0.7;
    }

    // Extract service name
    let service_name: string | undefined;
    const serviceKeywords = ['corte', 'cabelo', 'unha', 'massagem', 'facial', 'limpeza', 'tratamento'];
    for (const keyword of serviceKeywords) {
      if (lowerMessage.includes(keyword)) {
        service_name = keyword;
        break;
      }
    }

    // Extract date/time
    let date_time_raw: string | undefined;
    const datePatterns = [
      /(amanhã|hoje|segunda|terça|quarta|quinta|sexta|sábado|domingo)/i,
      /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/,
      /(\d{1,2}h|\d{1,2}:\d{2})/
    ];
    
    for (const pattern of datePatterns) {
      const match = message.match(pattern);
      if (match) {
        date_time_raw = match[0];
        break;
      }
    }

    // Extract professional name
    let professional: string | undefined;
    const professionalPattern = /(com|para|no|na)\s+([A-Z][a-z]+)/i;
    const professionalMatch = message.match(professionalPattern);
    if (professionalMatch) {
      professional = professionalMatch[2];
    }

    return {
      intent,
      service_name,
      professional,
      date_time_raw,
      timezone: 'America/Sao_Paulo',
      confidence,
      entities: {
        fallback: true,
        original_message: message
      }
    };
  }

  /**
   * Process multiple messages in batch
   */
  async processBatch(messages: string[], tenantId: string): Promise<DeepSeekResponse[]> {
    const results: DeepSeekResponse[] = [];
    
    for (const message of messages) {
      try {
        const result = await this.processMessage(message, tenantId);
        results.push(result);
      } catch (error) {
        console.error(`Error processing message: ${message}`, error);
        results.push(this.fallbackParsing(message));
      }
    }
    
    return results;
  }

  /**
   * Get confidence score for a specific intent
   */
  getIntentConfidence(message: string, expectedIntent: string): number {
    const result = this.fallbackParsing(message);
    return result.intent === expectedIntent ? result.confidence : 0;
  }

  /**
   * Extract date and time from text
   */
  extractDateTime(text: string): { date?: string; time?: string } {
    const result: { date?: string; time?: string } = {};
    
    // Date patterns
    const datePatterns = [
      /(hoje|amanhã|depois de amanhã)/i,
      /(segunda|terça|quarta|quinta|sexta|sábado|domingo)/i,
      /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/,
      /(\d{1,2}\/\d{1,2})/
    ];
    
    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match) {
        result.date = match[0];
        break;
      }
    }
    
    // Time patterns
    const timePatterns = [
      /(\d{1,2}h)/i,
      /(\d{1,2}:\d{2})/,
      /(\d{1,2}\s*(h|horas?))/i
    ];
    
    for (const pattern of timePatterns) {
      const match = text.match(pattern);
      if (match) {
        result.time = match[0];
        break;
      }
    }
    
    return result;
  }
}
