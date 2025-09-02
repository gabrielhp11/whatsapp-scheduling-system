# N8N Workflows para Sistema de Agendamento WhatsApp

Este documento descreve os workflows do n8n que automatizam o sistema de agendamento via WhatsApp.

## Workflows Principais

### 1. Welcome Message Workflow
**Trigger:** Webhook `/webhook/welcome-message`
**Purpose:** Enviar mensagem de boas-vindas para novos clientes

**Steps:**
1. **Webhook Trigger** - Recebe dados do sistema
2. **Extract Data** - Extrai informações do cliente
3. **Twilio WhatsApp** - Envia mensagem de boas-vindas
4. **Log Response** - Registra resultado do envio

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "welcome_message",
  "data": {
    "nome": "Nome do Cliente",
    "telefone": "+5511999999999",
    "tenant_whatsapp": "+5511888888888",
    "mensagem_inicial": "Mensagem personalizada"
  }
}
```

### 2. Appointment Reminder Workflow
**Trigger:** Webhook `/webhook/appointment-reminder`
**Purpose:** Enviar lembretes de agendamentos

**Steps:**
1. **Webhook Trigger** - Recebe dados do agendamento
2. **Extract Data** - Extrai detalhes do agendamento
3. **Twilio WhatsApp** - Envia lembrete personalizado
4. **Log Response** - Registra resultado do envio

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "appointment_reminder",
  "data": {
    "id": "appointment_id",
    "cliente_nome": "Nome do Cliente",
    "cliente_telefone": "+5511999999999",
    "profissional_nome": "Nome do Profissional",
    "servico_nome": "Nome do Serviço",
    "start_iso": "2024-01-15T10:00:00Z",
    "tenant_whatsapp": "+5511888888888"
  }
}
```

### 3. Follow-up Message Workflow
**Trigger:** Webhook `/webhook/follow-up`
**Purpose:** Enviar mensagens de acompanhamento após serviços

**Steps:**
1. **Webhook Trigger** - Recebe dados do agendamento
2. **Extract Data** - Extrai informações do serviço
3. **Twilio WhatsApp** - Envia mensagem de acompanhamento
4. **Log Response** - Registra resultado do envio

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "follow_up_message",
  "data": {
    "id": "appointment_id",
    "cliente_nome": "Nome do Cliente",
    "cliente_telefone": "+5511999999999",
    "servico_nome": "Nome do Serviço",
    "tenant_whatsapp": "+5511888888888",
    "feedback_request": true
  }
}
```

### 4. Cancellation Notification Workflow
**Trigger:** Webhook `/webhook/cancellation`
**Purpose:** Notificar sobre cancelamentos de agendamentos

**Steps:**
1. **Webhook Trigger** - Recebe dados do cancelamento
2. **Extract Data** - Extrai informações do agendamento cancelado
3. **Twilio WhatsApp** - Envia notificação de cancelamento
4. **Log Response** - Registra resultado do envio

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "cancellation_notification",
  "data": {
    "appointment_id": "appointment_id",
    "cliente_nome": "Nome do Cliente",
    "cliente_telefone": "+5511999999999",
    "servico_nome": "Nome do Serviço",
    "original_date": "2024-01-15T10:00:00Z",
    "tenant_whatsapp": "+5511888888888",
    "cancellation_reason": "Motivo do cancelamento"
  }
}
```

### 5. Waitlist Notification Workflow
**Trigger:** Webhook `/webhook/waitlist-notification`
**Purpose:** Notificar clientes na lista de espera sobre vagas disponíveis

**Steps:**
1. **Webhook Trigger** - Recebe dados da lista de espera
2. **Extract Data** - Extrai informações da vaga disponível
3. **Twilio WhatsApp** - Envia notificação sobre vaga disponível
4. **Log Response** - Registra resultado do envio

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "waitlist_notification",
  "data": {
    "id": "waitlist_id",
    "phone": "+5511999999999",
    "servico_nome": "Nome do Serviço",
    "available_slots": ["2024-01-15T10:00:00Z", "2024-01-16T14:00:00Z"],
    "tenant_whatsapp": "+5511888888888"
  }
}
```

### 6. Notification Sent Webhook
**Trigger:** Webhook `/webhook/notification-sent`
**Purpose:** Processar notificações enviadas para automações adicionais

**Steps:**
1. **Webhook Trigger** - Recebe dados da notificação enviada
2. **Extract Data** - Extrai informações da notificação
3. **Condition** - Verifica tipo de notificação
4. **Execute Actions** - Executa ações baseadas no tipo
5. **Log Actions** - Registra ações executadas

**Payload de Entrada:**
```json
{
  "tenant_id": "uuid",
  "type": "notification_type",
  "target_id": "target_id",
  "recipient": "+5511999999999",
  "content": "Conteúdo da mensagem",
  "whatsapp_result": {
    "success": true,
    "message_sid": "message_sid"
  }
}
```

## Configuração do N8N

### Variáveis de Ambiente
```bash
N8N_BASE_URL=http://localhost:5678
N8N_WEBHOOK_URL=http://localhost:5678/webhook
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=whatsapp:+14155238886
```

### Instalação
```bash
# Instalar n8n globalmente
npm install -g n8n

# Iniciar n8n
n8n start

# Ou com Docker
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -v ~/.n8n:/home/node/.n8n \
  n8nio/n8n
```

### Configuração do Twilio
1. Criar conta no Twilio
2. Obter Account SID e Auth Token
3. Configurar número WhatsApp Business
4. Adicionar webhook URLs no console do Twilio

## Monitoramento e Logs

### Logs de Execução
- Todas as execuções são logadas no n8n
- Logs incluem payload de entrada e saída
- Logs de erro são capturados automaticamente

### Métricas
- Taxa de sucesso das notificações
- Tempo de entrega das mensagens
- Volume de mensagens por tipo
- Erros e falhas

## Segurança

### Autenticação
- Webhooks são protegidos por chaves de API
- Validação de payload de entrada
- Rate limiting para prevenir spam

### Dados Sensíveis
- Números de telefone são mascarados nos logs
- Informações pessoais são tratadas com cuidado
- Conformidade com LGPD

## Troubleshooting

### Problemas Comuns
1. **Webhook não recebido**: Verificar URL e configuração
2. **Mensagem não enviada**: Verificar credenciais do Twilio
3. **Erro de formato**: Validar payload de entrada

### Logs de Debug
- Habilitar logs detalhados no n8n
- Verificar logs do sistema principal
- Monitorar webhooks do Twilio

## Próximos Passos

### Melhorias Futuras
1. **Integração com CRM**: Sincronizar dados de clientes
2. **Analytics**: Dashboard de métricas de conversas
3. **Machine Learning**: Melhorar respostas automáticas
4. **Multi-idioma**: Suporte para diferentes idiomas
5. **Integração com calendário**: Sincronização bidirecional
