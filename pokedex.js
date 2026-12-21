/**
 * pokedex.js — Pokédex Pro v5 (tout en français)
 * Architecture : data → fetch → render pipeline
 * Zero dependencies, vanilla ES2020+
 *
 * Sources de données :
 *   • PokéAPI            : fiches, talents, attaques, objets, évolutions
 *   • PokéAPI (CSV GitHub): noms français des 1025 espèces (1 seul téléchargement,
 *                           puis sauvegardé dans localStorage)
 *   • pkmn/smogon        : sets compétitifs (onglet STRAT)
 *
 * Noms français : les attaques / objets / talents de Smogon (en anglais) sont
 * traduits à la demande via PokéAPI, puis mémorisés dans localStorage.
 */

'use strict';

/* ─────────────────────────────────────────────────────────────
   CONSTANTES
───────────────────────────────────────────────────────────── */

const TYPE_COLOR = {
  fire: '#e25822', water: '#2980b9', grass: '#27ae60', electric: '#f39c12',
  ice: '#74b9ff', fighting: '#c0392b', poison: '#8e44ad', ground: '#d35400',
  flying: '#81ecec', psychic: '#e91e96', bug: '#558b2f', rock: '#795548',
  ghost: '#4527a0', dragon: '#1565c0', dark: '#263238', steel: '#607d8b',
  fairy: '#e91e8c', normal: '#78909c',
};

const TYPE_FR = {
  normal: 'Normal', fire: 'Feu', water: 'Eau', grass: 'Plante',
  electric: 'Électrik', ice: 'Glace', fighting: 'Combat', poison: 'Poison',
  ground: 'Sol', flying: 'Vol', psychic: 'Psy', bug: 'Insecte',
  rock: 'Roche', ghost: 'Spectre', dragon: 'Dragon', dark: 'Ténèbres',
  steel: 'Acier', fairy: 'Fée',
};

const STAT_LABEL = {
  hp: 'PV', attack: 'ATQ', defense: 'DÉF',
  'special-attack': 'A.SP', 'special-defense': 'D.SP', speed: 'VIT',
};

/** Clés des EV dans les sets Smogon */
const EV_LABEL = { hp: 'PV', atk: 'ATQ', def: 'DÉF', spa: 'A.SP', spd: 'D.SP', spe: 'VIT' };

const GROWTH_FR = {
  slow: 'Lente', medium: 'Moyenne', fast: 'Rapide',
  'medium-slow': 'Parabolique', 'slow-then-very-fast': 'Erratique',
  'fast-then-very-slow': 'Fluctuante',
};

const NATURE_FR = {
  Hardy: 'Hardi', Lonely: 'Solo', Brave: 'Brave', Adamant: 'Rigide', Naughty: 'Mauvais',
  Bold: 'Assuré', Docile: 'Docile', Relaxed: 'Relax', Impish: 'Malin', Lax: 'Lâche',
  Timid: 'Timide', Hasty: 'Pressé', Serious: 'Sérieux', Jolly: 'Jovial', Naive: 'Naïf',
  Modest: 'Modeste', Mild: 'Doux', Quiet: 'Discret', Bashful: 'Pudique', Rash: 'Foufou',
  Calm: 'Calme', Gentle: 'Gentil', Sassy: 'Malpoli', Careful: 'Prudent', Quirky: 'Bizarre',
};

const TIME_FR = { day: 'Jour', night: 'Nuit', dusk: 'Crépuscule' };

const TIER_COLOR = {
  OU: '#e63946', UU: '#f4a261', RU: '#48cae4', NU: '#74b9ff',
  PU: '#a29bfe', Uber: '#ff6b6b', AG: '#ff6b6b', LC: '#55efc4', Unknown: '#888',
};

/**
 * Table des types. DEF_CHART[attaquant][défenseur] = multiplicateur
 * (seules les valeurs ≠ 1 sont listées).
 */
const DEF_CHART = {
  normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
  fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
  dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

const SMOGON_TIERS = [
  { id: 'gen9ou',   name: 'OU'   },
  { id: 'gen9uu',   name: 'UU'   },
  { id: 'gen9ru',   name: 'RU'   },
  { id: 'gen9nu',   name: 'NU'   },
  { id: 'gen9pu',   name: 'PU'   },
  { id: 'gen9uber', name: 'Uber' },
  { id: 'gen9lc',   name: 'LC'   },
];

const POKE_API   = 'https://pokeapi.co/api/v2';
const SMOGON_RAW = 'https://raw.githubusercontent.com/pkmn/smogon/main/data/sets';
const CSV_BASE   = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork';

const SPECIES_KEY = 'dex:species:v1';   // localStorage : [[id, slug, nom FR], …]
const NAMES_KEY   = 'dex:names:v1';     // localStorage : traductions attaques / objets / talents


/* ─────────────────────────────────────────────────────────────
   UTILITAIRES
───────────────────────────────────────────────────────────── */

const $    = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const uniq    = (arr) => [...new Set(arr)];
const toArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** Échappe le HTML pour les textes injectés */
const esc = (str) => String(str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** « Stealth Rock » → « stealth-rock » (format des adresses PokéAPI) */
const slugify = (s) => String(s).toLowerCase()
  .replace(/['’.]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/** Pour comparer sans accents ni ponctuation : « Électrik » → « electrik » */
const norm = (s) => String(s).toLowerCase()
  .replace(/♀/g, 'f').replace(/♂/g, 'm')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]/g, '');

/** « fire-stone » → « Fire stone » (dernier recours si aucune traduction) */
const pretty = (slug) => String(slug).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** 0.25 → « 0,25 » */
const fmtMult = (m) => String(m).replace('.', ',');

const lsGet = (key, fallback) => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch (_) { return fallback; }
};
const lsSet = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* quota */ }
};

/** Multiplicateurs défensifs : pour chaque type attaquant, dégâts reçus par ce Pokémon */
function defMatchups(types) {
  const result = {};
  for (const [attacker, row] of Object.entries(DEF_CHART)) {
    let mult = 1;
    for (const t of types) mult *= row[t] ?? 1;
    result[attacker] = mult;
  }
  return result;
}

/** Types touchés ×2 par au moins un des STAB */
function offCoverage(types) {
  const covered = new Set();
  for (const t of types) {
    for (const [def, mult] of Object.entries(DEF_CHART[t] ?? {})) {
      if (mult === 2) covered.add(def);
    }
  }
  return [...covered];
}

/** Couleurs d'une case selon le multiplicateur */
function multColors(m) {
  if (m === 0)    return { bg: 'rgba(0,0,0,0.5)',    text: '#9aa0a6' };
  if (m === 0.25) return { bg: 'rgba(5,30,5,0.55)',  text: '#00cc55' };
  if (m === 0.5)  return { bg: 'rgba(8,25,8,0.5)',   text: '#27ae60' };
  if (m === 2)    return { bg: 'rgba(35,8,8,0.55)',  text: '#e67e22' };
  if (m === 4)    return { bg: 'rgba(55,3,3,0.6)',   text: '#ff5a66' };
  return { bg: 'rgba(0,0,0,0.3)', text: '#aaa' };
}

/** Compte les occurrences et renvoie les `n` valeurs les plus fréquentes */
function topCount(list, n) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([x]) => x).slice(0, n);
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} — ${url}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} — ${url}`);
  return res.text();
}


/* ─────────────────────────────────────────────────────────────
   ÉTAT & CACHES
───────────────────────────────────────────────────────────── */

const state = {
  activeTab : 'info',
  requestId : 0,            // jeton anti-concurrence : ignore les réponses obsolètes
  frReady   : false,        // la liste des noms français est chargée ?
  frPromise : null,
  maxId     : 1025,         // dernier numéro d'espèce (pour le bouton aléatoire)
  byFr      : new Map(),    // nom français normalisé → slug de l'espèce
  bySlug    : new Map(),    // slug → { id, slug, fr }
};

const cache = {
  pokemon     : new Map(),  // clé → { pokeData, specData }
  smogon      : new Map(),  // tierId → { data, index }
  smogonReady : null,       // Promise unique : un seul chargement des tiers
  ability     : new Map(),  // url → { name, desc }
  evo         : new Map(),  // url de chaîne → arbre d'évolution
};

/** Traductions attaques / objets / talents, sauvegardées dans localStorage */
const names = {
  map    : lsGet(NAMES_KEY, {}),
  pending: new Map(),
  timer  : null,
};

function remember(key, value) {
  if (names.map[key] === value) return;
  names.map[key] = value;
  clearTimeout(names.timer);
  names.timer = setTimeout(() => lsSet(NAMES_KEY, names.map), 600);
}


/* ─────────────────────────────────────────────────────────────
   NOMS FRANÇAIS
───────────────────────────────────────────────────────────── */

function applySpecies(list) {
  let max = 0;
  for (const [id, slug, fr] of list) {
    state.bySlug.set(slug, { id, slug, fr });
    state.byFr.set(norm(fr), slug);
    if (id > max) max = id;
  }
  if (max) state.maxId = max;
  state.frReady = list.length > 0;
}

/**
 * Charge la liste « numéro / slug / nom français » des espèces.
 * Au premier lancement : 2 petits fichiers CSV (au lieu de 1025 requêtes),
 * puis tout est lu depuis localStorage.
 */
async function loadSpeciesNames() {
  const saved = lsGet(SPECIES_KEY, null);
  if (saved?.list?.length > 1000) { applySpecies(saved.list); return; }

  try {
    const [namesCsv, speciesCsv] = await Promise.all([
      fetchText(`${CSV_BASE}/pokemon_species_names.csv`),
      fetchText(`${CSV_BASE}/pokemon_species.csv`),
    ]);

    const slugs = {};
    for (const line of speciesCsv.split('\n').slice(1)) {
      const c = line.split(',');
      if (c[0] && c[1]) slugs[c[0]] = c[1];
    }

    const list = [];
    for (const line of namesCsv.split('\n').slice(1)) {
      const c = line.split(',');             // id, langue, nom, catégorie
      if (c[1] === '5' && slugs[c[0]]) list.push([Number(c[0]), slugs[c[0]], c[2]]); // 5 = français
    }

    if (list.length) {
      applySpecies(list);
      lsSet(SPECIES_KEY, { v: 1, list });
    }
  } catch (_) { /* dégradation gracieuse : la recherche par nom anglais / numéro reste possible */ }
}

/** Infos d'une espèce à partir de son slug (liste locale, sinon PokéAPI) */
async function speciesInfo(slug) {
  const known = state.bySlug.get(slug);
  if (known) return known;
  try {
    const sd = await fetchJSON(`${POKE_API}/pokemon-species/${slug}`);
    const info = {
      id  : sd.id,
      slug,
      fr  : sd.names?.find((n) => n.language.name === 'fr')?.name ?? pretty(slug),
    };
    state.bySlug.set(slug, info);
    return info;
  } catch (_) {
    return { id: null, slug, fr: pretty(slug) };
  }
}

const spriteUrl = (id) => (id ? `${SPRITE_URL}/${id}.png` : '');

/**
 * Traduit le nom d'une attaque, d'un objet ou d'un talent.
 * `kind` : 'move' | 'item' | 'ability'. Accepte « Stealth Rock » comme « stealth-rock ».
 * Résultat mémorisé (localStorage) : une seule requête par nom, pour toujours.
 */
function frName(kind, name) {
  const slug = slugify(name);
  const key  = `${kind}:${slug}`;
  if (names.map[key]) return Promise.resolve(names.map[key]);
  if (names.pending.has(key)) return names.pending.get(key);

  const p = (async () => {
    try {
      const data = await fetchJSON(`${POKE_API}/${kind}/${slug}`);
      const fr = data.names?.find((n) => n.language.name === 'fr')?.name ?? name;
      remember(key, fr);
      return fr;
    } catch (err) {
      if (err.status === 404) remember(key, /^[a-z0-9-]+$/.test(name) ? pretty(name) : name); // inconnu : on garde l'anglais
      return /^[a-z0-9-]+$/.test(name) ? pretty(name) : name;
    } finally {
      names.pending.delete(key);
    }
  })();

  names.pending.set(key, p);
  return p;
}


/* ─────────────────────────────────────────────────────────────
   API
───────────────────────────────────────────────────────────── */

/** Texte saisi → numéro ou slug d'espèce (nom français, anglais, ou numéro) */
function resolveKey(raw) {
  const t = String(raw).trim().replace(/^#/, '');
  if (/^\d+$/.test(t)) return String(Number(t));
  return state.byFr.get(norm(t)) ?? slugify(t);
}

/** Pokémon + espèce, avec cache. Passe toujours par l'espèce → forme par défaut. */
async function fetchPokemon(query) {
  const key = resolveKey(query);
  if (cache.pokemon.has(key)) return cache.pokemon.get(key);

  let pokeData, specData, isDefault = true;
  try {
    specData = await fetchJSON(`${POKE_API}/pokemon-species/${key}`);
    const variety = specData.varieties.find((v) => v.is_default) ?? specData.varieties[0];
    pokeData = await fetchJSON(variety.pokemon.url);
  } catch (err) {
    if (/^\d+$/.test(key)) throw err;
    // Forme précise (ex. « charizard-mega-x ») : on interroge directement /pokemon/
    isDefault = false;
    pokeData = await fetchJSON(`${POKE_API}/pokemon/${key}`);
    specData = await fetchJSON(pokeData.species.url);
  }

  const result = { pokeData, specData };
  const keys = [key, pokeData.name];
  if (isDefault) keys.push(String(specData.id), specData.name);
  keys.forEach((k) => cache.pokemon.set(k, result));
  return result;
}

/** Charge une seule fois tous les tiers Smogon, en parallèle */
function loadAllSmogonTiers() {
  if (!cache.smogonReady) {
    cache.smogonReady = Promise.allSettled(
      SMOGON_TIERS.map(async ({ id }) => {
        const res = await fetch(`${SMOGON_RAW}/${id}.json`);
        if (!res.ok) throw new Error(id);
        const data  = await res.json();
        const index = new Map(Object.keys(data).map((k) => [norm(k), k]));
        cache.smogon.set(id, { data, index });
      })
    );
  }
  return cache.smogonReady;
}

/** Sets Smogon d'un Pokémon (le premier tier qui le contient gagne) */
async function fetchSmogon(candidates) {
  await loadAllSmogonTiers();
  const wanted = candidates.map(norm);

  for (const { id, name: tierName } of SMOGON_TIERS) {
    const tier = cache.smogon.get(id);
    if (!tier) continue;
    const found = wanted.map((w) => tier.index.get(w)).find(Boolean);
    if (!found) continue;
    return {
      tier: tierName,
      sets: Object.entries(tier.data[found]).map(([name, s]) => ({ name, s })),
    };
  }
  return { tier: 'Unknown', sets: [] };
}

/** Talent : nom français + description (français si possible), mis en cache */
async function fetchAbility(url) {
  if (cache.ability.has(url)) return cache.ability.get(url);
  try {
    const data = await fetchJSON(url);
    const name = data.names?.find((n) => n.language.name === 'fr')?.name ?? pretty(data.name);
    remember(`ability:${data.name}`, name);

    const entries = [...(data.flavor_text_entries ?? [])].reverse(); // le plus récent d'abord
    const entry = entries.find((e) => e.language.name === 'fr')
               ?? entries.find((e) => e.language.name === 'en');
    const desc = entry ? entry.flavor_text.replace(/[\n\f]/g, ' ') : '';

    const result = { name, desc };
    cache.ability.set(url, result);
    return result;
  } catch (_) {
    return { name: pretty(url.split('/').filter(Boolean).pop()), desc: '' };
  }
}

/** Arbre d'évolution complet (gère les branches : Évoli, Têtarte…) */
async function fetchEvolutionTree(specData) {
  const url = specData.evolution_chain.url;
  if (cache.evo.has(url)) return cache.evo.get(url);

  const data = await fetchJSON(url);
  const build = (node) => ({
    slug    : node.species.name,
    details : node.evolution_details?.[0] ?? null,
    children: node.evolves_to.map(build),
  });
  const tree = build(data.chain);
  cache.evo.set(url, tree);
  return tree;
}

/** Condition d'évolution en français : « Niv. 36 », « Pierre Feu », « Échange »… */
async function evoCondition(d) {
  if (!d) return '';
  const parts = [];

  if (d.min_level) parts.push(`Niv. ${d.min_level}`);
  if (d.item) parts.push(await frName('item', d.item.name));

  if (d.trigger?.name === 'trade') {
    parts.push(d.held_item ? `Échange + ${await frName('item', d.held_item.name)}` : 'Échange');
  } else if (d.held_item) {
    parts.push(`Tient ${await frName('item', d.held_item.name)}`);
  }

  if (d.known_move)    parts.push(await frName('move', d.known_move.name));
  if (d.min_happiness) parts.push('Bonheur');
  if (d.time_of_day)   parts.push(TIME_FR[d.time_of_day] ?? d.time_of_day);

  return parts.length ? parts.join(' · ') : 'Spécial';
}


/* ─────────────────────────────────────────────────────────────
   STRAT : traduction des sets Smogon
───────────────────────────────────────────────────────────── */

const trList = (kind, value) => Promise.all(toArray(value).map((n) => frName(kind, n)));
const natureFr = (n) => NATURE_FR[n] ?? n;
const teraFr   = (t) => TYPE_FR[String(t).toLowerCase()] ?? t;

function evsText(evs) {
  return Object.entries(evs ?? {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${EV_LABEL[k] ?? k}`)
    .join(' / ');
}

/** Traduit les 4 premiers sets + calcule les objets / attaques / natures les plus utilisés */
async function prepareStrat({ tier, sets }) {
  const allMoves = [], allItems = [], allNatures = [];
  for (const { s } of sets) {
    allMoves.push(...toArray(s.moves).flat());
    allItems.push(...toArray(s.item));
    allNatures.push(...toArray(s.nature));
  }

  const shown = await Promise.all(sets.slice(0, 4).map(async ({ name, s }) => ({
    name,
    moves    : await Promise.all(toArray(s.moves).map(async (slot) => (await trList('move', slot)).join(' / '))),
    items    : await trList('item', s.item),
    abilities: await trList('ability', s.ability),
    natures  : toArray(s.nature).map(natureFr),
    tera     : toArray(s.teratypes).map(teraFr),
    evs      : evsText(s.evs),
  })));

  const [items, moves] = await Promise.all([
    Promise.all(topCount(allItems, 6).map((n) => frName('item', n))),
    Promise.all(topCount(allMoves, 10).map((n) => frName('move', n))),
  ]);

  return { tier, sets: shown, items, moves, natures: topCount(allNatures, 4).map(natureFr) };
}


/* ─────────────────────────────────────────────────────────────
   RENDU : petits blocs
───────────────────────────────────────────────────────────── */

function renderStatBar(stat, value) {
  const pct   = Math.round(value / 255 * 100);
  const color = value >= 100 ? '#69f0ae' : value >= 70 ? '#ffd54f' : '#e63946';
  return /* html */`
    <div class="stat-row">
      <div class="stat-lbl">${STAT_LABEL[stat] ?? stat}</div>
      <div class="stat-bar">
        <div class="stat-fill" style="width:0%;background:${color}" data-target="${pct}"></div>
      </div>
      <div class="stat-val">${value}</div>
    </div>
  `;
}

function renderMatchupTile(type, mult) {
  const { bg, text } = multColors(mult);
  return /* html */`
    <div class="matchup-tile" style="background:${bg}">
      <span class="matchup-mult" style="color:${text}">×${fmtMult(mult)}</span>
      <span class="matchup-type">${TYPE_FR[type] ?? type}</span>
    </div>
  `;
}

function renderCoverageTile(type) {
  const col = TYPE_COLOR[type] ?? '#555';
  return /* html */`
    <div class="coverage-tile" style="background:${col}22;border-color:${col}44">
      <span class="coverage-eff" style="color:${col}">×2</span>
      <span class="coverage-type">${TYPE_FR[type] ?? type}</span>
    </div>
  `;
}

function renderSetCard({ name, moves, items, abilities, natures, tera, evs }) {
  const line = (label, values, cls) => (values.length
    ? `<span class="set-lbl">${label} :</span> <span class="${cls}">${esc(values.join(' / '))}</span><br>`
    : '');
  const evHtml = evs ? `<span class="set-lbl">EV :</span> <span class="set-val--ev">${esc(evs)}</span><br>` : '';

  return /* html */`
    <div class="set-card">
      <div class="set-name">${esc(name)}</div>
      <div class="set-details">
        ${line('Objet', items, 'set-val--item')}
        ${line('Talent', abilities, 'set-val--abil')}
        ${line('Nature', natures, 'set-val--nature')}
        ${line('Téra', tera, 'set-val--tera')}
        ${evHtml}
      </div>
      ${moves.length ? `<div class="badge-list">${moves.map((m) => `<span class="badge badge--move">${esc(m)}</span>`).join('')}</div>` : ''}
    </div>
  `;
}

/** Bloc « squelette » affiché pendant le chargement d'un onglet */
function skeleton(lines = 3) {
  return `<div class="skeleton-block">${'<div class="skeleton-line"></div>'.repeat(lines)}</div>`;
}

const mutedBox = (text) => `<div class="desc-box desc-box--muted">${esc(text)}</div>`;


/* ─────────────────────────────────────────────────────────────
   RENDU : onglets
───────────────────────────────────────────────────────────── */

function renderPaneInfo({ pokeData, specData, abilDetails, frDesc }) {
  const genderRate  = specData.gender_rate;
  const growthRate  = specData.growth_rate?.name ?? '';

  let genderHtml = `<span class="gender-none">Asexué</span>`;
  if (genderRate >= 0 && genderRate <= 8) {
    const f = Math.round(genderRate / 8 * 100);
    genderHtml = `<span class="gender-male">♂ ${100 - f} %</span>&nbsp;<span class="gender-female">♀ ${f} %</span>`;
  }

  const specialTag = specData.is_legendary
    ? `<span class="special-tag special-tag--legendary">★ Légendaire</span>`
    : specData.is_mythical
      ? `<span class="special-tag special-tag--mythical">★ Fabuleux</span>`
      : specData.is_baby
        ? `<span class="special-tag special-tag--baby">Bébé</span>`
        : '';

  const abilHtml = abilDetails.map(({ name, hidden, desc }) => /* html */`
    <div class="ability-item">
      <span class="ability-name">${esc(name)}</span>
      ${hidden ? '<span class="ability-hidden">CACHÉ</span>' : ''}
      ${desc
        ? `<div class="ability-desc">${esc(desc)}</div>`
        : '<div class="ability-desc ability-desc--empty">Pas de description disponible.</div>'}
    </div>
  `).join('');

  return /* html */`
    ${specialTag ? `<div>${specialTag}</div>` : ''}
    <div class="info-grid">
      <div class="info-tile"><div class="info-tile__lbl">TAILLE</div><div class="info-tile__val">${(pokeData.height / 10).toFixed(1).replace('.', ',')} m</div></div>
      <div class="info-tile"><div class="info-tile__lbl">POIDS</div><div class="info-tile__val">${(pokeData.weight / 10).toFixed(1).replace('.', ',')} kg</div></div>
      <div class="info-tile"><div class="info-tile__lbl">CAPTURE</div><div class="info-tile__val">${specData.capture_rate}</div></div>
      <div class="info-tile"><div class="info-tile__lbl">BONHEUR</div><div class="info-tile__val">${specData.base_happiness ?? '—'}</div></div>
      <div class="info-tile"><div class="info-tile__lbl">CROISSANCE</div><div class="info-tile__val info-tile__val--small">${esc(GROWTH_FR[growthRate] ?? (growthRate || '—'))}</div></div>
      <div class="info-tile"><div class="info-tile__lbl">GENRE</div><div class="info-tile__val">${genderHtml}</div></div>
    </div>
    ${frDesc ? `<div class="section-title">Description</div><div class="desc-box">${esc(frDesc)}</div>` : ''}
    <div class="section-title">Talents</div>
    ${abilHtml}
  `;
}

function renderPaneCombat({ types }) {
  const defM    = defMatchups(types);
  const weakE   = Object.entries(defM).filter(([, m]) => m > 1).sort((a, b) => b[1] - a[1]);
  const resistE = Object.entries(defM).filter(([, m]) => m > 0 && m < 1).sort((a, b) => a[1] - b[1]);
  const immuneE = Object.entries(defM).filter(([, m]) => m === 0);
  const covTypes  = offCoverage(types);
  const typeNames = types.map((t) => TYPE_FR[t] ?? t).join(' + ');

  return /* html */`
    ${weakE.length ? `
      <div class="section-title">Faiblesses</div>
      <div class="matchup-grid">${weakE.map(([t, m]) => renderMatchupTile(t, m)).join('')}</div>
    ` : ''}
    ${resistE.length ? `
      <div class="section-title">Résistances</div>
      <div class="matchup-grid">${resistE.map(([t, m]) => renderMatchupTile(t, m)).join('')}</div>
    ` : ''}
    ${immuneE.length ? `
      <div class="section-title">Immunités</div>
      <div class="matchup-grid">${immuneE.map(([t]) => renderMatchupTile(t, 0)).join('')}</div>
    ` : ''}
    <div class="section-title">Couverture offensive — STAB ${esc(typeNames)}</div>
    <div class="coverage-grid">
      ${covTypes.length
        ? covTypes.map(renderCoverageTile).join('')
        : `<span class="empty-dash">—</span>`}
    </div>
  `;
}

function renderPaneStrat({ tier, sets, items, moves, natures }) {
  const known = tier !== 'Unknown';
  const tierColor = TIER_COLOR[tier] ?? '#888';

  return /* html */`
    <div class="tier-box">
      <div class="tier-letter" style="color:${tierColor}">${known ? esc(tier) : '—'}</div>
      <div>
        <div class="tier-info-name">Tier Smogon</div>
        <div class="tier-info-sub">${known ? 'Format compétitif · Génération 9' : 'Pas classé dans les tiers de la génération 9'}</div>
      </div>
    </div>

    ${sets.length ? `
      <div class="section-title">Sets recommandés</div>
      ${sets.map(renderSetCard).join('')}
    ` : mutedBox('Aucune donnée Smogon pour ce Pokémon.')}

    ${items.length ? `
      <div class="section-title">Objets populaires</div>
      <div class="badge-list">${items.map((i) => `<span class="badge badge--item">${esc(i)}</span>`).join('')}</div>
    ` : ''}

    ${moves.length ? `
      <div class="section-title">Attaques clés</div>
      <div class="badge-list">${moves.map((m) => `<span class="badge badge--move">${esc(m)}</span>`).join('')}</div>
    ` : ''}

    ${natures.length ? `
      <div class="section-title">Natures</div>
      <div class="badge-list">${natures.map((n) => `<span class="badge badge--nature">${esc(n)}</span>`).join('')}</div>
    ` : ''}
  `;
}

async function renderPaneEvo({ specData }) {
  let tree;
  try { tree = await fetchEvolutionTree(specData); }
  catch (_) { return mutedBox('Évolutions indisponibles pour le moment.'); }

  if (!tree.children.length) return mutedBox("Ce Pokémon n'a pas d'évolution.");

  // Noms français, numéros et conditions de tous les Pokémon de l'arbre
  const nodes = [];
  (function walk(n) { nodes.push(n); n.children.forEach(walk); })(tree);

  const infos = new Map(await Promise.all(nodes.map(async (n) => [n.slug, await speciesInfo(n.slug)])));
  const conds = new Map(await Promise.all(nodes.map(async (n) => [n.slug, await evoCondition(n.details)])));

  const monHtml = (slug) => {
    const { id, fr } = infos.get(slug);
    const current = slug === specData.name;
    const target  = id ?? slug;
    return /* html */`
      <div class="evo-mon${current ? ' evo-mon--current' : ''}" role="button" tabindex="0"
           aria-label="Voir ${esc(fr)}"
           onclick="window.__dex.load('${target}')"
           onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.__dex.load('${target}')}">
        <img src="${spriteUrl(id)}" alt="${esc(fr)}" loading="lazy">
        <div class="evo-name">${esc(fr)}</div>
      </div>
    `;
  };

  const nodeHtml = (n) => {
    if (!n.children.length) return `<div class="evo-node">${monHtml(n.slug)}</div>`;
    const kids = n.children.map((c) => /* html */`
      <div class="evo-link">
        <div class="evo-step">
          <span class="evo-arrow">→</span>
          <span class="evo-cond">${esc(conds.get(c.slug))}</span>
        </div>
        ${nodeHtml(c)}
      </div>
    `).join('');
    return `<div class="evo-node">${monHtml(n.slug)}<div class="evo-branch">${kids}</div></div>`;
  };

  return /* html */`
    <div class="section-title">Chaîne d'évolution</div>
    <div class="evo-chain">${nodeHtml(tree)}</div>
  `;
}


/* ─────────────────────────────────────────────────────────────
   ONGLETS
───────────────────────────────────────────────────────────── */

function setTab(id) {
  state.activeTab = id;
  document.querySelectorAll('.tab').forEach((el) => {
    const active = el.dataset.tab === id;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.pane').forEach((el) => el.classList.toggle('active', el.id === `pane-${id}`));
}


/* ─────────────────────────────────────────────────────────────
   CHARGEMENT PRINCIPAL
───────────────────────────────────────────────────────────── */

async function loadPokemon(input) {
  const rawInput = String(input ?? '').trim();
  if (!rawInput) return;

  /* Un jeton par recherche : les réponses tardives d'une recherche
     annulée sont ignorées (clics rapides). */
  const myRequestId = ++state.requestId;
  const isStale = () => myRequestId !== state.requestId;

  /* ── Remise à zéro de l'interface ── */
  const sprite = $('sprite');
  sprite.style.opacity = '0';
  $('poke-id').textContent = '';
  $('ms-name').textContent = '— — —';
  $('ms-status').textContent = 'POKÉDEX';
  $('ms-cat').textContent = '';
  $('xp-fill').style.width = '0%';
  $('type-row').innerHTML = '';
  $('stats-section').innerHTML = '';
  $('pane-info').innerHTML   = skeleton(4);
  $('pane-combat').innerHTML = skeleton(3);
  $('pane-strat').innerHTML  = skeleton(3);
  $('pane-evo').innerHTML    = skeleton(2);
  $('screen-wrap').classList.add('screen--loading');

  try {
    /* Recherche par nom français : on attend (4 s max) la liste des noms */
    if (!/^#?\d+$/.test(rawInput) && !state.frReady) {
      await Promise.race([state.frPromise, wait(4000)]);
      if (isStale()) return;
    }

    /* ── Données principales ── */
    const { pokeData, specData } = await fetchPokemon(rawInput);
    if (isStale()) return;

    const frName_ = specData.names?.find((n) => n.language.name === 'fr')?.name ?? pretty(specData.name);
    const frEntries = (specData.flavor_text_entries ?? []).filter((e) => e.language.name === 'fr');
    const frDesc = (frEntries[frEntries.length - 1]?.flavor_text ?? '')   // l'entrée la plus récente
      .replace(/[\n\f\u00ad]/g, ' ').replace(/\s+/g, ' ').trim();
    const types = pokeData.types.map((t) => t.type.name);
    const stats = pokeData.stats;
    const total = stats.reduce((acc, s) => acc + s.base_stat, 0);
    const spriteSrc = pokeData.sprites?.other?.['official-artwork']?.front_default
                   ?? pokeData.sprites?.front_default ?? '';
    const idText = `#${String(specData.id).padStart(4, '0')}`;

    /* ── Mini-écran ── */
    $('ms-status').textContent = idText;
    $('ms-name').textContent   = frName_.toUpperCase();
    $('ms-cat').textContent    = specData.genera?.find((g) => g.language.name === 'fr')?.genus ?? '';
    $('xp-fill').style.width   = `${Math.round(total / 720 * 100)}%`;
    $('q').value = frName_;
    document.title = `${frName_} — Pokédex Pro`;

    /* ── Colonne gauche ── */
    $('poke-id').textContent = `${idText} — ${frName_.toUpperCase()}`;
    $('type-row').innerHTML = types
      .map((t) => `<span class="type-badge" style="background:${TYPE_COLOR[t] ?? '#555'}">${TYPE_FR[t] ?? t}</span>`)
      .join('');
    $('stats-section').innerHTML =
      stats.map((s) => renderStatBar(s.stat.name, s.base_stat)).join('') +
      `<div class="stat-total">TOTAL ${total}</div>`;

    /* ── Image ── */
    sprite.alt = frName_;
    sprite.onload = () => {
      if (isStale()) return;
      sprite.style.opacity = '1';
      $('screen-wrap').classList.remove('screen--loading');
    };
    sprite.onerror = () => { $('screen-wrap').classList.remove('screen--loading'); };
    sprite.src = spriteSrc;
    if (sprite.complete && sprite.naturalWidth) sprite.onload();

    /* ── Animation des barres de stats ── */
    requestAnimationFrame(() => {
      document.querySelectorAll('.stat-fill[data-target]').forEach((bar) => {
        bar.style.width = bar.dataset.target + '%';
      });
    });

    /* ── Onglets lents (STRAT, ÉVO) : lancés tout de suite, remplis dès qu'ils sont prêts ── */
    fetchSmogon([pokeData.name, specData.name])
      .then(prepareStrat)
      .then((data) => { if (!isStale()) $('pane-strat').innerHTML = renderPaneStrat(data); })
      .catch(() => { if (!isStale()) $('pane-strat').innerHTML = mutedBox('Données compétitives indisponibles.'); });

    renderPaneEvo({ specData })
      .then((html) => { if (!isStale()) $('pane-evo').innerHTML = html; })
      .catch(() => { if (!isStale()) $('pane-evo').innerHTML = mutedBox('Évolutions indisponibles.'); });

    /* ── INFOS + COMBAT : dès que les talents sont chargés ── */
    const abilDetails = await Promise.all(pokeData.abilities.map(async (a) => ({
      hidden: a.is_hidden,
      ...(await fetchAbility(a.ability.url)),
    })));
    if (isStale()) return;

    $('pane-info').innerHTML   = renderPaneInfo({ pokeData, specData, abilDetails, frDesc });
    $('pane-combat').innerHTML = renderPaneCombat({ types });
    setTab(state.activeTab);

  } catch (err) {
    if (isStale()) return;
    console.error('[Pokédex]', err);
    $('pane-info').innerHTML =
      `<div class="state-msg state-msg--error">INTROUVABLE<br><span class="state-msg__hint">Vérifie l'orthographe ou tape le numéro du Pokédex</span></div>`;
    ['combat', 'strat', 'evo'].forEach((t) => { $(`pane-${t}`).innerHTML = ''; });
    $('screen-wrap').classList.remove('screen--loading');
    const inp = $('q');
    inp.classList.add('shake');
    inp.addEventListener('animationend', () => inp.classList.remove('shake'), { once: true });
  }
}


/* ─────────────────────────────────────────────────────────────
   API PUBLIQUE (utilisée par les onclick du HTML)
───────────────────────────────────────────────────────────── */

window.__dex = {
  load(key) {
    loadPokemon(String(key));
  },
  go() {
    loadPokemon($('q').value);
  },
  rand() {
    loadPokemon(String(Math.floor(Math.random() * state.maxId) + 1));
  },
  setTab,
};


/* ─────────────────────────────────────────────────────────────
   DÉMARRAGE
───────────────────────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  /* Noms français + sets Smogon : chargés en arrière-plan, sans bloquer le 1er affichage */
  state.frPromise = loadSpeciesNames();
  loadAllSmogonTiers();

  /* Touche Entrée dans le champ */
  $('q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') window.__dex.go();
  });

  /* Premier Pokémon : Carchacrok (n° 445), par numéro pour ne pas attendre la liste des noms */
  loadPokemon('445');
});
