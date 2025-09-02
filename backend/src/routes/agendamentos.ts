import { Router } from 'express';
import { AgendamentoService } from '../services/AgendamentoService';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();
const agendamentoService = new AgendamentoService();

// Validation schemas
const agendamentoSchema = Joi.object({
  cliente_id: Joi.string().uuid().required(),
  profissional_id: Joi.string().uuid().required(),
  servico_id: Joi.string().uuid().required(),
  start_iso: Joi.string().isoDate().required(),
  end_iso: Joi.string().isoDate().required(),
  status: Joi.string().valid('confirmado', 'cancelado', 'pendente').default('pendente')
});

const updateAgendamentoSchema = Joi.object({
  cliente_id: Joi.string().uuid(),
  profissional_id: Joi.string().uuid(),
  servico_id: Joi.string().uuid(),
  start_iso: Joi.string().isoDate(),
  end_iso: Joi.string().isoDate(),
  status: Joi.string().valid('confirmado', 'cancelado', 'pendente')
});

const availableSlotsSchema = Joi.object({
  service_id: Joi.string().uuid().required(),
  date_time_raw: Joi.string().required()
});

/**
 * @route GET /api/agendamentos
 * @desc Get all appointments with pagination
 * @access Private
 */
router.get('/', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { page = 1, limit = 10, sortBy = 'start_iso', sortOrder = 'asc' } = req.query;
    
    const result = await agendamentoService.getAppointments(
      req.user.tenantId,
      {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc'
      }
    );

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting appointments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get appointments'
    });
  }
});

/**
 * @route GET /api/agendamentos/:id
 * @desc Get appointment by ID
 * @access Private
 */
router.get('/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    const result = await agendamentoService.getAppointmentById(id, req.user.tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    console.error('Error getting appointment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get appointment'
    });
  }
});

/**
 * @route POST /api/agendamentos
 * @desc Create new appointment
 * @access Private
 */
router.post('/', 
  authMiddleware.validateBody(agendamentoSchema),
  authMiddleware.addTenantId,
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const result = await agendamentoService.createAppointment(req.body);

      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error creating appointment:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create appointment'
      });
    }
  }
);

/**
 * @route PUT /api/agendamentos/:id
 * @desc Update appointment
 * @access Private
 */
router.put('/:id',
  authMiddleware.validateBody(updateAgendamentoSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;
      const result = await agendamentoService.updateAppointment(id, req.body, req.user.tenantId);

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error updating appointment:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update appointment'
      });
    }
  }
);

/**
 * @route DELETE /api/agendamentos/:id
 * @desc Cancel appointment
 * @access Private
 */
router.delete('/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    const result = await agendamentoService.cancelAppointment(id, req.user.tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error cancelling appointment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel appointment'
    });
  }
});

/**
 * @route POST /api/agendamentos/available-slots
 * @desc Get available time slots for a service
 * @access Private
 */
router.post('/available-slots',
  authMiddleware.validateBody(availableSlotsSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { service_id, date_time_raw } = req.body;
      const slots = await agendamentoService.getAvailableSlots(
        service_id,
        date_time_raw,
        req.user.tenantId
      );

      res.json({
        success: true,
        data: slots
      });
    } catch (error) {
      console.error('Error getting available slots:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get available slots'
      });
    }
  }
);

/**
 * @route GET /api/agendamentos/today
 * @desc Get today's appointments
 * @access Private
 */
router.get('/today', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    // Mock data for development
    if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
      const today = new Date();
      const mockTodayAppointments = [
        {
          id: '1',
          cliente_id: '1',
          profissional_id: '1',
          servico_id: '1',
          start_iso: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 0).toISOString(),
          end_iso: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 10, 0).toISOString(),
          status: 'confirmado',
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          cliente: { nome: 'João Silva', telefone: '+5511999999999' },
          profissional: { nome: 'Dr. Carlos', especialidade: 'Clínico Geral' },
          servico: { nome: 'Consulta', preco: 150.00, duracao_minutes: 60 }
        },
        {
          id: '2',
          cliente_id: '2',
          profissional_id: '2',
          servico_id: '2',
          start_iso: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 0).toISOString(),
          end_iso: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 30).toISOString(),
          status: 'pendente',
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          cliente: { nome: 'Maria Santos', telefone: '+5511888888888' },
          profissional: { nome: 'Dr. Ana', especialidade: 'Cardiologia' },
          servico: { nome: 'Exame', preco: 200.00, duracao_minutes: 30 }
        }
      ];

      res.json({
        success: true,
        data: mockTodayAppointments
      });
      return;
    }

    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const result = await agendamentoService.getAppointments(
      req.user.tenantId,
      { page: 1, limit: 100 }
    );

    if (result.success && result.data) {
      const todayAppointments = result.data.data.filter(appointment => {
        const appointmentDate = new Date(appointment.start_iso);
        return appointmentDate >= startOfDay && appointmentDate < endOfDay;
      });

      res.json({
        success: true,
        data: todayAppointments
      });
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting today\'s appointments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get today\'s appointments'
    });
  }
});

/**
 * @route GET /api/agendamentos/upcoming
 * @desc Get upcoming appointments
 * @access Private
 */
router.get('/upcoming', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const now = new Date();
    const result = await agendamentoService.getAppointments(
      req.user.tenantId,
      { page: 1, limit: 100 }
    );

    if (result.success && result.data) {
      const upcomingAppointments = result.data.data.filter(appointment => {
        const appointmentDate = new Date(appointment.start_iso);
        return appointmentDate > now && appointment.status === 'confirmado';
      });

      // Sort by date
      upcomingAppointments.sort((a, b) => 
        new Date(a.start_iso).getTime() - new Date(b.start_iso).getTime()
      );

      res.json({
        success: true,
        data: upcomingAppointments
      });
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting upcoming appointments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get upcoming appointments'
    });
  }
});

/**
 * @route GET /api/agendamentos/calendar/:date
 * @desc Get appointments for a specific date
 * @access Private
 */
router.get('/calendar/:date', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { date } = req.params;
    const startOfDay = new Date(date);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const result = await agendamentoService.getAppointments(
      req.user.tenantId,
      { page: 1, limit: 100 }
    );

    if (result.success && result.data) {
      const dateAppointments = result.data.data.filter(appointment => {
        const appointmentDate = new Date(appointment.start_iso);
        return appointmentDate >= startOfDay && appointmentDate < endOfDay;
      });

      res.json({
        success: true,
        data: dateAppointments
      });
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting calendar appointments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get calendar appointments'
    });
  }
});

export default router;
