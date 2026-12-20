// Fase 1: los datos viven en localStorage. En la fase 4 se sincronizan con Supabase.
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'pendientes.v1';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : null;
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

function save(items) {
  localStorage.setItem(KEY, JSON.stringify({ version: 1, items }));
}

export function useItems() {
  const [items, setItems] = useState(load);
  const ref = useRef(items);

  // Aplica una función de reglas. Si lanza un error, no se guarda nada.
  const apply = useCallback((fn) => {
    const next = fn(ref.current);
    ref.current = next;
    setItems(next);
    save(next);
  }, []);

  // Mantiene sincronizadas varias pestañas abiertas
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY) return;
      const fresh = load();
      ref.current = fresh;
      setItems(fresh);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const getItems = useCallback(() => ref.current, []);

  return { items, apply, getItems };
}
