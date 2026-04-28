import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseAuthMode = import.meta.env.VITE_AURORA_AUTH_MODE || 'local';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function ensureSupabaseSession() {
  if (!supabase) return null;

  const { data: existingSession, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (existingSession.session) return existingSession.session;

  if (supabaseAuthMode !== 'anonymous') return null;

  const { data, error } = await supabase.auth.signInAnonymously({
    options: {
      data: {
        display_name: 'Aurora Listener',
      },
    },
  });

  if (error) throw error;
  return data.session;
}

export async function getSupabaseUser() {
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}
