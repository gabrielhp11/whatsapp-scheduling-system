import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// For development, create mock clients if Supabase is not configured
export let supabase: any;
export let supabaseAdmin: any;

if (supabaseUrl && supabaseAnonKey && supabaseServiceRoleKey && 
    supabaseUrl !== 'your-supabase-project-url' && 
    supabaseAnonKey !== 'your-supabase-anon-key') {
  try {
    // Real Supabase clients
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);
    console.log('✅ Supabase configured successfully');
  } catch (error) {
    console.warn('⚠️  Error creating Supabase clients, using mock clients:', error);
    createMockClients();
  }
} else {
  // Mock clients for development
  console.warn('⚠️  Supabase not configured, using mock clients for development');
  createMockClients();
}

function createMockClients() {
  const mockQuery = {
    select: (columns = '*') => ({
      eq: (column: string, value: any) => ({
        order: (column: string, options: any) => ({
          range: (from: number, to: number) => Promise.resolve({ data: [], error: null }),
          single: () => Promise.resolve({ data: null, error: null }),
          then: (callback: any) => callback({ data: [], error: null })
        }),
        single: () => Promise.resolve({ data: null, error: null }),
        then: (callback: any) => callback({ data: [], error: null })
      }),
      order: (column: string, options: any) => ({
        range: (from: number, to: number) => Promise.resolve({ data: [], error: null }),
        then: (callback: any) => callback({ data: [], error: null })
      }),
      range: (from: number, to: number) => Promise.resolve({ data: [], error: null }),
      then: (callback: any) => callback({ data: [], error: null })
    }),
    insert: (data: any) => ({
      select: () => Promise.resolve({ data: [data], error: null }),
      then: (callback: any) => callback({ data: [data], error: null })
    }),
    update: (data: any) => ({
      eq: (column: string, value: any) => ({
        select: () => Promise.resolve({ data: [data], error: null }),
        then: (callback: any) => callback({ data: [data], error: null })
      }),
      then: (callback: any) => callback({ data: [data], error: null })
    }),
    delete: () => ({
      eq: (column: string, value: any) => ({
        then: (callback: any) => callback({ data: [], error: null })
      }),
      then: (callback: any) => callback({ data: [], error: null })
    })
  };

  supabase = {
    from: (table: string) => mockQuery,
    auth: {
      getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    }
  };
  
  supabaseAdmin = supabase;
}

// Database schema types
export const TABLES = {
  EMPRESAS: 'empresas',
  PROFISSIONAIS: 'profissionais',
  SERVICOS: 'servicos',
  CLIENTES: 'clientes',
  AGENDAMENTOS: 'agendamentos',
  WAITLIST: 'waitlist',
  LOGS: 'logs',
  USERS: 'users'
} as const;

// RLS Policies
export const RLS_POLICIES = {
  // Empresas - users can only see their own company
  EMPRESAS: `
    CREATE POLICY "Users can only see their own company" ON empresas
    FOR ALL USING (id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Profissionais - users can only see professionals from their company
  PROFISSIONAIS: `
    CREATE POLICY "Users can only see professionals from their company" ON profissionais
    FOR ALL USING (empresa_id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Serviços - users can only see services from their company
  SERVICOS: `
    CREATE POLICY "Users can only see services from their company" ON servicos
    FOR ALL USING (empresa_id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Clientes - users can only see clients from their company
  CLIENTES: `
    CREATE POLICY "Users can only see clients from their company" ON clientes
    FOR ALL USING (tenant_id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Agendamentos - users can only see appointments from their company
  AGENDAMENTOS: `
    CREATE POLICY "Users can only see appointments from their company" ON agendamentos
    FOR ALL USING (tenant_id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Waitlist - users can only see waitlist from their company
  WAITLIST: `
    CREATE POLICY "Users can only see waitlist from their company" ON waitlist
    FOR ALL USING (tenant_id = auth.jwt() ->> 'tenant_id'::text);
  `,
  
  // Logs - users can only see logs from their company
  LOGS: `
    CREATE POLICY "Users can only see logs from their company" ON logs
    FOR ALL USING (tenant_id = auth.jwt() ->> 'tenant_id'::text);
  `
} as const;

// Enable RLS on all tables
export const ENABLE_RLS = `
  ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
  ALTER TABLE profissionais ENABLE ROW LEVEL SECURITY;
  ALTER TABLE servicos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE agendamentos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
  ALTER TABLE logs ENABLE ROW LEVEL SECURITY;
`;
