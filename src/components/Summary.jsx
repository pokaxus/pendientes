import { useApp } from '../AppContext.js';
import { CAPACITY, CATEGORIES } from '../lib/constants.js';
import { abandonedOf, inLevel } from '../lib/rules.js';
import ItemCard from './ItemCard.jsx';

// Tablón de corcho con una sección por categoría: nivel 1 y nivel 2 clavados
export default function Summary() {
  const { items, open } = useApp();

  return (
    <div className="cork-frame">
      <div className="cork-grid">
        {CATEGORIES.map((c) => {
          const l1 = inLevel(items, c.id, 1);
          const l2 = inLevel(items, c.id, 2);
          const n3 = inLevel(items, c.id, 3).length;
          const nab = abandonedOf(items, c.id).length;
          return (
            <section key={c.id} className="cork cork-section" aria-label={c.label}>
              <div className="cork-head">
                <a className="cork-label" href={`#/c/${c.id}`}>
                  <span aria-hidden="true">{c.icon}</span> {c.label}
                </a>
                <button
                  type="button"
                  className="cork-add"
                  onClick={() => open({ type: 'add', category: c.id })}
                  aria-label={`Añadir ${c.singular}`}
                  title={`Añadir ${c.singular}`}
                >
                  + Añadir
                </button>
                <a className="sticky-note" href={`#/c/${c.id}`}>
                  <span>Nivel 3: {n3}</span>
                  {nab > 0 && <span>Abandonados: {nab}</span>}
                  <span className="sticky-more">ver todo →</span>
                </a>
              </div>

              <div className="cork-body">
                <div className="cork-group cork-group-1">
                  <h3 className="cork-row-title">Ahora</h3>
                  <div className="cork-row cork-row-1">
                    {l1.map((i) => <ItemCard key={i.id} item={i} size="l" showActions={false} showMeta={false} />)}
                    {Array.from({ length: Math.max(0, CAPACITY[1] - l1.length) }, (_, k) => (
                      <button
                        key={`e${k}`}
                        type="button"
                        className="slot"
                        disabled={!l2.length}
                        onClick={() => open({ type: 'promote', category: c.id })}
                      >
                        {l2.length ? '↑ subir del nivel 2' : 'hueco libre'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="cork-group cork-group-2">
                  <h3 className="cork-row-title">Con más ganas</h3>
                  <div className="cork-row cork-row-2">
                    {l2.map((i) => <ItemCard key={i.id} item={i} size="s" showActions={false} showMeta={false} />)}
                    {Array.from({ length: Math.max(0, CAPACITY[2] - l2.length) }, (_, k) => (
                      <button
                        key={`e${k}`}
                        type="button"
                        className="slot"
                        onClick={() => open({ type: 'add', category: c.id, level: 2 })}
                        aria-label={`Añadir ${c.singular} al nivel 2`}
                      >
                        +
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
