import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

// localStorage mínimo para Node
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

let store;
beforeAll(async () => {
  ({ store } = await import('./store.js'));
});

const item = (id, updatedAt, extra = {}) => ({ id, title: id, category: 'libros', status: 'pendiente', level: 3, updatedAt, ...extra });

function reset(items = [], extra = {}) {
  // Deja el almacén en un estado conocido
  store.apply(() => items);
  store.markPushed(items.map((i) => ({ id: i.id, data: i, deleted: false })));
  Object.assign(store.get(), { tombstones: {}, dirty: [], ...extra });
}

describe('registro de cambios locales', () => {
  beforeEach(() => reset());

  it('marca como pendiente lo añadido, editado y borrado', () => {
    const a = item('a', '2026-01-01T00:00:00.000Z');
    const b = item('b', '2026-01-01T00:00:00.000Z');
    store.apply(() => [a, b]);
    expect(store.get().dirty.sort()).toEqual(['a', 'b']);
    store.markPushed([a, b].map((i) => ({ id: i.id, data: i, deleted: false })));
    expect(store.get().dirty).toEqual([]);

    store.apply((list) => list.filter((i) => i.id !== 'a'));
    expect(store.get().dirty).toEqual(['a']);
    expect(store.get().tombstones.a).toBeTruthy();
  });

  it('no da por subido algo que cambió mientras se subía', () => {
    const a = item('a', '2026-01-01T00:00:00.000Z');
    store.apply(() => [a]);
    const pushed = [{ id: 'a', data: a, deleted: false }];
    store.apply(() => [{ ...a, title: 'nuevo', updatedAt: '2026-01-02T00:00:00.000Z' }]);
    store.markPushed(pushed);
    expect(store.get().dirty).toEqual(['a']);
  });
});

describe('mezcla con el servidor', () => {
  it('gana la versión más reciente en cada sentido', () => {
    const viejo = item('a', '2026-01-01T00:00:00.000Z', { title: 'local viejo' });
    const nuevo = item('b', '2026-03-01T00:00:00.000Z', { title: 'local nuevo' });
    reset([viejo, nuevo]);
    store.apply((list) => list.map((i) => i)); // sin cambios
    Object.assign(store.get(), { dirty: ['a', 'b'] });

    store.mergeRemote([
      { id: 'a', data: { ...viejo, title: 'remoto', updatedAt: '2026-02-01T00:00:00.000Z' }, deleted: false },
      { id: 'b', data: { ...nuevo, title: 'remoto viejo', updatedAt: '2026-02-01T00:00:00.000Z' }, deleted: false },
      { id: 'c', data: item('c', '2026-02-01T00:00:00.000Z'), deleted: false },
    ]);
    const byId = Object.fromEntries(store.get().items.map((i) => [i.id, i]));
    expect(byId.a.title).toBe('remoto');
    expect(byId.b.title).toBe('local nuevo');
    expect(byId.c).toBeTruthy();
    expect(store.get().dirty).toEqual(['b']); // solo queda por subir lo local más nuevo
  });

  it('aplica borrados remotos más recientes y respeta borrados locales más recientes', () => {
    reset([item('a', '2026-01-01T00:00:00.000Z'), item('b', '2026-01-01T00:00:00.000Z')]);
    store.apply((list) => list.filter((i) => i.id !== 'b')); // borrado local ahora
    store.mergeRemote([
      { id: 'a', data: { id: 'a', updatedAt: '2026-02-01T00:00:00.000Z' }, deleted: true },
      { id: 'b', data: item('b', '2026-02-01T00:00:00.000Z', { title: 'editado antes' }), deleted: false },
    ]);
    expect(store.get().items.map((i) => i.id)).toEqual([]);
    expect(store.get().dirty).toEqual(['b']);
    expect(store.get().tombstones.b).toBeTruthy();
  });

  it('la primera sincronización de una cuenta lo sube todo', () => {
    reset([item('a', '2026-01-01T00:00:00.000Z')]);
    store.markAllDirty('user-1');
    expect(store.get().dirty).toEqual(['a']);
    expect(store.get().syncedUserId).toBe('user-1');
  });
});
