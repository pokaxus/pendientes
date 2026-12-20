import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanDetails, cleanList } from './rules.js';
import { handle } from '../../supabase/functions/media/providers.js';

describe('datos de videojuegos', () => {
  it('limpia escalas, opciones, precio y plataformas', () => {
    const d = cleanDetails('videojuegos', {
      platform: ' PC ',
      price: '19.999',
      difficulty: '7.6',
      combat: 15,
      pace: 0,
      narrative: '',
      progression: 'Mundo abierto, Metroidvania',
      saveType: ['Automático', 'automático'],
      platforms: 'PC, iOS, ps5',
    });
    expect(d.platform).toBe('PC');
    expect(d.price).toBe(20);
    expect(d.difficulty).toBe(8);
    expect(d.combat).toBe(10);
    expect(d.pace).toBe(1);
    expect(d.narrative).toBeNull();
    expect(d.progression).toEqual(['Mundo abierto', 'Metroidvania']);
    expect(d.saveType).toEqual(['Automático']);
    expect(d.platforms).toEqual(['PC', 'iOS', 'Ps5']);
  });

  it('respeta mayúsculas internas al limpiar listas', () => {
    expect(cleanList('iOS, drama, PlayStation 5')).toEqual(['iOS', 'Drama', 'PlayStation 5']);
  });
});

describe('IGDB', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('trae géneros en español, plataformas, nota y precio de Steam', async () => {
    const json = (b) => new Response(JSON.stringify(b), { status: 200 });
    vi.stubGlobal('fetch', async (url) => {
      const u = String(url);
      if (u.includes('id.twitch.tv')) return json({ access_token: 't', expires_in: 3600 });
      if (u.endsWith('/games')) {
        return json([{ id: 7, name: 'Hades', first_release_date: 1600300800, genres: [{ name: 'Role-playing (RPG)' }, { name: 'Indie' }],
          themes: [{ name: 'Action' }, { name: 'Erotic' }], platforms: [{ name: 'PC (Microsoft Windows)' }, { name: 'Nintendo Switch' }],
          total_rating: 93.04, total_rating_count: 500 }]);
      }
      if (u.endsWith('/game_time_to_beats')) return json([{ normally: 22 * 3600 }]);
      if (u.endsWith('/external_games')) return json([{ uid: '1145360', category: 1 }]);
      if (u.includes('store.steampowered.com')) {
        return json({ 1145360: { success: true, data: { is_free: false, price_overview: { currency: 'EUR', final: 2450 } } } });
      }
      throw new Error('inesperado ' + u);
    });
    const r = await handle({ action: 'details', category: 'videojuegos', id: '7' }, { IGDB_CLIENT_ID: 'a', IGDB_CLIENT_SECRET: 'b' });
    expect(r.details).toEqual({
      hoursToBeat: 22,
      price: 24.5,
      score: 9.3,
      genres: ['Rol', 'Indie', 'Acción'],
      platforms: ['PC', 'Nintendo Switch'],
    });
  });
});
