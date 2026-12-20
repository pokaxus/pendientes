import { describe, expect, it } from 'vitest';
import { cleanDetails, cleanList } from './rules.js';
import { bookGenres } from '../../supabase/functions/media/providers.js';

describe('géneros y nota media', () => {
  it('limpia la lista de géneros desde texto o array', () => {
    expect(cleanList(' drama,  Ciencia   ficción, , DRAMA ')).toEqual(['Drama', 'Ciencia ficción']);
    expect(cleanList(['Terror', 'terror', ''])).toEqual(['Terror']);
    expect(cleanList(undefined)).toEqual([]);
  });

  it('acota la nota media a 0-10 con un decimal', () => {
    expect(cleanDetails('peliculas', { score: '7.86', genres: 'Drama' })).toEqual({
      durationMin: null,
      score: 7.9,
      genres: ['Drama'],
    });
    expect(cleanDetails('series', { score: 42 }).score).toBe(10);
    expect(cleanDetails('libros', { score: '' }).score).toBeNull();
    expect(cleanDetails('videojuegos', { score: 8, genres: 'x' })).toMatchObject({ score: 8, genres: ['X'] });
  });

  it('traduce materias de libros a géneros en español sin falsos positivos', () => {
    expect(bookGenres(['Fiction, fantasy, epic', 'Adventure', 'Mystery', 'loss (psychology)'])).toEqual([
      'Fantasía',
      'Aventura',
    ]);
    expect(bookGenres(['Romance literature', 'Magic realism (Literature)'])).toEqual(['Realismo mágico']);
    expect(bookGenres(['Fiction'])).toEqual(['Narrativa']);
    expect(bookGenres(['History', 'Science', 'Comics & graphic novels, adaptations'])).toEqual(['Historia', 'Ciencia']);
  });
});
