import { useMemo, useRef, useState } from 'react';
import { useApp } from '../AppContext.js';
import { CATEGORIES, CATEGORY_BY_ID, DETAIL_FIELDS, HAS_GENRES, LEVELS, STATUS_LABEL } from '../lib/constants.js';
import { normalizeTitle, updateItem, validateImport } from '../lib/rules.js';
import { fetchDetails } from '../lib/media.js';
import { formatDate, itemMeta } from '../lib/format.js';
import Cover from './Cover.jsx';

const STATUS_ORDER = { pendiente: 0, completada: 1, abandonada: 2 };
const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

const SORTS = {
  'fecha-desc': { label: 'Fecha de inclusión (recientes)', fn: (a, b) => b.addedAt.localeCompare(a.addedAt) },
  'fecha-asc': { label: 'Fecha de inclusión (antiguas)', fn: (a, b) => a.addedAt.localeCompare(b.addedAt) },
  'alfa-asc': { label: 'Alfabético (A-Z)', fn: (a, b) => collator.compare(a.title, b.title) || (a.season || 0) - (b.season || 0) },
  'alfa-desc': { label: 'Alfabético (Z-A)', fn: (a, b) => collator.compare(b.title, a.title) || (b.season || 0) - (a.season || 0) },
  'nota-desc': {
    label: 'Nota media (mayor primero)',
    fn: (a, b) => (b.details?.score ?? -1) - (a.details?.score ?? -1) || collator.compare(a.title, b.title),
  },
  estado: {
    label: 'Estado',
    fn: (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.level || 0) - (b.level || 0) ||
      collator.compare(a.title, b.title),
  },
};

const MIN_SCORES = [50, 60, 70, 75, 80, 85, 90];
const genresOf = (item) => (Array.isArray(item.details?.genres) ? item.details.genres : []);

// Entradas vinculadas a un servicio a las que aún les faltan géneros y nota
const needsGenres = (i) =>
  HAS_GENRES.has(i.category) &&
  i.source &&
  ((!genresOf(i).length && i.details?.score == null) ||
    (i.category === 'libros' && !i.details?.synopsis) ||
    (i.category === 'videojuegos' && !hasScales(i)));

// Datos automáticos que el botón de completar rellena si están vacíos
const SCALE_FIELD_KEYS = Object.values(DETAIL_FIELDS).flat().filter((f) => f.type === 'scale').map((f) => f.key);
const FILL_KEYS = ['genres', 'score', 'platforms', 'price', 'synopsis', ...new Set(SCALE_FIELD_KEYS)];
const hasScales = (i) => (DETAIL_FIELDS[i.category] || []).some((f) => f.type === 'scale' && i.details?.[f.key] != null);
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);

// Plataforma elegida y disponibles de un juego
const platformsOf = (i) => [i.details?.platform, ...(Array.isArray(i.details?.platforms) ? i.details.platforms : [])].filter(Boolean);

// Campos numéricos por los que se puede filtrar en cada categoría
const rangeFields = (category) =>
  (DETAIL_FIELDS[category] || []).filter((f) => (f.type === 'number' || f.type === 'scale') && f.key !== 'score');

function statusText(item) {
  if (item.status === 'pendiente') return `Pendiente · ${LEVELS[item.level]?.name ?? ''}`;
  if (item.status === 'completada') {
    return `Completada · ${formatDate(item.completedAt)}`;
  }
  return `Abandonada · ${formatDate(item.abandonedAt)}`;
}

export default function History() {
  const { items, act, open, notify } = useApp();
  const [category, setCategory] = useState('todas');
  const [status, setStatus] = useState('todos');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('fecha-desc');
  const [genre, setGenre] = useState('');
  const [minScore, setMinScore] = useState('');
  const [platform, setPlatform] = useState('');
  const [range, setRange] = useState({ key: '', min: '', max: '' });
  const [filling, setFilling] = useState(null); // { done, total } mientras se completan datos
  const fileRef = useRef(null);

  const list = useMemo(() => {
    const q = normalizeTitle(query);
    return items
      .filter((i) => category === 'todas' || i.category === category)
      .filter((i) => status === 'todos' || i.status === status)
      .filter((i) => !q || normalizeTitle(`${i.title} ${i.details?.author ?? ''}`).includes(q))
      .filter((i) => !genre || genresOf(i).some((g) => normalizeTitle(g) === genre))
      .filter((i) => !minScore || (i.details?.score ?? -1) >= Number(minScore))
      .filter((i) => !platform || platformsOf(i).some((p) => normalizeTitle(p) === platform))
      .filter((i) => {
        if (!range.key || (range.min === '' && range.max === '')) return true;
        const v = i.details?.[range.key];
        if (v == null) return false;
        return (range.min === '' || v >= Number(range.min)) && (range.max === '' || v <= Number(range.max));
      })
      .sort(SORTS[sort].fn);
  }, [items, category, status, query, sort, genre, minScore, platform, range]);

  const platformOptions = useMemo(() => {
    const map = new Map();
    for (const i of items) {
      if (i.category !== 'videojuegos') continue;
      for (const p of platformsOf(i)) if (!map.has(normalizeTitle(p))) map.set(normalizeTitle(p), p);
    }
    return [...map].sort((a, b) => collator.compare(a[1], b[1]));
  }, [items]);
  const numericFields = rangeFields(category);
  const rangeField = numericFields.find((f) => f.key === range.key);

  // Géneros presentes en la categoría elegida (o en todas)
  const genreOptions = useMemo(() => {
    const map = new Map();
    for (const i of items) {
      if (category !== 'todas' && i.category !== category) continue;
      for (const g of genresOf(i)) if (!map.has(normalizeTitle(g))) map.set(normalizeTitle(g), g);
    }
    return [...map].sort((a, b) => collator.compare(a[1], b[1]));
  }, [items, category]);

  // Categoría en la que se añade algo ya visto desde aquí: la filtrada o películas
  const doneCategory = category === 'todas' ? 'peliculas' : category;

  const pendingFill = items.filter(needsGenres);

  // Trae géneros y nota de las entradas ya vinculadas a TMDB, Open Library o Google Books
  async function fillGenres() {
    const todo = pendingFill;
    const found = new Map();
    let failed = 0;
    let lastError = '';
    setFilling({ done: 0, total: todo.length });
    for (const [n, i] of todo.entries()) {
      try {
        const d = await fetchDetails(i.category, { ...i, isbn: [] }, i.season);
        const extra = {};
        for (const k of FILL_KEYS) {
          if (isEmpty(i.details?.[k]) && !isEmpty(d.details?.[k])) extra[k] = d.details[k];
        }
        found.set(i.id, extra);
      } catch (e) {
        failed++;
        lastError = e.message;
        if (/sesi[oó]n|Configura/.test(e.message)) break;
      }
      setFilling({ done: n + 1, total: todo.length });
    }
    setFilling(null);
    if (found.size) {
      act((list) => {
        let out = list;
        for (const [id, extra] of found) {
          const cur = out.find((x) => x.id === id);
          if (!cur) continue;
          out = updateItem(out, id, { details: { ...cur.details, ...extra } });
        }
        return out;
      }, `Datos completados en ${found.size} ${found.size === 1 ? 'entrada' : 'entradas'}`);
    }
    if (failed) notify(`No se pudieron completar ${failed}: ${lastError}`, 'error');
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), items }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pendientes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importJson(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      notify('El fichero no es un JSON válido.', 'error');
      return;
    }
    let imported;
    try {
      imported = validateImport(data);
    } catch (err) {
      notify(err.message, 'error');
      return;
    }
    if (!window.confirm(`Se sustituirán tus ${items.length} entradas por las ${imported.length} del fichero. ¿Seguir?`)) {
      return;
    }
    act(() => imported, `${imported.length} entradas importadas`);
  }

  return (
    <div className="history">
      <div className="board-head">
        <h1>Historial</h1>
        <div className="head-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => open({ type: 'add', category: doneCategory, level: 'hecha' })}
          >
            + Añadir {CATEGORY_BY_ID[doneCategory].singular} ya {doneCategory === 'peliculas' || doneCategory === 'series' ? 'vista' : 'terminado'}
          </button>
          <button type="button" className="btn" onClick={exportJson}>Exportar copia</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Importar</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
        </div>
      </div>

      <div className="filters">
        <input
          type="search"
          placeholder="Buscar por título o autor…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar"
        />
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setGenre('');
            setPlatform('');
            setRange({ key: '', min: '', max: '' });
          }}
          aria-label="Categoría"
        >
          <option value="todas">Todas las categorías</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="todos">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Género">
          <option value="">Todos los géneros</option>
          {genreOptions.map(([k, g]) => <option key={k} value={k}>{g}</option>)}
        </select>
        <select value={minScore} onChange={(e) => setMinScore(e.target.value)} aria-label="Nota media mínima">
          <option value="">Cualquier nota media</option>
          {MIN_SCORES.map((n) => (
            <option key={n} value={n}>Nota media ≥ {n.toLocaleString('es-ES')}</option>
          ))}
        </select>
        {category === 'videojuegos' && (
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Plataforma">
            <option value="">Todas las plataformas</option>
            {platformOptions.map(([k, p]) => <option key={k} value={k}>{p}</option>)}
          </select>
        )}
        {numericFields.length > 0 && (
          <span className="range-filter">
            <select
              value={range.key}
              onChange={(e) => setRange({ key: e.target.value, min: '', max: '' })}
              aria-label="Filtrar por característica"
            >
              <option value="">Filtrar por…</option>
              {numericFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
            {rangeField && (
              <>
                <input
                  type="number"
                  min={0}
                  max={rangeField.type === 'scale' ? 100 : undefined}
                  placeholder="mín."
                  value={range.min}
                  onChange={(e) => setRange((r) => ({ ...r, min: e.target.value }))}
                  aria-label={`${rangeField.label} mínimo`}
                />
                <input
                  type="number"
                  min={0}
                  max={rangeField.type === 'scale' ? 100 : undefined}
                  placeholder="máx."
                  value={range.max}
                  onChange={(e) => setRange((r) => ({ ...r, max: e.target.value }))}
                  aria-label={`${rangeField.label} máximo`}
                />
              </>
            )}
          </span>
        )}
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
          {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>

      <div className="history-summary">
        <p className="muted small">{list.length} de {items.length} entradas</p>
        {(pendingFill.length > 0 || filling) && (
          <button type="button" className="btn btn-small" onClick={fillGenres} disabled={!!filling}>
            {filling
              ? `Completando… ${filling.done}/${filling.total}`
              : `Completar datos automáticos (${pendingFill.length})`}
          </button>
        )}
      </div>

      {list.length ? (
        <ul className="history-list">
          {list.map((i) => (
            <li key={i.id}>
              <button type="button" className="history-row" onClick={() => open({ type: 'edit', id: i.id })}>
                <span className="history-cover">
                  <Cover item={i} className="cover-thumb" />
                  {i.status === 'completada' && i.rating != null && (
                    <span className="rating-stamp" title={`Tu valoración: ${i.rating}/100`}>
                      {i.rating}
                    </span>
                  )}
                </span>
                <span className="history-main">
                  <strong>
                    {i.title}
                    {i.category === 'series' && <span className="muted"> · T{i.season || 1}</span>}
                  </strong>
                  <span className="muted small">
                    {CATEGORY_BY_ID[i.category].icon} {CATEGORY_BY_ID[i.category].label}
                    {itemMeta(i) && ` · ${itemMeta(i)}`}
                  </span>
                  {genresOf(i).length > 0 && (
                    <span className="genre-chips">
                      {genresOf(i).map((g) => <span key={g} className="chip">{g}</span>)}
                    </span>
                  )}
                  <span className="muted small">Añadida el {formatDate(i.addedAt)}</span>
                </span>
                <span className={`badge badge-${i.status}`}>{statusText(i)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{items.length ? 'Ninguna entrada coincide con los filtros.' : 'Aún no has añadido nada.'}</p>
      )}
    </div>
  );
}
