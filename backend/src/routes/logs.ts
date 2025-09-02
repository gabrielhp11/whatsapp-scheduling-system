import { Router } from 'express';
import { supabase } from '../config/supabase';
import { authMiddleware } from '../middleware/auth';

const router = Router();

/**
 * @route GET /api/logs
 * @desc Get all logs with pagination and filtering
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

    const { 
      page = 1, 
      limit = 10, 
      start_date, 
      end_date, 
      message_sid, 
      error_only = false,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;

    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    let query = supabase
      .from('logs')
      .select('*', { count: 'exact' })
      .eq('tenant_id', req.user.tenantId);

    // Add date filters if provided
    if (start_date) {
      query = query.gte('created_at', start_date);
    }
    if (end_date) {
      query = query.lte('created_at', end_date);
    }

    // Add message SID filter if provided
    if (message_sid) {
      query = query.eq('message_sid', message_sid);
    }

    // Filter by errors only if requested
    if (error_only === 'true') {
      query = query.not('error', 'is', null);
    }

    // Get total count
    const { count } = await query;

    // Get logs with pagination and sorting
    const { data: logs, error } = await query
      .order(sortBy as string, { ascending: sortOrder === 'asc' })
      .range(offset, offset + parseInt(limit as string) - 1);

    if (error) {
      throw error;
    }

    const totalPages = Math.ceil((count || 0) / parseInt(limit as string));

    res.json({
      success: true,
      data: {
        logs: logs || [],
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total: count || 0,
          totalPages
        }
      }
    });
  } catch (error) {
    console.error('Error getting logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get logs'
    });
  }
});

/**
 * @route GET /api/logs/:id
 * @desc Get log by ID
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

    const { data: log, error } = await supabase
      .from('logs')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', req.user.tenantId)
      .single();

    if (error || !log) {
      return res.status(404).json({
        success: false,
        error: 'Log not found'
      });
    }

    res.json({
      success: true,
      data: log
    });
  } catch (error) {
    console.error('Error getting log:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get log'
    });
  }
});

/**
 * @route GET /api/logs/message/:messageSid
 * @desc Get all logs for a specific message
 * @access Private
 */
router.get('/message/:messageSid', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { messageSid } = req.params;

    const { data: logs, error } = await supabase
      .from('logs')
      .select('*')
      .eq('message_sid', messageSid)
      .eq('tenant_id', req.user.tenantId)
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({
      success: true,
      data: logs || []
    });
  } catch (error) {
    console.error('Error getting message logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get message logs'
    });
  }
});

/**
 * @route GET /api/logs/stats
 * @desc Get log statistics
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

    const { start_date, end_date } = req.query;

    let query = supabase
      .from('logs')
      .select('*', { count: 'exact' })
      .eq('tenant_id', req.user.tenantId);

    // Add date filters if provided
    if (start_date) {
      query = query.gte('created_at', start_date);
    }
    if (end_date) {
      query = query.lte('created_at', end_date);
    }

    // Get total logs
    const { count: totalLogs } = await query;

    // Get error logs
    const { count: errorLogs } = await query.not('error', 'is', null);

    // Get logs by type
    const { data: logsByType } = await query;

    const typeStats = {
      inbound: 0,
      outbound: 0,
      nlu_processed: 0,
      error: 0
    };

    logsByType?.forEach(log => {
      if (log.inbound_payload) typeStats.inbound++;
      if (log.outbound_payload) typeStats.outbound++;
      if (log.step_results) typeStats.nlu_processed++;
      if (log.error) typeStats.error++;
    });

    // Get logs by date (last 7 days)
    const last7Days = new Date();
    last7Days.setDate(last7Days.getDate() - 7);

    const { data: recentLogs } = await supabase
      .from('logs')
      .select('created_at')
      .eq('tenant_id', req.user.tenantId)
      .gte('created_at', last7Days.toISOString());

    const dailyStats: { [key: string]: number } = {};
    recentLogs?.forEach(log => {
      const date = new Date(log.created_at).toISOString().split('T')[0];
      dailyStats[date] = (dailyStats[date] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        totalLogs: totalLogs || 0,
        errorLogs: errorLogs || 0,
        typeStats,
        dailyStats,
        dateRange: {
          start: start_date || 'all',
          end: end_date || 'all'
        }
      }
    });
  } catch (error) {
    console.error('Error getting log stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get log statistics'
    });
  }
});

/**
 * @route DELETE /api/logs/cleanup
 * @desc Clean up old logs
 * @access Private (Admin)
 */
router.delete('/cleanup',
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
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days_old);

      const { data: deletedLogs, error } = await supabase
        .from('logs')
        .delete()
        .eq('tenant_id', req.user.tenantId)
        .lt('created_at', cutoffDate.toISOString())
        .select('id');

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        data: {
          deletedCount: deletedLogs?.length || 0
        },
        message: `Cleaned up ${deletedLogs?.length || 0} old logs`
      });
    } catch (error) {
      console.error('Error cleaning up logs:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to cleanup logs'
      });
    }
  }
);

/**
 * @route GET /api/logs/export
 * @desc Export logs to CSV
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

    const { start_date, end_date, error_only } = req.query;

    let query = supabase
      .from('logs')
      .select('*')
      .eq('tenant_id', req.user.tenantId);

    // Add date filters if provided
    if (start_date) {
      query = query.gte('created_at', start_date);
    }
    if (end_date) {
      query = query.lte('created_at', end_date);
    }

    // Filter by errors only if requested
    if (error_only === 'true') {
      query = query.not('error', 'is', null);
    }

    const { data: logs, error } = await query
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    if (!logs || logs.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No logs found for export'
      });
    }

    // Generate CSV
    const csvHeaders = 'ID,Message SID,Tenant ID,Inbound Payload,Outbound Payload,Step Results,Error,Created At\n';
    const csvRows = logs.map(log => {
      const inbound = log.inbound_payload ? JSON.stringify(log.inbound_payload).replace(/"/g, '""') : '';
      const outbound = log.outbound_payload ? JSON.stringify(log.outbound_payload).replace(/"/g, '""') : '';
      const stepResults = log.step_results ? JSON.stringify(log.step_results).replace(/"/g, '""') : '';
      const error = log.error ? log.error.replace(/"/g, '""') : '';
      
      return `${log.id},"${log.message_sid}","${log.tenant_id}","${inbound}","${outbound}","${stepResults}","${error}","${log.created_at}"`;
    }).join('\n');

    const csv = csvHeaders + csvRows;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="logs_${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Error exporting logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export logs'
    });
  }
});

/**
 * @route GET /api/logs/errors
 * @desc Get error logs only
 * @access Private
 */
router.get('/errors', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { page = 1, limit = 10, start_date, end_date } = req.query;
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);

    let query = supabase
      .from('logs')
      .select('*', { count: 'exact' })
      .eq('tenant_id', req.user.tenantId)
      .not('error', 'is', null);

    // Add date filters if provided
    if (start_date) {
      query = query.gte('created_at', start_date);
    }
    if (end_date) {
      query = query.lte('created_at', end_date);
    }

    // Get total count
    const { count } = await query;

    // Get error logs with pagination
    const { data: logs, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit as string) - 1);

    if (error) {
      throw error;
    }

    const totalPages = Math.ceil((count || 0) / parseInt(limit as string));

    res.json({
      success: true,
      data: {
        logs: logs || [],
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total: count || 0,
          totalPages
        }
      }
    });
  } catch (error) {
    console.error('Error getting error logs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get error logs'
    });
  }
});

export default router;
