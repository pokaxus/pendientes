// Supabase Edge Function "media": hace de intermediario con TMDB, IGDB y los
// servicios de libros para que las claves secretas nunca lleguen al navegador.
// Solo responde a usuarios con sesión iniciada en la app.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, ProviderError } from './providers.js';

const env = {
  TMDB_TOKEN: Deno.env.get('TMDB_TOKEN') ?? '',
  IGDB_CLIENT_ID: Deno.env.get('IGDB_CLIENT_ID') ?? '',
  IGDB_CLIENT_SECRET: Deno.env.get('IGDB_CLIENT_SECRET') ?? '',
  GOOGLE_BOOKS_KEY: Deno.env.get('GOOGLE_BOOKS_KEY') ?? '',
};

// Orígenes permitidos separados por comas (vacío = cualquiera)
const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = !allowedOrigins.length || (origin && allowedOrigins.includes(origin));
  return {
    'Access-Control-Allow-Origin': allowed ? origin || '*' : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('Origin'));
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data, error } = token ? await supabase.auth.getUser(token) : { data: null, error: true };
  if (error || !data?.user) return json({ error: 'Inicia sesión en la app para buscar datos.' }, 401);

  try {
    return json(await handle(await req.json(), env));
  } catch (e) {
    const status = e instanceof ProviderError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : 'Error inesperado' }, status);
  }
});
