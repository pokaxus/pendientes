import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanDetails } from './rules.js';
import { cleanSynopsis, handle, looksSpanish } from '../../supabase/functions/media/providers.js';

const json = (b) => new Response(JSON.stringify(b), { status: 200 });

describe('libros', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('guarda sinopsis, capítulos y escalas', () => {
    const d = cleanDetails('libros', { synopsis: '  Texto  ', chapters: '32', hookiness: '9', humor: 0 });
    expect(d).toMatchObject({ synopsis: 'Texto', chapters: 32, hookiness: 9, humor: 1, dialogue: null });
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
    expect(r.details).toMatchObject({ genres: ['Ciencia ficción'], score: 8.6, synopsis: 'La historia de Paul Atreides en el planeta desierto.' });
    expect(urls.some((u) => u.includes('langRestrict=es'))).toBe(true);
  });
});
