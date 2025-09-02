#!/bin/bash

# WhatsApp Scheduling System - Deploy Script
# Este script automatiza o deploy do sistema completo

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   print_error "Este script não deve ser executado como root"
   exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    print_error "Docker não está instalado. Por favor, instale o Docker primeiro."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose não está instalado. Por favor, instale o Docker Compose primeiro."
    exit 1
fi

print_status "Verificando dependências..."
print_success "Docker e Docker Compose encontrados"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    print_status "Criando arquivo .env..."
    cat > .env << EOF
# WhatsApp Scheduling System Environment Variables

# Server Configuration
NODE_ENV=production
PORT=3000

# JWT Configuration
JWT_SECRET=$(openssl rand -base64 32)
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
GOOGLE_REDIRECT_URI=https://yourdomain.com/auth/google/callback

# Redis Configuration
REDIS_URL=redis://redis:6379

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# WhatsApp Bot Configuration
BOT_WELCOME_MESSAGE=Olá! Como posso ajudá-lo hoje?
BOT_REMINDER_HOURS_BEFORE=3
BOT_MAX_RETRIES=3

# PostgreSQL Configuration (optional)
POSTGRES_USER=postgres
POSTGRES_PASSWORD=password
EOF
    print_success "Arquivo .env criado"
    print_warning "Por favor, configure as variáveis de ambiente no arquivo .env antes de continuar"
    exit 0
fi

# Check if .env is properly configured
if grep -q "your-supabase-project-url" .env; then
    print_error "Por favor, configure todas as variáveis de ambiente no arquivo .env antes de continuar"
    exit 1
fi

print_success "Variáveis de ambiente configuradas"

# Create necessary directories
print_status "Criando diretórios necessários..."
mkdir -p nginx/ssl nginx/logs
print_success "Diretórios criados"

# Generate self-signed SSL certificate for development
if [ ! -f nginx/ssl/cert.pem ] || [ ! -f nginx/ssl/key.pem ]; then
    print_status "Gerando certificado SSL auto-assinado..."
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout nginx/ssl/key.pem \
        -out nginx/ssl/cert.pem \
        -subj "/C=BR/ST=SP/L=Sao Paulo/O=WhatsApp Scheduling/CN=localhost"
    print_success "Certificado SSL gerado"
fi

# Build and start services
print_status "Construindo e iniciando serviços..."
docker-compose up -d --build

# Wait for services to be ready
print_status "Aguardando serviços ficarem prontos..."
sleep 30

# Check if services are running
if docker-compose ps | grep -q "Up"; then
    print_success "Todos os serviços estão rodando!"
    
    echo ""
    echo "🎉 Deploy concluído com sucesso!"
    echo ""
    echo "📱 URLs de acesso:"
    echo "   Frontend: https://localhost"
    echo "   Backend API: https://localhost/api"
    echo "   Health Check: https://localhost/health"
    echo ""
    echo "🔧 Comandos úteis:"
    echo "   Ver logs: docker-compose logs -f"
    echo "   Parar serviços: docker-compose down"
    echo "   Reiniciar: docker-compose restart"
    echo ""
    echo "⚠️  IMPORTANTE:"
    echo "   - Configure o webhook do Twilio para: https://yourdomain.com/api/whatsapp/webhook"
    echo "   - Para produção, substitua o certificado SSL auto-assinado por um certificado válido"
    echo "   - Configure o domínio correto no arquivo .env"
    echo ""
else
    print_error "Alguns serviços falharam ao iniciar"
    print_status "Verificando logs..."
    docker-compose logs
    exit 1
fi

# Show running services
print_status "Status dos serviços:"
docker-compose ps

print_success "Deploy concluído! 🚀"
