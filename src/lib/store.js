// Almacén local (localStorage) que además anota qué hay que subir a Supabase.
// La app funciona igual sin conexión; la sincronización está en sync.js.
import { useSyncExternalStore } from 'react';
import { migrateItem } from './rules.js';

const KEY = 'pendientes.v1';

// state = { items, tombstones: { id: fechaBorrado }, dirty: [ids sin subir], syncedUserId }
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    return {
      items: Array.isArray(data?.items) ? data.items.map(migrateItem) : [],
      tombstones: data?.tombstones && typeof data.tombstones === 'object' ? data.tombstones : {},
      dirty: Array.isArray(data?.dirty) ? data.dirty : [],
      syncedUserId: data?.syncedUserId ?? null,
    };
  } catch {
    return { items: [], tombstones: {}, dirty: [], syncedUserId: null };
  }
}

let state = load();
const listeners = new Set();
const localChangeListeners = new Set();

function commit(next) {
  state = next;
  localStorage.setItem(KEY, JSON.stringify({ version: 2, ...state }));
  listeners.forEach((l) => l());
}

// Ids que cambian entre dos listas (añadidos, modificados o borrados)
function diff(prev, next) {
  const before = new Map(prev.map((i) => [i.id, i]));
  const after = new Map(next.map((i) => [i.id, i]));
  const changed = [];
  const removed = [];
  for (const [id, item] of after) if (before.get(id) !== item) changed.push(id);
  for (const id of before.keys()) if (!after.has(id)) removed.push(id);
  return { changed, removed };
}

const nowIso = () => new Date().toISOString();

export const store = {
  get: () => state,

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  // Avisa a la sincronización de cambios hechos en este dispositivo
  onLocalChange(listener) {
    localChangeListeners.add(listener);
    return () => localChangeListeners.delete(listener);
  },

  // Aplica una función de reglas. Si lanza un error, no se guarda nada.
  apply(fn) {
    const next = fn(state.items);
    if (next === state.items) return;
    const { changed, removed } = diff(state.items, next);
    const tombstones = { ...state.tombstones };
    const t = nowIso();
    for (const id of removed) tombstones[id] = t;
    for (const id of changed) delete tombstones[id];
    const dirty = new Set([...state.dirty, ...changed, ...removed]);
    commit({ ...state, items: next, tombstones, dirty: [...dirty] });
    localChangeListeners.forEach((l) => l());
  },

  // Primera sincronización de este dispositivo con una cuenta: hay que subirlo todo
  markAllDirty(userId) {
    const dirty = new Set([...state.items.map((i) => i.id), ...Object.keys(state.tombstones)]);
    commit({ ...state, dirty: [...dirty], syncedUserId: userId });
  },

  // Mezcla filas del servidor: gana la versión con updatedAt más reciente
  mergeRemote(rows) {
    const items = new Map(state.items.map((i) => [i.id, i]));
    const tombstones = { ...state.tombstones };
    const dirty = new Set(state.dirty);
    let touched = false;
    for (const row of rows) {
      const remoteTime = row.data?.updatedAt || '';
      const local = items.get(row.id);
      const localTime = local?.updatedAt ?? tombstones[row.id] ?? null;
      if (localTime && remoteTime <= localTime) {
        if (remoteTime === localTime && Boolean(row.deleted) === !local) dirty.delete(row.id);
        continue;
      }
      if (row.deleted) {
        if (local) items.delete(row.id);
      } else {
        items.set(row.id, migrateItem(row.data));
      }
      delete tombstones[row.id];
      dirty.delete(row.id);
      touched = true;
    }
    if (!touched && dirty.size === state.dirty.length) return;
    commit({ ...state, items: [...items.values()], tombstones, dirty: [...dirty] });
  },

  // Quita de pendientes lo que se subió, si no ha cambiado mientras tanto
  markPushed(rows) {
    const items = new Map(state.items.map((i) => [i.id, i]));
    const tombstones = { ...state.tombstones };
    const dirty = new Set(state.dirty);
    for (const row of rows) {
      if (row.deleted) {
        if (tombstones[row.id] === row.data.updatedAt) {
          delete tombstones[row.id];
          dirty.delete(row.id);
        }
      } else if (items.get(row.id)?.updatedAt === row.data.updatedAt) {
        dirty.delete(row.id);
      }
    }
    commit({ ...state, tombstones, dirty: [...dirty] });
  },
};

// Varias pestañas abiertas en el mismo navegador
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach((l) => l());
  });
}

const getItems = () => state.items;

export function useItems() {
  const s = useSyncExternalStore(store.subscribe, store.get);
  return { items: s.items, apply: store.apply, getItems };
}
