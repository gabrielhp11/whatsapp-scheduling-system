#!/bin/bash

# WhatsApp Scheduling System - Installation Script
# This script installs and configures the complete system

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

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check system requirements
check_requirements() {
    print_status "Checking system requirements..."
    
    # Check OS
    if [[ "$OSTYPE" != "linux-gnu"* ]]; then
        print_error "This script is designed for Linux systems"
        exit 1
    fi
    
    # Check if running as root
    if [[ $EUID -eq 0 ]]; then
        print_error "Please do not run this script as root"
        exit 1
    fi
    
    # Check required commands
    local missing_commands=()
    
    if ! command_exists docker; then
        missing_commands+=("docker")
    fi
    
    if ! command_exists docker-compose; then
        missing_commands+=("docker-compose")
    fi
    
    if ! command_exists node; then
        missing_commands+=("node")
    fi
    
    if ! command_exists npm; then
        missing_commands+=("npm")
    fi
    
    if ! command_exists git; then
        missing_commands+=("git")
    fi
    
    if [[ ${#missing_commands[@]} -gt 0 ]]; then
        print_error "Missing required commands: ${missing_commands[*]}"
        print_status "Please install them first:"
        print_status "  - Docker: https://docs.docker.com/engine/install/"
        print_status "  - Docker Compose: https://docs.docker.com/compose/install/"
        print_status "  - Node.js: https://nodejs.org/"
        print_status "  - Git: sudo apt-get install git"
        exit 1
    fi
    
    # Check Node.js version
    local node_version=$(node --version | cut -d'v' -f2)
    local major_version=$(echo $node_version | cut -d'.' -f1)
    
    if [[ $major_version -lt 18 ]]; then
        print_error "Node.js 18 or higher is required. Current version: $node_version"
        exit 1
    fi
    
    print_success "System requirements met"
}

# Function to install dependencies
install_dependencies() {
    print_status "Installing system dependencies..."
    
    # Update package list
    sudo apt-get update
    
    # Install required packages
    sudo apt-get install -y \
        curl \
        wget \
        unzip \
        build-essential \
        python3 \
        python3-pip \
        software-properties-common \
        apt-transport-https \
        ca-certificates \
        gnupg \
        lsb-release
    
    print_success "System dependencies installed"
}

# Function to install Docker
install_docker() {
    if command_exists docker; then
        print_status "Docker already installed, skipping..."
        return
    fi
    
    print_status "Installing Docker..."
    
    # Add Docker's official GPG key
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
    
    # Add Docker repository
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # Install Docker
    sudo apt-get update
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io
    
    # Add user to docker group
    sudo usermod -aG docker $USER
    
    # Start and enable Docker
    sudo systemctl start docker
    sudo systemctl enable docker
    
    print_success "Docker installed successfully"
    print_warning "Please log out and log back in for Docker group changes to take effect"
}

# Function to install Docker Compose
install_docker_compose() {
    if command_exists docker-compose; then
        print_status "Docker Compose already installed, skipping..."
        return
    fi
    
    print_status "Installing Docker Compose..."
    
    # Install Docker Compose
    sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
    
    print_success "Docker Compose installed successfully"
}

# Function to install Node.js
install_nodejs() {
    if command_exists node; then
        print_status "Node.js already installed, skipping..."
        return
    fi
    
    print_status "Installing Node.js..."
    
    # Install Node.js using NodeSource repository
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
    
    print_success "Node.js installed successfully"
}

# Function to setup project
setup_project() {
    print_status "Setting up project..."
    
    # Create project directory if it doesn't exist
    if [[ ! -d "whatsapp-scheduling-system" ]]; then
        print_error "Project directory not found. Please run this script from the project root."
        exit 1
    fi
    
    cd whatsapp-scheduling-system
    
    # Install backend dependencies
    print_status "Installing backend dependencies..."
    cd backend
    npm install
    cd ..
    
    # Install frontend dependencies
    print_status "Installing frontend dependencies..."
    cd frontend
    npm install
    cd ..
    
    print_success "Project setup completed"
}

# Function to setup environment
setup_environment() {
    print_status "Setting up environment..."
    
    # Check if .env exists
    if [[ ! -f ".env" ]]; then
        print_status "Creating .env file from template..."
        cp backend/env.example .env
        
        print_warning "Please edit .env file with your configuration values"
        print_status "Required values:"
        print_status "  - SUPABASE_URL and SUPABASE_ANON_KEY"
        print_status "  - TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN"
        print_status "  - DEEPSEEK_API_KEY"
        print_status "  - GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET"
        print_status "  - JWT_SECRET"
        
        # Open .env file in editor if available
        if command_exists nano; then
            nano .env
        elif command_exists vim; then
            vim .env
        fi
    else
        print_status ".env file already exists"
    fi
    
    print_success "Environment setup completed"
}

# Function to setup database
setup_database() {
    print_status "Setting up database..."
    
    # Check if Supabase is configured
    if [[ -z "$SUPABASE_URL" ]] || [[ -z "$SUPABASE_ANON_KEY" ]]; then
        print_warning "Supabase not configured. Please set SUPABASE_URL and SUPABASE_ANON_KEY in .env"
        print_status "You can create a free Supabase project at: https://supabase.com"
        return
    fi
    
    # Run database setup
    cd backend
    npm run db:setup
    cd ..
    
    print_success "Database setup completed"
}

# Function to build and start services
start_services() {
    print_status "Building and starting services..."
    
    # Build and start with Docker Compose
    docker-compose up -d --build
    
    print_success "Services started successfully"
    print_status "You can access:"
    print_status "  - Frontend: http://localhost:3001"
    print_status "  - Backend API: http://localhost:3000"
    print_status "  - Health Check: http://localhost:3000/health"
}

# Function to show status
show_status() {
    print_status "System status:"
    
    # Docker services status
    docker-compose ps
    
    # Backend health check
    if curl -s http://localhost:3000/health > /dev/null 2>&1; then
        print_success "Backend is running"
    else
        print_error "Backend is not responding"
    fi
    
    # Frontend check
    if curl -s http://localhost:3001 > /dev/null 2>&1; then
        print_success "Frontend is running"
    else
        print_error "Frontend is not responding"
    fi
}

# Function to show help
show_help() {
    echo "WhatsApp Scheduling System - Installation Script"
    echo ""
    echo "Usage: $0 [OPTION]"
    echo ""
    echo "Options:"
    echo "  install     Install the complete system"
    echo "  start       Start the services"
    echo "  stop        Stop the services"
    echo "  restart     Restart the services"
    echo "  status      Show system status"
    echo "  logs        Show service logs"
    echo "  help        Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 install    # Install and setup the system"
    echo "  $0 start      # Start the services"
    echo "  $0 status     # Check system status"
}

# Main script logic
main() {
    case "${1:-install}" in
        install)
            check_requirements
            install_dependencies
            install_docker
            install_docker_compose
            install_nodejs
            setup_project
            setup_environment
            setup_database
            start_services
            show_status
            ;;
        start)
            start_services
            ;;
        stop)
            docker-compose down
            print_success "Services stopped"
            ;;
        restart)
            docker-compose restart
            print_success "Services restarted"
            ;;
        status)
            show_status
            ;;
        logs)
            docker-compose logs -f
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
