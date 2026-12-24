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

// Opción de añadir algo ya terminado que no estaba apuntado
export const DONE_LABEL = {
  peliculas: 'Ya la he visto',
  series: 'Ya la he visto',
  videojuegos: 'Ya lo he jugado',
  libros: 'Ya lo he leído',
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
    // Características del juego, de 0 a 100 (estimadas con etiquetas de Steam o IGDB, editables).
    // "ai" es su clave en la respuesta de la IA y "hint" explica a la IA qué significan 0 y 100.
    { key: 'intensity', label: 'Intensidad', type: 'scale', ai: 'intensidad', hint: '0 = muy relajado y tranquilo; 100 = tensión y frenetismo constantes' },
    { key: 'difficulty', label: 'Dificultad', type: 'scale', ai: 'dificultad', hint: '0 = muy fácil, imposible perder; 100 = extremadamente exigente' },
    { key: 'narrative', label: 'Carga narrativa', type: 'scale', ai: 'carga_narrativa', hint: '0 = casi sin texto ni escenas; 100 = mucho diálogo, texto y cinemáticas' },
    { key: 'complexity', label: 'Complejidad', type: 'scale', ai: 'complejidad', hint: '0 = mecánicas muy simples; 100 = sistemas profundos con mucho que aprender' },
    { key: 'linearity', label: 'Linealidad', type: 'scale', ai: 'linealidad', hint: '0 = totalmente abierto y libre; 100 = camino único guiado' },
    { key: 'pace', label: 'Ritmo', type: 'scale', ai: 'ritmo', hint: '0 = pausado, sin prisa; 100 = acción continua sin respiro' },
    { key: 'exploration', label: 'Exploración', type: 'scale', ai: 'exploracion', hint: '0 = nada que explorar; 100 = explorar es el núcleo del juego' },
    { key: 'combat', label: 'Combate', type: 'scale', ai: 'combate', hint: '0 = sin combate; 100 = el combate lo es casi todo' },
    { key: 'randomness', label: 'Aleatoriedad', type: 'scale', ai: 'aleatoriedad', hint: '0 = todo fijo y predecible; 100 = cada partida es distinta por azar' },
    { key: 'plotImportance', label: 'Importancia de la trama', type: 'scale', ai: 'importancia_trama', hint: '0 = la historia es irrelevante; 100 = la historia es lo principal' },
    {
      key: 'progression',
      label: 'Tipo de progresión',
      type: 'options',
      ai: 'tipo_progresion',
      options: ['Lineal', 'Por niveles', 'Mundo abierto', 'Semiabierto', 'Metroidvania', 'Roguelike', 'Por misiones', 'Sandbox', 'Por turnos', 'Narrativa ramificada'],
    },
    {
      key: 'saveType',
      label: 'Tipo de guardado',
      type: 'options',
      ai: 'tipo_guardado',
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
    { key: 'readingComplexity', label: 'Complejidad de lectura', type: 'scale', ai: 'complejidad_lectura', hint: '0 = lectura muy sencilla; 100 = prosa y estructura muy exigentes' },
    { key: 'pace', label: 'Ritmo', type: 'scale', ai: 'ritmo', hint: '0 = muy pausado; 100 = los acontecimientos se suceden sin parar' },
    { key: 'dialogue', label: 'Diálogos', type: 'scale', ai: 'dialogos', hint: '0 = casi sin diálogos; 100 = predominan los diálogos' },
    { key: 'descriptiveness', label: 'Descriptividad', type: 'scale', ai: 'descriptividad', hint: '0 = apenas describe; 100 = descripciones muy extensas y detalladas' },
    { key: 'action', label: 'Acción', type: 'scale', ai: 'accion', hint: '0 = sin acción; 100 = acción constante' },
    { key: 'humor', label: 'Humor', type: 'scale', ai: 'humor', hint: '0 = nada de humor; 100 = muy divertido de principio a fin' },
    { key: 'characters', label: 'Personajes', type: 'scale', ai: 'personajes', hint: '0 = personajes planos o poco importantes; 100 = personajes muy profundos y memorables' },
    { key: 'hookiness', label: 'Enganche', type: 'scale', ai: 'enganchabilidad', hint: '0 = cuesta seguir leyendo; 100 = imposible soltarlo' },
  ],
};

// Categorías que guardan géneros y nota media
export const HAS_GENRES = new Set(
  Object.keys(DETAIL_FIELDS).filter((c) => DETAIL_FIELDS[c].some((f) => f.key === 'genres')),
);
