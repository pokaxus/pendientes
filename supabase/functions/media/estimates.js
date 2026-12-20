// Estimaciones gratuitas de las características (0-100) a partir de etiquetas.
// Juegos: etiquetas que votan los jugadores en Steam (vía SteamSpy) o, si no está en Steam,
// géneros y temas de IGDB. Libros: sus géneros y su número de páginas.
// Es una aproximación: solo se da valor a las escalas con alguna pista, y todo es editable.

// Cada escala: etiquetas que la suben y etiquetas que la bajan.
// Las etiquetas se comparan sin mayúsculas ni signos ("Rogue-lite" = "roguelite") y por contenido
// ("Action Roguelike" cuenta como "roguelike"); "=texto" exige coincidencia exacta y ":0.5" rebaja el peso.
const GAME_RULES = {
  intensity: {
    up: ['fastpaced', 'bullethell', 'shooter', '=fps', 'horror', 'hackandslash', 'soulslike', 'gore', 'violent', 'fighting', '=action:0.6'],
    down: ['relaxing', 'cozy', 'casual', 'wholesome', 'cute:0.5', 'turnbased', 'walkingsimulator', 'farming', 'lifesim', 'visualnovel', 'puzzle:0.6'],
  },
  difficulty: {
    up: ['difficult', 'soulslike', 'roguelike:0.6', 'roguelite:0.5', 'bullethell', 'precisionplatformer', 'permadeath', 'perma death', 'hardcore', 'grandstrategy:0.6'],
    down: ['casual', 'relaxing', 'familyfriendly', 'cozy', 'walkingsimulator', 'visualnovel', 'wholesome', 'interactivefiction'],
  },
  narrative: {
    up: ['storyrich', 'visualnovel', 'choicesmatter', 'interactivefiction', 'multipleendings', 'narration', 'lorerich', 'walkingsimulator:0.6', 'mystery:0.5', 'detective:0.6', '=rpg:0.4', 'crpg:0.6'],
    down: ['arcade', 'sports', 'racing', '=pvp', 'multiplayer:0.6', 'sandbox', 'scoreattack', 'partygame', 'fighting', 'roguelike:0.3', 'roguelite:0.3'],
  },
  complexity: {
    up: ['grandstrategy', 'strategy:0.7', 'simulation:0.6', 'management', '=rpg:0.5', 'crpg', 'tactical', 'automation', 'crafting:0.6', 'citybuilder', '4x', 'economy', 'basebuilding', 'deckbuilding:0.6', 'colonysim'],
    down: ['casual', 'arcade', 'walkingsimulator', '=linear:0.5', 'pointclick', 'partygame', 'familyfriendly', 'platformer:0.4'],
  },
  linearity: {
    up: ['=linear', 'onrails', 'visualnovel', 'platformer:0.5', 'walkingsimulator', 'storyrich:0.3', 'puzzle:0.4'],
    down: ['openworld', 'sandbox', 'nonlinear', 'exploration', 'metroidvania', 'choicesmatter:0.6', 'proceduralgeneration', 'multipleendings:0.5'],
  },
  pace: {
    up: ['fastpaced', '=action:0.6', 'arcade', 'bullethell', 'shooter', '=fps', 'racing', 'hackandslash', 'roguelite:0.5', 'fighting', 'characteractiongame'],
    down: ['turnbased', 'relaxing', 'walkingsimulator', 'atmospheric:0.4', 'strategy:0.6', 'puzzle:0.6', 'pointclick', 'visualnovel', 'cozy', 'farming'],
  },
  exploration: {
    up: ['exploration', 'openworld', 'metroidvania', 'sandbox', 'adventure:0.4', 'atmospheric:0.3', 'survival:0.6', 'space:0.5', 'walkingsimulator:0.5'],
    down: ['=linear', 'arcade', 'sports', 'racing', 'fighting', 'visualnovel', 'cardgame', 'puzzle:0.6', 'scoreattack', 'tactics:0.5', 'precisionplatformer', 'platformer:0.3', 'roguelike:0.4', 'roguelite:0.4'],
  },
  combat: {
    up: ['combat', '=action:0.7', 'shooter', '=fps', 'hackandslash', 'fighting', 'beatemup', 'soulslike', 'characteractiongame', 'bullethell', 'actionrpg', 'tactical:0.6', 'violent:0.5', 'actionroguelike'],
    down: ['puzzle', 'walkingsimulator', 'visualnovel', 'relaxing', 'farming', 'racing', 'sports', 'pointclick', 'cozy', 'lifesim', 'interactivefiction', 'wholesome', 'platformer:0.4'],
  },
  randomness: {
    up: ['roguelike', 'roguelite', 'proceduralgeneration', 'cardgame:0.6', 'deckbuilding', 'replayvalue:0.5', 'partygame:0.6', 'autobattler', 'dice', 'boardgame:0.5', 'permadeath:0.5'],
    down: ['=linear', 'storyrich:0.5', 'puzzle', 'visualnovel', 'walkingsimulator', 'precisionplatformer', 'interactivefiction'],
  },
  plotImportance: {
    up: ['storyrich', 'choicesmatter', 'visualnovel', 'multipleendings', 'lorerich', 'narration', 'mystery:0.5', 'detective', 'interactivefiction', 'walkingsimulator:0.6'],
    down: ['sandbox', 'arcade', 'sports', 'racing', 'multiplayer:0.6', '=pvp', 'scoreattack', 'roguelike:0.4', 'roguelite:0.4', 'partygame', 'puzzle:0.5'],
  },
};

// Géneros y temas de IGDB traducidos a etiquetas equivalentes de Steam
const IGDB_TO_TAGS = {
  Shooter: ['Shooter', 'Action'],
  'Role-playing (RPG)': ['RPG'],
  'Open world': ['Open World', 'Exploration'],
  Puzzle: ['Puzzle'],
  Platform: ['Platformer'],
  Strategy: ['Strategy'],
  'Turn-based strategy (TBS)': ['Turn-Based Strategy', 'Turn-Based', 'Strategy'],
  'Real Time Strategy (RTS)': ['Strategy', 'Fast-Paced'],
  Tactical: ['Tactical'],
  'Visual Novel': ['Visual Novel', 'Story Rich'],
  Fighting: ['Fighting'],
  "Hack and slash/Beat 'em up": ['Hack and Slash', "Beat 'em up"],
  Racing: ['Racing'],
  Sport: ['Sports'],
  Simulator: ['Simulation'],
  Adventure: ['Adventure'],
  Action: ['Action'],
  Horror: ['Horror'],
  Survival: ['Survival'],
  Sandbox: ['Sandbox'],
  Stealth: ['Stealth'],
  'Card & Board Game': ['Card Game', 'Board Game'],
  'Point-and-click': ['Point & Click'],
  Arcade: ['Arcade'],
  Drama: ['Drama', 'Story Rich'],
  Mystery: ['Mystery'],
  Party: ['Party Game'],
  '4X (explore, expand, exploit, and exterminate)': ['4X', 'Strategy'],
  Kids: ['Family Friendly'],
  'Quiz/Trivia': ['Party Game', 'Casual'],
  Pinball: ['Arcade'],
};

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');

// Peso con que una regla ("patrón", "=exacto", ":peso") encaja en un conjunto de etiquetas
function matchWeight(rule, tags) {
  const [pat, w = '1'] = rule.split(':');
  const exact = pat.startsWith('=');
  const p = norm(exact ? pat.slice(1) : pat);
  let best = 0;
  for (const [tag, weight] of Object.entries(tags)) {
    const t = norm(tag);
    if (exact ? t === p : t.includes(p) && !(p === 'linear' && t.includes('nonlinear'))) best = Math.max(best, weight);
  }
  return best * Number(w);
}

// tags: { etiqueta: peso entre 0 y 1 }. Devuelve { escala: 0-100 } solo con las escalas con pistas.
export function scoreFromTags(rules, tags) {
  const out = {};
  for (const [key, { up, down }] of Object.entries(rules)) {
    const plus = up.reduce((sum, r) => sum + matchWeight(r, tags), 0);
    const minus = down.reduce((sum, r) => sum + matchWeight(r, tags), 0);
    if (!plus && !minus) continue;
    const v = 50 + 45 * Math.tanh(1.3 * (plus - minus));
    out[key] = Math.round(Math.min(95, Math.max(5, v)) / 5) * 5;
  }
  return out;
}

// Etiquetas de Steam con votos → pesos relativos (la más votada pesa 1)
export function steamTagWeights(votes) {
  const entries = Object.entries(votes || {}).filter(([, n]) => typeof n === 'number' && n > 0);
  if (!entries.length) return {};
  const max = Math.max(...entries.map(([, n]) => n));
  return Object.fromEntries(entries.map(([t, n]) => [t, n / max]));
}

export function igdbTagWeights(game) {
  const tags = {};
  for (const x of [...(game.genres || []), ...(game.themes || [])]) {
    for (const t of IGDB_TO_TAGS[x.name] || []) tags[t] = 0.7;
  }
  return tags;
}

export const estimateGame = (tags) => scoreFromTags(GAME_RULES, tags);

// ---------- Libros ----------

// Cada género (de los que da bookGenres) empuja algunas escalas arriba o abajo
const BOOK_GENRE_EFFECTS = {
  Thriller: { pace: 1, hookiness: 1, action: 0.7 },
  Policíaca: { hookiness: 1, pace: 0.7, dialogue: 0.5 },
  Terror: { pace: 0.6, hookiness: 0.8 },
  Fantasía: { descriptiveness: 0.7, characters: 0.6, action: 0.5 },
  'Ciencia ficción': { readingComplexity: 0.6, descriptiveness: 0.5 },
  Distopía: { hookiness: 0.7, readingComplexity: 0.4 },
  'Realismo mágico': { descriptiveness: 0.8, readingComplexity: 0.7, characters: 0.6 },
  Romántica: { dialogue: 0.7, characters: 0.7, action: -0.6 },
  'Novela histórica': { descriptiveness: 0.8, readingComplexity: 0.5, pace: -0.5 },
  Aventura: { action: 0.9, pace: 0.7, hookiness: 0.5 },
  Humor: { humor: 1, pace: 0.3 },
  Cómic: { dialogue: 0.8, readingComplexity: -0.7, pace: 0.6, descriptiveness: -0.6 },
  Poesía: { readingComplexity: 0.8, descriptiveness: 0.7, dialogue: -0.9, action: -0.8 },
  Teatro: { dialogue: 1, descriptiveness: -0.8 },
  Biografía: { characters: 0.6, action: -0.4, dialogue: -0.4 },
  Historia: { readingComplexity: 0.6, dialogue: -0.8, action: -0.5, humor: -0.4 },
  Filosofía: { readingComplexity: 1, dialogue: -0.8, action: -0.9, pace: -0.6 },
  Ciencia: { readingComplexity: 0.8, dialogue: -0.8, action: -0.8 },
  Psicología: { readingComplexity: 0.6, dialogue: -0.7, action: -0.8 },
  Ensayo: { readingComplexity: 0.8, dialogue: -0.8, action: -0.8 },
  Autoayuda: { readingComplexity: -0.4, dialogue: -0.7, action: -0.8 },
  Juvenil: { readingComplexity: -0.6, pace: 0.6, hookiness: 0.4 },
  Infantil: { readingComplexity: -1, pace: 0.5, humor: 0.4 },
  Clásicos: { readingComplexity: 0.7, descriptiveness: 0.7, pace: -0.5 },
};

export function estimateBook(genres, pages) {
  if (!genres?.length) return {}; // sin géneros no hay base para estimar
  const acc = {};
  const add = (k, v) => (acc[k] = (acc[k] || 0) + v);
  for (const g of genres || []) {
    for (const [k, v] of Object.entries(BOOK_GENRE_EFFECTS[g] || {})) add(k, v);
  }
  if (pages >= 700) {
    add('readingComplexity', 0.3);
    add('pace', -0.3);
  } else if (pages > 0 && pages <= 250) {
    add('pace', 0.3);
  }
  const out = {};
  for (const [k, v] of Object.entries(acc)) {
    if (!v) continue;
    const s = 50 + 40 * Math.max(-1, Math.min(1, v));
    out[k] = Math.round(Math.min(95, Math.max(5, s)) / 5) * 5;
  }
  return out;
}
