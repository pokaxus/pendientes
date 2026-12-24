import { describe, it, expect } from 'vitest';
import {
  createCompletedItem,
  createItem,
  moveItem,
  swapIntoLevel2,
  completeItem,
  abandonItem,
  updateItem,
  inLevel,
  abandonedOf,
  RuleError,
} from './rules.js';

const add = (items, title, level, extra = {}) =>
  createItem(items, { category: 'peliculas', title, ...extra }, level);

function fill(level, n, category = 'peliculas') {
  let items = [];
  for (let k = 0; k < n; k++) items = createItem(items, { category, title: `P${k}` }, level);
  return items;
}

const byTitle = (items, title) => items.find((i) => i.title === title);

describe('alta de candidatos', () => {
  it('entra en el nivel 2 o 3, nunca en el 1', () => {
    expect(() => add([], 'X', 1)).toThrow(RuleError);
    expect(add([], 'X', 2)[0].level).toBe(2);
    expect(add([], 'X', 3)[0].level).toBe(3);
  });

  it('respeta los 5 huecos del nivel 2 y el nivel 3 es ilimitado', () => {
    const items = fill(2, 5);
    expect(() => add(items, 'Extra', 2)).toThrow(/lleno/);
    let many = [];
    for (let k = 0; k < 40; k++) many = add(many, `T${k}`, 3);
    expect(inLevel(many, 'peliculas', 3)).toHaveLength(40);
  });

  it('exige título y limpia números', () => {
    expect(() => add([], '   ', 2)).toThrow(/título/);
    const [i] = add([], 'X', 2, { year: '1999', details: { durationMin: 'abc' } });
    expect(i.year).toBe(1999);
    expect(i.details.durationMin).toBeNull();
  });

  it('los niveles de cada categoría son independientes', () => {
    let items = fill(2, 5, 'peliculas');
    items = createItem(items, { category: 'libros', title: 'L' }, 2);
    expect(inLevel(items, 'libros', 2)).toHaveLength(1);
  });
});

describe('alta de algo ya visto', () => {
  const seen = (items, extra = {}) =>
    createCompletedItem(items, { category: 'peliculas', title: 'Vista', rating: '85', ...extra });

  it('va directa al historial aunque los niveles estén llenos', () => {
    const items = seen(fill(2, 5), { notes: ' Muy buena ', completedAt: '2026-12-01T12:00:00.000Z' });
    expect(byTitle(items, 'Vista')).toMatchObject({
      status: 'completada',
      level: null,
      rating: 85,
      notes: 'Muy buena',
      completedAt: '2026-12-01T12:00:00.000Z',
    });
    expect(inLevel(items, 'peliculas', 2)).toHaveLength(5);
  });

  it('exige título y valoración, y pone la fecha de hoy si falta', () => {
    expect(() => seen([], { title: ' ' })).toThrow(/título/);
    expect(() => seen([], { rating: '' })).toThrow(/valoración/);
    expect(seen([])[0].completedAt).toBeTruthy();
  });
});

describe('movimientos', () => {
  it('sube del 2 al 1 solo si hay hueco', () => {
    let items = fill(2, 4);
    for (const t of ['P0', 'P1', 'P2']) items = moveItem(items, byTitle(items, t).id, 1);
    expect(inLevel(items, 'peliculas', 1)).toHaveLength(3);
    expect(() => moveItem(items, byTitle(items, 'P3').id, 1)).toThrow(/nivel 1 está lleno/);
  });

  it('no sube del 3 al 1 directamente', () => {
    const items = add([], 'X', 3);
    expect(() => moveItem(items, items[0].id, 1)).toThrow(/desde el nivel 2/);
  });

  it('no baja nada del nivel 1', () => {
    let items = add([], 'X', 2);
    items = moveItem(items, items[0].id, 1);
    expect(() => moveItem(items, items[0].id, 2)).toThrow(/nivel 1/);
    expect(() => moveItem(items, items[0].id, 3)).toThrow(/nivel 1/);
  });

  it('sube y baja entre 2 y 3', () => {
    let items = add([], 'X', 3);
    items = moveItem(items, items[0].id, 2);
    expect(items[0].level).toBe(2);
    items = moveItem(items, items[0].id, 3);
    expect(items[0].level).toBe(3);
  });

  it('no sube del 3 al 2 si el 2 está lleno', () => {
    let items = fill(2, 5);
    items = add(items, 'X', 3);
    expect(() => moveItem(items, byTitle(items, 'X').id, 2)).toThrow(/nivel 2 está lleno/);
  });

  it('reemplaza una del nivel 2 por una del 3 y ocupa su mismo hueco', () => {
    const items = add(fill(2, 5), 'X', 3);
    const after = swapIntoLevel2(items, byTitle(items, 'X').id, byTitle(items, 'P2').id);
    expect(inLevel(after, 'peliculas', 2).map((i) => i.title)).toEqual(['P0', 'P1', 'X', 'P3', 'P4']);
    expect(inLevel(after, 'peliculas', 3).map((i) => i.title)).toEqual(['P2']);
  });

  it('no reemplaza entre categorías ni lo que no está en el nivel 2', () => {
    let items = add(fill(2, 1, 'libros'), 'X', 3);
    items = add(items, 'Y', 3);
    const x = byTitle(items, 'X').id;
    expect(() => swapIntoLevel2(items, x, byTitle(items, 'P0').id)).toThrow(/nivel 2/);
    expect(() => swapIntoLevel2(items, x, byTitle(items, 'Y').id)).toThrow(/nivel 2/);
  });
});

describe('completar y abandonar', () => {
  const inL1 = (title = 'X', extra = {}, category = 'peliculas') => {
    let items = createItem([], { category, title, ...extra }, 2);
    return moveItem(items, items[0].id, 1);
  };

  it('solo se completa desde el nivel 1, con valoración 0-100', () => {
    const l2 = add([], 'Y', 2);
    expect(() => completeItem(l2, l2[0].id, { rating: 80 })).toThrow(/nivel 1/);
    const items = inL1();
    expect(() => completeItem(items, items[0].id, { rating: 101 })).toThrow(/0 y 100/);
    expect(() => completeItem(items, items[0].id, { rating: '' })).toThrow(/0 y 100/);
    const [done] = completeItem(items, items[0].id, { rating: 87, notes: ' genial ' });
    expect(done).toMatchObject({ status: 'completada', level: null, rating: 87, notes: 'genial' });
    expect(done.completedAt).toBeTruthy();
  });

  it('abandonar exige motivo y libera el hueco', () => {
    const items = inL1();
    expect(() => abandonItem(items, items[0].id, '  ')).toThrow(/motivo/);
    const after = abandonItem(items, items[0].id, 'Aburrida');
    expect(after[0]).toMatchObject({ status: 'abandonada', level: null, reason: 'Aburrida' });
    expect(inLevel(after, 'peliculas', 1)).toHaveLength(0);
    expect(abandonedOf(after, 'peliculas')).toHaveLength(1);
  });

  it('de abandonados solo se pasa al nivel 2', () => {
    const start = inL1();
    const id = start[0].id;
    const items = abandonItem(start, id, 'x');
    expect(() => moveItem(items, id, 3)).toThrow(/nivel 2/);
    expect(() => moveItem(items, id, 1)).toThrow(/nivel 2/);
    const back = moveItem(items, id, 2);
    expect(back[0]).toMatchObject({ status: 'pendiente', level: 2 });
  });
});

describe('series por temporadas', () => {
  const seriesInL1 = (details = {}) => {
    let items = createItem([], { category: 'series', title: 'Dark', season: 1, details }, 2);
    return moveItem(items, items[0].id, 1);
  };

  it('al completar una temporada pone la siguiente en el mismo hueco', () => {
    const items = seriesInL1({ totalSeasons: 3, episodeMin: 50, episodes: 10 });
    const after = completeItem(items, items[0].id, { rating: 90, continueSeries: true });
    const l1 = inLevel(after, 'series', 1);
    expect(l1).toHaveLength(1);
    expect(l1[0]).toMatchObject({ title: 'Dark', season: 2, order: items[0].order });
    expect(l1[0].details).toMatchObject({ totalSeasons: 3, episodeMin: 50, episodes: null });
    expect(after.find((i) => i.season === 1).status).toBe('completada');
  });

  it('funciona con el nivel 1 lleno y sin tocar el nivel 2', () => {
    let items = createItem([], { category: 'series', title: 'Dark' }, 2);
    for (const t of ['A', 'B', 'C']) items = createItem(items, { category: 'series', title: t }, 2);
    for (const t of ['Dark', 'A', 'B']) items = moveItem(items, byTitle(items, t).id, 1);
    const dark = byTitle(items, 'Dark');
    const after = completeItem(items, dark.id, { rating: 70, continueSeries: true });
    expect(inLevel(after, 'series', 1).map((i) => i.title).sort()).toEqual(['A', 'B', 'Dark']);
    expect(inLevel(after, 'series', 2).map((i) => i.title)).toEqual(['C']);
  });

  it('reutiliza la temporada siguiente si ya estaba apuntada', () => {
    let items = seriesInL1();
    items = createItem(items, { category: 'series', title: 'dark', season: 2 }, 3);
    const after = completeItem(items, items[0].id, { rating: 60, continueSeries: true });
    expect(after).toHaveLength(2);
    expect(inLevel(after, 'series', 1)[0].season).toBe(2);
    expect(inLevel(after, 'series', 3)).toHaveLength(0);
  });

  it('no continúa después de la última temporada', () => {
    let items = createItem([], { category: 'series', title: 'X', season: 2, details: { totalSeasons: 2 } }, 2);
    items = moveItem(items, items[0].id, 1);
    const after = completeItem(items, items[0].id, { rating: 50, continueSeries: true });
    expect(inLevel(after, 'series', 1)).toHaveLength(0);
  });
});

describe('edición manual', () => {
  it('edita campos y valida la valoración de las completadas', () => {
    let items = add([], 'X', 2);
    items = moveItem(items, items[0].id, 1);
    items = completeItem(items, items[0].id, { rating: 50 });
    items = updateItem(items, items[0].id, { title: 'Y', rating: 75, details: { durationMin: '120' } });
    expect(items[0]).toMatchObject({ title: 'Y', rating: 75, details: { durationMin: 120 } });
    expect(() => updateItem(items, items[0].id, { rating: '' })).toThrow(/0 y 100/);
  });
});
