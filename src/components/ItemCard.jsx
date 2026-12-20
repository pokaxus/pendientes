import { useApp } from '../AppContext.js';
import { hasRoom, moveItem } from '../lib/rules.js';
import { itemMeta } from '../lib/format.js';
import Cover from './Cover.jsx';

function useActions(item) {
  const { items, act, open } = useApp();
  const move = (level, msg) => () => act((list) => moveItem(list, item.id, level), msg);
  const room = (level) => hasRoom(items, item.category, level);

  if (item.status === 'abandonada') {
    return [
      { label: '↑ Al nivel 2', run: move(2, 'Recuperada al nivel 2'), disabled: !room(2), why: 'El nivel 2 está lleno' },
    ];
  }
  switch (item.level) {
    case 1:
      return [
        { label: '✓ Completar', run: () => open({ type: 'complete', id: item.id }), kind: 'good' },
        { label: '✕ Abandonar', run: () => open({ type: 'abandon', id: item.id }) },
      ];
    case 2:
      return [
        { label: '↑ Nivel 1', run: move(1, 'Subida al nivel 1'), disabled: !room(1), why: 'El nivel 1 está lleno' },
        { label: '↓ Nivel 3', run: move(3, 'Bajada al nivel 3') },
      ];
    case 3:
      return [
        { label: '↑ Nivel 2', run: move(2, 'Subida al nivel 2'), disabled: !room(2), why: 'El nivel 2 está lleno' },
      ];
    default:
      return [];
  }
}

export default function ItemCard({ item, size = 'm', showActions = true }) {
  const { open } = useApp();
  const actions = useActions(item);
  const meta = itemMeta(item);

  return (
    <article className={`card card-${size}`}>
      <button
        type="button"
        className="card-main"
        onClick={() => open({ type: 'edit', id: item.id })}
        title="Ver y editar"
      >
        <Cover item={item} />
        <span className="card-title">{item.title}</span>
        {meta && <span className="card-meta">{meta}</span>}
        {item.status === 'abandonada' && item.reason && (
          <span className="card-reason">«{item.reason}»</span>
        )}
      </button>
      {showActions && actions.length > 0 && (
        <div className="card-actions">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className={`mini-btn${a.kind === 'good' ? ' mini-good' : ''}`}
              onClick={a.run}
              disabled={a.disabled}
              title={a.disabled ? a.why : undefined}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
