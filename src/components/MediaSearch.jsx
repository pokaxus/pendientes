import { useState } from 'react';
import { searchMedia, SEARCH_HINT } from '../lib/media.js';
import Cover from './Cover.jsx';

// Buscador de datos automáticos. No es un <form> porque va dentro del formulario de la entrada.
export default function MediaSearch({ category, initialQuery = '', onPick, busy }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function run() {
    if (query.trim().length < 2) return;
    setLoading(true);
    setError('');
    try {
      setResults(await searchMedia(category, query));
    } catch (e) {
      setError(e.message);
      setResults(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="media-search">
      <div className="search-row">
        <input
          type="search"
          value={query}
          placeholder={`Buscar en ${SEARCH_HINT[category]}…`}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              run();
            }
          }}
          aria-label="Buscar datos automáticos"
          autoFocus
        />
        <button type="button" className="btn" onClick={run} disabled={loading || busy}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </div>
      {error && <p className="error-text small">{error}</p>}
      {results && !results.length && <p className="muted small">Sin resultados. Puedes rellenar los datos a mano.</p>}
      {results?.length > 0 && (
        <ul className="pick-list search-results">
          {results.map((r) => (
            <li key={`${r.source}:${r.externalId}`}>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await onPick(r)) setResults(null);
                }}
              >
                <Cover item={{ ...r, category }} className="cover-thumb" />
                <span>
                  <strong>{r.title}</strong>
                  <span className="muted small">{[r.year, r.subtitle].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
