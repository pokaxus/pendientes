import { useApp } from '../AppContext.js';
import { hasRoom, moveItem } from '../lib/rules.js';
import { hue, itemMeta } from '../lib/format.js';
import Cover from './Cover.jsx';

// Acciones disponibles para una entrada según su nivel y estado
export function useItemActions(item) {
  const { items, act, open } = useApp();
  const move = (level, msg) => () => act((list) => moveItem(list, item.id, level), msg);
  const room = (level) => hasRoom(items, item.category, level);

  if (item.status === 'abandonada') {
    return [
      { label: '↑ Al nivel 2', run: move(2, 'Recuperada al nivel 2'), disabled: !room(2), why: 'El nivel 2 está lleno' },
    ];
  }
  if (item.status !== 'pendiente') return [];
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
        {
          label: '↑ Nivel 2',
          // Con el nivel 2 lleno se elige a cuál reemplazar
          run: room(2) ? move(2, 'Subida al nivel 2') : () => open({ type: 'replace', id: item.id }),
        },
      ];
    default:
      return [];
  }
}

export function ActionButtons({ actions, className = '' }) {
  if (!actions.length) return null;
  return (
    <div className={`card-actions ${className}`}>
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
  );
}

// Inclinación estable para cada foto, entre -3 y 3 grados
export const tilt = (id) => `${((hue(id) % 61) - 30) / 10}deg`;

export const pinColor = (item) =>
  item.status === 'abandonada' ? 'yellow' : { 1: 'red', 2: 'blue', 3: 'green' }[item.level] || 'red';

// Foto clavada en el corcho
export default function ItemCard({ item, size = 'm', showActions = true, showMeta = true }) {
  const { open } = useApp();
  const actions = useItemActions(item);
  const meta = itemMeta(item);

  return (
    <article className={`card card-${size}`} style={{ '--tilt': tilt(item.id) }}>
      <button
        type="button"
        className="card-main"
        onClick={() => open({ type: 'edit', id: item.id })}
        title="Ver y editar"
      >
        <span className={`pin pin-${pinColor(item)}`} aria-hidden="true" />
        <Cover item={item} />
        <span className="card-title">{item.title}</span>
        {showMeta && meta && <span className="card-meta">{meta}</span>}
        {item.status === 'abandonada' && item.reason && (
          <span className="card-reason">«{item.reason}»</span>
        )}
      </button>
      {showActions && <ActionButtons actions={actions} />}
    </article>
  );
}
