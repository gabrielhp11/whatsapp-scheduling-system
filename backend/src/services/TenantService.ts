import { supabase, supabaseAdmin } from '../config/supabase';
import { ApiResponse, PaginationParams, PaginatedResponse } from '../types';

export interface TenantConfig {
  id: string;
  nome: string;
  whatsapp_number: string;
  timezone: string;
  mensagem_inicial: string;
  business_hours: BusinessHours;
  auto_confirm: boolean;
  reminder_hours: number;
  max_booking_days: number;
  allow_same_day: boolean;
  cancellation_policy: string;
  created_at: Date;
  updated_at: Date;
}

export interface BusinessHours {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
}

export interface DaySchedule {
  is_open: boolean;
  shifts: TimeShift[];
  break_start?: string;
  break_end?: string;
}

export interface TimeShift {
  start: string; // HH:mm format
  end: string;   // HH:mm format
}

export interface TenantStats {
  total_appointments: number;
  total_clients: number;
  total_professionals: number;
  total_services: number;
  monthly_revenue: number;
  pending_appointments: number;
}

export class TenantService {
  /**
   * Create new tenant
   */
  async createTenant(tenantData: Omit<TenantConfig, 'id' | 'created_at' | 'updated_at'>): Promise<ApiResponse<TenantConfig>> {
    try {
      const { data: tenant, error } = await supabaseAdmin
        .from('empresas')
        .insert({
          nome: tenantData.nome,
          whatsapp_number: tenantData.whatsapp_number,
          timezone: tenantData.timezone,
          mensagem_inicial: tenantData.mensagem_inicial,
          business_hours: tenantData.business_hours,
          auto_confirm: tenantData.auto_confirm,
          reminder_hours: tenantData.reminder_hours,
          max_booking_days: tenantData.max_booking_days,
          allow_same_day: tenantData.allow_same_day,
          cancellation_policy: tenantData.cancellation_policy
        })
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: tenant as TenantConfig,
        message: 'Tenant created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create tenant'
      };
    }
  }

  /**
   * Get tenant by ID
   */
  async getTenantById(tenantId: string): Promise<ApiResponse<TenantConfig>> {
    try {
      const { data: tenant, error } = await supabaseAdmin
        .from('empresas')
        .select('*')
        .eq('id', tenantId)
        .single();

      if (error || !tenant) {
        return {
          success: false,
          error: 'Tenant not found'
        };
      }

      return {
        success: true,
        data: tenant as TenantConfig
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get tenant'
      };
    }
  }

  /**
   * Get tenant by WhatsApp number
   */
  async getTenantByWhatsApp(whatsappNumber: string): Promise<ApiResponse<TenantConfig>> {
    try {
      const { data: tenant, error } = await supabaseAdmin
        .from('empresas')
        .select('*')
        .eq('whatsapp_number', whatsappNumber)
        .single();

      if (error || !tenant) {
        return {
          success: false,
          error: 'Tenant not found'
        };
      }

      return {
        success: true,
        data: tenant as TenantConfig
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get tenant'
      };
    }
  }

  /**
   * Update tenant configuration
   */
  async updateTenant(tenantId: string, updates: Partial<TenantConfig>): Promise<ApiResponse<TenantConfig>> {
    try {
      const { data: tenant, error } = await supabaseAdmin
        .from('empresas')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', tenantId)
        .select('*')
        .single();

      if (error || !tenant) {
        return {
          success: false,
          error: 'Failed to update tenant'
        };
      }

      return {
        success: true,
        data: tenant as TenantConfig,
        message: 'Tenant updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update tenant'
      };
    }
  }

  /**
   * Get tenant statistics
   */
  async getTenantStats(tenantId: string): Promise<ApiResponse<TenantStats>> {
    try {
      // Get appointments count
      const { count: totalAppointments } = await supabaseAdmin
        .from('agendamentos')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);

      // Get clients count
      const { count: totalClients } = await supabaseAdmin
        .from('clientes')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);

      // Get professionals count
      const { count: totalProfessionals } = await supabaseAdmin
        .from('profissionais')
        .select('*', { count: 'exact', head: true })
        .eq('empresa_id', tenantId);

      // Get services count
      const { count: totalServices } = await supabaseAdmin
        .from('servicos')
        .select('*', { count: 'exact', head: true })
        .eq('empresa_id', tenantId);

      // Get pending appointments count
      const { count: pendingAppointments } = await supabaseAdmin
        .from('agendamentos')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente');

      // Calculate monthly revenue (simplified - you might want to add a revenue table)
      const { data: monthlyAppointments } = await supabaseAdmin
        .from('agendamentos')
        .select(`
          servico_id,
          servicos!inner(preco)
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'confirmado')
        .gte('start_iso', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString())
        .lte('start_iso', new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString());

      const monthlyRevenue = monthlyAppointments?.reduce((total, appointment) => {
        return total + (appointment.servicos?.preco || 0);
      }, 0) || 0;

      const stats: TenantStats = {
        total_appointments: totalAppointments || 0,
        total_clients: totalClients || 0,
        total_professionals: totalProfessionals || 0,
        total_services: totalServices || 0,
        monthly_revenue: monthlyRevenue,
        pending_appointments: pendingAppointments || 0
      };

      return {
        success: true,
        data: stats
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get tenant statistics'
      };
    }
  }

  /**
   * List all tenants with pagination
   */
  async listTenants(params: PaginationParams): Promise<ApiResponse<PaginatedResponse<TenantConfig>>> {
    try {
      const { page, limit, sortBy = 'created_at', sortOrder = 'desc' } = params;
      const offset = (page - 1) * limit;

      const { data: tenants, error, count } = await supabaseAdmin
        .from('empresas')
        .select('*', { count: 'exact' })
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1);

      if (error) {
        throw error;
      }

      const totalPages = Math.ceil((count || 0) / limit);

      return {
        success: true,
        data: {
          data: tenants as TenantConfig[],
          pagination: {
            page,
            limit,
            total: count || 0,
            totalPages
          }
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to list tenants'
      };
    }
  }

  /**
   * Delete tenant (with cascade)
   */
  async deleteTenant(tenantId: string): Promise<ApiResponse> {
    try {
      const { error } = await supabaseAdmin
        .from('empresas')
        .delete()
        .eq('id', tenantId);

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: 'Tenant deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete tenant'
      };
    }
  }

  /**
   * Validate business hours for a specific date and time
   */
  async isBusinessHours(tenantId: string, date: Date, time: string): Promise<boolean> {
    try {
      const { data: tenant } = await this.getTenantById(tenantId);
      if (!tenant?.success || !tenant.data) {
        return false;
      }

      const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'lowercase' }) as keyof BusinessHours;
      const daySchedule = tenant.data.business_hours[dayOfWeek];

      if (!daySchedule?.is_open) {
        return false;
      }

      // Check if time falls within any shift
      return daySchedule.shifts.some(shift => {
        return time >= shift.start && time <= shift.end;
      });
    } catch (error) {
      return false;
    }
  }
}
