import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import Modal from './Modal.jsx';

export default function AccountDialog({ session, onClose, children }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function signIn(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : err.message);
  }

  return (
    <Modal title="Cuenta" onClose={onClose}>
      {!supabase ? (
        <p className="muted">
          La app aún no está conectada a Supabase. Mientras tanto todo se guarda solo en este navegador;
          usa «Exportar copia» en el historial para no perder nada.
        </p>
      ) : session ? (
        <div className="form">
          <p>
            Sesión iniciada como <strong>{session.user.email}</strong>
          </p>
          {children}
          <div className="form-actions">
            <span className="spacer" />
            <button type="button" className="btn" onClick={() => supabase.auth.signOut()}>
              Cerrar sesión
            </button>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={signIn}>
          <p className="muted small">
            Inicia sesión para buscar datos automáticos y sincronizar entre dispositivos.
          </p>
          <label className="field">
            <span>Correo</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="field">
            <span>Contraseña</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error && <p className="error-text small">{error}</p>}
          <div className="form-actions">
            <span className="spacer" />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Entrando…' : 'Entrar'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
