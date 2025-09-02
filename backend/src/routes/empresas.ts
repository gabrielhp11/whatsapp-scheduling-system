import { Router } from 'express';
import { supabase } from '../config/supabase';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();

// Validation schemas
const empresaSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  whatsapp_number: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
  timezone: Joi.string().default('America/Sao_Paulo'),
  mensagem_inicial: Joi.string().max(500).default('Olá! Como posso ajudá-lo hoje?')
});

const updateEmpresaSchema = Joi.object({
  nome: Joi.string().min(2).max(100),
  whatsapp_number: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/),
  timezone: Joi.string(),
  mensagem_inicial: Joi.string().max(500)
});

/**
 * @route GET /api/empresas
 * @desc Get all empresas for the authenticated user's tenant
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
      const mockEmpresas = [
        {
          id: 'empresa-1',
          nome: 'Clínica Saúde Total',
          whatsapp_number: '+5511999999999',
          timezone: 'America/Sao_Paulo',
          mensagem_inicial: 'Olá! Como posso ajudá-lo hoje?',
          auto_confirm: true,
          reminder_hours: 24,
          max_booking_days: 30,
          allow_same_day: true,
          cancellation_policy: 'Cancelamentos devem ser feitos com 24h de antecedência',
          created_at: new Date().toISOString(),
          business_hours: {
            monday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            tuesday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            wednesday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            thursday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            friday: { is_open: true, shifts: [{ start: '08:00', end: '18:00' }] },
            saturday: { is_open: true, shifts: [{ start: '08:00', end: '12:00' }] },
            sunday: { is_open: false, shifts: [] }
          }
        },
        {
          id: 'empresa-2',
          nome: 'Studio Fitness',
          whatsapp_number: '+5511888888888',
          timezone: 'America/Sao_Paulo',
          mensagem_inicial: 'Bem-vindo ao Studio Fitness! Vamos agendar seu treino?',
          auto_confirm: false,
          reminder_hours: 12,
          max_booking_days: 14,
          allow_same_day: false,
          cancellation_policy: 'Cancelamentos devem ser feitos com 12h de antecedência',
          created_at: new Date().toISOString(),
          business_hours: {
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
        data: mockEmpresas
      });
      return;
    }

    const { data: empresas, error } = await supabase
      .from('empresas')
      .select('*')
      .eq('id', req.user.tenantId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: empresas || []
    });
  } catch (error) {
    console.error('Error getting empresas:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get empresas'
    });
  }
});

/**
 * @route GET /api/empresas/:id
 * @desc Get empresa by ID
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

    const { data: empresa, error } = await supabase
      .from('empresas')
      .select('*')
      .eq('id', id)
      .eq('id', req.user.tenantId)
      .single();

    if (error || !empresa) {
      return res.status(404).json({
        success: false,
        error: 'Empresa not found'
      });
    }

    res.json({
      success: true,
      data: empresa
    });
  } catch (error) {
    console.error('Error getting empresa:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get empresa'
    });
  }
});

/**
 * @route POST /api/empresas
 * @desc Create new empresa
 * @access Private (Admin)
 */
router.post('/', 
  authMiddleware.requireAdmin,
  authMiddleware.validateBody(empresaSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const empresaData = {
        ...req.body,
        id: req.user.tenantId, // Use tenant ID as empresa ID
        created_at: new Date().toISOString()
      };

      // Check if empresa already exists for this tenant
      const { data: existingEmpresa } = await supabase
        .from('empresas')
        .select('id')
        .eq('id', req.user.tenantId)
        .single();

      if (existingEmpresa) {
        return res.status(400).json({
          success: false,
          error: 'Empresa already exists for this tenant'
        });
      }

      const { data: empresa, error } = await supabase
        .from('empresas')
        .insert(empresaData)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.status(201).json({
        success: true,
        data: empresa,
        message: 'Empresa created successfully'
      });
    } catch (error) {
      console.error('Error creating empresa:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create empresa'
      });
    }
  }
);

/**
 * @route PUT /api/empresas/:id
 * @desc Update empresa
 * @access Private (Admin)
 */
router.put('/:id',
  authMiddleware.requireAdmin,
  authMiddleware.validateBody(updateEmpresaSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;

      // Check if empresa exists and belongs to tenant
      const { data: existingEmpresa } = await supabase
        .from('empresas')
        .select('*')
        .eq('id', id)
        .eq('id', req.user.tenantId)
        .single();

      if (!existingEmpresa) {
        return res.status(404).json({
          success: false,
          error: 'Empresa not found'
        });
      }

      const { data: empresa, error } = await supabase
        .from('empresas')
        .update(req.body)
        .eq('id', id)
        .eq('id', req.user.tenantId)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        data: empresa,
        message: 'Empresa updated successfully'
      });
    } catch (error) {
      console.error('Error updating empresa:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update empresa'
      });
    }
  }
);

/**
 * @route DELETE /api/empresas/:id
 * @desc Delete empresa
 * @access Private (Admin)
 */
router.delete('/:id',
  authMiddleware.requireAdmin,
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;

      // Check if empresa exists and belongs to tenant
      const { data: existingEmpresa } = await supabase
        .from('empresas')
        .select('*')
        .eq('id', id)
        .eq('id', req.user.tenantId)
        .single();

      if (!existingEmpresa) {
        return res.status(404).json({
          success: false,
          error: 'Empresa not found'
        });
      }

      // Check if there are related records
      const { data: relatedRecords } = await supabase
        .from('agendamentos')
        .select('id')
        .eq('tenant_id', id)
        .limit(1);

      if (relatedRecords && relatedRecords.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Cannot delete empresa with existing appointments'
        });
      }

      const { error } = await supabase
        .from('empresas')
        .delete()
        .eq('id', id)
        .eq('id', req.user.tenantId);

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        message: 'Empresa deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting empresa:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete empresa'
      });
    }
  }
);

/**
 * @route GET /api/empresas/:id/stats
 * @desc Get empresa statistics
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

    // Check if empresa belongs to tenant
    const { data: empresa } = await supabase
      .from('empresas')
      .select('id')
      .eq('id', id)
      .eq('id', req.user.tenantId)
      .single();

    if (!empresa) {
      return res.status(404).json({
        success: false,
        error: 'Empresa not found'
      });
    }

    // Get statistics
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    // Today's appointments
    const { count: todayAppointments } = await supabase
      .from('agendamentos')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', id)
      .eq('status', 'confirmado')
      .gte('start_iso', startOfDay.toISOString())
      .lt('start_iso', endOfDay.toISOString());

    // Total appointments this month
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const { count: monthAppointments } = await supabase
      .from('agendamentos')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', id)
      .eq('status', 'confirmado')
      .gte('start_iso', startOfMonth.toISOString());

    // Total professionals
    const { count: totalProfessionals } = await supabase
      .from('profissionais')
      .select('*', { count: 'exact', head: true })
      .eq('empresa_id', id);

    // Total services
    const { count: totalServices } = await supabase
      .from('servicos')
      .select('*', { count: 'exact', head: true })
      .eq('empresa_id', id);

    // Waitlist count
    const { count: waitlistCount } = await supabase
      .from('waitlist')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', id)
      .eq('status', 'pendente');

    res.json({
      success: true,
      data: {
        todayAppointments: todayAppointments || 0,
        monthAppointments: monthAppointments || 0,
        totalProfessionals: totalProfessionals || 0,
        totalServices: totalServices || 0,
        waitlistCount: waitlistCount || 0,
        date: today.toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting empresa stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get empresa statistics'
    });
  }
});

export default router;
