'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api';
import { ApiResponse } from '../types';

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface UseApiOptions {
  immediate?: boolean;
  onSuccess?: (data: any) => void;
  onError?: (error: string) => void;
}

export function useApi<T = any>(
  apiCall: () => Promise<ApiResponse<T>>,
  options: UseApiOptions = {}
) {
  const { immediate = false, onSuccess, onError } = options;
  
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const execute = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const response = await apiCall();
      
      if (response.success) {
        setState({
          data: response.data || null,
          loading: false,
          error: null,
        });
        onSuccess?.(response.data);
      } else {
        const errorMessage = response.error || 'Request failed';
        setState({
          data: null,
          loading: false,
          error: errorMessage,
        });
        onError?.(errorMessage);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setState({
        data: null,
        loading: false,
        error: errorMessage,
      });
      onError?.(errorMessage);
    }
  }, [apiCall, onSuccess, onError]);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [immediate, execute]);

  return {
    ...state,
    execute,
    refetch: execute,
  };
}

// Specific hooks for common API operations
export function useEmpresas() {
  return useApi(() => apiClient.getEmpresas(), { immediate: true });
}

export function useEmpresa(id: string) {
  return useApi(() => apiClient.getEmpresa(id), { immediate: !!id });
}

export function useProfissionais() {
  return useApi(() => apiClient.getProfissionais(), { immediate: true });
}

export function useProfissional(id: string) {
  return useApi(() => apiClient.getProfissional(id), { immediate: !!id });
}

export function useServicos() {
  return useApi(() => apiClient.getServicos(), { immediate: true });
}

export function useServico(id: string) {
  return useApi(() => apiClient.getServico(id), { immediate: !!id });
}

export function useClientes() {
  return useApi(() => apiClient.getClientes(), { immediate: true });
}

export function useCliente(id: string) {
  return useApi(() => apiClient.getCliente(id), { immediate: !!id });
}

export function useAgendamentos() {
  return useApi(() => apiClient.getAgendamentos(), { immediate: true });
}

export function useAgendamento(id: string) {
  return useApi(() => apiClient.getAgendamento(id), { immediate: !!id });
}

export function useTodayAgendamentos() {
  return useApi(() => apiClient.getTodayAgendamentos(), { immediate: true });
}

export function useUpcomingAgendamentos() {
  return useApi(() => apiClient.getUpcomingAgendamentos(), { immediate: true });
}

export function useWaitlist() {
  return useApi(() => apiClient.getWaitlist(), { immediate: true });
}

export function useWaitlistEntry(id: string) {
  return useApi(() => apiClient.getWaitlistEntry(id), { immediate: !!id });
}

export function useLogs() {
  return useApi(() => apiClient.getLogs(), { immediate: true });
}

export function useLog(id: string) {
  return useApi(() => apiClient.getLog(id), { immediate: !!id });
}

// Mutation hooks
export function useCreateEmpresa() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.createEmpresa(data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to create empresa');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

export function useUpdateEmpresa() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = async (id: string, data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.updateEmpresa(id, data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to update empresa');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { update, loading, error };
}

export function useDeleteEmpresa() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async (id: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.deleteEmpresa(id);
      if (response.success) {
        return true;
      } else {
        throw new Error(response.error || 'Failed to delete empresa');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { remove, loading, error };
}

// Similar mutation hooks for other entities
export function useCreateProfissional() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.createProfissional(data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to create profissional');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

export function useCreateServico() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.createServico(data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to create servico');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

export function useCreateCliente() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.createCliente(data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to create cliente');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

export function useCreateAgendamento() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (data: any) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.createAgendamento(data);
      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || 'Failed to create agendamento');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { create, loading, error };
}

