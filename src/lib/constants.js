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

// Campos editables específicos de cada categoría (además de título, año y portada)
export const DETAIL_FIELDS = {
  peliculas: [{ key: 'durationMin', label: 'Duración (min)', type: 'number' }],
  series: [
    { key: 'totalSeasons', label: 'Temporadas totales', type: 'number' },
    { key: 'episodes', label: 'Episodios de la temporada', type: 'number' },
    { key: 'episodeMin', label: 'Duración del episodio (min)', type: 'number' },
  ],
  videojuegos: [{ key: 'hoursToBeat', label: 'Horas para completarlo', type: 'number' }],
  libros: [
    { key: 'author', label: 'Autor', type: 'text' },
    { key: 'pages', label: 'Páginas', type: 'number' },
  ],
};
