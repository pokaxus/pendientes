// Reglas del tablero. Funciones puras: reciben la lista de entradas y devuelven
// una lista nueva, o lanzan RuleError con un mensaje para mostrar al usuario.
import { CAPACITY, DETAIL_FIELDS, CATEGORY_BY_ID } from './constants.js';

export class RuleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RuleError';
  }
}

const nowIso = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

// ---------- Consultas ----------

export function inLevel(items, category, level) {
  return items
    .filter((i) => i.category === category && i.status === 'pendiente' && i.level === level)
    .sort((a, b) => a.order - b.order);
}

export function abandonedOf(items, category) {
  return items
    .filter((i) => i.category === category && i.status === 'abandonada')
    .sort((a, b) => (b.abandonedAt || '').localeCompare(a.abandonedAt || ''));
}

export function hasRoom(items, category, level) {
  return inLevel(items, category, level).length < CAPACITY[level];
}

export function normalizeTitle(title) {
  return (title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Identifica una serie para enlazar sus temporadas
export function seriesKey(item) {
  return item.externalId ? `${item.source}:${item.externalId}` : normalizeTitle(item.title);
}

export function canContinueSeries(item) {
  if (item.category !== 'series') return false;
  const total = item.details?.totalSeasons;
  return !total || (item.season || 1) < total;
}

// ---------- Limpieza de datos de formulario ----------

function cleanNumber(value) {
  if (value === '' || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// Lista de textos: acepta un array o un texto separado por comas; sin vacíos ni repetidos
export function cleanList(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').split(',');
  const seen = new Set();
  const out = [];
  for (const p of parts) {
    const t = String(p ?? '').trim().replace(/\s+/g, ' ');
    const key = normalizeTitle(t);
    if (!t || seen.has(key)) continue;
    seen.add(key);
    // Mayúscula inicial solo si todo está en minúsculas ("drama" → "Drama", pero "iOS" se queda)
    out.push(t === t.toLowerCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t);
  }
  return out.slice(0, 24);
}

function cleanField(f, v) {
  if (f.type === 'text') return String(v ?? '').trim();
  if (f.type === 'longtext') return String(v ?? '').trim().slice(0, 5000);
  if (f.type === 'list' || f.type === 'options') return cleanList(v);
  if (f.type === 'scale') {
    const s = cleanNumber(v);
    return s == null ? null : Math.min(100, Math.max(0, Math.round(s)));
  }
  let n = cleanNumber(v);
  if (n == null) return null;
  if (f.max != null) n = Math.min(n, f.max);
  if (f.decimals != null) n = Math.round(n * 10 ** f.decimals) / 10 ** f.decimals;
  return n;
}

export function cleanDetails(category, details = {}) {
  const out = {};
  for (const f of DETAIL_FIELDS[category]) out[f.key] = cleanField(f, details?.[f.key]);
  return out;
}

function cleanTitle(title) {
  const t = String(title ?? '').trim();
  if (!t) throw new RuleError('Falta el título.');
  return t;
}

function cleanSeason(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export function cleanRating(value) {
  const n = Number(value);
  if (value === '' || value == null || !Number.isFinite(n) || n < 0 || n > 100) {
    throw new RuleError('La valoración debe ser un número entre 0 y 100.');
  }
  return Math.round(n);
}

function cleanText(value) {
  return String(value ?? '').trim();
}

// ---------- Helpers internos ----------

function findItem(items, id) {
  const item = items.find((i) => i.id === id);
  if (!item) throw new RuleError('No se encuentra esa entrada.');
  return item;
}

function replaceItem(items, updated) {
  return items.map((i) => (i.id === updated.id ? updated : i));
}

function nextOrder(items, category, level) {
  const list = inLevel(items, category, level);
  return list.length ? Math.max(...list.map((i) => i.order)) + 1 : 1;
}

function fullMessage(level) {
  return level === 1
    ? 'El nivel 1 está lleno (3 huecos). Completa o abandona algo antes.'
    : 'El nivel 2 está lleno (5 huecos). Baja algo al nivel 3 antes.';
}

// ---------- Acciones ----------

// Entrada nueva con los datos del formulario ya limpios
function newItem(draft, state) {
  if (!CATEGORY_BY_ID[draft.category]) throw new RuleError('Categoría desconocida.');
  const t = nowIso();
  return {
    id: newId(),
    category: draft.category,
    title: cleanTitle(draft.title),
    season: draft.category === 'series' ? cleanSeason(draft.season) : null,
    year: cleanNumber(draft.year),
    coverUrl: cleanText(draft.coverUrl),
    details: cleanDetails(draft.category, draft.details),
    source: draft.source ?? null,
    externalId: draft.externalId ?? null,
    status: 'pendiente',
    level: null,
    order: 0,
    rating: null,
    notes: '',
    reason: '',
    scale: 100,
    addedAt: draft.addedAt || t,
    updatedAt: t,
    completedAt: null,
    abandonedAt: null,
    ...state,
  };
}

// Añade un candidato nuevo. Solo puede entrar en el nivel 2 o 3.
export function createItem(items, draft, level) {
  if (!CATEGORY_BY_ID[draft.category]) throw new RuleError('Categoría desconocida.');
  if (level !== 2 && level !== 3) {
    throw new RuleError('Los nuevos candidatos entran en el nivel 2 o en el 3.');
  }
  if (!hasRoom(items, draft.category, level)) throw new RuleError(fullMessage(level));
  return [...items, newItem(draft, { level, order: nextOrder(items, draft.category, level) })];
}

// Añade algo ya visto que no estaba apuntado: va directo al historial como
// completado, sin pasar por los niveles ni ocupar hueco.
export function createCompletedItem(items, draft) {
  const item = newItem(draft, {
    status: 'completada',
    rating: cleanRating(draft.rating),
    notes: cleanText(draft.notes),
    completedAt: draft.completedAt || nowIso(),
  });
  return [...items, item];
}

// Mueve una entrada entre niveles respetando las reglas:
// 2 → 1 (si hay hueco), 2 ↔ 3, abandonada → 2. Nada baja del nivel 1.
export function moveItem(items, id, toLevel) {
  const item = findItem(items, id);
  if (![1, 2, 3].includes(toLevel)) throw new RuleError('Nivel no válido.');
  if (item.status === 'completada') throw new RuleError('Esta entrada ya está completada.');
  if (item.status === 'abandonada') {
    if (toLevel !== 2) throw new RuleError('Desde abandonados solo se puede pasar al nivel 2.');
  } else {
    if (item.level === toLevel) return items;
    if (item.level === 1) {
      throw new RuleError('Lo del nivel 1 solo sale al completarlo o abandonarlo.');
    }
    if (toLevel === 1 && item.level !== 2) {
      throw new RuleError('Al nivel 1 solo se sube desde el nivel 2.');
    }
  }
  if (!hasRoom(items, item.category, toLevel)) throw new RuleError(fullMessage(toLevel));
  return replaceItem(items, {
    ...item,
    status: 'pendiente',
    level: toLevel,
    order: nextOrder(items, item.category, toLevel),
    abandonedAt: null,
    updatedAt: nowIso(),
  });
}

// Sube una entrada del nivel 3 al 2 en el hueco de otra, que baja al nivel 3.
export function swapIntoLevel2(items, id, outId) {
  const item = findItem(items, id);
  const out = findItem(items, outId);
  if (item.status !== 'pendiente' || item.level !== 3) {
    throw new RuleError('Solo se puede reemplazar con algo del nivel 3.');
  }
  if (out.status !== 'pendiente' || out.level !== 2 || out.category !== item.category) {
    throw new RuleError('Lo que se reemplaza tiene que estar en el nivel 2.');
  }
  const swapped = moveItem(moveItem(items, outId, 3), id, 2);
  return replaceItem(swapped, { ...findItem(swapped, id), order: out.order });
}

function assertInLevel1(item) {
  if (item.status !== 'pendiente' || item.level !== 1) {
    throw new RuleError('Solo se puede completar o abandonar lo que está en el nivel 1.');
  }
}

// Completa una entrada del nivel 1. En series, `continueSeries` coloca la
// temporada siguiente en el mismo hueco del nivel 1.
export function completeItem(items, id, { rating, notes, continueSeries = false }) {
  const item = findItem(items, id);
  assertInLevel1(item);
  const t = nowIso();
  const done = {
    ...item,
    status: 'completada',
    level: null,
    rating: cleanRating(rating),
    notes: cleanText(notes),
    completedAt: t,
    updatedAt: t,
  };
  let next = replaceItem(items, done);
  if (continueSeries && canContinueSeries(item)) next = advanceSeason(next, item);
  return next;
}

function advanceSeason(items, prev) {
  const key = seriesKey(prev);
  const season = (prev.season || 1) + 1;
  const t = nowIso();
  // Si la temporada siguiente ya estaba apuntada en otro nivel, se reutiliza
  const existing = items.find(
    (i) =>
      i.id !== prev.id &&
      i.category === 'series' &&
      i.status !== 'completada' &&
      i.season === season &&
      seriesKey(i) === key,
  );
  if (existing) {
    return replaceItem(items, {
      ...existing,
      status: 'pendiente',
      level: 1,
      order: prev.order,
      abandonedAt: null,
      updatedAt: t,
    });
  }
  return [
    ...items,
    {
      ...prev,
      id: newId(),
      season,
      details: { ...prev.details, episodes: null },
      status: 'pendiente',
      level: 1,
      order: prev.order,
      rating: null,
      notes: '',
      reason: '',
      addedAt: t,
      updatedAt: t,
      completedAt: null,
      abandonedAt: null,
    },
  ];
}

export function abandonItem(items, id, reason) {
  const item = findItem(items, id);
  assertInLevel1(item);
  const r = cleanText(reason);
  if (!r) throw new RuleError('Escribe el motivo del abandono.');
  const t = nowIso();
  return replaceItem(items, {
    ...item,
    status: 'abandonada',
    level: null,
    reason: r,
    abandonedAt: t,
    updatedAt: t,
  });
}

// Edición manual de campos. Estado y nivel solo cambian con las acciones de arriba.
export function updateItem(items, id, patch) {
  const item = findItem(items, id);
  const updated = { ...item, updatedAt: nowIso() };
  if ('title' in patch) updated.title = cleanTitle(patch.title);
  if ('season' in patch && item.category === 'series') updated.season = cleanSeason(patch.season);
  if ('year' in patch) updated.year = cleanNumber(patch.year);
  if ('coverUrl' in patch) updated.coverUrl = cleanText(patch.coverUrl);
  if ('details' in patch) updated.details = cleanDetails(item.category, patch.details);
  if ('source' in patch) updated.source = patch.source || null;
  if ('externalId' in patch) updated.externalId = patch.externalId || null;
  if ('notes' in patch) updated.notes = cleanText(patch.notes);
  if ('reason' in patch) {
    updated.reason = cleanText(patch.reason);
    if (item.status === 'abandonada' && !updated.reason) {
      throw new RuleError('Una entrada abandonada necesita un motivo.');
    }
  }
  if ('rating' in patch) {
    updated.rating =
      item.status === 'completada' ? cleanRating(patch.rating) : cleanNumber(patch.rating);
  }
  for (const key of ['addedAt', 'completedAt', 'abandonedAt']) {
    if (key in patch && patch[key]) updated[key] = patch[key];
  }
  return replaceItem(items, updated);
}

export function deleteItem(items, id) {
  findItem(items, id);
  return items.filter((i) => i.id !== id);
}

// Las notas medias (antes 0-10) y las características (antes 1-10) pasan a 0-100.
// Las entradas ya convertidas llevan scale: 100. No cambia updatedAt: cada dispositivo
// convierte lo que lee, así que da igual quién tenga la versión antigua.
export function migrateItem(item) {
  if (!item || item.scale === 100) return item;
  const details = { ...item.details };
  const scaleKeys = (DETAIL_FIELDS[item.category] || []).filter((f) => f.type === 'scale').map((f) => f.key);
  if (typeof details.score === 'number' && details.score <= 10) details.score = Math.round(details.score * 10);
  for (const k of scaleKeys) {
    if (typeof details[k] === 'number' && details[k] <= 10) details[k] = details[k] * 10;
  }
  return { ...item, details, scale: 100 };
}

// Comprueba un fichero de copia de seguridad antes de importarlo
export function validateImport(data) {
  const list = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(list)) throw new RuleError('El fichero no contiene una lista de entradas.');
  for (const i of list) {
    if (!i || typeof i.id !== 'string' || !CATEGORY_BY_ID[i.category] || !i.title || !i.status) {
      throw new RuleError('El fichero tiene entradas con un formato no válido.');
    }
  }
  return list.map(migrateItem);
}
