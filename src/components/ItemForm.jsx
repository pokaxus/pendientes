import { useState } from 'react';
import { useApp } from '../AppContext.js';
import { CATEGORY_BY_ID, DETAIL_FIELDS, LEVELS, STATUS_LABEL } from '../lib/constants.js';
import { createItem, deleteItem, hasRoom, updateItem } from '../lib/rules.js';
import { formatDate, fromDateInput, toDateInput } from '../lib/format.js';
import Modal from './Modal.jsx';
import Cover from './Cover.jsx';

const str = (v) => (v == null ? '' : String(v));

function initialState(item, category) {
  const details = {};
  for (const f of DETAIL_FIELDS[category]) details[f.key] = str(item?.details?.[f.key]);
  return {
    title: item?.title ?? '',
    season: str(item?.season ?? 1),
    year: str(item?.year),
    coverUrl: item?.coverUrl ?? '',
    details,
    rating: str(item?.rating),
    notes: item?.notes ?? '',
    reason: item?.reason ?? '',
    addedAt: toDateInput(item?.addedAt),
    completedAt: toDateInput(item?.completedAt),
    abandonedAt: toDateInput(item?.abandonedAt),
  };
}

export default function ItemForm({ mode, item, category: catProp, defaultLevel, onClose }) {
  const { items, act } = useApp();
  const category = item?.category ?? catProp;
  const cat = CATEGORY_BY_ID[category];
  const room2 = hasRoom(items, category, 2);
  const [f, setF] = useState(() => initialState(item, category));
  const [level, setLevel] = useState(defaultLevel ?? (room2 ? 2 : 3));

  const set = (key) => (e) => setF((s) => ({ ...s, [key]: e.target.value }));
  const setDetail = (key) => (e) =>
    setF((s) => ({ ...s, details: { ...s.details, [key]: e.target.value } }));

  function submit(e) {
    e.preventDefault();
    const base = {
      title: f.title,
      season: f.season,
      year: f.year,
      coverUrl: f.coverUrl,
      details: f.details,
    };
    let ok;
    if (mode === 'add') {
      ok = act(
        (list) => createItem(list, { ...base, category, addedAt: fromDateInput(f.addedAt) }, level),
        `Añadida al nivel ${level}`,
      );
    } else {
      const patch = { ...base, addedAt: fromDateInput(f.addedAt, item.addedAt) };
      if (item.status === 'completada') {
        Object.assign(patch, {
          rating: f.rating,
          notes: f.notes,
          completedAt: fromDateInput(f.completedAt, item.completedAt),
        });
      }
      if (item.status === 'abandonada') {
        Object.assign(patch, {
          reason: f.reason,
          abandonedAt: fromDateInput(f.abandonedAt, item.abandonedAt),
        });
      }
      ok = act((list) => updateItem(list, item.id, patch), 'Cambios guardados');
    }
    if (ok) onClose();
  }

  function remove() {
    if (!window.confirm(`¿Eliminar «${item.title}» del todo? No aparecerá ni en el historial.`)) return;
    if (act((list) => deleteItem(list, item.id), 'Entrada eliminada')) onClose();
  }

  const preview = { ...item, category, title: f.title || '…', coverUrl: f.coverUrl.trim(), season: f.season };
  const title = mode === 'add' ? `Añadir ${cat.singular}` : 'Editar entrada';

  return (
    <Modal title={title} onClose={onClose} wide>
      <form className="form" onSubmit={submit}>
        <div className="form-layout">
          <div className="form-cover">
            <Cover item={preview} />
            {mode === 'edit' && (
              <p className="status-line">
                <span className={`badge badge-${item.status}`}>{STATUS_LABEL[item.status]}</span>
                {item.status === 'pendiente' && <> · {LEVELS[item.level].name}</>}
              </p>
            )}
          </div>

          <div className="form-fields">
            <label className="field">
              <span>Título</span>
              <input value={f.title} onChange={set('title')} required autoFocus={mode === 'add'} />
            </label>

            <div className="field-row">
              {category === 'series' && (
                <label className="field">
                  <span>Temporada</span>
                  <input type="number" min="1" value={f.season} onChange={set('season')} />
                </label>
              )}
              <label className="field">
                <span>Año</span>
                <input type="number" min="0" value={f.year} onChange={set('year')} />
              </label>
              {DETAIL_FIELDS[category].map((d) => (
                <label key={d.key} className={`field${d.type === 'text' ? ' field-grow' : ''}`}>
                  <span>{d.label}</span>
                  <input
                    type={d.type === 'number' ? 'number' : 'text'}
                    min="0"
                    step="any"
                    value={f.details[d.key]}
                    onChange={setDetail(d.key)}
                  />
                </label>
              ))}
            </div>

            <label className="field">
              <span>URL de la portada</span>
              <input type="url" value={f.coverUrl} onChange={set('coverUrl')} placeholder="https://…" />
            </label>

            {mode === 'add' && (
              <fieldset className="field">
                <legend>¿En qué nivel entra?</legend>
                <div className="radio-row">
                  <label className={!room2 ? 'disabled' : ''}>
                    <input type="radio" name="level" checked={level === 2} disabled={!room2} onChange={() => setLevel(2)} />
                    Nivel 2 · {LEVELS[2].hint}
                    {!room2 && ' (lleno)'}
                  </label>
                  <label>
                    <input type="radio" name="level" checked={level === 3} onChange={() => setLevel(3)} />
                    Nivel 3 · {LEVELS[3].hint}
                  </label>
                </div>
              </fieldset>
            )}

            <label className="field">
              <span>Fecha de inclusión</span>
              <input type="date" value={f.addedAt} onChange={set('addedAt')} />
            </label>

            {item?.status === 'completada' && (
              <>
                <div className="field-row">
                  <label className="field">
                    <span>Valoración (0-100)</span>
                    <input type="number" min="0" max="100" value={f.rating} onChange={set('rating')} required />
                  </label>
                  <label className="field">
                    <span>Completada el</span>
                    <input type="date" value={f.completedAt} onChange={set('completedAt')} />
                  </label>
                </div>
                <label className="field">
                  <span>Notas</span>
                  <textarea rows="3" value={f.notes} onChange={set('notes')} />
                </label>
              </>
            )}

            {item?.status === 'abandonada' && (
              <>
                <label className="field">
                  <span>Motivo del abandono</span>
                  <textarea rows="2" value={f.reason} onChange={set('reason')} required />
                </label>
                <label className="field">
                  <span>Abandonada el</span>
                  <input type="date" value={f.abandonedAt} onChange={set('abandonedAt')} />
                </label>
              </>
            )}

            {mode === 'edit' && (
              <p className="muted small">
                Añadida el {formatDate(item.addedAt)} · última modificación {formatDate(item.updatedAt)}
              </p>
            )}
          </div>
        </div>

        <div className="form-actions">
          {mode === 'edit' && (
            <button type="button" className="btn btn-danger" onClick={remove}>Eliminar</button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">{mode === 'add' ? 'Añadir' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}
