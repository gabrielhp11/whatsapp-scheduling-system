import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { supabase, supabaseAdmin } from '../config/supabase';
import { JWTPayload, ApiResponse } from '../types';

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: string;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'dev-secret-key-for-local-development-only';
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';

    if (!this.jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
  }

  /**
   * Generate JWT token for user
   */
  generateToken(userId: string, tenantId: string, role: 'admin' | 'staff'): string {
    const payload: JWTPayload = {
      userId,
      tenantId,
      role,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
    };

    return jwt.sign(payload, this.jwtSecret);
  }

  /**
   * Verify JWT token
   */
  verifyToken(token: string): JWTPayload | null {
    try {
      return jwt.verify(token, this.jwtSecret) as JWTPayload;
    } catch (error) {
      return null;
    }
  }

  /**
   * Hash password
   */
  async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Compare password with hash
   */
  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Register new user
   */
  async registerUser(email: string, password: string, tenantId: string, role: 'admin' | 'staff' = 'staff'): Promise<ApiResponse> {
    try {
      // Check if user already exists
      const { data: existingUser } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('email', email)
        .single();

      if (existingUser) {
        return {
          success: false,
          error: 'User already exists'
        };
      }

      // Hash password
      const hashedPassword = await this.hashPassword(password);

      // Create user
      const { data: user, error } = await supabaseAdmin
        .from('users')
        .insert({
          email,
          password: hashedPassword,
          tenant_id: tenantId,
          role,
          created_at: new Date().toISOString()
        })
        .select('id, email, role, tenant_id')
        .single();

      if (error) {
        throw error;
      }

      // Generate token
      const token = this.generateToken(user.id, user.tenant_id, user.role);

      return {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            tenant_id: user.tenant_id
          },
          token
        },
        message: 'User registered successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Registration failed'
      };
    }
  }

  /**
   * Login user
   */
  async loginUser(email: string, password: string): Promise<ApiResponse> {
    try {
      // Get user with password
      const { data: user, error } = await supabaseAdmin
        .from('users')
        .select('id, email, password, role, tenant_id')
        .eq('email', email)
        .single();

      if (error || !user) {
        return {
          success: false,
          error: 'Invalid credentials'
        };
      }

      // Verify password
      const isValidPassword = await this.comparePassword(password, user.password);
      if (!isValidPassword) {
        return {
          success: false,
          error: 'Invalid credentials'
        };
      }

      // Generate token
      const token = this.generateToken(user.id, user.tenant_id, user.role);

      return {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            tenant_id: user.tenant_id
          },
          token
        },
        message: 'Login successful'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Login failed'
      };
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<ApiResponse> {
    try {
      const { data: user, error } = await supabaseAdmin
        .from('users')
        .select('id, email, role, tenant_id, created_at')
        .eq('id', userId)
        .single();

      if (error || !user) {
        return {
          success: false,
          error: 'User not found'
        };
      }

      return {
        success: true,
        data: user
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get user'
      };
    }
  }

  /**
   * Update user role
   */
  async updateUserRole(userId: string, newRole: 'admin' | 'staff'): Promise<ApiResponse> {
    try {
      const { data: user, error } = await supabaseAdmin
        .from('users')
        .update({ role: newRole })
        .eq('id', userId)
        .select('id, email, role, tenant_id')
        .single();

      if (error || !user) {
        return {
          success: false,
          error: 'Failed to update user role'
        };
      }

      return {
        success: true,
        data: user,
        message: 'User role updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update user role'
      };
    }
  }

  /**
   * Delete user
   */
  async deleteUser(userId: string): Promise<ApiResponse> {
    try {
      const { error } = await supabaseAdmin
        .from('users')
        .delete()
        .eq('id', userId);

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: 'User deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete user'
      };
    }
  }
}
