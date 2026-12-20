import { useApp } from '../AppContext.js';
import { CAPACITY, CATEGORIES } from '../lib/constants.js';
import { abandonedOf, inLevel } from '../lib/rules.js';
import ItemCard from './ItemCard.jsx';

// Vista general: el nivel 1 de las cuatro categorías
export default function Summary() {
  const { items } = useApp();

  return (
    <div className="summary">
      {CATEGORIES.map((c) => {
        const l1 = inLevel(items, c.id, 1);
        const n2 = inLevel(items, c.id, 2).length;
        const n3 = inLevel(items, c.id, 3).length;
        const nab = abandonedOf(items, c.id).length;
        return (
          <section key={c.id} className="summary-cat">
            <div className="level-head">
              <h2>
                <a href={`#/c/${c.id}`}>
                  <span aria-hidden="true">{c.icon}</span> {c.label}
                </a>
              </h2>
              <span className="level-hint">
                Nivel 2: {n2}/{CAPACITY[2]} · Nivel 3: {n3} · Abandonados: {nab}
              </span>
            </div>
            <div className="grid grid-l1">
              {l1.map((i) => <ItemCard key={i.id} item={i} size="l" />)}
              {Array.from({ length: Math.max(0, CAPACITY[1] - l1.length) }, (_, k) => (
                <a key={`e${k}`} className="slot" href={`#/c/${c.id}`}>Hueco libre</a>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
