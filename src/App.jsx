import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppContext } from './AppContext.js';
import { useItems } from './lib/store.js';
import { RuleError } from './lib/rules.js';
import { CATEGORIES, CATEGORY_BY_ID } from './lib/constants.js';
import Board from './components/Board.jsx';
import Summary from './components/Summary.jsx';
import History from './components/History.jsx';
import PrintView from './components/PrintView.jsx';
import ItemForm from './components/ItemForm.jsx';
import { CompleteDialog, AbandonDialog, PromoteDialog } from './components/ActionDialogs.jsx';
import AccountDialog from './components/AccountDialog.jsx';
import { useSession } from './lib/supabase.js';
import { useSync } from './lib/sync.js';

const SYNC_LABEL = {
  local: 'Solo en este dispositivo',
  'signed-out': 'Sin sesión: solo en este dispositivo',
  syncing: 'Sincronizando…',
  ok: 'Sincronizado',
  offline: 'Sin conexión: se subirá al volver',
  error: 'Error al sincronizar',
};

// Rutas con hash: #/ (resumen), #/c/<categoría>, #/historial
function parseHash() {
  const [, view, arg] = window.location.hash.replace(/^#/, '').split('/');
  if (view === 'historial') return { view: 'historial' };
  if (view === 'imprimir') return { view: 'imprimir' };
  if (view === 'c' && CATEGORY_BY_ID[arg]) return { view: 'categoria', category: arg };
  return { view: 'resumen' };
}

export default function App() {
  const { items, apply, getItems } = useItems();
  const session = useSession();
  const sync = useSync(session);
  const [route, setRoute] = useState(parseHash);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const notify = useCallback((text, kind = 'ok') => {
    setToast({ text, kind, key: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.kind === 'error' ? 4500 : 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // Ejecuta una acción de reglas; devuelve true si se aplicó
  const act = useCallback(
    (fn, okMessage) => {
      try {
        apply(fn);
        if (okMessage) notify(okMessage);
        return true;
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        notify(e.message, 'error');
        return false;
      }
    },
    [apply, notify],
  );

  const close = useCallback(() => setModal(null), []);
  const ctx = useMemo(
    () => ({ items, getItems, act, open: setModal, notify }),
    [items, getItems, act, notify],
  );

  const item = modal?.id ? items.find((i) => i.id === modal.id) : null;

  return (
    <AppContext.Provider value={ctx}>
      <header className="topbar">
        <a className="brand" href="#/" aria-label="Pendientes">
          <img className="brand-icon" src="./icon.svg" alt="" width="28" height="28" />
          <span className="brand-text">Pendientes</span>
        </a>
        <nav className="mainnav">
          <a href="#/" className={['resumen', 'categoria'].includes(route.view) ? 'active' : ''}>Tablero</a>
          <a href="#/historial" className={route.view === 'historial' ? 'active' : ''}>Historial</a>
          <a href="#/imprimir" className={route.view === 'imprimir' ? 'active' : ''}>Imprimir</a>
        </nav>
        <button
          type="button"
          className={`account-btn${session ? ' signed-in' : ''}`}
          onClick={() => setModal({ type: 'account' })}
          title={session ? `${session.user.email} · ${SYNC_LABEL[sync.state]}` : 'Cuenta'}
          aria-label="Cuenta"
        >
          {session ? session.user.email[0].toUpperCase() : '👤'}
          {session && <span className={`sync-dot sync-${sync.state}`} aria-hidden="true" />}
        </button>
      </header>

      {['resumen', 'categoria'].includes(route.view) && (
        <nav className="cattabs" aria-label="Categorías">
          <a href="#/" className={route.view === 'resumen' ? 'active' : ''}>Todas</a>
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#/c/${c.id}`} className={route.category === c.id ? 'active' : ''}>
              <span aria-hidden="true">{c.icon}</span> {c.label}
            </a>
          ))}
        </nav>
      )}

      <main className={`content content-${route.view}`}>
        {route.view === 'resumen' && <Summary />}
        {route.view === 'categoria' && <Board category={route.category} />}
        {route.view === 'historial' && <History />}
        {route.view === 'imprimir' && <PrintView />}
      </main>

      <footer className="credits">
        Datos y portadas de{' '}
        <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>,{' '}
        <a href="https://www.igdb.com" target="_blank" rel="noreferrer">IGDB</a>,{' '}
        <a href="https://openlibrary.org" target="_blank" rel="noreferrer">Open Library</a> y{' '}
        <a href="https://books.google.com" target="_blank" rel="noreferrer">Google Books</a>, sinopsis de{' '}
        <a href="https://es.wikipedia.org" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA) y etiquetas de
        Steam vía <a href="https://steamspy.com" target="_blank" rel="noreferrer">SteamSpy</a>.
        Este producto usa la API de TMDB, pero TMDB no lo respalda ni certifica.
      </footer>

      {modal?.type === 'add' && (
        <ItemForm mode="add" category={modal.category} defaultLevel={modal.level} onClose={close} />
      )}
      {modal?.type === 'edit' && item && <ItemForm mode="edit" item={item} onClose={close} />}
      {modal?.type === 'complete' && item && <CompleteDialog item={item} onClose={close} />}
      {modal?.type === 'abandon' && item && <AbandonDialog item={item} onClose={close} />}
      {modal?.type === 'promote' && <PromoteDialog category={modal.category} onClose={close} />}
      {modal?.type === 'account' && (
        <AccountDialog session={session} onClose={close}>
          <div className="sync-box">
            <p>
              <span className={`sync-dot sync-${sync.state}`} aria-hidden="true" /> {SYNC_LABEL[sync.state]}
              {sync.state === 'ok' && sync.at && (
                <span className="muted small"> · {sync.at.toLocaleTimeString('es-ES')}</span>
              )}
            </p>
            {sync.pending > 0 && <p className="muted small">{sync.pending} cambios pendientes de subir</p>}
            {sync.error && <p className="error-text small">{sync.error}</p>}
            <button type="button" className="btn" onClick={sync.syncNow} disabled={sync.state === 'syncing'}>
              Sincronizar ahora
            </button>
          </div>
        </AccountDialog>
      )}

      {toast && (
        <div key={toast.key} className={`toast toast-${toast.kind}`} role="status">
          {toast.text}
        </div>
      )}
    </AppContext.Provider>
  );
}
