import { useState } from 'react';
import { useApp } from '../AppContext.js';
import {
  abandonItem,
  canContinueSeries,
  completeItem,
  inLevel,
  moveItem,
  seriesKey,
  swapIntoLevel2,
  updateItem,
} from '../lib/rules.js';
import { fetchDetails } from '../lib/media.js';
import { displayTitle, itemMeta } from '../lib/format.js';
import Modal from './Modal.jsx';
import Cover from './Cover.jsx';

export function CompleteDialog({ item, onClose }) {
  const { act, getItems } = useApp();
  const [rating, setRating] = useState('');
  const [notes, setNotes] = useState('');
  const canContinue = canContinueSeries(item);
  const [continueSeries, setContinueSeries] = useState(canContinue);
  const nextSeason = (item.season || 1) + 1;

  function submit(e) {
    e.preventDefault();
    const msg = continueSeries && canContinue
      ? `Temporada ${item.season || 1} completada · la ${nextSeason} ocupa su hueco`
      : 'Completada 🎉';
    if (!act((list) => completeItem(list, item.id, { rating, notes, continueSeries }), msg)) return;
    onClose();
    if (continueSeries && canContinue && item.source === 'tmdb') refreshNextSeason();
  }

  // Trae de TMDB los episodios y la portada de la temporada nueva, sin bloquear
  function refreshNextSeason() {
    const key = seriesKey(item);
    const next = getItems().find(
      (i) => i.status === 'pendiente' && i.level === 1 && i.season === nextSeason && seriesKey(i) === key,
    );
    if (!next) return;
    fetchDetails('series', next, nextSeason)
      .then((d) => {
        const fresh = Object.fromEntries(Object.entries(d.details || {}).filter(([, v]) => v != null));
        act((list) =>
          updateItem(list, next.id, {
            coverUrl: d.coverUrl || next.coverUrl,
            year: d.year ?? next.year,
            details: { ...next.details, ...fresh },
          }),
        );
      })
      .catch(() => {});
  }

  return (
    <Modal title={`Completar ${displayTitle(item)}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <span>Valoración: <strong className="rating-value">{rating === '' ? '—' : rating}</strong> / 100</span>
          <div className="rating-row">
            <input
              type="range"
              min="0"
              max="100"
              value={rating === '' ? 50 : rating}
              onChange={(e) => setRating(e.target.value)}
              aria-label="Valoración"
            />
            <input
              type="number"
              min="0"
              max="100"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              required
              aria-label="Valoración numérica"
            />
          </div>
        </div>
        <label className="field">
          <span>Notas</span>
          <textarea rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Qué te ha parecido…" />
        </label>
        {item.category === 'series' && (
          <label className={`check${canContinue ? '' : ' disabled'}`}>
            <input
              type="checkbox"
              checked={continueSeries && canContinue}
              disabled={!canContinue}
              onChange={(e) => setContinueSeries(e.target.checked)}
            />
            {canContinue
              ? `Poner la temporada ${nextSeason} en su hueco del nivel 1`
              : 'Era la última temporada'}
          </label>
        )}
        <div className="form-actions">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">Completar</button>
        </div>
      </form>
    </Modal>
  );
}

export function AbandonDialog({ item, onClose }) {
  const { act } = useApp();
  const [reason, setReason] = useState('');

  function submit(e) {
    e.preventDefault();
    if (act((list) => abandonItem(list, item.id, reason), 'Movida a abandonados')) onClose();
  }

  return (
    <Modal title={`Abandonar ${displayTitle(item)}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>Motivo</span>
          <textarea rows="3" value={reason} onChange={(e) => setReason(e.target.value)} required autoFocus />
        </label>
        <p className="muted small">Irá a la lista de abandonados; desde ahí podrás recuperarla al nivel 2.</p>
        <div className="form-actions">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-danger">Abandonar</button>
        </div>
      </form>
    </Modal>
  );
}

// Elegir qué sube del nivel 2 a un hueco libre del nivel 1
export function PromoteDialog({ category, onClose }) {
  const { items, act } = useApp();
  const l2 = inLevel(items, category, 2);

  const promote = (id) => {
    if (act((list) => moveItem(list, id, 1), 'Subida al nivel 1')) onClose();
  };

  return (
    <Modal title="Subir al nivel 1" onClose={onClose}>
      {l2.length ? (
        <ul className="pick-list">
          {l2.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => promote(i.id)}>
                <Cover item={i} className="cover-thumb" />
                <span>
                  <strong>{i.title}</strong>
                  <span className="muted small">{itemMeta(i)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">El nivel 2 está vacío.</p>
      )}
    </Modal>
  );
}

// Nivel 2 lleno: elegir cuál baja al nivel 3 para dejar su hueco a `item`
export function ReplaceDialog({ item, onClose }) {
  const { items, act } = useApp();
  const l2 = inLevel(items, item.category, 2);

  const replace = (out) => {
    const msg = `Subida al nivel 2 · ${displayTitle(out)} baja al 3`;
    if (act((list) => swapIntoLevel2(list, item.id, out.id), msg)) onClose();
  };

  return (
    <Modal title={`Subir ${displayTitle(item)} al nivel 2`} onClose={onClose}>
      <div className="form">
        <p>El nivel 2 está lleno. ¿Cuál quieres reemplazar? Bajará al nivel 3.</p>
        <ul className="pick-list">
          {l2.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => replace(i)}>
                <Cover item={i} className="cover-thumb" />
                <span>
                  <strong>{displayTitle(i)}</strong>
                  <span className="muted small">{itemMeta(i)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="form-actions">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </Modal>
  );
}
