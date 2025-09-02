import { Router } from 'express';
import { supabase } from '../config/supabase';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();

// Validation schemas
const clienteSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  telefone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
  consent: Joi.boolean().default(true)
});

const updateClienteSchema = Joi.object({
  nome: Joi.string().min(2).max(100),
  telefone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/),
  consent: Joi.boolean()
});

/**
 * @route GET /api/clientes
 * @desc Get all clients for the authenticated user's tenant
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
      const mockClientes = [
        {
          id: '1',
          nome: 'João Silva',
          telefone: '+5511999999999',
          consent: true,
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          nome: 'Maria Santos',
          telefone: '+5511888888888',
          consent: true,
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '3',
          nome: 'Pedro Oliveira',
          telefone: '+5511777777777',
          consent: false,
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      res.json({
        success: true,
        data: {
          clientes: mockClientes,
          pagination: {
            page: 1,
            limit: 10,
            total: mockClientes.length,
            totalPages: 1
          }
        }
      });
      return;
    }

    const { page = 1, limit = 10, search } = req.query;
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    let query = supabase
      .from('clientes')
      .select('*', { count: 'exact' })
      .eq('tenant_id', req.user.tenantId);

    // Add search filter if provided
    if (search) {
      query = query.or(`nome.ilike.%${search}%,telefone.ilike.%${search}%`);
    }

    const { data: clientes, error, count } = await query
      .order('nome', { ascending: true })
      .range(offset, offset + parseInt(limit as string) - 1);

    if (error) {
      throw error;
    }

    const totalPages = Math.ceil((count || 0) / parseInt(limit as string));

    res.json({
      success: true,
      data: {
        clientes: clientes || [],
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total: count || 0,
          totalPages
        }
      }
    });
  } catch (error) {
    console.error('Error getting clientes:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get clientes'
    });
  }
});

/**
 * @route GET /api/clientes/:id
 * @desc Get client by ID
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

    const { data: cliente, error } = await supabase
      .from('clientes')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', req.user.tenantId)
      .single();

    if (error || !cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente not found'
      });
    }

    res.json({
      success: true,
      data: cliente
    });
  } catch (error) {
    console.error('Error getting cliente:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get cliente'
    });
  }
});

/**
 * @route POST /api/clientes
 * @desc Create new client
 * @access Private
 */
router.post('/', 
  authMiddleware.validateBody(clienteSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const clienteData = {
        ...req.body,
        tenant_id: req.user.tenantId,
        created_at: new Date().toISOString()
      };

      // Check if client with same phone already exists
      const { data: existingCliente } = await supabase
        .from('clientes')
        .select('id')
        .eq('telefone', req.body.telefone)
        .eq('tenant_id', req.user.tenantId)
        .single();

      if (existingCliente) {
        return res.status(400).json({
          success: false,
          error: 'Client with this phone number already exists'
        });
      }

      const { data: cliente, error } = await supabase
        .from('clientes')
        .insert(clienteData)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.status(201).json({
        success: true,
        data: cliente,
        message: 'Cliente created successfully'
      });
    } catch (error) {
      console.error('Error creating cliente:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create cliente'
      });
    }
  }
);

/**
 * @route PUT /api/clientes/:id
 * @desc Update client
 * @access Private
 */
router.put('/:id',
  authMiddleware.validateBody(updateClienteSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;

      // Check if cliente exists and belongs to tenant
      const { data: existingCliente } = await supabase
        .from('clientes')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', req.user.tenantId)
        .single();

      if (!existingCliente) {
        return res.status(404).json({
          success: false,
          error: 'Cliente not found'
        });
      }

      // If updating phone, check for duplicates
      if (req.body.telefone && req.body.telefone !== existingCliente.telefone) {
        const { data: duplicateCliente } = await supabase
          .from('clientes')
          .select('id')
          .eq('telefone', req.body.telefone)
          .eq('tenant_id', req.user.tenantId)
          .neq('id', id)
          .single();

        if (duplicateCliente) {
          return res.status(400).json({
            success: false,
            error: 'Another client with this phone number already exists'
          });
        }
      }

      const { data: cliente, error } = await supabase
        .from('clientes')
        .update(req.body)
        .eq('id', id)
        .eq('tenant_id', req.user.tenantId)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        data: cliente,
        message: 'Cliente updated successfully'
      });
    } catch (error) {
      console.error('Error updating cliente:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update cliente'
      });
    }
  }
);

/**
 * @route DELETE /api/clientes/:id
 * @desc Delete client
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

    // Check if cliente exists and belongs to tenant
    const { data: existingCliente } = await supabase
      .from('clientes')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', req.user.tenantId)
      .single();

    if (!existingCliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente not found'
      });
    }

    // Check if there are related appointments
    const { data: relatedAppointments } = await supabase
      .from('agendamentos')
      .select('id')
      .eq('cliente_id', id)
      .limit(1);

    if (relatedAppointments && relatedAppointments.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete cliente with existing appointments'
      });
    }

    const { error } = await supabase
      .from('clientes')
      .delete()
      .eq('id', id)
      .eq('tenant_id', req.user.tenantId);

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      message: 'Cliente deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting cliente:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete cliente'
    });
  }
});

/**
 * @route GET /api/clientes/:id/appointments
 * @desc Get client's appointment history
 * @access Private
 */
router.get('/:id/appointments', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    // Check if cliente exists and belongs to tenant
    const { data: cliente } = await supabase
      .from('clientes')
      .select('id')
      .eq('id', id)
      .eq('tenant_id', req.user.tenantId)
      .single();

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente not found'
      });
    }

    // Get total count
    const { count } = await supabase
      .from('agendamentos')
      .select('*', { count: 'exact', head: true })
      .eq('cliente_id', id)
      .eq('tenant_id', req.user.tenantId);

    // Get appointments
    const { data: appointments, error } = await supabase
      .from('agendamentos')
      .select(`
        *,
        profissional:profissionais(nome, especialidade),
        servico:servicos(nome, preco, duracao_minutes)
      `)
      .eq('cliente_id', id)
      .eq('tenant_id', req.user.tenantId)
      .order('start_iso', { ascending: false })
      .range(offset, offset + parseInt(limit as string) - 1);

    if (error) {
      throw error;
    }

    const totalPages = Math.ceil((count || 0) / parseInt(limit as string));

    res.json({
      success: true,
      data: {
        appointments: appointments || [],
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total: count || 0,
          totalPages
        }
      }
    });
  } catch (error) {
    console.error('Error getting client appointments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get client appointments'
    });
  }
});

/**
 * @route GET /api/clientes/search/:phone
 * @desc Search client by phone number
 * @access Private
 */
router.get('/search/:phone', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { phone } = req.params;

    const { data: cliente, error } = await supabase
      .from('clientes')
      .select('*')
      .eq('telefone', phone)
      .eq('tenant_id', req.user.tenantId)
      .single();

    if (error || !cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente not found'
      });
    }

    res.json({
      success: true,
      data: cliente
    });
  } catch (error) {
    console.error('Error searching cliente:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search cliente'
    });
  }
});

/**
 * @route GET /api/clientes/stats
 * @desc Get client statistics
 * @access Private
 */
router.get('/stats', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    // Get total clients
    const { count: totalClients } = await supabase
      .from('clientes')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', req.user.tenantId);

    // Get clients with consent
    const { count: consentClients } = await supabase
      .from('clientes')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', req.user.tenantId)
      .eq('consent', true);

    // Get new clients this month
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const { count: newClientsThisMonth } = await supabase
      .from('clientes')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', req.user.tenantId)
      .gte('created_at', startOfMonth.toISOString());

    // Get clients with appointments
    const { count: clientsWithAppointments } = await supabase
      .from('agendamentos')
      .select('cliente_id', { count: 'exact', head: true })
      .eq('tenant_id', req.user.tenantId)
      .not('cliente_id', 'is', null);

    res.json({
      success: true,
      data: {
        totalClients: totalClients || 0,
        consentClients: consentClients || 0,
        newClientsThisMonth: newClientsThisMonth || 0,
        clientsWithAppointments: clientsWithAppointments || 0,
        date: today.toISOString()
      }
    });
  } catch (error) {
    console.error('Error getting client stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get client statistics'
    });
  }
});

export default router;
