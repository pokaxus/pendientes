// Sincronización con Supabase: una fila por entrada en la tabla "items".
// Ciclo: bajar todo → mezclar (gana lo más reciente) → subir lo pendiente.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { store } from './store.js';

const PAGE = 1000;

async function pullAll() {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('items')
      .select('id, data, deleted')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function syncOnce(userId) {
  store.mergeRemote(await pullAll());
  const { items, tombstones, dirty } = store.get();
  if (!dirty.length) return;
  const byId = new Map(items.map((i) => [i.id, i]));
  const rows = dirty
    .map((id) => {
      if (byId.has(id)) return { id, user_id: userId, data: byId.get(id), deleted: false };
      if (tombstones[id]) return { id, user_id: userId, data: { id, updatedAt: tombstones[id] }, deleted: true };
      return null;
    })
    .filter(Boolean);
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from('items').upsert(rows.slice(i, i + 500));
    if (error) throw error;
  }
  store.markPushed(rows);
}

// status.state: 'local' (sin Supabase) | 'signed-out' | 'syncing' | 'ok' | 'offline' | 'error'
export function useSync(session) {
  const userId = session?.user?.id;
  const [status, setStatus] = useState({ state: supabase ? 'signed-out' : 'local' });
  const runRef = useRef(() => {});

  useEffect(() => {
    if (!supabase || !userId) {
      setStatus({ state: supabase ? 'signed-out' : 'local' });
      return;
    }
    let running = false;
    let again = false;
    let timer;
    let alive = true;

    const run = async () => {
      if (!alive) return;
      if (running) {
        again = true;
        return;
      }
      if (!navigator.onLine) {
        setStatus((s) => ({ ...s, state: 'offline' }));
        return;
      }
      running = true;
      setStatus((s) => ({ ...s, state: 'syncing' }));
      try {
        await syncOnce(userId);
        if (alive) setStatus({ state: 'ok', at: new Date(), error: null });
      } catch (e) {
        if (alive) setStatus({ state: 'error', error: e.message || String(e) });
      } finally {
        running = false;
        if (again) {
          again = false;
          run();
        }
      }
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(run, 800);
    };
    runRef.current = run;

    if (store.get().syncedUserId !== userId) store.markAllDirty(userId);
    run();

    const offLocal = store.onLocalChange(soon);
    const onVisible = () => document.visibilityState === 'visible' && run();
    const onOffline = () => setStatus((s) => ({ ...s, state: 'offline' }));
    window.addEventListener('online', run);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(run, 5 * 60 * 1000);
    // Cambios hechos desde otro dispositivo, en tiempo real
    const channel = supabase
      .channel(`items-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: `user_id=eq.${userId}` }, soon)
      .subscribe();

    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(interval);
      offLocal();
      window.removeEventListener('online', run);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const syncNow = useCallback(() => runRef.current(), []);
  return { ...status, pending: store.get().dirty.length, syncNow };
}
