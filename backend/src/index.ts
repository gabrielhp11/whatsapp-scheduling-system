import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';

// Load environment variables from project root
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Import routes
import authRoutes from './routes/auth';
import empresaRoutes from './routes/empresas';
import profissionalRoutes from './routes/profissionais';
import servicoRoutes from './routes/servicos';
import clienteRoutes from './routes/clientes';
import agendamentoRoutes from './routes/agendamentos';
import waitlistRoutes from './routes/waitlist';
import logRoutes from './routes/logs';
import whatsappRoutes from './routes/whatsapp';

// Import middleware
import { authMiddleware } from './middleware/auth';

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] 
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again later.'
  }
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/empresas', authMiddleware.authenticate, authMiddleware.validateTenant, empresaRoutes);
app.use('/api/profissionais', authMiddleware.authenticate, authMiddleware.validateTenant, profissionalRoutes);
app.use('/api/servicos', authMiddleware.authenticate, authMiddleware.validateTenant, servicoRoutes);
app.use('/api/clientes', authMiddleware.authenticate, authMiddleware.validateTenant, clienteRoutes);
app.use('/api/agendamentos', authMiddleware.authenticate, authMiddleware.validateTenant, agendamentoRoutes);
app.use('/api/waitlist', authMiddleware.authenticate, authMiddleware.validateTenant, waitlistRoutes);
app.use('/api/logs', authMiddleware.authenticate, authMiddleware.validateTenant, logRoutes);

// WhatsApp webhook (no auth required)
app.use('/api/whatsapp', whatsappRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

// Global error handler
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Global error handler:', error);
  
  res.status(error.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message || 'Something went wrong'
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 WhatsApp Scheduling System Backend`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
  console.log(`📚 API docs: http://localhost:${PORT}/api-docs`);
});

export default app;
