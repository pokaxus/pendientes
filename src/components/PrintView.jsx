import { useMemo, useState } from 'react';
import { useApp } from '../AppContext.js';
import { CATEGORIES, CATEGORY_BY_ID, LEVELS, STATUS_LABEL } from '../lib/constants.js';
import { abandonedOf, inLevel } from '../lib/rules.js';
import { displayTitle, formatDate, hue, itemMeta } from '../lib/format.js';
import Cover from './Cover.jsx';

const PER_SHEET = 9; // 3 × 3 portadas de 6 × 9 cm en un A4 vertical

// Portada para papel: sin lazy loading, para que esté cargada al imprimir
function PrintCover({ item }) {
  const [failed, setFailed] = useState(false);
  if (item.coverUrl && !failed) {
    return <img src={item.coverUrl} alt="" onError={() => setFailed(true)} />;
  }
  const h = hue(item.title);
  return (
    <div className="print-fallback" style={{ background: `linear-gradient(160deg, hsl(${h} 45% 40%), hsl(${(h + 40) % 360} 40% 22%))` }}>
      <span>{CATEGORY_BY_ID[item.category].icon}</span>
      <strong>{displayTitle(item)}</strong>
    </div>
  );
}

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// ---------- Hoja de portadas ----------

function CoverPicker({ selected, setSelected }) {
  const { items } = useApp();
  const [category, setCategory] = useState('todas');
  const [status, setStatus] = useState('pendiente');

  const visible = useMemo(
    () =>
      items
        .filter((i) => category === 'todas' || i.category === category)
        .filter((i) => status === 'todos' || i.status === status)
        .sort((a, b) => (a.level || 9) - (b.level || 9) || a.title.localeCompare(b.title, 'es')),
    [items, category, status],
  );

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const addMany = (list) => setSelected((s) => [...s, ...list.map((i) => i.id).filter((id) => !s.includes(id))]);
  const levelOf = (levels) =>
    items.filter((i) => i.status === 'pendiente' && levels.includes(i.level) && (category === 'todas' || i.category === category));

  return (
    <div className="print-controls">
      <div className="filters">
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoría">
          <option value="todas">Todas las categorías</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="todos">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="quick-actions">
        <button type="button" className="btn" onClick={() => addMany(levelOf([1]))}>+ Nivel 1</button>
        <button type="button" className="btn" onClick={() => addMany(levelOf([1, 2]))}>+ Niveles 1 y 2</button>
        <button type="button" className="btn" onClick={() => addMany(visible)}>+ Todo lo visible</button>
        <button type="button" className="btn" onClick={() => setSelected([])} disabled={!selected.length}>Quitar todo</button>
      </div>
      {visible.length ? (
        <div className="picker-grid">
          {visible.map((i) => (
            <label key={i.id} className={`pick-cover${selected.includes(i.id) ? ' picked' : ''}`} title={displayTitle(i)}>
              <input type="checkbox" checked={selected.includes(i.id)} onChange={() => toggle(i.id)} />
              <Cover item={i} />
              <span className="small">{i.title}</span>
            </label>
          ))}
        </div>
      ) : (
        <p className="empty">No hay entradas con esos filtros.</p>
      )}
    </div>
  );
}

function CoverSheets({ selected }) {
  const { items } = useApp();
  const chosen = selected.map((id) => items.find((i) => i.id === id)).filter(Boolean);
  if (!chosen.length) return <p className="empty no-print">Elige portadas para ver la hoja.</p>;
  return chunk(chosen, PER_SHEET).map((page, p) => (
    <section key={p} className="sheet sheet-covers">
      <div className="cover-grid">
        {page.map((i) => (
          <div key={i.id} className="print-cover">
            <PrintCover item={i} />
          </div>
        ))}
      </div>
    </section>
  ));
}

// ---------- Tablero imprimible ----------

function BoardSheet({ categories, withLevel3, withAbandoned }) {
  const { items } = useApp();
  const date = formatDate(new Date().toISOString());
  return (
    <section className="sheet sheet-board">
      <header className="board-print-head">
        <h1>Pendientes</h1>
        <span>{date}</span>
      </header>
      {CATEGORIES.filter((c) => categories.includes(c.id)).map((c) => {
        const l1 = inLevel(items, c.id, 1);
        const l2 = inLevel(items, c.id, 2);
        const l3 = inLevel(items, c.id, 3);
        const ab = abandonedOf(items, c.id);
        return (
          <article key={c.id} className="board-print-cat">
            <h2>{c.icon} {c.label}</h2>
            <div className="board-print-levels">
              {[
                [1, l1, 3],
                [2, l2, 5],
              ].map(([level, list, cap]) => (
                <div key={level} className={`bp-level bp-level-${level}`}>
                  <h3>{LEVELS[level].name} · {LEVELS[level].hint}</h3>
                  <div className="bp-covers">
                    {Array.from({ length: cap }, (_, k) => {
                      const i = list[k];
                      return i ? (
                        <figure key={i.id} className="bp-item">
                          <div className="bp-cover"><PrintCover item={i} /></div>
                          <figcaption>
                            <strong>{displayTitle(i)}</strong>
                            <span>{itemMeta(i)}</span>
                          </figcaption>
                        </figure>
                      ) : (
                        <figure key={`e${k}`} className="bp-item bp-empty"><div className="bp-cover" /></figure>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {withLevel3 && l3.length > 0 && (
              <p className="bp-list">
                <strong>{LEVELS[3].name}:</strong> {l3.map(displayTitle).join(' · ')}
              </p>
            )}
            {withAbandoned && ab.length > 0 && (
              <p className="bp-list">
                <strong>Abandonados:</strong> {ab.map(displayTitle).join(' · ')}
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}

// ---------- Vista ----------

export default function PrintView() {
  const [mode, setMode] = useState('portadas');
  const [selected, setSelected] = useState([]);
  const [categories, setCategories] = useState(CATEGORIES.map((c) => c.id));
  const [withLevel3, setWithLevel3] = useState(true);
  const [withAbandoned, setWithAbandoned] = useState(false);
  const sheets = Math.ceil(selected.length / PER_SHEET);

  const toggleCat = (id) =>
    setCategories((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className={`print-view print-mode-${mode}`}>
      {/* Orientación de la página según el modo */}
      <style>
        {mode === 'portadas'
          ? '@page { size: A4 portrait; margin: 0; }'
          : '@page { size: A4 landscape; margin: 8mm; }'}
      </style>

      <div className="no-print">
        <div className="board-head">
          <h1>Imprimir</h1>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.print()}
            disabled={mode === 'portadas' && !selected.length}
          >
            🖨️ Imprimir
          </button>
        </div>
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'portadas'} onClick={() => setMode('portadas')}>
            Portadas 6×9 cm
          </button>
          <button type="button" role="tab" aria-selected={mode === 'tablero'} onClick={() => setMode('tablero')}>
            Tablero
          </button>
        </div>

        {mode === 'portadas' ? (
          <>
            <p className="muted small">
              {selected.length} portadas elegidas · {sheets} {sheets === 1 ? 'hoja' : 'hojas'} A4 de {PER_SHEET}.
              Imprime al 100 % («Tamaño real», sin «Ajustar a la página») para que midan 6×9 cm.
            </p>
            <CoverPicker selected={selected} setSelected={setSelected} />
          </>
        ) : (
          <div className="print-controls">
            <div className="check-row">
              {CATEGORIES.map((c) => (
                <label key={c.id} className="check">
                  <input type="checkbox" checked={categories.includes(c.id)} onChange={() => toggleCat(c.id)} />
                  {c.label}
                </label>
              ))}
            </div>
            <div className="check-row">
              <label className="check">
                <input type="checkbox" checked={withLevel3} onChange={(e) => setWithLevel3(e.target.checked)} />
                Incluir nivel 3 (lista)
              </label>
              <label className="check">
                <input type="checkbox" checked={withAbandoned} onChange={(e) => setWithAbandoned(e.target.checked)} />
                Incluir abandonados
              </label>
            </div>
          </div>
        )}
        <h2 className="preview-title">Vista previa</h2>
      </div>

      <div className="print-area">
        {mode === 'portadas' ? (
          <CoverSheets selected={selected} />
        ) : (
          <BoardSheet categories={categories} withLevel3={withLevel3} withAbandoned={withAbandoned} />
        )}
      </div>
    </div>
  );
}
