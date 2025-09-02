import { Router } from 'express';
import { WaitlistService } from '../services/WaitlistService';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();
const waitlistService = new WaitlistService();

// Validation schemas
const waitlistSchema = Joi.object({
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
  servico_id: Joi.string().uuid().required(),
  preferred_window: Joi.object({
    start_date: Joi.string().isoDate().required(),
    end_date: Joi.string().isoDate().required(),
    preferred_times: Joi.array().items(Joi.string()).optional()
  }).required()
});

const updateWaitlistSchema = Joi.object({
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/),
  servico_id: Joi.string().uuid(),
  preferred_window: Joi.object({
    start_date: Joi.string().isoDate(),
    end_date: Joi.string().isoDate(),
    preferred_times: Joi.array().items(Joi.string())
  }),
  status: Joi.string().valid('pendente', 'notificado')
});

/**
 * @route GET /api/waitlist
 * @desc Get all waitlist entries with pagination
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
      const mockWaitlist = [
        {
          id: '1',
          phone: '+5511999999999',
          servico_id: '1',
          preferred_window: {
            start_date: '2024-01-15',
            end_date: '2024-01-20',
            preferred_times: ['09:00', '14:00']
          },
          status: 'pendente',
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          phone: '+5511888888888',
          servico_id: '2',
          preferred_window: {
            start_date: '2024-01-16',
            end_date: '2024-01-18',
            preferred_times: ['10:00', '15:00']
          },
          status: 'notificado',
          tenant_id: req.user.tenantId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      res.json({
        success: true,
        data: {
          waitlist: mockWaitlist,
          pagination: {
            page: 1,
            limit: 10,
            total: mockWaitlist.length,
            totalPages: 1
          }
        }
      });
      return;
    }

    const { page = 1, limit = 10, status } = req.query;
    
    let params: any = {
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    };

    // Add status filter if provided
    if (status) {
      params.status = status;
    }

    const result = await waitlistService.getWaitlist(req.user.tenantId, params);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting waitlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get waitlist'
    });
  }
});

/**
 * @route GET /api/waitlist/:id
 * @desc Get waitlist entry by ID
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
    const result = await waitlistService.getWaitlist(req.user.tenantId, { page: 1, limit: 1000 });

    if (result.success && result.data) {
      const entry = result.data.data.find(item => item.id === id);
      
      if (entry) {
        res.json({
          success: true,
          data: entry
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Waitlist entry not found'
        });
      }
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting waitlist entry:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get waitlist entry'
    });
  }
});

/**
 * @route POST /api/waitlist
 * @desc Add client to waitlist
 * @access Private
 */
router.post('/', 
  authMiddleware.validateBody(waitlistSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const waitlistData = {
        ...req.body,
        tenant_id: req.user.tenantId
      };

      const result = await waitlistService.addToWaitlist(waitlistData);

      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error adding to waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to add to waitlist'
      });
    }
  }
);

/**
 * @route PUT /api/waitlist/:id
 * @desc Update waitlist entry
 * @access Private
 */
router.put('/:id',
  authMiddleware.validateBody(updateWaitlistSchema),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { id } = req.params;
      const result = await waitlistService.updateWaitlist(id, req.body, req.user.tenantId);

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error updating waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update waitlist'
      });
    }
  }
);

/**
 * @route DELETE /api/waitlist/:id
 * @desc Remove client from waitlist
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
    const result = await waitlistService.removeFromWaitlist(id, req.user.tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error removing from waitlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove from waitlist'
    });
  }
});

/**
 * @route POST /api/waitlist/:id/notify
 * @desc Manually notify waitlist entry
 * @access Private
 */
router.post('/:id/notify', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { id } = req.params;
    
    // Get waitlist entry to get service_id
    const waitlistResult = await waitlistService.getWaitlist(req.user.tenantId, { page: 1, limit: 1000 });
    
    if (!waitlistResult.success || !waitlistResult.data) {
      return res.status(400).json(waitlistResult);
    }

    const entry = waitlistResult.data.data.find(item => item.id === id);
    if (!entry) {
      return res.status(404).json({
        success: false,
        error: 'Waitlist entry not found'
      });
    }

    // Notify waitlist
    const result = await waitlistService.notifyWaitlist(
      entry.servico_id,
      new Date().toISOString(), // Use current time as available time
      req.user.tenantId
    );

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error notifying waitlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to notify waitlist'
    });
  }
});

/**
 * @route GET /api/waitlist/stats
 * @desc Get waitlist statistics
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

    const result = await waitlistService.getWaitlistStats(req.user.tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting waitlist stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get waitlist statistics'
    });
  }
});

/**
 * @route POST /api/waitlist/cleanup
 * @desc Clean up old waitlist entries
 * @access Private (Admin)
 */
router.post('/cleanup',
  authMiddleware.requireAdmin,
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { days_old = 30 } = req.body;
      const result = await waitlistService.cleanupOldEntries(req.user.tenantId, days_old);

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error cleaning up waitlist:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to cleanup waitlist'
      });
    }
  }
);

/**
 * @route GET /api/waitlist/export
 * @desc Export waitlist to CSV
 * @access Private
 */
router.get('/export', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const result = await waitlistService.exportWaitlist(req.user.tenantId);

    if (result.success) {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="waitlist.csv"');
      res.send(result.data);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error exporting waitlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export waitlist'
    });
  }
});

/**
 * @route GET /api/waitlist/service/:serviceId
 * @desc Get waitlist entries for a specific service
 * @access Private
 */
router.get('/service/:serviceId', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { serviceId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    
    const result = await waitlistService.getWaitlist(req.user.tenantId, {
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    });

    if (result.success && result.data) {
      // Filter by service
      const filteredData = {
        ...result.data,
        data: result.data.data.filter(entry => entry.servico_id === serviceId)
      };

      res.json({
        success: true,
        data: filteredData
      });
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Error getting service waitlist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get service waitlist'
    });
  }
});

export default router;
