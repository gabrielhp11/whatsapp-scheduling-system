#!/bin/bash

# WhatsApp Scheduling System - Backup Script
# This script creates backups of the database, logs, and configuration files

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

# Configuration
BACKUP_DIR="./backups"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_NAME="whatsapp-scheduling-backup-$DATE"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_NAME"

# Load environment variables
if [[ -f ".env" ]]; then
    source .env
else
    print_error ".env file not found"
    exit 1
fi

# Function to create backup directory
create_backup_dir() {
    print_status "Creating backup directory..."
    mkdir -p "$BACKUP_PATH"
    mkdir -p "$BACKUP_PATH/database"
    mkdir -p "$BACKUP_PATH/logs"
    mkdir -p "$BACKUP_PATH/config"
    mkdir -p "$BACKUP_PATH/uploads"
    print_success "Backup directory created: $BACKUP_PATH"
}

# Function to backup database
backup_database() {
    print_status "Backing up database..."
    
    if [[ -z "$SUPABASE_URL" ]] || [[ -z "$SUPABASE_ANON_KEY" ]]; then
        print_warning "Supabase credentials not configured, skipping database backup"
        return
    fi
    
    # Extract database connection info from Supabase URL
    # Supabase URL format: https://project-ref.supabase.co
    DB_HOST=$(echo "$SUPABASE_URL" | sed 's|https://||' | sed 's|\.supabase\.co||')
    DB_NAME="postgres"
    DB_USER="postgres"
    
    # Create database dump
    if command -v pg_dump >/dev/null 2>&1; then
        PGPASSWORD="$SUPABASE_DB_PASSWORD" pg_dump \
            -h "$DB_HOST.supabase.co" \
            -p 5432 \
            -U "$DB_USER" \
            -d "$DB_NAME" \
            --no-password \
            --verbose \
            --clean \
            --no-owner \
            --no-privileges \
            --file="$BACKUP_PATH/database/dump.sql"
        
        print_success "Database backup completed"
    else
        print_warning "pg_dump not found, skipping database backup"
    fi
}

# Function to backup logs
backup_logs() {
    print_status "Backing up logs..."
    
    # Backup PM2 logs
    if [[ -d "./logs" ]]; then
        cp -r ./logs/* "$BACKUP_PATH/logs/" 2>/dev/null || true
        print_success "PM2 logs backed up"
    fi
    
    # Backup Docker logs if using Docker
    if command -v docker >/dev/null 2>&1; then
        docker-compose logs --no-color > "$BACKUP_PATH/logs/docker-compose.log" 2>/dev/null || true
        print_success "Docker logs backed up"
    fi
    
    # Backup Nginx logs if available
    if [[ -f "/var/log/nginx/whatsapp-scheduling.access.log" ]]; then
        cp /var/log/nginx/whatsapp-scheduling.access.log "$BACKUP_PATH/logs/nginx-access.log" 2>/dev/null || true
        cp /var/log/nginx/whatsapp-scheduling.error.log "$BACKUP_PATH/logs/nginx-error.log" 2>/dev/null || true
        print_success "Nginx logs backed up"
    fi
}

# Function to backup configuration files
backup_config() {
    print_status "Backing up configuration files..."
    
    # Backup environment file (without sensitive data)
    if [[ -f ".env" ]]; then
        # Create a sanitized version without sensitive data
        grep -v -E "(PASSWORD|SECRET|KEY|TOKEN)" .env > "$BACKUP_PATH/config/env.sanitized" 2>/dev/null || true
        print_success "Environment configuration backed up (sanitized)"
    fi
    
    # Backup Docker configuration
    if [[ -f "docker-compose.yml" ]]; then
        cp docker-compose.yml "$BACKUP_PATH/config/"
        print_success "Docker Compose configuration backed up"
    fi
    
    # Backup PM2 configuration
    if [[ -f "ecosystem.config.js" ]]; then
        cp ecosystem.config.js "$BACKUP_PATH/config/"
        print_success "PM2 configuration backed up"
    fi
    
    # Backup Nginx configuration
    if [[ -f "nginx/nginx.conf" ]]; then
        cp -r nginx/ "$BACKUP_PATH/config/"
        print_success "Nginx configuration backed up"
    fi
    
    # Backup package.json files
    if [[ -f "backend/package.json" ]]; then
        cp backend/package.json "$BACKUP_PATH/config/backend-package.json"
        print_success "Backend package.json backed up"
    fi
    
    if [[ -f "frontend/package.json" ]]; then
        cp frontend/package.json "$BACKUP_PATH/config/frontend-package.json"
        print_success "Frontend package.json backed up"
    fi
}

# Function to backup uploads
backup_uploads() {
    print_status "Backing up uploads..."
    
    # Backup any uploaded files
    if [[ -d "./uploads" ]]; then
        cp -r ./uploads/* "$BACKUP_PATH/uploads/" 2>/dev/null || true
        print_success "Uploads backed up"
    fi
    
    # Backup any static files
    if [[ -d "./frontend/public" ]]; then
        cp -r ./frontend/public/* "$BACKUP_PATH/uploads/" 2>/dev/null || true
        print_success "Public files backed up"
    fi
}

# Function to create backup manifest
create_manifest() {
    print_status "Creating backup manifest..."
    
    cat > "$BACKUP_PATH/manifest.txt" << EOF
WhatsApp Scheduling System Backup
=================================
Backup Date: $(date)
Backup Name: $BACKUP_NAME
System Version: $(git describe --tags 2>/dev/null || echo "Unknown")

Contents:
- Database: $(ls -la "$BACKUP_PATH/database/" 2>/dev/null | wc -l) files
- Logs: $(ls -la "$BACKUP_PATH/logs/" 2>/dev/null | wc -l) files
- Config: $(ls -la "$BACKUP_PATH/config/" 2>/dev/null | wc -l) files
- Uploads: $(ls -la "$BACKUP_PATH/uploads/" 2>/dev/null | wc -l) files

Total Size: $(du -sh "$BACKUP_PATH" | cut -f1)

Backup completed successfully.
EOF
    
    print_success "Backup manifest created"
}

# Function to compress backup
compress_backup() {
    print_status "Compressing backup..."
    
    cd "$BACKUP_DIR"
    tar -czf "${BACKUP_NAME}.tar.gz" "$BACKUP_NAME"
    rm -rf "$BACKUP_NAME"
    
    print_success "Backup compressed: ${BACKUP_NAME}.tar.gz"
    print_status "Backup size: $(du -sh "${BACKUP_NAME}.tar.gz" | cut -f1)"
}

# Function to cleanup old backups
cleanup_old_backups() {
    print_status "Cleaning up old backups..."
    
    # Keep only the last 10 backups
    cd "$BACKUP_DIR"
    ls -t *.tar.gz | tail -n +11 | xargs -r rm -f
    
    print_success "Old backups cleaned up"
}

# Function to upload to cloud storage (optional)
upload_to_cloud() {
    if [[ -n "$BACKUP_S3_BUCKET" ]] && command -v aws >/dev/null 2>&1; then
        print_status "Uploading backup to S3..."
        
        aws s3 cp "${BACKUP_NAME}.tar.gz" "s3://$BACKUP_S3_BUCKET/backups/" \
            --storage-class STANDARD_IA \
            --metadata "backup-date=$(date -Iseconds)" \
            --metadata "system=whatsapp-scheduling"
        
        print_success "Backup uploaded to S3"
    fi
}

# Function to show backup info
show_backup_info() {
    print_status "Backup completed successfully!"
    print_status "Backup location: $BACKUP_DIR/${BACKUP_NAME}.tar.gz"
    print_status "Backup size: $(du -sh "$BACKUP_DIR/${BACKUP_NAME}.tar.gz" | cut -f1)"
    
    echo ""
    print_status "To restore from this backup:"
    print_status "1. Extract: tar -xzf $BACKUP_DIR/${BACKUP_NAME}.tar.gz"
    print_status "2. Follow the restore instructions in the manifest.txt file"
}

# Function to show help
show_help() {
    echo "WhatsApp Scheduling System - Backup Script"
    echo ""
    echo "Usage: $0 [OPTION]"
    echo ""
    echo "Options:"
    echo "  backup      Create a complete backup (default)"
    echo "  database    Backup only the database"
    echo "  logs        Backup only the logs"
    echo "  config      Backup only the configuration files"
    echo "  uploads     Backup only the uploads"
    echo "  cleanup     Clean up old backups"
    echo "  help        Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  BACKUP_S3_BUCKET    S3 bucket for cloud backup (optional)"
    echo "  SUPABASE_DB_PASSWORD Database password for backup"
    echo ""
    echo "Examples:"
    echo "  $0 backup    # Create complete backup"
    echo "  $0 database  # Backup only database"
    echo "  $0 cleanup   # Clean old backups"
}

# Main script logic
main() {
    case "${1:-backup}" in
        backup)
            create_backup_dir
            backup_database
            backup_logs
            backup_config
            backup_uploads
            create_manifest
            compress_backup
            cleanup_old_backups
            upload_to_cloud
            show_backup_info
            ;;
        database)
            create_backup_dir
            backup_database
            create_manifest
            compress_backup
            show_backup_info
            ;;
        logs)
            create_backup_dir
            backup_logs
            create_manifest
            compress_backup
            show_backup_info
            ;;
        config)
            create_backup_dir
            backup_config
            create_manifest
            compress_backup
            show_backup_info
            ;;
        uploads)
            create_backup_dir
            backup_uploads
            create_manifest
            compress_backup
            show_backup_info
            ;;
        cleanup)
            cleanup_old_backups
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
