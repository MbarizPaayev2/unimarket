import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const forcedMode = import.meta.env.VITE_BACKEND_MODE as string | undefined;

export const isSupabaseConfigured = Boolean(
  forcedMode !== 'local' && url && anonKey && url.startsWith('http')
);

// Only the public anon key is ever used in browser code.
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
