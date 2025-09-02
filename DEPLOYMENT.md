# WhatsApp Scheduling System - Deployment Guide

## 📋 Overview

This document provides comprehensive instructions for deploying the WhatsApp Scheduling System in various environments.

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │    Backend      │    │   Database      │
│   (Next.js)     │◄──►│   (Node.js)     │◄──►│   (Supabase)    │
│   Port: 3001    │    │   Port: 3000    │    │   (PostgreSQL)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Nginx         │    │   Redis         │    │   External      │
│   (Reverse      │    │   (Queue)       │    │   Services      │
│    Proxy)       │    │   Port: 6379    │    │   (Twilio,      │
│   Port: 80/443  │    └─────────────────┘    │    DeepSeek)    │
└─────────────────┘                           └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** and npm
- **Docker** and Docker Compose
- **Git**
- **Supabase** account (free tier available)
- **Twilio** account (WhatsApp Business API)
- **DeepSeek** API key
- **Google Cloud** project (for Calendar API)

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd whatsapp-scheduling-system

# Run the installation script
./install.sh
```

### 2. Configure Environment

```bash
# Copy environment template
cp backend/env.example .env

# Edit environment variables
nano .env
```

**Required Environment Variables:**

```env
# Server Configuration
NODE_ENV=production
PORT=3000
FRONTEND_PORT=3001

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Twilio Configuration
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=whatsapp:+1234567890

# DeepSeek Configuration
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_MODEL=deepseek-chat

# Google Calendar Configuration
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=https://yourdomain.com/api/auth/google/callback

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Bot Messages
BOT_WELCOME_MESSAGE=Olá! Como posso ajudá-lo a agendar um horário?
BOT_AVAILABILITY_MESSAGE=Aqui estão os horários disponíveis:
BOT_CONFIRMATION_MESSAGE=Agendamento confirmado! Você receberá um lembrete 3 horas antes.
```

### 3. Database Setup

```bash
# Run database migrations
cd backend
npm run db:setup

# Or manually execute the SQL script
psql -h your-supabase-host -U postgres -d postgres -f src/config/database.sql
```

### 4. Start Services

```bash
# Using Docker Compose (recommended)
docker-compose up -d

# Or using PM2
pm2 start ecosystem.config.js

# Or manually
cd backend && npm run start &
cd frontend && npm run start &
```

## 🐳 Docker Deployment

### Production with Docker Compose

```bash
# Build and start all services
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Custom Docker Configuration

```bash
# Build individual services
docker build -t whatsapp-backend ./backend
docker build -t whatsapp-frontend ./frontend

# Run with custom configuration
docker run -d \
  --name whatsapp-backend \
  -p 3000:3000 \
  --env-file .env \
  whatsapp-backend

docker run -d \
  --name whatsapp-frontend \
  -p 3001:3001 \
  --env-file .env \
  whatsapp-frontend
```

## ☁️ Cloud Deployment

### AWS EC2 Deployment

1. **Launch EC2 Instance**
   ```bash
   # Connect to your EC2 instance
   ssh -i your-key.pem ubuntu@your-ec2-ip
   
   # Install dependencies
   sudo apt update
   sudo apt install -y docker.io docker-compose git
   sudo usermod -aG docker ubuntu
   ```

2. **Deploy Application**
   ```bash
   # Clone repository
   git clone <repository-url>
   cd whatsapp-scheduling-system
   
   # Configure environment
   cp backend/env.example .env
   nano .env
   
   # Start services
   docker-compose up -d
   ```

3. **Configure Nginx**
   ```bash
   # Install Nginx
   sudo apt install -y nginx
   
   # Copy configuration
   sudo cp nginx/nginx-production.conf /etc/nginx/sites-available/whatsapp-scheduling
   sudo ln -s /etc/nginx/sites-available/whatsapp-scheduling /etc/nginx/sites-enabled/
   
   # Configure SSL with Let's Encrypt
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d yourdomain.com
   
   # Restart Nginx
   sudo systemctl restart nginx
   ```

### Google Cloud Platform

1. **Create Compute Engine Instance**
   ```bash
   # Create instance
   gcloud compute instances create whatsapp-scheduling \
     --zone=us-central1-a \
     --machine-type=e2-medium \
     --image-family=ubuntu-2004-lts \
     --image-project=ubuntu-os-cloud
   ```

2. **Deploy Application**
   ```bash
   # SSH into instance
   gcloud compute ssh whatsapp-scheduling --zone=us-central1-a
   
   # Follow same steps as AWS EC2
   ```

### DigitalOcean App Platform

1. **Create App Specification**
   ```yaml
   # .do/app.yaml
   name: whatsapp-scheduling
   services:
   - name: backend
     source_dir: /backend
     github:
       repo: yourusername/whatsapp-scheduling-system
       branch: main
     run_command: npm start
     environment_slug: node-js
     instance_count: 1
     instance_size_slug: basic-xxs
     envs:
     - key: NODE_ENV
       value: production
     - key: PORT
       value: "3000"
   
   - name: frontend
     source_dir: /frontend
     github:
       repo: yourusername/whatsapp-scheduling-system
       branch: main
     run_command: npm start
     environment_slug: node-js
     instance_count: 1
     instance_size_slug: basic-xxs
     envs:
     - key: NODE_ENV
       value: production
     - key: PORT
       value: "3001"
   ```

## 🔧 PM2 Deployment

### Install PM2

```bash
# Install PM2 globally
npm install -g pm2

# Start services with PM2
pm2 start ecosystem.config.js

# Monitor services
pm2 monit

# View logs
pm2 logs

# Restart services
pm2 restart all

# Stop services
pm2 stop all
```

### PM2 Production Configuration

```bash
# Start with production environment
pm2 start ecosystem-production.config.js --env production

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup

# Enable PM2 to start on boot
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u ubuntu --hp /home/ubuntu
```

## 🔒 Security Configuration

### SSL/TLS Setup

```bash
# Generate self-signed certificate (development)
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/private.key \
  -out nginx/ssl/certificate.crt

# Let's Encrypt (production)
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

### Firewall Configuration

```bash
# Configure UFW firewall
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Environment Security

```bash
# Set proper file permissions
chmod 600 .env
chmod 700 ./logs
chmod 700 ./backups

# Use secrets management
# For production, consider using AWS Secrets Manager, 
# Google Secret Manager, or HashiCorp Vault
```

## 📊 Monitoring and Maintenance

### Health Checks

```bash
# Run health check
./monitor.sh health

# Start continuous monitoring
./monitor.sh monitor

# Generate health report
./monitor.sh report
```

### Backup Strategy

```bash
# Create backup
./backup.sh backup

# Backup only database
./backup.sh database

# Clean old backups
./backup.sh cleanup
```

### Log Management

```bash
# View application logs
docker-compose logs -f

# View PM2 logs
pm2 logs

# View Nginx logs
sudo tail -f /var/log/nginx/whatsapp-scheduling.access.log
sudo tail -f /var/log/nginx/whatsapp-scheduling.error.log
```

## 🔄 CI/CD Pipeline

### GitHub Actions

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '18'
    
    - name: Install dependencies
      run: |
        cd backend && npm install
        cd ../frontend && npm install
    
    - name: Build applications
      run: |
        cd backend && npm run build
        cd ../frontend && npm run build
    
    - name: Deploy to server
      uses: appleboy/ssh-action@v0.1.4
      with:
        host: ${{ secrets.HOST }}
        username: ${{ secrets.USERNAME }}
        key: ${{ secrets.KEY }}
        script: |
          cd /var/www/whatsapp-scheduling-system
          git pull origin main
          docker-compose down
          docker-compose up -d --build
```

## 🚨 Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```bash
   # Check what's using the port
   sudo netstat -tulpn | grep :3000
   
   # Kill the process
   sudo kill -9 <PID>
   ```

2. **Database Connection Issues**
   ```bash
   # Test Supabase connection
   curl -H "apikey: $SUPABASE_ANON_KEY" \
        -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
        "$SUPABASE_URL/rest/v1/"
   ```

3. **Docker Issues**
   ```bash
   # Clean up Docker
   docker system prune -a
   docker volume prune
   
   # Rebuild containers
   docker-compose down
   docker-compose up -d --build
   ```

4. **PM2 Issues**
   ```bash
   # Reset PM2
   pm2 delete all
   pm2 start ecosystem.config.js
   pm2 save
   ```

### Performance Optimization

1. **Enable Gzip Compression**
   ```nginx
   # In nginx.conf
   gzip on;
   gzip_types text/plain text/css application/json application/javascript;
   ```

2. **Configure Caching**
   ```nginx
   # Cache static files
   location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
       expires 1y;
       add_header Cache-Control "public, immutable";
   }
   ```

3. **Database Optimization**
   ```sql
   -- Add indexes for better performance
   CREATE INDEX idx_agendamentos_tenant_id ON agendamentos(tenant_id);
   CREATE INDEX idx_agendamentos_start_iso ON agendamentos(start_iso);
   ```

## 📈 Scaling

### Horizontal Scaling

```bash
# Scale backend instances
docker-compose up -d --scale backend=3

# Or with PM2
pm2 scale whatsapp-scheduling-backend 3
```

### Load Balancer Configuration

```nginx
# Nginx load balancer configuration
upstream backend {
    server 127.0.0.1:3000;
    server 127.0.0.1:3002;
    server 127.0.0.1:3003;
}
```

## 📞 Support

For deployment issues:

1. Check the logs: `./monitor.sh report`
2. Verify environment variables: `cat .env`
3. Test connectivity: `./monitor.sh health`
4. Review documentation: `README.md`

## 🔄 Updates and Maintenance

### Regular Maintenance Tasks

```bash
# Weekly
./backup.sh backup
./monitor.sh report

# Monthly
docker system prune -a
npm update -g pm2
sudo apt update && sudo apt upgrade

# Quarterly
./backup.sh cleanup
./monitor.sh cleanup
```

### Update Application

```bash
# Pull latest changes
git pull origin main

# Update dependencies
cd backend && npm install
cd ../frontend && npm install

# Rebuild and restart
docker-compose down
docker-compose up -d --build
```

---

**Note:** This deployment guide covers the most common scenarios. For specific cloud providers or requirements, refer to their respective documentation.
