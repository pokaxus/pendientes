export function displayTitle(item) {
  return item.category === 'series' ? `${item.title} · T${item.season || 1}` : item.title;
}

function duration(min) {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

// Línea breve de datos para las tarjetas
export function itemMeta(item) {
  const d = item.details || {};
  const parts = [];
  switch (item.category) {
    case 'peliculas':
      if (d.durationMin) parts.push(duration(d.durationMin));
      break;
    case 'series':
      if (d.episodes) parts.push(`${d.episodes} ep.`);
      if (d.episodeMin) parts.push(`${d.episodeMin} min/ep.`);
      break;
    case 'videojuegos':
      if (d.platform) parts.push(d.platform);
      if (d.hoursToBeat) parts.push(`≈ ${d.hoursToBeat} h`);
      if (d.price != null) parts.push(d.price === 0 ? 'gratis' : d.price.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }));
      break;
    case 'libros':
      if (d.author) parts.push(d.author);
      if (d.pages) parts.push(`${d.pages} págs.`);
      break;
  }
  if (item.year) parts.push(String(item.year));
  if (d.score != null) parts.push(`★ ${d.score.toLocaleString('es-ES')}`);
  return parts.join(' · ');
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Fecha local (YYYY-MM-DD) para <input type="date">
export function toDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// De <input type="date"> a ISO; conserva la hora original si el día no cambió
export function fromDateInput(value, originalIso) {
  if (!value) return originalIso || null;
  if (originalIso && toDateInput(originalIso) === value) return originalIso;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
}

// Color estable a partir de un texto, para las portadas de relleno
export function hue(text) {
  let h = 0;
  for (const ch of text || '') h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
