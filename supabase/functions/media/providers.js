// Búsqueda y datos de TMDB, IGDB, Open Library y Google Books.
// JavaScript sin dependencias: lo usa la Edge Function (Deno) y se puede probar con Node.
// `env` lleva las claves: TMDB_TOKEN, IGDB_CLIENT_ID, IGDB_CLIENT_SECRET, GOOGLE_BOOKS_KEY (opcional).

export class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const USER_AGENT = 'Pendientes/1.0 (app personal)';

async function getJson(url, init = {}) {
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ProviderError(`No se pudo conectar con ${new URL(url).hostname}`);
  }
  const host = new URL(url).hostname;
  if (res.status === 429) throw new ProviderError(`${host} ha limitado las consultas; prueba en un rato`, 429);
  if (!res.ok) throw new ProviderError(`${host} respondió ${res.status}`);
  return res.json();
}

const yearOf = (date) => (date ? Number(String(date).slice(0, 4)) || null : null);
const requireEnv = (env, key) => {
  if (!env[key]) throw new ProviderError(`Falta configurar ${key} en la función`, 500);
  return env[key];
};

// ---------- TMDB (películas y series) ----------

const TMDB_IMG = 'https://image.tmdb.org/t/p/w780';
const tmdbImg = (path) => (path ? TMDB_IMG + path : '');

function tmdb(env, path, params = {}) {
  const token = requireEnv(env, 'TMDB_TOKEN');
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set('language', 'es-ES');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers = { accept: 'application/json' };
  // Acepta tanto el "API Read Access Token" (largo) como la "API Key" v3 (corta)
  if (token.length > 40) headers.Authorization = `Bearer ${token}`;
  else url.searchParams.set('api_key', token);
  return getJson(url, { headers });
}

async function searchMovies(env, query) {
  const data = await tmdb(env, '/search/movie', { query });
  return data.results.slice(0, 12).map((r) => ({
    source: 'tmdb',
    externalId: String(r.id),
    title: r.title,
    year: yearOf(r.release_date),
    coverUrl: tmdbImg(r.poster_path),
    subtitle: r.original_title !== r.title ? r.original_title : '',
  }));
}

async function movieDetails(env, id) {
  const m = await tmdb(env, `/movie/${encodeURIComponent(id)}`);
  return {
    source: 'tmdb',
    externalId: String(m.id),
    title: m.title,
    year: yearOf(m.release_date),
    coverUrl: tmdbImg(m.poster_path),
    details: { durationMin: m.runtime || null },
  };
}

async function searchSeries(env, query) {
  const data = await tmdb(env, '/search/tv', { query });
  return data.results.slice(0, 12).map((r) => ({
    source: 'tmdb',
    externalId: String(r.id),
    title: r.name,
    year: yearOf(r.first_air_date),
    coverUrl: tmdbImg(r.poster_path),
    subtitle: r.original_name !== r.name ? r.original_name : '',
  }));
}

async function seriesDetails(env, id, seasonNumber) {
  const n = Math.max(1, Math.floor(Number(seasonNumber)) || 1);
  const tv = await tmdb(env, `/tv/${encodeURIComponent(id)}`);
  let season = null;
  try {
    season = await tmdb(env, `/tv/${encodeURIComponent(id)}/season/${n}`);
  } catch {
    // La temporada puede no existir todavía; se devuelven los datos de la serie
  }
  const runtimes = (season?.episodes || []).map((e) => e.runtime).filter(Boolean);
  const avg = runtimes.length ? Math.round(runtimes.reduce((a, b) => a + b, 0) / runtimes.length) : null;
  const summary = (tv.seasons || []).find((s) => s.season_number === n);
  return {
    source: 'tmdb',
    externalId: String(tv.id),
    title: tv.name,
    season: n,
    year: yearOf(season?.air_date || summary?.air_date || tv.first_air_date),
    coverUrl: tmdbImg(season?.poster_path || summary?.poster_path || tv.poster_path),
    details: {
      totalSeasons: tv.number_of_seasons || null,
      episodes: season?.episodes?.length || summary?.episode_count || null,
      episodeMin: avg || tv.episode_run_time?.[0] || null,
    },
  };
}

// ---------- IGDB (videojuegos) ----------

let igdbToken = null; // { value, expiresAt } — se reutiliza mientras la función siga viva

async function igdb(env, endpoint, body) {
  const clientId = requireEnv(env, 'IGDB_CLIENT_ID');
  const secret = requireEnv(env, 'IGDB_CLIENT_SECRET');
  if (!igdbToken || igdbToken.expiresAt < Date.now() + 60_000) {
    const url = new URL('https://id.twitch.tv/oauth2/token');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('client_secret', secret);
    url.searchParams.set('grant_type', 'client_credentials');
    const t = await getJson(url, { method: 'POST' });
    igdbToken = { value: t.access_token, expiresAt: Date.now() + t.expires_in * 1000 };
  }
  return getJson(`https://api.igdb.com/v4/${endpoint}`, {
    method: 'POST',
    headers: { 'Client-ID': clientId, Authorization: `Bearer ${igdbToken.value}`, Accept: 'application/json' },
    body,
  });
}

const igdbCover = (cover) =>
  cover?.image_id ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${cover.image_id}.jpg` : '';
const igdbYear = (ts) => (ts ? new Date(ts * 1000).getUTCFullYear() : null);
const igdbQuote = (s) => s.replace(/["\\]/g, ' ');

async function searchGames(env, query) {
  const games = await igdb(
    env,
    'games',
    `search "${igdbQuote(query)}"; fields name,first_release_date,cover.image_id,platforms.abbreviation; limit 12;`,
  );
  return games.map((g) => ({
    source: 'igdb',
    externalId: String(g.id),
    title: g.name,
    year: igdbYear(g.first_release_date),
    coverUrl: igdbCover(g.cover),
    subtitle: (g.platforms || []).map((p) => p.abbreviation).filter(Boolean).slice(0, 4).join(', '),
  }));
}

async function gameDetails(env, id) {
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) throw new ProviderError('Identificador de juego no válido', 400);
  const [games, times] = await Promise.all([
    igdb(env, 'games', `fields name,first_release_date,cover.image_id; where id = ${gameId};`),
    igdb(env, 'game_time_to_beats', `fields hastily,normally,completely; where game_id = ${gameId};`).catch(() => []),
  ]);
  const g = games[0];
  if (!g) throw new ProviderError('Juego no encontrado', 404);
  const t = times[0] || {};
  const seconds = t.normally || t.hastily || t.completely; // IGDB da segundos
  return {
    source: 'igdb',
    externalId: String(g.id),
    title: g.name,
    year: igdbYear(g.first_release_date),
    coverUrl: igdbCover(g.cover),
    details: { hoursToBeat: seconds ? Math.max(1, Math.round(seconds / 3600)) : null },
  };
}

// ---------- Libros: Open Library, con Google Books de respaldo ----------

async function openLibrarySearch(query) {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,isbn');
  url.searchParams.set('limit', '12');
  url.searchParams.set('lang', 'es');
  const data = await getJson(url, { headers: { 'User-Agent': USER_AGENT } });
  return (data.docs || []).map((d) => ({
    source: 'openlibrary',
    externalId: d.key,
    title: d.title,
    year: d.first_publish_year || null,
    coverUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '',
    subtitle: (d.author_name || []).slice(0, 2).join(', '),
    isbn: (d.isbn || []).slice(0, 3),
    details: { author: (d.author_name || []).slice(0, 2).join(', '), pages: d.number_of_pages_median || null },
  }));
}

function googleCover(links) {
  const url = links?.thumbnail || links?.smallThumbnail || '';
  return url.replace(/^http:/, 'https:').replace('&edge=curl', '');
}

async function googleBooksSearch(env, q, max = 12) {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', q);
  url.searchParams.set('maxResults', String(max));
  if (env.GOOGLE_BOOKS_KEY) url.searchParams.set('key', env.GOOGLE_BOOKS_KEY);
  const data = await getJson(url);
  return (data.items || []).map((it) => {
    const v = it.volumeInfo || {};
    const author = (v.authors || []).slice(0, 2).join(', ');
    return {
      source: 'googlebooks',
      externalId: it.id,
      title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title,
      year: yearOf(v.publishedDate),
      coverUrl: googleCover(v.imageLinks),
      subtitle: author,
      details: { author, pages: v.pageCount || null },
    };
  });
}

async function searchBooks(env, query) {
  let results = [];
  try {
    results = await openLibrarySearch(query);
  } catch {
    // Si Open Library falla, se usa Google Books
  }
  if (results.length) return results;
  return googleBooksSearch(env, query);
}

// Completa con Google Books la portada o las páginas que falten
async function bookDetails(env, book) {
  if (!book?.title) throw new ProviderError('Faltan los datos del libro', 400);
  const result = { ...book, details: { ...book.details } };
  delete result.subtitle;
  delete result.isbn;
  if (result.coverUrl && result.details.pages) return result;
  const queries = [];
  for (const isbn of book.isbn || []) queries.push(`isbn:${isbn}`);
  const author = book.details?.author?.split(',')[0];
  queries.push(`intitle:${book.title}${author ? ` inauthor:${author}` : ''}`);
  for (const q of queries) {
    let match;
    try {
      [match] = await googleBooksSearch(env, q, 1);
    } catch {
      break;
    }
    if (!match) continue;
    result.coverUrl ||= match.coverUrl;
    result.details.pages ||= match.details.pages;
    result.year ||= match.year;
    if (result.coverUrl && result.details.pages) break;
  }
  return result;
}

// ---------- Punto de entrada ----------

export async function handle(body, env) {
  const { action, category } = body || {};
  if (action === 'search') {
    const query = String(body.query || '').trim().slice(0, 120);
    if (query.length < 2) return [];
    switch (category) {
      case 'peliculas': return searchMovies(env, query);
      case 'series': return searchSeries(env, query);
      case 'videojuegos': return searchGames(env, query);
      case 'libros': return searchBooks(env, query);
    }
  }
  if (action === 'details') {
    switch (category) {
      case 'peliculas': return movieDetails(env, body.id);
      case 'series': return seriesDetails(env, body.id, body.season);
      case 'videojuegos': return gameDetails(env, body.id);
      case 'libros': return bookDetails(env, body.book);
    }
  }
  throw new ProviderError('Petición no válida', 400);
}
