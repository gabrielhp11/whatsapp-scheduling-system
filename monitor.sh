#!/bin/bash

# WhatsApp Scheduling System - Monitoring Script
# This script monitors system health, performance, and sends alerts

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
LOG_FILE="./logs/monitor.log"
ALERT_LOG="./logs/alerts.log"
METRICS_FILE="./logs/metrics.json"
CHECK_INTERVAL=60  # seconds
MAX_RETRIES=3

# Load environment variables
if [[ -f ".env" ]]; then
    source .env
fi

# Function to log messages
log_message() {
    local level="$1"
    local message="$2"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "[$timestamp] [$level] $message" >> "$LOG_FILE"
}

# Function to send alert
send_alert() {
    local level="$1"
    local message="$2"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    # Log alert
    echo "[$timestamp] [$level] $message" >> "$ALERT_LOG"
    
    # Print to console
    case "$level" in
        "ERROR")
            print_error "$message"
            ;;
        "WARNING")
            print_warning "$message"
            ;;
        *)
            print_status "$message"
            ;;
    esac
    
    # Send email alert if configured
    if [[ -n "$ALERT_EMAIL" ]] && command -v mail >/dev/null 2>&1; then
        echo "$message" | mail -s "WhatsApp Scheduling System Alert: $level" "$ALERT_EMAIL"
    fi
    
    # Send Slack alert if configured
    if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚨 WhatsApp Scheduling System Alert: $level - $message\"}" \
            "$SLACK_WEBHOOK_URL" >/dev/null 2>&1 || true
    fi
}

# Function to check service health
check_service_health() {
    local service_name="$1"
    local service_url="$2"
    local retries=0
    
    while [[ $retries -lt $MAX_RETRIES ]]; do
        if curl -s -f "$service_url" >/dev/null 2>&1; then
            print_success "$service_name is healthy"
            log_message "INFO" "$service_name health check passed"
            return 0
        else
            retries=$((retries + 1))
            if [[ $retries -eq $MAX_RETRIES ]]; then
                send_alert "ERROR" "$service_name is not responding after $MAX_RETRIES attempts"
                return 1
            fi
            sleep 2
        fi
    done
}

# Function to check Docker services
check_docker_services() {
    print_status "Checking Docker services..."
    
    if ! command -v docker >/dev/null 2>&1; then
        send_alert "WARNING" "Docker is not installed"
        return 1
    fi
    
    if ! docker info >/dev/null 2>&1; then
        send_alert "ERROR" "Docker daemon is not running"
        return 1
    fi
    
    # Check if docker-compose is running
    if [[ -f "docker-compose.yml" ]]; then
        local services=$(docker-compose ps --services)
        for service in $services; do
            local status=$(docker-compose ps -q "$service" | xargs docker inspect --format='{{.State.Status}}' 2>/dev/null || echo "not_running")
            if [[ "$status" != "running" ]]; then
                send_alert "ERROR" "Docker service $service is not running (status: $status)"
            else
                print_success "Docker service $service is running"
            fi
        done
    fi
}

# Function to check system resources
check_system_resources() {
    print_status "Checking system resources..."
    
    # CPU usage
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)
    if (( $(echo "$cpu_usage > 80" | bc -l) )); then
        send_alert "WARNING" "High CPU usage: ${cpu_usage}%"
    fi
    
    # Memory usage
    local mem_usage=$(free | grep Mem | awk '{printf "%.2f", $3/$2 * 100.0}')
    if (( $(echo "$mem_usage > 85" | bc -l) )); then
        send_alert "WARNING" "High memory usage: ${mem_usage}%"
    fi
    
    # Disk usage
    local disk_usage=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
    if [[ $disk_usage -gt 85 ]]; then
        send_alert "WARNING" "High disk usage: ${disk_usage}%"
    fi
    
    # Log metrics
    cat > "$METRICS_FILE" << EOF
{
  "timestamp": "$(date -Iseconds)",
  "cpu_usage": $cpu_usage,
  "memory_usage": $mem_usage,
  "disk_usage": $disk_usage,
  "uptime": "$(uptime -p)"
}
EOF
}

# Function to check database connectivity
check_database() {
    print_status "Checking database connectivity..."
    
    if [[ -z "$SUPABASE_URL" ]] || [[ -z "$SUPABASE_ANON_KEY" ]]; then
        send_alert "WARNING" "Supabase credentials not configured"
        return 1
    fi
    
    # Test database connection
    if curl -s -f "$SUPABASE_URL/rest/v1/" \
        -H "apikey: $SUPABASE_ANON_KEY" \
        -H "Authorization: Bearer $SUPABASE_ANON_KEY" >/dev/null 2>&1; then
        print_success "Database connection is healthy"
    else
        send_alert "ERROR" "Database connection failed"
        return 1
    fi
}

# Function to check external services
check_external_services() {
    print_status "Checking external services..."
    
    # Check Twilio (if configured)
    if [[ -n "$TWILIO_ACCOUNT_SID" ]]; then
        if curl -s -f "https://api.twilio.com/2010-04-01/Accounts/$TWILIO_ACCOUNT_SID.json" \
            -u "$TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN" >/dev/null 2>&1; then
            print_success "Twilio API is accessible"
        else
            send_alert "WARNING" "Twilio API is not accessible"
        fi
    fi
    
    # Check DeepSeek (if configured)
    if [[ -n "$DEEPSEEK_API_KEY" ]]; then
        if curl -s -f "https://api.deepseek.com/v1/chat/completions" \
            -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
            -H "Content-Type: application/json" \
            -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"test"}]}' >/dev/null 2>&1; then
            print_success "DeepSeek API is accessible"
        else
            send_alert "WARNING" "DeepSeek API is not accessible"
        fi
    fi
}

# Function to check log files
check_logs() {
    print_status "Checking log files..."
    
    # Check for error patterns in logs
    local error_count=$(find ./logs -name "*.log" -type f -exec grep -l "ERROR\|FATAL\|Exception" {} \; 2>/dev/null | wc -l)
    if [[ $error_count -gt 0 ]]; then
        send_alert "WARNING" "Found $error_count log files with errors"
    fi
    
    # Check log file sizes
    find ./logs -name "*.log" -type f -size +100M 2>/dev/null | while read -r logfile; do
        send_alert "WARNING" "Large log file detected: $logfile ($(du -h "$logfile" | cut -f1))"
    done
}

# Function to check SSL certificates
check_ssl_certificates() {
    print_status "Checking SSL certificates..."
    
    if [[ -n "$DOMAIN" ]]; then
        local cert_expiry=$(echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" 2>/dev/null | openssl x509 -noout -dates | grep notAfter | cut -d'=' -f2)
        if [[ -n "$cert_expiry" ]]; then
            local expiry_date=$(date -d "$cert_expiry" +%s)
            local current_date=$(date +%s)
            local days_until_expiry=$(( (expiry_date - current_date) / 86400 ))
            
            if [[ $days_until_expiry -lt 30 ]]; then
                send_alert "WARNING" "SSL certificate expires in $days_until_expiry days"
            else
                print_success "SSL certificate is valid for $days_until_expiry days"
            fi
        fi
    fi
}

# Function to generate health report
generate_health_report() {
    print_status "Generating health report..."
    
    local report_file="./logs/health-report-$(date +%Y%m%d).txt"
    
    cat > "$report_file" << EOF
WhatsApp Scheduling System - Health Report
==========================================
Generated: $(date)
Uptime: $(uptime -p)

System Resources:
- CPU Usage: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)%
- Memory Usage: $(free | grep Mem | awk '{printf "%.2f", $3/$2 * 100.0}')%
- Disk Usage: $(df / | tail -1 | awk '{print $5}')

Service Status:
- Backend: $(curl -s http://localhost:3000/health >/dev/null 2>&1 && echo "OK" || echo "FAILED")
- Frontend: $(curl -s http://localhost:3001 >/dev/null 2>&1 && echo "OK" || echo "FAILED")
- Database: $(curl -s -f "$SUPABASE_URL/rest/v1/" -H "apikey: $SUPABASE_ANON_KEY" >/dev/null 2>&1 && echo "OK" || echo "FAILED")

Recent Alerts:
$(tail -10 "$ALERT_LOG" 2>/dev/null || echo "No alerts")

EOF
    
    print_success "Health report generated: $report_file"
}

# Function to cleanup old logs
cleanup_old_logs() {
    print_status "Cleaning up old logs..."
    
    # Remove log files older than 30 days
    find ./logs -name "*.log" -type f -mtime +30 -delete 2>/dev/null || true
    
    # Remove health reports older than 7 days
    find ./logs -name "health-report-*.txt" -type f -mtime +7 -delete 2>/dev/null || true
    
    print_success "Old logs cleaned up"
}

# Function to show help
show_help() {
    echo "WhatsApp Scheduling System - Monitoring Script"
    echo ""
    echo "Usage: $0 [OPTION]"
    echo ""
    echo "Options:"
    echo "  monitor     Start continuous monitoring (default)"
    echo "  health      Run single health check"
    echo "  report      Generate health report"
    echo "  cleanup     Clean up old logs"
    echo "  help        Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  ALERT_EMAIL         Email for alerts"
    echo "  SLACK_WEBHOOK_URL   Slack webhook for alerts"
    echo "  DOMAIN             Domain for SSL certificate check"
    echo ""
    echo "Examples:"
    echo "  $0 monitor  # Start continuous monitoring"
    echo "  $0 health   # Run single health check"
    echo "  $0 report   # Generate health report"
}

# Function to run single health check
run_health_check() {
    print_status "Running health check..."
    
    check_service_health "Backend" "http://localhost:3000/health"
    check_service_health "Frontend" "http://localhost:3001"
    check_docker_services
    check_system_resources
    check_database
    check_external_services
    check_logs
    check_ssl_certificates
    
    print_success "Health check completed"
}

# Function to start continuous monitoring
start_monitoring() {
    print_status "Starting continuous monitoring..."
    print_status "Check interval: $CHECK_INTERVAL seconds"
    print_status "Log file: $LOG_FILE"
    print_status "Alert log: $ALERT_LOG"
    
    # Create log directories
    mkdir -p ./logs
    
    while true; do
        run_health_check
        sleep $CHECK_INTERVAL
    done
}

# Main script logic
main() {
    case "${1:-monitor}" in
        monitor)
            start_monitoring
            ;;
        health)
            run_health_check
            ;;
        report)
            generate_health_report
            ;;
        cleanup)
            cleanup_old_logs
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
