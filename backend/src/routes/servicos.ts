import { Router } from 'express';
import { supabase } from '../config/supabase';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();

// Validation schemas
const servicoSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  preco: Joi.number().positive().required(),
  duracao_minutes: Joi.number().integer().min(15).max(480).required(), // 15 min to 8 hours
  combos: Joi.array().items(Joi.object({
    nome: Joi.string().min(2).max(100).required(),
    servicos: Joi.array().items(Joi.string().uuid()).min(1).required(),
    desconto_percentual: Joi.number().min(0).max(100).required()
  })).optional()
});

const updateServicoSchema = Joi.object({
  nome: Joi.string().min(2).max(100),
  preco: Joi.number().positive(),
  duracao_minutes: Joi.number().integer().min(15).max(480),
  combos: Joi.array().items(Joi.object({
    nome: Joi.string().min(2).max(100).required(),
    servicos: Joi.array().items(Joi.string().uuid()).min(1).required(),
    desconto_percentual: Joi.number().min(0).max(100).required()
  }))
});

/**
 * @route GET /api/servicos
 * @desc Get all services for the authenticated user's tenant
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

    // Mock data for development
    if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
      const mockServicos = [
        {
          id: '1',
          nome: 'Corte de Cabelo',
          preco: 50.00,
          duracao_minutes: 60,
          empresa_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          nome: 'Barba',
          preco: 30.00,
          duracao_minutes: 30,
          empresa_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '3',
          nome: 'Corte + Barba',
          preco: 70.00,
          duracao_minutes: 90,
          empresa_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      res.json({ success: true, data: mockServicos });
      return;
    }

    const { data: servicos, error } = await supabase
      .from('servicos')
      .select('*')
      .eq('empresa_id', req.user.tenantId)
      .order('nome', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: servicos || []
    });
  } catch (error) {
    console.error('Error getting servicos:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get servicos'
    });
  }
});

/**
 * @route GET /api/servicos/:id
 * @desc Get service by ID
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

    const { data: servico, error } = await supabase
      .from('servicos')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (error || !servico) {
      return res.status(404).json({
        success: false,
        error: 'Serviço not found'
      });
    }

    res.json({
      success: true,
      data: servico
    });
  } catch (error) {
    console.error('Error getting serviço:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get serviço'
    });
  }
});

/**
 * @route POST /api/servicos
 * @desc Create new service
 * @access Private
 */
router.post('/', 
  authMiddleware.validateBody(servicoSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const servicoData = {
        ...req.body,
        empresa_id: req.user.tenantId,
        created_at: new Date().toISOString()
      };

      const { data: servico, error } = await supabase
        .from('servicos')
        .insert(servicoData)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.status(201).json({
        success: true,
        data: servico,
        message: 'Serviço created successfully'
      });
    } catch (error) {
      console.error('Error creating serviço:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create serviço'
      });
    }
  }
);

/**
 * @route PUT /api/servicos/:id
 * @desc Update service
 * @access Private
 */
router.put('/:id',
  authMiddleware.validateBody(updateServicoSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;

      // Check if serviço exists and belongs to tenant
      const { data: existingServico } = await supabase
        .from('servicos')
        .select('*')
        .eq('id', id)
        .eq('empresa_id', req.user.tenantId)
        .single();

      if (!existingServico) {
        return res.status(404).json({
          success: false,
          error: 'Serviço not found'
        });
      }

      const { data: servico, error } = await supabase
        .from('servicos')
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
        data: servico,
        message: 'Serviço updated successfully'
      });
    } catch (error) {
      console.error('Error updating serviço:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update serviço'
      });
    }
  }
);

/**
 * @route DELETE /api/servicos/:id
 * @desc Delete service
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

    // Check if serviço exists and belongs to tenant
    const { data: existingServico } = await supabase
      .from('servicos')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (!existingServico) {
      return res.status(404).json({
        success: false,
        error: 'Serviço not found'
      });
    }

    // Check if there are related appointments
    const { data: relatedAppointments } = await supabase
      .from('agendamentos')
      .select('id')
      .eq('servico_id', id)
      .limit(1);

    if (relatedAppointments && relatedAppointments.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete serviço with existing appointments'
      });
    }

    // Check if there are related waitlist entries
    const { data: relatedWaitlist } = await supabase
      .from('waitlist')
      .select('id')
      .eq('servico_id', id)
      .limit(1);

    if (relatedWaitlist && relatedWaitlist.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete serviço with existing waitlist entries'
      });
    }

    const { error } = await supabase
      .from('servicos')
      .delete()
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId);

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      message: 'Serviço deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting serviço:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete serviço'
    });
  }
});

/**
 * @route GET /api/servicos/:id/stats
 * @desc Get service statistics
 * @access Private
 */
router.get('/:id/stats', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;

    // Check if serviço belongs to tenant
    const { data: servico } = await supabase
      .from('servicos')
      .select('*')
      .eq('id', id)
      .eq('empresa_id', req.user.tenantId)
      .single();

    if (!servico) {
      return res.status(404).json({
        success: false,
        error: 'Serviço not found'
      });
    }

    // Get statistics
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    // Today's appointments for this service
    const { count: todayAppointments } = await supabase
      .from('agendamentos')
      .select('*', { count: 'exact', head: true })
      .eq('servico_id', id)
      .eq('tenant_id', req.user.tenantId)
      .eq('status', 'confirmado')
      .gte('start_iso', startOfDay.toISOString())
      .lt('start_iso', endOfDay.toISOString());

    // Total appointments this month for this service
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const { count: monthAppointments } = await supabase
      .from('agendamentos')
      .select('*', { count: 'exact', head: true })
      .eq('servico_id', id)
      .eq('tenant_id', req.user.tenantId)
      .eq('status', 'confirmado')
      .gte('start_iso', startOfMonth.toISOString());

    // Total revenue this month for this service
    const { data: monthRevenue } = await supabase
      .from('agendamentos')
      .select(`
        servico:servicos(preco)
      `)
      .eq('servico_id', id)
      .eq('tenant_id', req.user.tenantId)
      .eq('status', 'confirmado')
      .gte('start_iso', startOfMonth.toISOString());

    const totalRevenue = monthRevenue?.reduce((sum, appointment) => {
      return sum + (appointment.servico?.preco || 0);
    }, 0) || 0;

    // Waitlist count for this service
    const { count: waitlistCount } = await supabase
      .from('waitlist')
      .select('*', { count: 'exact', head: true })
      .eq('servico_id', id)
      .eq('tenant_id', req.user.tenantId)
      .eq('status', 'pendente');

    res.json({
      success: true,
      data: {
        servico,
        todayAppointments: todayAppointments || 0,
        monthAppointments: monthAppointments || 0,
        monthRevenue: totalRevenue,
        waitlistCount: waitlistCount || 0,
        date: today.toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting serviço stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get serviço statistics'
    });
  }
});

/**
 * @route GET /api/servicos/pricing
 * @desc Get all services with pricing for public display
 * @access Public (no auth required)
 */
router.get('/pricing', async (req, res) => {
  try {
    const { tenant_id } = req.query;

    if (!tenant_id) {
      return res.status(400).json({
        success: false,
        error: 'Tenant ID is required'
      });
    }

    const { data: servicos, error } = await supabase
      .from('servicos')
      .select('id, nome, preco, duracao_minutes, combos')
      .eq('empresa_id', tenant_id)
      .order('nome', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: servicos || []
    });
  } catch (error) {
    console.error('Error getting pricing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get pricing'
    });
  }
});

export default router;
