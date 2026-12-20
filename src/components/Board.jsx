import { useState } from 'react';
import { useApp } from '../AppContext.js';
import { CAPACITY, CATEGORY_BY_ID, LEVELS } from '../lib/constants.js';
import { abandonedOf, inLevel } from '../lib/rules.js';
import ItemCard from './ItemCard.jsx';

function LevelHeader({ level, count, children }) {
  const cap = CAPACITY[level];
  return (
    <div className="level-head">
      <h2>
        {LEVELS[level].name} <span className="level-hint">· {LEVELS[level].hint}</span>
      </h2>
      <span className="level-count">{Number.isFinite(cap) ? `${count}/${cap}` : count}</span>
      {children}
    </div>
  );
}

export default function Board({ category }) {
  const { items, open } = useApp();
  const [showAbandoned, setShowAbandoned] = useState(false);
  const cat = CATEGORY_BY_ID[category];
  const l1 = inLevel(items, category, 1);
  const l2 = inLevel(items, category, 2);
  const l3 = inLevel(items, category, 3);
  const ab = abandonedOf(items, category);

  return (
    <div className="cork-frame">
    <div className="cork board">
      <div className="board-head">
        <h1 className="cork-label">
          <span aria-hidden="true">{cat.icon}</span> {cat.label}
        </h1>
        <button type="button" className="btn btn-primary" onClick={() => open({ type: 'add', category })}>
          + Añadir {cat.singular}
        </button>
      </div>

      <section className="level level-1">
        <LevelHeader level={1} count={l1.length} />
        <div className="grid grid-l1">
          {l1.map((i) => <ItemCard key={i.id} item={i} size="l" />)}
          {Array.from({ length: Math.max(0, CAPACITY[1] - l1.length) }, (_, k) => (
            <button
              key={`e${k}`}
              type="button"
              className="slot"
              disabled={!l2.length}
              onClick={() => open({ type: 'promote', category })}
            >
              {l2.length ? '↑ Subir desde el nivel 2' : 'Hueco libre'}
            </button>
          ))}
        </div>
      </section>

      <section className="level level-2">
        <LevelHeader level={2} count={l2.length} />
        <div className="grid grid-l2">
          {l2.map((i) => <ItemCard key={i.id} item={i} />)}
          {Array.from({ length: Math.max(0, CAPACITY[2] - l2.length) }, (_, k) => (
            <button key={`e${k}`} type="button" className="slot" onClick={() => open({ type: 'add', category, level: 2 })}>
              + Añadir
            </button>
          ))}
        </div>
      </section>

      <section className="level level-3">
        <LevelHeader level={3} count={l3.length} />
        {l3.length ? (
          <div className="grid grid-s">
            {l3.map((i) => <ItemCard key={i.id} item={i} size="s" />)}
          </div>
        ) : (
          <p className="empty">Nada por aquí todavía.</p>
        )}
      </section>

      <section className="level level-ab">
        <div className="level-head">
          <h2>
            Abandonados <span className="level-hint">· se pueden recuperar al nivel 2</span>
          </h2>
          <span className="level-count">{ab.length}</span>
          {ab.length > 0 && (
            <button type="button" className="link-btn" onClick={() => setShowAbandoned((v) => !v)}>
              {showAbandoned ? 'Ocultar' : 'Mostrar'}
            </button>
          )}
        </div>
        {showAbandoned && (
          <div className="grid grid-s">
            {ab.map((i) => <ItemCard key={i.id} item={i} size="s" />)}
          </div>
        )}
      </section>
    </div>
    </div>
  );
}
