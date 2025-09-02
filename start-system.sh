#!/bin/bash

echo "🚀 INICIANDO SISTEMA COMPLETO WHATSAPP SCHEDULING"
echo "================================================="
echo ""

# Verificar se as dependências estão instaladas
echo "📦 Verificando dependências..."

# Backend
if [ ! -d "backend/node_modules" ]; then
    echo "🔧 Instalando dependências do backend..."
    cd backend
    npm install
    cd ..
else
    echo "✅ Backend já tem dependências instaladas"
fi

# Frontend
if [ ! -d "frontend/node_modules" ]; then
    echo "🔧 Instalando dependências do frontend..."
    cd frontend
    npm install
    cd ..
else
    echo "✅ Frontend já tem dependências instaladas"
fi

echo ""
echo "🌐 INICIANDO SERVIÇOS..."
echo "========================="

# Iniciar backend em background
echo "🔧 Iniciando backend na porta 3001..."
cd backend
npm run dev &
BACKEND_PID=$!
cd ..

# Aguardar backend inicializar
echo "⏳ Aguardando backend inicializar..."
sleep 5

# Iniciar frontend em background
echo "🎨 Iniciando frontend na porta 3000..."
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "🎉 SISTEMA INICIADO COM SUCESSO!"
echo "================================="
echo ""
echo "📱 Frontend: http://localhost:3000"
echo "🔧 Backend:  http://localhost:3001"
echo ""
echo "📋 Para parar o sistema, pressione Ctrl+C"
echo ""

# Função para limpar processos ao sair
cleanup() {
    echo ""
    echo "🛑 Parando sistema..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    echo "✅ Sistema parado"
    exit 0
}

# Capturar Ctrl+C
trap cleanup SIGINT

# Manter script rodando
wait
