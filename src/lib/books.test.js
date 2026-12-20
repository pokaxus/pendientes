import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanDetails } from './rules.js';
import { cleanSynopsis, handle, looksSpanish } from '../../supabase/functions/media/providers.js';

const json = (b) => new Response(JSON.stringify(b), { status: 200 });

describe('libros', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('guarda sinopsis, capítulos y escalas', () => {
    const d = cleanDetails('libros', { synopsis: '  Texto  ', chapters: '32', hookiness: '87', humor: -5, action: '0' });
    expect(d).toMatchObject({ synopsis: 'Texto', chapters: 32, hookiness: 87, humor: null, action: 0, dialogue: null });
  });

  it('limpia el formato de Open Library', () => {
    expect(cleanSynopsis({ value: '***Dune*** es *una* novela.\r\n\r\n [1]: https://openlibrary.org/x' })).toBe('Dune es una novela.');
    expect(looksSpanish('Narra la historia de la familia')).toBe(true);
    expect(looksSpanish('The story of the boy and his family')).toBe(false);
  });

  it('prefiere la sinopsis en español de Google Books a la inglesa de Open Library', async () => {
    const urls = [];
    vi.stubGlobal('fetch', async (url) => {
      const u = String(url);
      urls.push(u);
      if (u.endsWith('/works/OL1W.json')) return json({ subjects: ['Science fiction'], description: 'The story of the boy Paul and the desert planet.' });
      if (u.endsWith('/ratings.json')) return json({ summary: { average: 4.3, count: 900 } });
      if (u.includes('googleapis.com') && u.includes('langRestrict=es')) {
        return json({ items: [{ id: 'g1', volumeInfo: { title: 'Dune', description: '<p>La historia de Paul Atreides en el planeta desierto.</p>' } }] });
      }
      if (u.includes('googleapis.com')) return json({ items: [] });
      throw new Error('inesperado ' + u);
    });
    const book = { source: 'openlibrary', externalId: '/works/OL1W', title: 'Dune', coverUrl: 'x', isbn: ['123'], details: { author: 'Frank Herbert', pages: 600 } };
    const r = await handle({ action: 'details', category: 'libros', book }, {});
    expect(r.details).toMatchObject({ genres: ['Ciencia ficción'], score: 86, synopsis: 'La historia de Paul Atreides en el planeta desierto.' });
    expect(urls.some((u) => u.includes('langRestrict=es'))).toBe(true);
  });
});

describe('estimaciones y conversión a 0-100', () => {
  it('estima escalas de libros solo con géneros', async () => {
    const { estimateBook } = await import('../../supabase/functions/media/estimates.js');
    expect(estimateBook([], 300)).toEqual({});
    const e = estimateBook(['Thriller', 'Humor'], 220);
    expect(e.hookiness).toBeGreaterThan(70);
    expect(e.humor).toBeGreaterThan(70);
    expect(e.dialogue).toBeUndefined();
  });

  it('convierte las entradas antiguas una sola vez', async () => {
    const { migrateItem } = await import('./rules.js');
    const old = { id: 'x', category: 'videojuegos', details: { score: 8.7, difficulty: 7, combat: null, price: 5 } };
    const m = migrateItem(old);
    expect(m.details).toMatchObject({ score: 87, difficulty: 70, combat: null, price: 5 });
    expect(m.scale).toBe(100);
    expect(migrateItem(m)).toBe(m);
  });
});
