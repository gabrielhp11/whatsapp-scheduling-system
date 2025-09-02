export interface Empresa {
  id: string;
  nome: string;
  whatsapp_number: string;
  timezone: string;
  mensagem_inicial: string;
  business_hours?: BusinessHours;
  auto_confirm?: boolean;
  reminder_hours?: number;
  max_booking_days?: number;
  allow_same_day?: boolean;
  cancellation_policy?: string;
  created_at: Date;
  updated_at?: Date;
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

export interface Profissional {
  id: string;
  nome: string;
  especialidade: string;
  empresa_id: string;
  calendar_id?: string;
  working_hours: WorkingHours;
  created_at: Date;
}

export interface WorkingHours {
  monday?: DaySchedule;
  tuesday?: DaySchedule;
  wednesday?: DaySchedule;
  thursday?: DaySchedule;
  friday?: DaySchedule;
  saturday?: DaySchedule;
  sunday?: DaySchedule;
}

export interface Servico {
  id: string;
  nome: string;
  preco: number;
  duracao_minutes: number;
  combos?: ServicoCombo[];
  empresa_id: string;
  created_at: Date;
}

export interface ServicoCombo {
  nome: string;
  servicos: string[]; // Array of service IDs
  desconto_percentual: number;
}

export interface Cliente {
  id: string;
  nome: string;
  telefone: string;
  tenant_id: string;
  consent: boolean;
  created_at: Date;
}

export interface Agendamento {
  id: string;
  cliente_id: string;
  profissional_id: string;
  servico_id: string;
  start_iso: string;
  end_iso: string;
  status: AgendamentoStatus;
  google_event_id?: string;
  origin_message_sid?: string;
  tenant_id: string;
  created_at: Date;
}

export type AgendamentoStatus = 'confirmado' | 'cancelado' | 'pendente';

export interface Waitlist {
  id: string;
  phone: string;
  tenant_id: string;
  servico_id: string;
  preferred_window: PreferredWindow;
  status: 'pendente' | 'notificado';
  created_at: Date;
}

export interface PreferredWindow {
  start_date: string;
  end_date: string;
  preferred_times: string[]; // Array of preferred time slots
}

export interface Log {
  id: string;
  inbound_payload: any;
  outbound_payload: any;
  step_results: any;
  error?: string;
  message_sid: string;
  tenant_id: string;
  created_at: Date;
}

export interface WhatsAppMessage {
  MessageSid: string;
  From: string;
  To: string;
  Body: string;
  AccountSid: string;
  NumMedia?: string;
  MediaUrl0?: string;
}

export interface DeepSeekResponse {
  intent: 'agendar' | 'consultar_preco' | 'cancelar' | 'reagendar' | 'outro';
  service_name?: string;
  professional?: string;
  date_time_raw?: string;
  timezone?: string;
  client_name?: string;
  confidence: number;
  entities: Record<string, any>;
  client_preferences?: {
    preferred_time?: string;
    urgency?: 'low' | 'medium' | 'high';
    flexibility?: 'strict' | 'flexible';
    preferred_professional?: string;
  };
}

export interface GoogleCalendarEvent {
  id?: string;
  summary: string;
  description: string;
  start: {
    dateTime: string;
    timeZone?: string;
  };
  end: {
    dateTime: string;
    timeZone?: string;
  };
  attendees?: Array<{
    email: string;
    displayName?: string;
  }>;
}

export interface JWTPayload {
  userId: string;
  tenantId: string;
  role: 'admin' | 'staff';
  iat: number;
  exp: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
