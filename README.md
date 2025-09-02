# 📱 WhatsApp Scheduling System

Sistema completo de agendamento multiempresa via WhatsApp com backend Node.js/TypeScript, frontend moderno e integração com Google Calendar.

## 🚀 Características

- **Multi-tenant**: Suporte a múltiplas empresas com isolamento completo
- **WhatsApp Bot Inteligente**: Processamento de linguagem natural com DeepSeek
- **Integração Google Calendar**: Sincronização automática de agendamentos
- **Painel Administrativo**: Interface moderna e responsiva
- **Segurança**: JWT + RLS (Row Level Security) no Supabase
- **Escalável**: Arquitetura modular e bem estruturada

## 🏗️ Arquitetura

```
whatsapp-scheduling-system/
├── backend/                 # API Node.js + TypeScript
│   ├── src/
│   │   ├── config/         # Configurações (Supabase, etc.)
│   │   ├── controllers/    # Controladores da API
│   │   ├── middleware/     # Middlewares (auth, validação)
│   │   ├── routes/         # Rotas da API
│   │   ├── services/       # Lógica de negócio
│   │   ├── types/          # Tipos TypeScript
│   │   └── utils/          # Utilitários
│   ├── tests/              # Testes
│   └── package.json
├── frontend/               # Frontend (Lovable/Base44)
└── docs/                   # Documentação
```

## 🛠️ Tecnologias

### Backend
- **Node.js 20+** com TypeScript 5+
- **Express.js** para API REST
- **Supabase** para banco PostgreSQL + Auth + RLS
- **Twilio** para WhatsApp Business API
- **DeepSeek** para processamento de linguagem natural
- **Google Calendar API** para sincronização
- **JWT** para autenticação multi-tenant
- **BullMQ + Redis** para filas de trabalho

### Frontend
- **Lovable/Base44** para interface moderna
- **React** com TypeScript
- **Tailwind CSS** para estilização
- **React Query** para gerenciamento de estado
- **React Hook Form** para formulários

## 📋 Pré-requisitos

- Node.js 20+ instalado
- Conta no Supabase
- Conta no Twilio (WhatsApp Business)
- Chave de API do DeepSeek
- Projeto no Google Cloud (Calendar API)
- Redis (opcional, para filas)

## ⚙️ Configuração

### 1. Clone o repositório

```bash
git clone <repository-url>
cd whatsapp-scheduling-system
```

### 2. Configure o Backend

```bash
cd backend
npm install
```

Copie o arquivo de exemplo de ambiente:
```bash
cp env.example .env
```

Configure as variáveis no `.env`:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=24h

# Supabase Configuration
SUPABASE_URL=your-supabase-project-url
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Twilio Configuration
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# DeepSeek Configuration
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_API_URL=https://api.deepseek.com/v1/chat/completions

# Google Calendar Configuration
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback

# Redis Configuration (for BullMQ)
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# WhatsApp Bot Configuration
BOT_WELCOME_MESSAGE=Olá! Como posso ajudá-lo hoje?
BOT_REMINDER_HOURS_BEFORE=3
BOT_MAX_RETRIES=3
```

### 3. Configure o Supabase

1. Crie um projeto no [Supabase](https://supabase.com)
2. Execute o script SQL em `backend/src/config/database.sql`
3. Configure as variáveis de ambiente com suas credenciais

### 4. Configure o Twilio

1. Crie uma conta no [Twilio](https://twilio.com)
2. Ative o WhatsApp Business API
3. Configure o webhook para: `https://yourdomain.com/api/whatsapp/webhook`

### 5. Configure o DeepSeek

1. Obtenha uma chave de API no [DeepSeek](https://deepseek.com)
2. Configure a variável `DEEPSEEK_API_KEY`

### 6. Configure o Google Calendar

1. Crie um projeto no [Google Cloud Console](https://console.cloud.google.com)
2. Ative a Google Calendar API
3. Crie credenciais OAuth2
4. Configure as variáveis de ambiente

## 🚀 Executando o Sistema

### Backend

```bash
cd backend

# Desenvolvimento
npm run dev

# Produção
npm run build
npm start
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## 📱 Endpoints da API

### Autenticação
- `POST /api/auth/login` - Login do usuário
- `POST /api/auth/register` - Registro de usuário
- `GET /api/auth/profile` - Perfil do usuário

### Empresas
- `GET /api/empresas` - Listar empresas
- `POST /api/empresas` - Criar empresa
- `PUT /api/empresas/:id` - Atualizar empresa
- `DELETE /api/empresas/:id` - Deletar empresa

### Profissionais
- `GET /api/profissionais` - Listar profissionais
- `POST /api/profissionais` - Criar profissional
- `PUT /api/profissionais/:id` - Atualizar profissional
- `DELETE /api/profissionais/:id` - Deletar profissional

### Serviços
- `GET /api/servicos` - Listar serviços
- `POST /api/servicos` - Criar serviço
- `PUT /api/servicos/:id` - Atualizar serviço
- `DELETE /api/servicos/:id` - Deletar serviço

### Agendamentos
- `GET /api/agendamentos` - Listar agendamentos
- `POST /api/agendamentos` - Criar agendamento
- `PUT /api/agendamentos/:id` - Atualizar agendamento
- `DELETE /api/agendamentos/:id` - Cancelar agendamento

### WhatsApp
- `POST /api/whatsapp/webhook` - Webhook do Twilio
- `POST /api/whatsapp/send` - Enviar mensagem manual
- `GET /api/whatsapp/status` - Status do serviço

## 🔐 Segurança

- **JWT Tokens** para autenticação
- **Row Level Security (RLS)** no Supabase
- **Validação de entrada** com Joi
- **Rate limiting** para prevenir abuso
- **CORS** configurado adequadamente
- **Helmet** para headers de segurança

## 📊 Funcionalidades do Bot

### Intenções Suportadas
- **Agendar**: Marcar horário para serviço
- **Consultar Preço**: Ver lista de serviços e preços
- **Cancelar**: Cancelar agendamento existente
- **Reagendar**: Alterar horário de agendamento

### Fluxo de Agendamento
1. Cliente envia mensagem via WhatsApp
2. DeepSeek processa e extrai intenção
3. Sistema verifica disponibilidade
4. Cria agendamento no banco + Google Calendar
5. Envia confirmação para o cliente
6. Agenda lembrete 3h antes

### Lista de Espera
- Clientes podem entrar na lista quando não há horários
- Notificação automática quando horário fica disponível
- Gerenciamento completo via painel administrativo

## 🧪 Testes

```bash
cd backend
npm test
```

## 📦 Deploy

### Backend
- **Vercel**: Deploy automático via Git
- **Railway**: Deploy simples e rápido
- **Heroku**: Deploy tradicional
- **Docker**: Containerização completa

### Frontend
- **Vercel**: Deploy automático
- **Netlify**: Deploy simples
- **GitHub Pages**: Deploy gratuito

### Variáveis de Produção
- Configure `NODE_ENV=production`
- Use URLs HTTPS para webhooks
- Configure domínios permitidos no CORS
- Use chaves secretas fortes para JWT

## 🔧 Desenvolvimento

### Estrutura de Commits
```
feat: nova funcionalidade
fix: correção de bug
docs: documentação
style: formatação de código
refactor: refatoração
test: testes
chore: tarefas de manutenção
```

### Padrões de Código
- **TypeScript strict mode**
- **ESLint** para qualidade de código
- **Prettier** para formatação
- **Jest** para testes unitários
- **Swagger** para documentação da API

## 📚 Documentação Adicional

- [Guia de Setup Detalhado](docs/setup.md)
- [API Reference](docs/api.md)
- [Arquitetura do Sistema](docs/architecture.md)
- [Guia de Deploy](docs/deploy.md)
- [Troubleshooting](docs/troubleshooting.md)

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## 🆘 Suporte

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues)
- **Documentação**: [Wiki do Projeto](https://github.com/your-repo/wiki)
- **Email**: suporte@seudominio.com

## 🙏 Agradecimentos

- [Supabase](https://supabase.com) pelo banco de dados
- [Twilio](https://twilio.com) pela API do WhatsApp
- [DeepSeek](https://deepseek.com) pelo processamento de linguagem natural
- [Google](https://developers.google.com/calendar) pela API do Calendar

---

**Desenvolvido com ❤️ para facilitar o agendamento de serviços via WhatsApp**
# whatsapp-scheduling-system
