// Datos automáticos a través de la Edge Function "media"
import { supabase } from './supabase.js';

export const SOURCE_LABEL = {
  tmdb: 'TMDB',
  igdb: 'IGDB',
  openlibrary: 'Open Library',
  googlebooks: 'Google Books',
};

export const SEARCH_HINT = {
  peliculas: 'TMDB',
  series: 'TMDB',
  videojuegos: 'IGDB',
  libros: 'Open Library y Google Books',
};

async function call(body) {
  if (!supabase) throw new Error('Configura Supabase para buscar datos automáticamente.');
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) throw new Error('Inicia sesión (botón Cuenta) para buscar datos automáticamente.');
  const { data, error } = await supabase.functions.invoke('media', { body });
  if (error) {
    let message = error.message;
    try {
      message = (await error.context.json()).error || message;
    } catch {
      // respuesta sin JSON
    }
    throw new Error(message);
  }
  return data;
}

export const searchMedia = (category, query) => call({ action: 'search', category, query });

export function fetchDetails(category, result, season) {
  if (category === 'libros') return call({ action: 'details', category, book: result });
  return call({ action: 'details', category, id: result.externalId, season });
}
