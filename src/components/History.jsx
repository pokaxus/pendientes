import { useMemo, useRef, useState } from 'react';
import { useApp } from '../AppContext.js';
import { CATEGORIES, CATEGORY_BY_ID, LEVELS, STATUS_LABEL } from '../lib/constants.js';
import { normalizeTitle, validateImport } from '../lib/rules.js';
import { formatDate, itemMeta } from '../lib/format.js';
import Cover from './Cover.jsx';

const STATUS_ORDER = { pendiente: 0, completada: 1, abandonada: 2 };
const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

const SORTS = {
  'fecha-desc': { label: 'Fecha de inclusión (recientes)', fn: (a, b) => b.addedAt.localeCompare(a.addedAt) },
  'fecha-asc': { label: 'Fecha de inclusión (antiguas)', fn: (a, b) => a.addedAt.localeCompare(b.addedAt) },
  'alfa-asc': { label: 'Alfabético (A-Z)', fn: (a, b) => collator.compare(a.title, b.title) || (a.season || 0) - (b.season || 0) },
  'alfa-desc': { label: 'Alfabético (Z-A)', fn: (a, b) => collator.compare(b.title, a.title) || (b.season || 0) - (a.season || 0) },
  estado: {
    label: 'Estado',
    fn: (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.level || 0) - (b.level || 0) ||
      collator.compare(a.title, b.title),
  },
};

function statusText(item) {
  if (item.status === 'pendiente') return `Pendiente · ${LEVELS[item.level]?.name ?? ''}`;
  if (item.status === 'completada') {
    return `Completada${item.rating != null ? ` · ${item.rating}/100` : ''} · ${formatDate(item.completedAt)}`;
  }
  return `Abandonada · ${formatDate(item.abandonedAt)}`;
}

export default function History() {
  const { items, act, open, notify } = useApp();
  const [category, setCategory] = useState('todas');
  const [status, setStatus] = useState('todos');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('fecha-desc');
  const fileRef = useRef(null);

  const list = useMemo(() => {
    const q = normalizeTitle(query);
    return items
      .filter((i) => category === 'todas' || i.category === category)
      .filter((i) => status === 'todos' || i.status === status)
      .filter((i) => !q || normalizeTitle(`${i.title} ${i.details?.author ?? ''}`).includes(q))
      .sort(SORTS[sort].fn);
  }, [items, category, status, query, sort]);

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
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoría">
          <option value="todas">Todas las categorías</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="todos">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
          {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>

      <p className="muted small">{list.length} de {items.length} entradas</p>

      {list.length ? (
        <ul className="history-list">
          {list.map((i) => (
            <li key={i.id}>
              <button type="button" className="history-row" onClick={() => open({ type: 'edit', id: i.id })}>
                <Cover item={i} className="cover-thumb" />
                <span className="history-main">
                  <strong>
                    {i.title}
                    {i.category === 'series' && <span className="muted"> · T{i.season || 1}</span>}
                  </strong>
                  <span className="muted small">
                    {CATEGORY_BY_ID[i.category].icon} {CATEGORY_BY_ID[i.category].label}
                    {itemMeta(i) && ` · ${itemMeta(i)}`}
                  </span>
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
