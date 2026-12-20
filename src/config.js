// Datos PÚBLICOS de tu proyecto de Supabase (Project Settings → API / Data API).
// No son secretos: la seguridad la ponen el inicio de sesión y las políticas RLS.
// Las claves privadas (TMDB, IGDB, Google Books) van SOLO en la Edge Function.
//
// Pega aquí tus valores (ver CONFIGURACION.md, paso 1):
const PROJECT_URL = 'https://fugnxfhwnxxocgsgmxem.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_vBUHMVivb4627Ym0UF35Qw_cQZHirYW';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || PROJECT_URL;
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || PUBLISHABLE_KEY;
