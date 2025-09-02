import { Router } from 'express';
import { supabase } from '../config/supabase';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();

// Validation schemas
const profissionalSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  especialidade: Joi.string().min(2).max(100).required(),
  calendar_id: Joi.string().optional(),
  working_hours: Joi.object({
    monday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    tuesday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    wednesday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    thursday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    friday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    saturday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    sunday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional()
  }).required()
});

const updateProfissionalSchema = Joi.object({
  nome: Joi.string().min(2).max(100),
  especialidade: Joi.string().min(2).max(100),
  calendar_id: Joi.string(),
  working_hours: Joi.object({
    monday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    tuesday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    wednesday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    thursday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    friday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    saturday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional(),
    sunday: Joi.array().items(Joi.object({
      start: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
      end: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    })).optional()
  })
});

/**
 * @route GET /api/profissionais
 * @desc Get all professionals for the authenticated user's tenant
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

    // Para desenvolvimento, retornar dados mock
    if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
      const mockProfissionais = [
        {
          id: 'prof-1',
          nome: 'Dr. João Silva',
          especialidade: 'Cardiologia',
          empresa_id: 'empresa-1',
          calendar_id: 'cal-1',
          created_at: new Date().toISOString(),
          working_hours: {
            monday: { is_open: true, shifts: [{ start: '08:00', end: '17:00' }] },
            tuesday: { is_open: true, shifts: [{ start: '08:00', end: '17:00' }] },
            wednesday: { is_open: true, shifts: [{ start: '08:00', end: '17:00' }] },
            thursday: { is_open: true, shifts: [{ start: '08:00', end: '17:00' }] },
            friday: { is_open: true, shifts: [{ start: '08:00', end: '17:00' }] },
            saturday: { is_open: false, shifts: [] },
            sunday: { is_open: false, shifts: [] }
          }
        },
        {
          id: 'prof-2',
          nome: 'Dra. Maria Santos',
          especialidade: 'Dermatologia',
          empresa_id: 'empresa-1',
          calendar_id: 'cal-2',
          created_at: new Date().toISOString(),
          working_hours: {
            monday: { is_open: true, shifts: [{ start: '09:00', end: '18:00' }] },
            tuesday: { is_open: true, shifts: [{ start: '09:00', end: '18:00' }] },
            wednesday: { is_open: true, shifts: [{ start: '09:00', end: '18:00' }] },
            thursday: { is_open: true, shifts: [{ start: '09:00', end: '18:00' }] },
            friday: { is_open: true, shifts: [{ start: '09:00', end: '18:00' }] },
            saturday: { is_open: true, shifts: [{ start: '09:00', end: '13:00' }] },
            sunday: { is_open: false, shifts: [] }
          }
        },
        {
          id: 'prof-3',
          nome: 'Carlos Personal',
          especialidade: 'Personal Trainer',
          empresa_id: 'empresa-2',
          calendar_id: 'cal-3',
          created_at: new Date().toISOString(),
          working_hours: {
            monday: { is_open: true, shifts: [{ start: '06:00', end: '22:00' }] },
            tuesday: { is_open: true, shifts: [{ start: '06:00', end: '22:00' }] },
            wednesday: { is_open: true, shifts: [{ start: '06:00', end: '22:00' }] },
            thursday: { is_open: true, shifts: [{ start: '06:00', end: '22:00' }] },
            friday: { is_open: true, shifts: [{ start: '06:00', end: '22:00' }] },
            saturday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            sunday: { is_open: true, shifts: [{ start: '08:00', end: '16:00' }] }
          }
        }
      ];

      res.json({
        success: true,
        data: mockProfissionais
      });
      return;
    }

    const { data: profissionais, error } = await supabase
      .from('profissionais')
      .select('*')
      .eq('empresa_id', req.user.tenantId)
      .order('nome', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: profissionais || []
    });
  } catch (error) {
    console.error('Error getting profissionais:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get profissionais'
    });
  }
});

/**
 * @route GET /api/profissionais/:id
 * @desc Get professional by ID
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

    const { data: profissional, error } = await supabase
      .from('profissionais')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (error || !profissional) {
      return res.status(404).json({
        success: false,
        error: 'Profissional not found'
      });
    }

    res.json({
      success: true,
      data: profissional
    });
  } catch (error) {
    console.error('Error getting profissional:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get profissional'
    });
  }
});

/**
 * @route POST /api/profissionais
 * @desc Create new professional
 * @access Private
 */
router.post('/', 
  authMiddleware.validateBody(profissionalSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const profissionalData = {
        ...req.body,
        empresa_id: req.user.tenantId,
        created_at: new Date().toISOString()
      };

      const { data: profissional, error } = await supabase
        .from('profissionais')
        .insert(profissionalData)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.status(201).json({
        success: true,
        data: profissional,
        message: 'Profissional created successfully'
      });
    } catch (error) {
      console.error('Error creating profissional:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create profissional'
      });
    }
  }
);

/**
 * @route PUT /api/profissionais/:id
 * @desc Update professional
 * @access Private
 */
router.put('/:id',
  authMiddleware.validateBody(updateProfissionalSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;

      // Check if profissional exists and belongs to tenant
      const { data: existingProfissional } = await supabase
        .from('profissionais')
        .select('*')
        .eq('id', id)
        .eq('empresa_id', req.user.tenantId)
        .single();

      if (!existingProfissional) {
        return res.status(404).json({
          success: false,
          error: 'Profissional not found'
        });
      }

      const { data: profissional, error } = await supabase
        .from('profissionais')
        .update(req.body)
        .eq('id', id)
        .eq('empresa_id', req.user.tenantId)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        data: profissional,
        message: 'Profissional updated successfully'
      });
    } catch (error) {
      console.error('Error updating profissional:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update profissional'
      });
    }
  }
);

/**
 * @route DELETE /api/profissionais/:id
 * @desc Delete professional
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

    // Check if profissional exists and belongs to tenant
    const { data: existingProfissional } = await supabase
      .from('profissionais')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (!existingProfissional) {
      return res.status(404).json({
        success: false,
        error: 'Profissional not found'
      });
    }

    // Check if there are related appointments
    const { data: relatedAppointments } = await supabase
      .from('agendamentos')
      .select('id')
      .eq('profissional_id', id)
      .limit(1);

    if (relatedAppointments && relatedAppointments.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete profissional with existing appointments'
      });
    }

    const { error } = await supabase
      .from('profissionais')
      .delete()
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId);

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      message: 'Profissional deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting profissional:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete profissional'
    });
  }
});

/**
 * @route POST /api/profissionais/:id/google-calendar
 * @desc Link professional to Google Calendar
 * @access Private
 */
router.post('/:id/google-calendar', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    const { calendar_id } = req.body;

    if (!calendar_id) {
      return res.status(400).json({
        success: false,
        error: 'Calendar ID is required'
      });
    }

    // Check if profissional exists and belongs to tenant
    const { data: existingProfissional } = await supabase
      .from('profissionais')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (!existingProfissional) {
      return res.status(404).json({
        success: false,
        error: 'Profissional not found'
      });
    }

    // Update calendar_id
    const { data: profissional, error } = await supabase
      .from('profissionais')
      .update({ calendar_id })
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: profissional,
      message: 'Google Calendar linked successfully'
    });
  } catch (error) {
    console.error('Error linking Google Calendar:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to link Google Calendar'
    });
  }
});

/**
 * @route GET /api/profissionais/:id/schedule
 * @desc Get professional's schedule for a date range
 * @access Private
 */
router.get('/:id/schedule', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        error: 'Start date and end date are required'
      });
    }

    // Check if profissional exists and belongs to tenant
    const { data: profissional } = await supabase
      .from('profissionais')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (!profissional) {
      return res.status(404).json({
        success: false,
        error: 'Profissional not found'
      });
    }

    // Get appointments for the date range
    const { data: appointments, error } = await supabase
      .from('agendamentos')
      .select(`
        *,
        cliente:clientes(nome, telefone),
        servico:servicos(nome, preco, duracao_minutes)
      `)
      .eq('profissional_id', id)
      .eq('tenant_id', req.user.tenantId)
      .eq('status', 'confirmado')
      .gte('start_iso', start_date)
      .lte('end_iso', end_date)
      .order('start_iso', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: {
        profissional,
        appointments: appointments || [],
        working_hours: profissional.working_hours
      }
    });
  } catch (error) {
    console.error('Error getting professional schedule:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get professional schedule'
    });
  }
});

export default router;
