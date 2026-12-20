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

import { estimateBook, estimateGame, igdbTagWeights, steamTagWeights } from './estimates.js';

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

// TMDB devuelve algunos géneros de series sin traducir
const TV_GENRES_ES = {
  'Action & Adventure': 'Acción y aventura',
  'Sci-Fi & Fantasy': 'Ciencia ficción y fantasía',
  'War & Politics': 'Bélica y política',
  Kids: 'Infantil',
  News: 'Noticias',
  Soap: 'Telenovela',
  Talk: 'Entrevistas',
};
const tmdbGenres = (genres) => (genres || []).map((g) => TV_GENRES_ES[g.name] || g.name).filter(Boolean);
// Las notas se guardan sobre 100
const tmdbScore = (x) => (x.vote_count > 0 && x.vote_average ? Math.round(x.vote_average * 10) : null);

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
    details: { durationMin: m.runtime || null, score: tmdbScore(m), genres: tmdbGenres(m.genres) },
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
      score: tmdbScore(tv),
      genres: tmdbGenres(tv.genres),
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

// Géneros y temas de IGDB (en inglés) traducidos al español
const GAME_GENRES_ES = {
  'Point-and-click': 'Aventura gráfica',
  Fighting: 'Lucha',
  Shooter: 'Disparos',
  Music: 'Musical',
  Platform: 'Plataformas',
  Puzzle: 'Puzles',
  Racing: 'Carreras',
  'Real Time Strategy (RTS)': 'Estrategia en tiempo real',
  'Role-playing (RPG)': 'Rol',
  Simulator: 'Simulación',
  Sport: 'Deportes',
  Strategy: 'Estrategia',
  'Turn-based strategy (TBS)': 'Estrategia por turnos',
  Tactical: 'Táctico',
  "Hack and slash/Beat 'em up": 'Hack and slash',
  'Quiz/Trivia': 'Preguntas',
  Pinball: 'Pinball',
  Adventure: 'Aventura',
  Indie: 'Indie',
  Arcade: 'Arcade',
  'Visual Novel': 'Novela visual',
  'Card & Board Game': 'Cartas y tablero',
  MOBA: 'MOBA',
  // Temas
  Action: 'Acción',
  Fantasy: 'Fantasía',
  'Science fiction': 'Ciencia ficción',
  Horror: 'Terror',
  Thriller: 'Thriller',
  Survival: 'Supervivencia',
  Historical: 'Histórico',
  Stealth: 'Sigilo',
  Comedy: 'Comedia',
  Drama: 'Drama',
  Sandbox: 'Sandbox',
  'Open world': 'Mundo abierto',
  Warfare: 'Bélico',
  Party: 'Party',
  '4X (explore, expand, exploit, and exterminate)': '4X',
  Mystery: 'Misterio',
  Romance: 'Romance',
  Kids: 'Infantil',
  Educational: 'Educativo',
};
const gameGenres = (g) =>
  [...new Set([...(g.genres || []), ...(g.themes || [])].map((x) => GAME_GENRES_ES[x.name]).filter(Boolean))].slice(0, 6);

const PLATFORM_NAMES = { 'PC (Microsoft Windows)': 'PC', 'Xbox Series X|S': 'Xbox Series' };
const gamePlatforms = (g) => (g.platforms || []).map((p) => PLATFORM_NAMES[p.name] || p.name).filter(Boolean);

// Identificador de Steam del juego, si IGDB lo conoce
function steamAppId(external) {
  const ext = (external || []).find((e) => e.category === 1 || e.external_game_source === 1);
  return ext?.uid && /^\d+$/.test(ext.uid) ? ext.uid : null;
}

// Precio actual en Steam (España), si el juego está allí. Devuelve null si no se sabe.
async function steamPrice(appId) {
  if (!appId) return null;
  try {
    const url = `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=es&l=spanish&filters=price_overview,basic`;
    const data = (await getJson(url, { headers: { 'User-Agent': USER_AGENT } }))[appId];
    if (!data?.success) return null;
    if (data.data?.is_free) return 0;
    const p = data.data?.price_overview;
    return p?.currency === 'EUR' ? p.final / 100 : null;
  } catch {
    return null;
  }
}

// Etiquetas que votan los jugadores en Steam, con su número de votos (SteamSpy, gratis)
async function steamTags(appId) {
  if (!appId) return {};
  try {
    const data = await getJson(`https://steamspy.com/api.php?request=appdetails&appid=${appId}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    return data?.tags && !Array.isArray(data.tags) ? data.tags : {};
  } catch {
    return {};
  }
}

async function gameDetails(env, id) {
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) throw new ProviderError('Identificador de juego no válido', 400);
  const fields = [
    'name', 'first_release_date', 'cover.image_id', 'genres.name', 'themes.name', 'platforms.name',
    'total_rating', 'total_rating_count',
  ].join(',');
  const [games, times, external] = await Promise.all([
    igdb(env, 'games', `fields ${fields}; where id = ${gameId};`),
    igdb(env, 'game_time_to_beats', `fields hastily,normally,completely; where game_id = ${gameId};`).catch(() => []),
    // Enlaces a tiendas (para el precio de Steam); si falla, solo se pierde el precio
    igdb(env, 'external_games', `fields *; where game = ${gameId}; limit 50;`).catch(() => []),
  ]);
  const g = games[0];
  if (!g) throw new ProviderError('Juego no encontrado', 404);
  const t = times[0] || {};
  const seconds = t.normally || t.hastily || t.completely; // IGDB da segundos
  const appId = steamAppId(external);
  const [price, votes] = await Promise.all([steamPrice(appId), steamTags(appId)]);
  // Características estimadas: con las etiquetas de Steam si las hay; si no, con IGDB
  const steam = steamTagWeights(votes);
  const estimates = estimateGame(Object.keys(steam).length ? steam : igdbTagWeights(g));
  return {
    source: 'igdb',
    externalId: String(g.id),
    title: g.name,
    year: igdbYear(g.first_release_date),
    coverUrl: igdbCover(g.cover),
    details: {
      hoursToBeat: seconds ? Math.max(1, Math.round(seconds / 3600)) : null,
      price,
      score: g.total_rating_count > 0 && g.total_rating ? Math.round(g.total_rating) : null,
      genres: gameGenres(g),
      platforms: gamePlatforms(g),
      ...estimates,
    },
  };
}

// ---------- Libros: Open Library, con Google Books de respaldo ----------

// Las materias de Open Library y las categorías de Google Books son muchas y en inglés:
// se traducen a un conjunto corto de géneros en español
const BOOK_GENRES = [
  [/^science fiction|fiction, science fiction|ciencia ficci/, 'Ciencia ficción'],
  [/^fantasy|fiction, fantasy|novela fant[aá]stica|^fantas[ií]a/, 'Fantasía'],
  [/dystopia|distop/, 'Distopía'],
  [/magic realism|realismo m[aá]gico/, 'Realismo mágico'],
  [/^horror|fiction, horror|ghost stories|^terror/, 'Terror'],
  [/^thriller|fiction, thrillers|^suspense/, 'Thriller'],
  [/detective and mystery|^mystery fiction|fiction, mystery|^detective|crime fiction|novela polic/, 'Policíaca'],
  [/^romance fiction|fiction, romance|^love stories|novela rom[aá]ntica/, 'Romántica'],
  [/historical fiction|fiction, historical|novela hist[oó]rica/, 'Novela histórica'],
  [/^adventure|fiction, action & adventure|^aventuras?$/, 'Aventura'],
  [/^humou?r|^satire|^humor[ií]stic/, 'Humor'],
  [/^graphic novels$|^manga$|^c[oó]mics?$|^novela gr[aá]fica/, 'Cómic'],
  [/^poetry|^poes[ií]a/, 'Poesía'],
  [/^drama$|^teatro/, 'Teatro'],
  [/^biography|^autobiograph|^memoirs?$|^biograf/, 'Biografía'],
  [/^history$|^historia$|^world history/, 'Historia'],
  [/^philosophy|^filosof/, 'Filosofía'],
  [/^science$|^science \/|^ciencia$|^physics|^astronomy|^biology/, 'Ciencia'],
  [/^psychology$|^psicolog/, 'Psicología'],
  [/^self-help|^autoayuda/, 'Autoayuda'],
  [/^essays?$|^ensayos?$/, 'Ensayo'],
  [/^young adult fiction|^juvenile fiction|^novela juvenil/, 'Juvenil'],
  [/^children's (fiction|stories)|^literatura infantil/, 'Infantil'],
];

export function bookGenres(subjects) {
  const list = (subjects || []).slice(0, 80).map((x) => String(x).toLowerCase());
  const found = BOOK_GENRES.filter(([re]) => list.some((x) => re.test(x))).map(([, g]) => g);
  if (!found.length && list.some((x) => /^fiction|^novela|^ficci[oó]n|^narrativa/.test(x))) found.push('Narrativa');
  return found.slice(0, 4);
}

// Materias y valoraciones de una obra de Open Library
// Sinopsis en texto plano: sin HTML, sin enlaces de Open Library y con un tamaño razonable
export function cleanSynopsis(text) {
  let t = String(typeof text === 'object' && text ? text.value ?? '' : text ?? '');
  t = t
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*\[\d+\]:\s*\S+.*$/gm, '') // referencias de enlaces de Open Library
    .replace(/\*{1,3}([^*\n]+)\*{1,3}/g, '$1') // negritas y cursivas en Markdown
    .replace(/<br\s*\/?>|<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\n-{3,}[\s\S]*$/, '') // Open Library pone enlaces y notas tras una línea de guiones
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\(\s*\[?source\]?[^)]*\)/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return t.length > 2500 ? t.slice(0, 2500).replace(/\s+\S*$/, '') + '…' : t;
}

// ¿Parece español? Cuenta palabras frecuentes de cada idioma
export function looksSpanish(text) {
  const words = String(text).toLowerCase().match(/[a-záéíóúñü]+/g) || [];
  const es = new Set(['el', 'la', 'los', 'las', 'que', 'de', 'del', 'y', 'en', 'un', 'una', 'su', 'por', 'con', 'para', 'es']);
  const en = new Set(['the', 'and', 'of', 'to', 'in', 'a', 'his', 'her', 'is', 'with', 'for', 'that']);
  let a = 0;
  let b = 0;
  for (const w of words) {
    if (es.has(w)) a++;
    else if (en.has(w)) b++;
  }
  return a > b;
}

async function openLibraryWork(key) {
  if (!/^\/works\/OL\d+W$/.test(key || '')) return {};
  const headers = { 'User-Agent': USER_AGENT };
  const [work, ratings] = await Promise.all([
    getJson(`https://openlibrary.org${key}.json`, { headers }).catch(() => ({})),
    getJson(`https://openlibrary.org${key}/ratings.json`, { headers }).catch(() => ({})),
  ]);
  const r = ratings.summary || {};
  return {
    genres: bookGenres(work.subjects),
    score: r.count > 0 && r.average ? Math.round(r.average * 20) : null, // de 1-5 a 0-100
    synopsis: cleanSynopsis(work.description),
  };
}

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

async function googleBooksSearch(env, q, max = 12, lang = '') {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', q);
  url.searchParams.set('maxResults', String(max));
  if (lang) url.searchParams.set('langRestrict', lang);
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
      details: {
        author,
        pages: v.pageCount || null,
        score: v.ratingsCount > 0 && v.averageRating ? Math.round(v.averageRating * 20) : null,
        genres: bookGenres(v.categories),
        synopsis: cleanSynopsis(v.description),
      },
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

const plain = (t) =>
  String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Resumen del artículo de la Wikipedia en español sobre el libro, si lo hay.
// Vale un artículo cuyo título coincide con el del libro, o uno que nombra al autor al principio
// sin ser el artículo del propio autor.
async function wikipediaSynopsis(title, author) {
  const surnames = String(author || '')
    .split(',')
    .map((a) => plain(a).split(' ').pop())
    .filter((x) => x && x.length > 2);
  const api = 'https://es.wikipedia.org/w/api.php';
  const headers = { 'User-Agent': USER_AGENT };
  const query = (params) => {
    const url = new URL(api);
    for (const [k, v] of Object.entries({ ...params, action: 'query', format: 'json' })) url.searchParams.set(k, v);
    return getJson(url, { headers });
  };
  try {
    const found = (await query({ list: 'search', srsearch: `${title} ${surnames[surnames.length - 1] || ''}`.trim(), srlimit: '6' })).query?.search || [];
    if (!found.length) return '';
    const data = await query({ prop: 'extracts', exintro: '1', explaintext: '1', exlimit: '6', redirects: '1', titles: found.map((f) => f.title).join('|') });
    // Las redirecciones cambian el título: se sigue el rastro para emparejar
    const redirect = Object.fromEntries((data.query?.redirects || []).map((r) => [r.from, r.to]));
    const pages = Object.values(data.query?.pages || {});
    for (const f of found) {
      const name = redirect[f.title] || f.title;
      const text = pages.find((p) => p.title === name)?.extract || '';
      if (text.length < 80) continue;
      const pageTitle = plain(name);
      if (pageTitle === plain(title)) return cleanSynopsis(text);
      const isAuthorPage = surnames.some((x) => pageTitle.split(' ').includes(x));
      const start = plain(text.slice(0, 500));
      const namesAuthor = surnames.some((x) => start.includes(x));
      const isBook = /\b(novela|libro|obra|ensayo|saga|cuento|relato|poemario)\b/.test(start);
      if (!isAuthorPage && namesAuthor && isBook) return cleanSynopsis(text);
    }
  } catch {
    // Sin Wikipedia no pasa nada: se usa la sinopsis que haya
  }
  return '';
}

// Completa géneros, nota y sinopsis con la obra de Open Library, y lo que falte con Google Books.
// De las sinopsis encontradas se prefiere una en español.
async function bookDetails(env, book) {
  if (!book?.title) throw new ProviderError('Faltan los datos del libro', 400);
  const result = { ...book, details: { ...book.details } };
  delete result.subtitle;
  delete result.isbn;
  const d = result.details;
  const synopses = d.synopsis ? [d.synopsis] : [];
  if (book.source === 'openlibrary') {
    const work = await openLibraryWork(book.externalId);
    if (!d.genres?.length) d.genres = work.genres || [];
    d.score ??= work.score ?? null;
    if (work.synopsis) synopses.push(work.synopsis);
  }
  const hasSpanish = () => synopses.some(looksSpanish);
  const complete = () => result.coverUrl && d.pages && d.genres?.length && hasSpanish();
  if (!complete()) {
    const author = book.details?.author?.split(',')[0];
    const byTitle = `intitle:${book.title}${author ? ` inauthor:${author}` : ''}`;
    const queries = [...(book.isbn || []).map((isbn) => [`isbn:${isbn}`]), [byTitle, 'es'], [byTitle]];
    for (const [q, lang] of queries) {
      let match;
      try {
        [match] = await googleBooksSearch(env, q, 1, lang);
      } catch {
        break;
      }
      if (!match) continue;
      result.coverUrl ||= match.coverUrl;
      d.pages ||= match.details.pages;
      if (!d.genres?.length) d.genres = match.details.genres;
      d.score ??= match.details.score;
      if (match.details.synopsis) synopses.push(match.details.synopsis);
      result.year ||= match.year;
      if (complete()) break;
    }
  }
  if (!hasSpanish()) {
    const wiki = await wikipediaSynopsis(book.title, book.details?.author);
    if (wiki) synopses.push(wiki);
  }
  d.synopsis = synopses.find(looksSpanish) || synopses[0] || '';
  // Características estimadas con los géneros y las páginas (solo las que tengan pistas)
  for (const [k, v] of Object.entries(estimateBook(d.genres, d.pages))) d[k] ??= v;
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
