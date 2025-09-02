import { Router } from 'express';
import { AuthService } from '../services/AuthService';
import { authMiddleware } from '../middleware/auth';
import Joi from 'joi';

const router = Router();
const authService = new AuthService();

// Validation schemas
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required()
});

const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  tenantId: Joi.string().uuid().required(),
  role: Joi.string().valid('admin', 'staff').default('staff')
});

const updateRoleSchema = Joi.object({
  role: Joi.string().valid('admin', 'staff').required()
});

/**
 * @route POST /api/auth/login
 * @desc Login user
 * @access Public
 */
router.post('/login', authMiddleware.validateBody(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Para desenvolvimento, aceitar qualquer email/senha
    if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
      const mockUser = {
        id: 'dev-user-123',
        email: email,
        name: 'Usuário Desenvolvimento',
        role: 'admin',
        tenant_id: 'dev-tenant-123'
      };

      const mockToken = 'dev-token-' + Date.now();
      
      res.json({
        success: true,
        data: {
          token: mockToken,
          user: mockUser
        },
        message: 'Login realizado com sucesso (modo desenvolvimento)'
      });
      return;
    }

    const result = await authService.loginUser(email, password);

    if (result.success) {
      res.json(result);
    } else {
      res.status(401).json(result);
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed'
    });
  }
});

/**
 * @route POST /api/auth/register
 * @desc Register new user
 * @access Public (but should be restricted in production)
 */
router.post('/register', authMiddleware.validateBody(registerSchema), async (req, res) => {
  try {
    const { email, password, tenantId, role } = req.body;
    const result = await authService.registerUser(email, password, tenantId, role);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Registration failed'
    });
  }
});

/**
 * @route GET /api/auth/profile
 * @desc Get user profile
 * @access Private
 */
router.get('/profile', authMiddleware.authenticate, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const result = await authService.getUserById(req.user.userId);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get profile'
    });
  }
});

/**
 * @route PUT /api/auth/profile
 * @desc Update user profile
 * @access Private
 */
router.put('/profile', authMiddleware.authenticate, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    // For now, only allow role updates
    // In the future, add more profile fields
    const { role } = req.body;
    
    if (role) {
      const { error } = updateRoleSchema.validate({ role });
      if (error) {
        return res.status(400).json({
          success: false,
          error: error.details[0].message
        });
      }

      const result = await authService.updateUserRole(req.user.userId, role);
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } else {
      res.status(400).json({
        success: false,
        error: 'No valid fields to update'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to update profile'
    });
  }
});

/**
 * @route POST /api/auth/refresh
 * @desc Refresh JWT token
 * @access Private
 */
router.post('/refresh', authMiddleware.authenticate, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    // Generate new token
    const newToken = authService.generateToken(
      req.user.userId,
      req.user.tenantId,
      req.user.role
    );

    res.json({
      success: true,
      data: {
        token: newToken,
        user: {
          userId: req.user.userId,
          tenantId: req.user.tenantId,
          role: req.user.role
        }
      },
      message: 'Token refreshed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to refresh token'
    });
  }
});

/**
 * @route POST /api/auth/logout
 * @desc Logout user (client-side token removal)
 * @access Private
 */
router.post('/logout', authMiddleware.authenticate, async (req, res) => {
  try {
    // In a stateless JWT system, logout is handled client-side
    // But we can log the logout event for audit purposes
    console.log(`User ${req.user?.userId} logged out`);
    
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Logout failed'
    });
  }
});

/**
 * @route GET /api/auth/verify
 * @desc Verify JWT token
 * @access Private
 */
router.get('/verify', authMiddleware.authenticate, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid token'
      });
    }

    res.json({
      success: true,
      data: {
        user: {
          userId: req.user.userId,
          tenantId: req.user.tenantId,
          role: req.user.role
        },
        valid: true
      },
      message: 'Token is valid'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Token verification failed'
    });
  }
});

/**
 * @route DELETE /api/auth/users/:id
 * @desc Delete user (admin only)
 * @access Private (Admin)
 */
router.delete('/users/:id', 
  authMiddleware.authenticate, 
  authMiddleware.requireAdmin, 
  async (req, res) => {
    try {
      const { id } = req.params;
      const result = await authService.deleteUser(id);
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to delete user'
      });
    }
  }
);

export default router;
