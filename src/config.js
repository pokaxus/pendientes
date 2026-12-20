// Datos PÚBLICOS de tu proyecto de Supabase (Project Settings → API).
// No son secretos: la seguridad la ponen el inicio de sesión y las políticas RLS.
// Las claves privadas (TMDB, IGDB, Google Books) van SOLO en la Edge Function.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || ''; // "publishable" o "anon" key
