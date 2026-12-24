import { useEffect, useState } from 'react';
import { useApp } from '../AppContext.js';
import { CATEGORY_BY_ID, DETAIL_FIELDS, DONE_LABEL, LEVELS, STATUS_LABEL } from '../lib/constants.js';
import { createCompletedItem, createItem, deleteItem, hasRoom, updateItem } from '../lib/rules.js';
import { formatDate, fromDateInput, toDateInput } from '../lib/format.js';
import Modal from './Modal.jsx';
import Cover from './Cover.jsx';
import MediaSearch from './MediaSearch.jsx';
import AiHelper from './AiHelper.jsx';
import { supportsAi } from '../lib/aiPrompt.js';
import { ActionButtons, useItemActions } from './ItemCard.jsx';
import { fetchDetails, SOURCE_LABEL } from '../lib/media.js';

const SCALE_KEYS = new Set(
  Object.values(DETAIL_FIELDS).flat().filter((f) => f.type === 'scale').map((f) => f.key),
);
const str = (v) => (v == null ? '' : Array.isArray(v) ? v.join(', ') : String(v));
const listOf = (text) => String(text ?? '').split(',').map((x) => x.trim()).filter(Boolean);

// Escala de 0 a 100: barra deslizante y casilla numérica. Vacía hasta que se toca.
function ScaleInput({ label, value, onChange }) {
  const empty = value === '' || value == null;
  return (
    <div className={`scale${empty ? ' scale-empty' : ''}`}>
      <span className="scale-label">{label}</span>
      <span className="scale-controls">
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={empty ? 50 : value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
        />
        <input
          type="number"
          className="scale-num"
          min="0"
          max="100"
          value={empty ? '' : value}
          placeholder="—"
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} (número)`}
        />
        <button
          type="button"
          className="scale-clear"
          onClick={() => onChange('')}
          disabled={empty}
          aria-label={`Borrar ${label}`}
          title="Borrar"
        >
          ×
        </button>
      </span>
    </div>
  );
}

function initialState(item, category) {
  const details = {};
  for (const f of DETAIL_FIELDS[category]) details[f.key] = str(item?.details?.[f.key]);
  return {
    title: item?.title ?? '',
    source: item?.source ?? null,
    externalId: item?.externalId ?? null,
    season: str(item?.season ?? 1),
    year: str(item?.year),
    coverUrl: item?.coverUrl ?? '',
    details,
    rating: str(item?.rating),
    notes: item?.notes ?? '',
    reason: item?.reason ?? '',
    addedAt: toDateInput(item?.addedAt),
    completedAt: toDateInput(item ? item.completedAt : new Date()),
    abandonedAt: toDateInput(item?.abandonedAt),
  };
}

export default function ItemForm({ mode, item, category: catProp, defaultLevel, onClose }) {
  const { items, act } = useApp();
  const category = item?.category ?? catProp;
  const cat = CATEGORY_BY_ID[category];
  const room2 = hasRoom(items, category, 2);
  const [f, setF] = useState(() => initialState(item, category));
  // 2, 3 o 'hecha' (ya vista: directa al historial)
  const [level, setLevel] = useState(defaultLevel ?? (room2 ? 2 : 3));
  const addingDone = mode === 'add' && level === 'hecha';

  const [busy, setBusy] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [showSearch, setShowSearch] = useState(mode === 'add');
  const [fetchedSeason, setFetchedSeason] = useState(str(item?.season ?? ''));

  const set = (key) => (e) => setF((s) => ({ ...s, [key]: e.target.value }));
  const setDetail = (key) => (e) =>
    setF((s) => ({ ...s, details: { ...s.details, [key]: e.target.value } }));

  // Rellena el formulario con los datos automáticos (los campos siguen siendo editables)
  async function loadDetails(result, season) {
    setBusy(true);
    setFetchError('');
    try {
      const d = await fetchDetails(category, result, season);
      if (d.season) setFetchedSeason(str(d.season));
      setF((s) => {
        const details = { ...s.details };
        for (const [k, v] of Object.entries(d.details || {})) {
          if (!(k in details) || v == null || str(v) === '') continue;
          if (SCALE_KEYS.has(k) && details[k] !== '') continue;
          details[k] = str(v);
        }
        return {
          ...s,
          title: d.title || s.title,
          source: d.source,
          externalId: d.externalId,
          season: d.season ? str(d.season) : s.season,
          year: d.year ? str(d.year) : s.year,
          coverUrl: d.coverUrl || s.coverUrl,
          details,
        };
      });
      return true;
    } catch (e) {
      setFetchError(e.message);
      // Aunque falle, no se reintenta en bucle y se puede guardar a mano
      if (season != null) setFetchedSeason(str(season));
      return false;
    } finally {
      setBusy(false);
    }
  }

  // En series de TMDB, al cambiar de temporada se traen sus episodios y su portada.
  // Se espera medio segundo desde el último cambio para no consultar por cada tecla.
  const seasonPending =
    category === 'series' && f.source === 'tmdb' && Boolean(f.externalId) &&
    Number(f.season) >= 1 && f.season !== fetchedSeason;
  useEffect(() => {
    if (!seasonPending) return undefined;
    const timer = setTimeout(() => loadDetails({ externalId: f.externalId }, f.season), 500);
    return () => clearTimeout(timer);
    // loadDetails cambia en cada render; basta con reaccionar a la temporada y la serie
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seasonPending, f.season, f.externalId]);

  function submit(e) {
    e.preventDefault();
    if (busy || seasonPending) return;
    const base = {
      title: f.title,
      season: f.season,
      year: f.year,
      coverUrl: f.coverUrl,
      details: f.details,
      source: f.source,
      externalId: f.externalId,
    };
    let ok;
    if (addingDone) {
      ok = act(
        (list) =>
          createCompletedItem(list, {
            ...base,
            category,
            rating: f.rating,
            notes: f.notes,
            addedAt: fromDateInput(f.addedAt),
            completedAt: fromDateInput(f.completedAt),
          }),
        'Guardada en el historial 🎉',
      );
    } else if (mode === 'add') {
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

  const fields = DETAIL_FIELDS[category];
  const basicFields = fields.filter((d) => !['scale', 'options', 'longtext'].includes(d.type));
  const longFields = fields.filter((d) => d.type === 'longtext');
  const scaleFields = fields.filter((d) => d.type === 'scale');
  const optionFields = fields.filter((d) => d.type === 'options');

  const actions = useItemActions(item ?? { status: 'nueva' });
  const preview = { ...item, category, title: f.title || '…', coverUrl: f.coverUrl.trim(), season: f.season };
  const title = mode === 'add' ? `Añadir ${cat.singular}` : 'Editar entrada';

  return (
    <Modal title={title} onClose={onClose} wide>
      <form className="form" onSubmit={submit}>
        {mode === 'edit' && <ActionButtons actions={actions} className="form-item-actions" />}
        {showSearch ? (
          <MediaSearch
            category={category}
            initialQuery={item?.title ?? ''}
            busy={busy}
            onPick={(r) => loadDetails(r, category === 'series' ? f.season : undefined)}
          />
        ) : (
          <button type="button" className="link-btn align-start" onClick={() => setShowSearch(true)}>
            🔎 Buscar datos automáticos
          </button>
        )}
        {busy && <p className="muted small">Cargando datos…</p>}
        {fetchError && <p className="error-text small">{fetchError}</p>}
        {f.source && (
          <p className="muted small source-line">
            Datos de {SOURCE_LABEL[f.source] ?? f.source}
            <button
              type="button"
              className="link-btn"
              onClick={() => setF((s) => ({ ...s, source: null, externalId: null }))}
            >
              desvincular
            </button>
          </p>
        )}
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
              <input value={f.title} onChange={set('title')} required />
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
              {basicFields.map((d) => (
                <label
                  key={d.key}
                  className={`field${d.type === 'list' || (d.type === 'text' && !d.suggest) ? ' field-grow' : ''}`}
                >
                  <span>{d.label}</span>
                  <input
                    type={d.type === 'number' ? 'number' : 'text'}
                    min="0"
                    max={d.max}
                    step="any"
                    value={f.details[d.key]}
                    onChange={setDetail(d.key)}
                    placeholder={d.type === 'list' ? 'Separados por comas…' : undefined}
                    list={d.suggest ? `sugerencias-${d.key}` : undefined}
                  />
                  {d.suggest && (
                    <datalist id={`sugerencias-${d.key}`}>
                      {listOf(f.details[d.suggest]).map((o) => <option key={o} value={o} />)}
                    </datalist>
                  )}
                </label>
              ))}
            </div>

            {longFields.map((d) => (
              <label key={d.key} className="field">
                <span>{d.label}</span>
                <textarea rows="4" value={f.details[d.key]} onChange={setDetail(d.key)} />
              </label>
            ))}

            {supportsAi(category) && (
              <AiHelper
                category={category}
                form={f}
                onApply={(values) => setF((s) => ({ ...s, details: { ...s.details, ...values } }))}
              />
            )}

            {scaleFields.length > 0 && (
              <fieldset className="field scales">
                <legend>Cómo es (de 0 a 100)</legend>
                <p className="muted small scales-hint">
                  Los valores automáticos son una estimación a partir de {category === 'libros' ? 'sus géneros' : 'las etiquetas de Steam o IGDB'}. Ajústalos a tu gusto.
                </p>
                {scaleFields.map((d) => (
                  <ScaleInput
                    key={d.key}
                    label={d.label}
                    value={f.details[d.key]}
                    onChange={(v) => setF((s) => ({ ...s, details: { ...s.details, [d.key]: v } }))}
                  />
                ))}
              </fieldset>
            )}

            {optionFields.map((d) => (
              <fieldset key={d.key} className="field">
                <legend>{d.label}</legend>
                <div className="option-chips">
                  {[...new Set([...d.options, ...listOf(f.details[d.key])])].map((o) => {
                    const on = listOf(f.details[d.key]).includes(o);
                    return (
                      <label key={o} className={`option-chip${on ? ' on' : ''}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() =>
                            setF((s) => {
                              const cur = listOf(s.details[d.key]);
                              const next = on ? cur.filter((x) => x !== o) : [...cur, o];
                              return { ...s, details: { ...s.details, [d.key]: next.join(', ') } };
                            })
                          }
                        />
                        {o}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <label className="field">
              <span>URL de la portada</span>
              <input type="url" value={f.coverUrl} onChange={set('coverUrl')} placeholder="https://…" />
            </label>

            {mode === 'add' && (
              <fieldset className="field">
                <legend>¿Dónde entra?</legend>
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
                  <label>
                    <input type="radio" name="level" checked={level === 'hecha'} onChange={() => setLevel('hecha')} />
                    {DONE_LABEL[category]} · Al historial
                  </label>
                </div>
              </fieldset>
            )}

            <label className="field">
              <span>Fecha de inclusión</span>
              <input type="date" value={f.addedAt} onChange={set('addedAt')} />
            </label>

            {(addingDone || item?.status === 'completada') && (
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
          <button type="submit" className="btn btn-primary" disabled={busy || seasonPending}>
            {busy || seasonPending ? 'Cargando…' : mode === 'add' ? 'Añadir' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
