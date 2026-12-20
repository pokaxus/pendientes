// Prompt para que una IA externa valore las características de un juego o libro,
// y lectura de su respuesta (un JSON con claves fijas) para rellenar el formulario.
import { DETAIL_FIELDS } from './constants.js';

// Campos que se piden a la IA, en orden: escalas y luego opciones
export const aiFields = (category) => (DETAIL_FIELDS[category] || []).filter((f) => f.ai);

export const supportsAi = (category) => aiFields(category).length > 0;

const list = (v) =>
  (Array.isArray(v) ? v : String(v ?? '').split(','))
    .map((x) => String(x).trim())
    .filter(Boolean);

// form: { title, year, details } con los valores actuales del formulario
export function buildPrompt(category, form) {
  const d = form.details || {};
  const fields = aiFields(category);
  const scales = fields.filter((f) => f.type === 'scale');
  const options = fields.filter((f) => f.type === 'options');
  const isGame = category === 'videojuegos';

  const about = [`Título: ${form.title || '(sin título)'}`];
  if (form.year) about.push(`Año: ${form.year}`);
  if (!isGame && d.author) about.push(`Autor: ${d.author}`);
  if (isGame && d.platform) about.push(`Plataforma en la que lo jugaré: ${d.platform}`);
  if (list(d.genres).length) about.push(`Géneros: ${list(d.genres).join(', ')}`);

  const example = {};
  for (const f of scales) example[f.ai] = 50;
  for (const f of options) example[f.ai] = [f.options[0]];

  const lines = [
    `Valora este ${isGame ? 'videojuego' : 'libro'} con tu conocimiento sobre él.`,
    '',
    ...about,
    '',
    'Puntúa cada característica con un número entero de 0 a 100:',
    ...scales.map((f) => `- ${f.ai}: ${f.hint}`),
  ];
  if (options.length) {
    lines.push('', 'Elige además una o varias opciones, copiándolas exactamente de estas listas:');
    for (const f of options) lines.push(`- ${f.ai}: ${f.options.map((o) => `"${o}"`).join(', ')}`);
  }
  lines.push(
    '',
    `Si no conoces bien este ${isGame ? 'juego' : 'libro'}, puntúa según lo que sepas de su género y de obras parecidas.`,
    'Responde ÚNICAMENTE con un objeto JSON válido, sin texto antes ni después, con exactamente estas claves y en este orden (los valores del ejemplo son solo de muestra):',
    JSON.stringify(example, null, 2),
  );
  return lines.join('\n');
}

const norm = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Saca el primer objeto JSON del texto (admite bloques ```json y texto alrededor)
function extractJson(text) {
  const t = String(text ?? '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    return null;
  }
}

// Si no hay JSON válido, acepta líneas "clave: valor"
function parseLines(text) {
  const out = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.match(/^[\s\-*"]*([A-Za-zÁÉÍÓÚáéíóúñÑ_ ]+?)["\s]*[:=]\s*(.+?)[\s,]*$/);
    if (m) out[m[1]] = m[2].replace(/^\[|\]$/g, '').replace(/"/g, '');
  }
  return Object.keys(out).length ? out : null;
}

// Devuelve { values: { clave interna: valor como texto del formulario }, missing: [etiquetas], ignored: [textos] }
export function parseAiResponse(category, text) {
  const data = extractJson(text) || parseLines(text);
  if (!data || typeof data !== 'object') {
    throw new Error('No encuentro un JSON en la respuesta. Copia la respuesta completa de la IA.');
  }
  const byKey = new Map(Object.entries(data).map(([k, v]) => [norm(k), v]));
  const values = {};
  const missing = [];
  const ignored = [];
  for (const f of aiFields(category)) {
    const raw = byKey.get(norm(f.ai)) ?? byKey.get(norm(f.key)) ?? byKey.get(norm(f.label));
    if (raw == null || raw === '') {
      missing.push(f.label);
      continue;
    }
    if (f.type === 'scale') {
      const n = Number(String(raw).replace(',', '.'));
      if (!Number.isFinite(n)) {
        missing.push(f.label);
        continue;
      }
      values[f.key] = String(Math.round(Math.min(100, Math.max(0, n))));
    } else {
      const chosen = [];
      for (const v of list(raw)) {
        const match = f.options.find((o) => norm(o) === norm(v)) || f.options.find((o) => norm(o).startsWith(norm(v)) && norm(v).length >= 4);
        if (match) {
          if (!chosen.includes(match)) chosen.push(match);
        } else ignored.push(v);
      }
      if (chosen.length) values[f.key] = chosen.join(', ');
      else missing.push(f.label);
    }
  }
  if (!Object.keys(values).length) {
    throw new Error('La respuesta no trae ninguno de los valores esperados.');
  }
  return { values, missing, ignored };
}
