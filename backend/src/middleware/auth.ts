import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/AuthService';
import { JWTPayload } from '../types';

// Extend Express Request interface to include user info
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

export class AuthMiddleware {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * Middleware to authenticate JWT token
   */
  authenticate = (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Para desenvolvimento, aceitar qualquer token que comece com 'dev-token-'
      if (process.env.NODE_ENV === 'development' || !process.env.SUPABASE_URL) {
        const authHeader = req.headers.authorization;
        
        if (!authHeader) {
          res.status(401).json({
            success: false,
            error: 'Authorization header missing'
          });
          return;
        }

        const token = authHeader.startsWith('Bearer ') 
          ? authHeader.substring(7) 
          : authHeader;

        if (token.startsWith('dev-token-')) {
          // Mock user para desenvolvimento
          req.user = {
            userId: 'dev-user-123',
            tenantId: 'dev-tenant-123',
            role: 'admin',
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 horas
          };
          next();
          return;
        }
      }

      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        res.status(401).json({
          success: false,
          error: 'Authorization header missing'
        });
        return;
      }

      const token = authHeader.startsWith('Bearer ') 
        ? authHeader.substring(7) 
        : authHeader;

      const decoded = this.authService.verifyToken(token);
      
      if (!decoded) {
        res.status(401).json({
          success: false,
          error: 'Invalid or expired token'
        });
        return;
      }

      // Add user info to request
      req.user = decoded;
      next();
    } catch (error) {
      res.status(401).json({
        success: false,
        error: 'Authentication failed'
      });
    }
  };

  /**
   * Middleware to require admin role
   */
  requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    if (req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        error: 'Admin access required'
      });
      return;
    }

    next();
  };

  /**
   * Middleware to require staff or admin role
   */
  requireStaff = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    if (req.user.role !== 'admin' && req.user.role !== 'staff') {
      res.status(403).json({
        success: false,
        error: 'Staff access required'
      });
      return;
    }

    next();
  };

  /**
   * Middleware to validate tenant access
   */
  validateTenant = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // Check if user is trying to access a different tenant
    const requestedTenantId = req.params.tenantId || req.body.tenant_id || req.query.tenant_id;
    
    if (requestedTenantId && requestedTenantId !== req.user.tenantId) {
      res.status(403).json({
        success: false,
        error: 'Access denied to this tenant'
      });
      return;
    }

    next();
  };

  /**
   * Middleware to add tenant_id to request body if not present
   */
  addTenantId = (req: Request, res: Response, next: NextFunction): void => {
    if (req.user && !req.body.tenant_id) {
      req.body.tenant_id = req.user.tenantId;
    }
    next();
  };

  /**
   * Middleware to validate request body
   */
  validateBody = (schema: any) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const { error } = schema.validate(req.body);
      
      if (error) {
        res.status(400).json({
          success: false,
          error: error.details[0].message
        });
        return;
      }

      next();
    };
  };

  /**
   * Middleware to validate request params
   */
  validateParams = (schema: any) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const { error } = schema.validate(req.params);
      
      if (error) {
        res.status(400).json({
          success: false,
          error: error.details[0].message
        });
        return;
      }

      next();
    };
  };

  /**
   * Middleware to validate request query
   */
  validateQuery = (schema: any) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const { error } = schema.validate(req.query);
      
      if (error) {
        res.status(400).json({
          success: false,
          error: error.details[0].message
        });
        return;
      }

      next();
    };
  };
}

// Export middleware instance
export const authMiddleware = new AuthMiddleware();
