import { ApiResponse, PaginatedResponse } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

class ApiClient {
  private baseURL: string;
  private token: string | null = null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    this.token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<ApiResponse<{ token: string; user: any }>> {
    const response = await this.request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (response.success && response.data?.token) {
      this.token = response.data.token;
      if (typeof window !== 'undefined') {
        localStorage.setItem('auth_token', response.data.token);
      }
    }

    return response;
  }

  async logout(): Promise<void> {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  async getProfile(): Promise<ApiResponse<any>> {
    return this.request('/auth/profile');
  }

  // Empresas endpoints
  async getEmpresas(): Promise<ApiResponse<any[]>> {
    return this.request('/empresas');
  }

  async getEmpresa(id: string): Promise<ApiResponse<any>> {
    return this.request(`/empresas/${id}`);
  }

  async createEmpresa(data: any): Promise<ApiResponse<any>> {
    return this.request('/empresas', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateEmpresa(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/empresas/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteEmpresa(id: string): Promise<ApiResponse<void>> {
    return this.request(`/empresas/${id}`, {
      method: 'DELETE',
    });
  }

  async getEmpresaStats(id: string): Promise<ApiResponse<any>> {
    return this.request(`/empresas/${id}/stats`);
  }

  // Profissionais endpoints
  async getProfissionais(): Promise<ApiResponse<any[]>> {
    return this.request('/profissionais');
  }

  async getProfissional(id: string): Promise<ApiResponse<any>> {
    return this.request(`/profissionais/${id}`);
  }

  async createProfissional(data: any): Promise<ApiResponse<any>> {
    return this.request('/profissionais', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProfissional(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/profissionais/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProfissional(id: string): Promise<ApiResponse<void>> {
    return this.request(`/profissionais/${id}`, {
      method: 'DELETE',
    });
  }

  async getProfissionalSchedule(id: string): Promise<ApiResponse<any>> {
    return this.request(`/profissionais/${id}/schedule`);
  }

  // Serviços endpoints
  async getServicos(): Promise<ApiResponse<any[]>> {
    return this.request('/servicos');
  }

  async getServico(id: string): Promise<ApiResponse<any>> {
    return this.request(`/servicos/${id}`);
  }

  async createServico(data: any): Promise<ApiResponse<any>> {
    return this.request('/servicos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateServico(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/servicos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteServico(id: string): Promise<ApiResponse<void>> {
    return this.request(`/servicos/${id}`, {
      method: 'DELETE',
    });
  }

  async getServicoStats(id: string): Promise<ApiResponse<any>> {
    return this.request(`/servicos/${id}/stats`);
  }

  // Clientes endpoints
  async getClientes(): Promise<ApiResponse<any[]>> {
    return this.request('/clientes');
  }

  async getCliente(id: string): Promise<ApiResponse<any>> {
    return this.request(`/clientes/${id}`);
  }

  async createCliente(data: any): Promise<ApiResponse<any>> {
    return this.request('/clientes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCliente(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/clientes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCliente(id: string): Promise<ApiResponse<void>> {
    return this.request(`/clientes/${id}`, {
      method: 'DELETE',
    });
  }

  async searchClienteByPhone(phone: string): Promise<ApiResponse<any>> {
    return this.request(`/clientes/search/${phone}`);
  }

  async getClienteAppointments(id: string): Promise<ApiResponse<any[]>> {
    return this.request(`/clientes/${id}/appointments`);
  }

  async getClienteStats(): Promise<ApiResponse<any>> {
    return this.request('/clientes/stats');
  }

  // Agendamentos endpoints
  async getAgendamentos(): Promise<ApiResponse<any[]>> {
    return this.request('/agendamentos');
  }

  async getAgendamento(id: string): Promise<ApiResponse<any>> {
    return this.request(`/agendamentos/${id}`);
  }

  async createAgendamento(data: any): Promise<ApiResponse<any>> {
    return this.request('/agendamentos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAgendamento(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/agendamentos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteAgendamento(id: string): Promise<ApiResponse<void>> {
    return this.request(`/agendamentos/${id}`, {
      method: 'DELETE',
    });
  }

  async getTodayAgendamentos(): Promise<ApiResponse<any[]>> {
    return this.request('/agendamentos/today');
  }

  async getUpcomingAgendamentos(): Promise<ApiResponse<any[]>> {
    return this.request('/agendamentos/upcoming');
  }

  async getCalendarAgendamentos(date: string): Promise<ApiResponse<any[]>> {
    return this.request(`/agendamentos/calendar/${date}`);
  }

  async getAvailableSlots(data: any): Promise<ApiResponse<any[]>> {
    return this.request('/agendamentos/available-slots', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Waitlist endpoints
  async getWaitlist(): Promise<ApiResponse<any[]>> {
    return this.request('/waitlist');
  }

  async getWaitlistEntry(id: string): Promise<ApiResponse<any>> {
    return this.request(`/waitlist/${id}`);
  }

  async createWaitlistEntry(data: any): Promise<ApiResponse<any>> {
    return this.request('/waitlist', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateWaitlistEntry(id: string, data: any): Promise<ApiResponse<any>> {
    return this.request(`/waitlist/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteWaitlistEntry(id: string): Promise<ApiResponse<void>> {
    return this.request(`/waitlist/${id}`, {
      method: 'DELETE',
    });
  }

  async notifyWaitlistEntry(id: string): Promise<ApiResponse<any>> {
    return this.request(`/waitlist/${id}/notify`, {
      method: 'POST',
    });
  }

  async getWaitlistStats(): Promise<ApiResponse<any>> {
    return this.request('/waitlist/stats');
  }

  async exportWaitlist(): Promise<Blob> {
    const response = await fetch(`${this.baseURL}/waitlist/export`, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });
    return response.blob();
  }

  async getWaitlistByService(serviceId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/waitlist/service/${serviceId}`);
  }

  // Logs endpoints
  async getLogs(): Promise<ApiResponse<any[]>> {
    return this.request('/logs');
  }

  async getLog(id: string): Promise<ApiResponse<any>> {
    return this.request(`/logs/${id}`);
  }

  async getLogsByMessage(messageSid: string): Promise<ApiResponse<any[]>> {
    return this.request(`/logs/message/${messageSid}`);
  }

  async getLogStats(): Promise<ApiResponse<any>> {
    return this.request('/logs/stats');
  }

  async exportLogs(): Promise<Blob> {
    const response = await fetch(`${this.baseURL}/logs/export`, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });
    return response.blob();
  }

  async getErrorLogs(): Promise<ApiResponse<any[]>> {
    return this.request('/logs/errors');
  }

  // WhatsApp endpoints
  async sendWhatsAppMessage(data: any): Promise<ApiResponse<any>> {
    return this.request('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async testWhatsAppConnection(): Promise<ApiResponse<any>> {
    return this.request('/whatsapp/test', {
      method: 'POST',
    });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
export default apiClient;

