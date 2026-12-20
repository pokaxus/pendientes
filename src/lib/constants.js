export const CATEGORIES = [
  { id: 'peliculas', label: 'Películas', singular: 'película', icon: '🎬' },
  { id: 'series', label: 'Series', singular: 'serie', icon: '📺' },
  { id: 'videojuegos', label: 'Videojuegos', singular: 'videojuego', icon: '🎮' },
  { id: 'libros', label: 'Libros', singular: 'libro', icon: '📚' },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const CAPACITY = { 1: 3, 2: 5, 3: Infinity };

export const LEVELS = {
  1: { name: 'Nivel 1', hint: 'Lo que priorizo ahora' },
  2: { name: 'Nivel 2', hint: 'Los que más ganas tengo' },
  3: { name: 'Nivel 3', hint: 'Resto de pendientes' },
};

export const STATUS_LABEL = {
  pendiente: 'Pendiente',
  completada: 'Completada',
  abandonada: 'Abandonada',
};

// Nota media del público (0-100) y géneros (lista de textos)
const SCORE = { key: 'score', label: 'Nota media (0-100)', type: 'number', max: 100, decimals: 0 };
const GENRES = { key: 'genres', label: 'Géneros (separados por comas)', type: 'list' };

// Campos editables específicos de cada categoría (además de título, año y portada)
export const DETAIL_FIELDS = {
  peliculas: [{ key: 'durationMin', label: 'Duración (min)', type: 'number' }, SCORE, GENRES],
  series: [
    { key: 'totalSeasons', label: 'Temporadas totales', type: 'number' },
    { key: 'episodes', label: 'Episodios de la temporada', type: 'number' },
    { key: 'episodeMin', label: 'Duración del episodio (min)', type: 'number' },
    SCORE,
    GENRES,
  ],
  videojuegos: [
    { key: 'platform', label: 'Plataforma en la que jugarás', type: 'text', suggest: 'platforms' },
    { key: 'hoursToBeat', label: 'Duración estimada (h)', type: 'number' },
    { key: 'price', label: 'Precio (€)', type: 'number', decimals: 2 },
    SCORE,
    GENRES,
    { key: 'platforms', label: 'Plataformas disponibles (separadas por comas)', type: 'list' },
    // Características del juego, de 0 a 100 (estimadas con etiquetas de Steam o IGDB, editables)
    { key: 'intensity', label: 'Intensidad', type: 'scale' },
    { key: 'difficulty', label: 'Dificultad', type: 'scale' },
    { key: 'narrative', label: 'Carga narrativa', type: 'scale' },
    { key: 'complexity', label: 'Complejidad', type: 'scale' },
    { key: 'linearity', label: 'Linealidad', type: 'scale' },
    { key: 'pace', label: 'Ritmo', type: 'scale' },
    { key: 'exploration', label: 'Exploración', type: 'scale' },
    { key: 'combat', label: 'Combate', type: 'scale' },
    { key: 'randomness', label: 'Aleatoriedad', type: 'scale' },
    { key: 'plotImportance', label: 'Importancia de la trama', type: 'scale' },
    {
      key: 'progression',
      label: 'Tipo de progresión',
      type: 'options',
      options: ['Lineal', 'Por niveles', 'Mundo abierto', 'Semiabierto', 'Metroidvania', 'Roguelike', 'Por misiones', 'Sandbox', 'Por turnos', 'Narrativa ramificada'],
    },
    {
      key: 'saveType',
      label: 'Tipo de guardado',
      type: 'options',
      options: ['Automático', 'Libre (en cualquier momento)', 'Puntos de control', 'Puntos de guardado fijos', 'Suspender partida', 'Sin guardado (partidas cortas)'],
    },
  ],
  libros: [
    { key: 'author', label: 'Autor', type: 'text' },
    { key: 'pages', label: 'Páginas', type: 'number' },
    { key: 'chapters', label: 'Capítulos', type: 'number' },
    SCORE,
    GENRES,
    { key: 'synopsis', label: 'Sinopsis', type: 'longtext' },
    // Características del libro, de 0 a 100 (estimadas con sus géneros, editables)
    { key: 'readingComplexity', label: 'Complejidad de lectura', type: 'scale' },
    { key: 'pace', label: 'Ritmo', type: 'scale' },
    { key: 'dialogue', label: 'Diálogos', type: 'scale' },
    { key: 'descriptiveness', label: 'Descriptividad', type: 'scale' },
    { key: 'action', label: 'Acción', type: 'scale' },
    { key: 'humor', label: 'Humor', type: 'scale' },
    { key: 'characters', label: 'Personajes', type: 'scale' },
    { key: 'hookiness', label: 'Enganche', type: 'scale' },
  ],
};

// Categorías que guardan géneros y nota media
export const HAS_GENRES = new Set(
  Object.keys(DETAIL_FIELDS).filter((c) => DETAIL_FIELDS[c].some((f) => f.key === 'genres')),
);
