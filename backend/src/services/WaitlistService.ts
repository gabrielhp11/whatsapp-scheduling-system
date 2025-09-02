import { supabase } from '../config/supabase';
import { TwilioService } from './TwilioService';
import { Waitlist, ApiResponse, PaginationParams, PaginatedResponse } from '../types';

export class WaitlistService {
  private twilioService: TwilioService;

  constructor() {
    this.twilioService = new TwilioService();
  }

  /**
   * Add client to waitlist
   */
  async addToWaitlist(waitlistData: Partial<Waitlist>): Promise<ApiResponse> {
    try {
      // Validate required fields
      if (!waitlistData.phone || !waitlistData.tenant_id || !waitlistData.servico_id) {
        return {
          success: false,
          error: 'Missing required fields'
        };
      }

      // Check if already in waitlist
      const { data: existing } = await supabase
        .from('waitlist')
        .select('id')
        .eq('phone', waitlistData.phone)
        .eq('tenant_id', waitlistData.tenant_id)
        .eq('servico_id', waitlistData.servico_id)
        .eq('status', 'pendente')
        .single();

      if (existing) {
        return {
          success: false,
          error: 'Client already in waitlist for this service'
        };
      }

      // Add to waitlist
      const { data: waitlist, error } = await supabase
        .from('waitlist')
        .insert({
          ...waitlistData,
          status: 'pendente',
          created_at: new Date().toISOString()
        })
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: waitlist,
        message: 'Added to waitlist successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add to waitlist'
      };
    }
  }

  /**
   * Get waitlist entries
   */
  async getWaitlist(
    tenantId: string,
    params: PaginationParams = { page: 1, limit: 10 }
  ): Promise<ApiResponse<PaginatedResponse<Waitlist>>> {
    try {
      const { page, limit, sortBy = 'created_at', sortOrder = 'desc' } = params;
      const offset = (page - 1) * limit;

      // Get total count
      const { count } = await supabase
        .from('waitlist')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);

      // Get waitlist entries
      const { data: waitlist, error } = await supabase
        .from('waitlist')
        .select(`
          *,
          servico:servicos(nome, preco, duracao_minutes)
        `)
        .eq('tenant_id', tenantId)
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(offset, offset + limit - 1);

      if (error) {
        throw error;
      }

      const totalPages = Math.ceil((count || 0) / limit);

      return {
        success: true,
        data: {
          data: waitlist || [],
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
        error: error instanceof Error ? error.message : 'Failed to get waitlist'
      };
    }
  }

  /**
   * Update waitlist entry
   */
  async updateWaitlist(
    id: string,
    updates: Partial<Waitlist>,
    tenantId: string
  ): Promise<ApiResponse> {
    try {
      // Check if entry exists and belongs to tenant
      const { data: existingEntry } = await supabase
        .from('waitlist')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (!existingEntry) {
        return {
          success: false,
          error: 'Waitlist entry not found'
        };
      }

      // Update entry
      const { data: waitlist, error } = await supabase
        .from('waitlist')
        .update(updates)
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: waitlist,
        message: 'Waitlist updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update waitlist'
      };
    }
  }

  /**
   * Remove from waitlist
   */
  async removeFromWaitlist(id: string, tenantId: string): Promise<ApiResponse> {
    try {
      // Check if entry exists and belongs to tenant
      const { data: existingEntry } = await supabase
        .from('waitlist')
        .select('*')
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .single();

      if (!existingEntry) {
        return {
          success: false,
          error: 'Waitlist entry not found'
        };
      }

      // Delete entry
      const { error } = await supabase
        .from('waitlist')
        .delete()
        .eq('id', id)
        .eq('tenant_id', tenantId);

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: 'Removed from waitlist successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to remove from waitlist'
      };
    }
  }

  /**
   * Notify waitlist when slot becomes available
   */
  async notifyWaitlist(
    serviceId: string,
    availableTime: string,
    tenantId: string
  ): Promise<ApiResponse> {
    try {
      // Get waitlist entries for this service
      const { data: waitlistEntries } = await supabase
        .from('waitlist')
        .select('*')
        .eq('servico_id', serviceId)
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente')
        .order('created_at', { ascending: true });

      if (!waitlistEntries || waitlistEntries.length === 0) {
        return {
          success: true,
          message: 'No waitlist entries to notify'
        };
      }

      // Get service details
      const { data: servico } = await supabase
        .from('servicos')
        .select('nome')
        .eq('id', serviceId)
        .single();

      let notifiedCount = 0;
      let errorCount = 0;

      for (const entry of waitlistEntries) {
        try {
          // Send WhatsApp notification
          const message = `🎉 *Horário disponível!*\n\n` +
                         `Um horário ficou disponível para o serviço *${servico?.nome || 'Serviço'}*.\n` +
                         `⏰ Horário: ${new Date(availableTime).toLocaleString('pt-BR')}\n\n` +
                         `Para agendar, envie uma mensagem como:\n` +
                         `"Quero agendar ${servico?.nome || 'este serviço'} para ${new Date(availableTime).toLocaleDateString('pt-BR')}"`;

          await this.twilioService.sendWhatsAppMessage(entry.phone, message);

          // Update status to notified
          await supabase
            .from('waitlist')
            .update({ status: 'notificado' })
            .eq('id', entry.id);

          notifiedCount++;
        } catch (error) {
          console.error(`Error notifying waitlist entry ${entry.id}:`, error);
          errorCount++;
        }
      }

      return {
        success: true,
        data: {
          notifiedCount,
          errorCount,
          totalCount: waitlistEntries.length
        },
        message: `Waitlist notification completed: ${notifiedCount} notified, ${errorCount} errors`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to notify waitlist'
      };
    }
  }

  /**
   * Get waitlist statistics
   */
  async getWaitlistStats(tenantId: string): Promise<ApiResponse> {
    try {
      // Get total count
      const { count: totalCount } = await supabase
        .from('waitlist')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);

      // Get pending count
      const { count: pendingCount } = await supabase
        .from('waitlist')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente');

      // Get notified count
      const { count: notifiedCount } = await supabase
        .from('waitlist')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'notificado');

      // Get count by service
      const { data: serviceBreakdown } = await supabase
        .from('waitlist')
        .select(`
          servico_id,
          servico:servicos(nome),
          count
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente');

      return {
        success: true,
        data: {
          totalCount: totalCount || 0,
          pendingCount: pendingCount || 0,
          notifiedCount: notifiedCount || 0,
          serviceBreakdown: serviceBreakdown || []
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get waitlist statistics'
      };
    }
  }

  /**
   * Clean up old waitlist entries
   */
  async cleanupOldEntries(tenantId: string, daysOld: number = 30): Promise<ApiResponse> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const { data: deletedEntries, error } = await supabase
        .from('waitlist')
        .delete()
        .eq('tenant_id', tenantId)
        .lt('created_at', cutoffDate.toISOString())
        .select('id');

      if (error) {
        throw error;
      }

      return {
        success: true,
        data: {
          deletedCount: deletedEntries?.length || 0
        },
        message: `Cleaned up ${deletedEntries?.length || 0} old waitlist entries`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to cleanup old entries'
      };
    }
  }

  /**
   * Export waitlist to CSV
   */
  async exportWaitlist(tenantId: string): Promise<ApiResponse<string>> {
    try {
      // Get all waitlist entries
      const { data: waitlist } = await supabase
        .from('waitlist')
        .select(`
          *,
          servico:servicos(nome)
        `)
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });

      if (!waitlist || waitlist.length === 0) {
        return {
          success: true,
          data: 'No waitlist entries to export'
        };
      }

      // Generate CSV
      const csvHeaders = 'ID,Phone,Service,Preferred Window,Status,Created At\n';
      const csvRows = waitlist.map(entry => {
        const preferredWindow = entry.preferred_window ? 
          `${entry.preferred_window.start_date} to ${entry.preferred_window.end_date}` : 
          'N/A';
        
        return `${entry.id},${entry.phone},${entry.servico?.nome || 'N/A'},${preferredWindow},${entry.status},${entry.created_at}`;
      }).join('\n');

      const csv = csvHeaders + csvRows;

      return {
        success: true,
        data: csv
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to export waitlist'
      };
    }
  }
}
