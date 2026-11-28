// Accès aux données : football-data.org (offre gratuite). La clé est saisie par la personne dans
// l'application et reste dans son navigateur ; elle n'est jamais écrite dans le code public.
// L'offre gratuite autorise 10 requêtes par minute : tout passe par une file qui respecte cette limite,
// et les données sont mises en cache pour ne redemander que le nécessaire.

import { store } from './util.js';

export const BASE = 'https://api.football-data.org/v4';

export const COMPS = [
  { code: 'FL1', name: 'Ligue 1', country: 'France', site: 'https://www.ligue1.com/' },
  { code: 'PL', name: 'Premier League', country: 'Angleterre', site: 'https://www.premierleague.com/' },
  { code: 'PD', name: 'Liga', country: 'Espagne', site: 'https://www.laliga.com/' },
  { code: 'SA', name: 'Serie A', country: 'Italie', site: 'https://www.legaseriea.it/' },
  { code: 'BL1', name: 'Bundesliga', country: 'Allemagne', site: 'https://www.bundesliga.com/' },
  { code: 'CL', name: 'Ligue des champions', country: 'Europe', site: 'https://www.uefa.com/uefachampionsleague/' },
];

export class ApiError extends Error {
  constructor(kind, status) { super(kind); this.kind = kind; this.status = status || 0; }
}

// Relais optionnel (voir relay/worker.js) : il garde la clé côté serveur et ajoute les en-têtes CORS.
export const DEFAULT_RELAY = '';
export const getRelay = () => (store.get('foot:relay') || DEFAULT_RELAY || '').replace(/\/+$/, '');
export const setRelay = (u) => (u ? store.set('foot:relay', String(u).trim()) : store.del('foot:relay'));
export const hasAccess = () => !!(getRelay() || getKey());
export const getKey = () => store.get('foot:key') || '';
export const setKey = (k) => (k ? store.set('foot:key', String(k).trim()) : store.del('foot:key'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamps = [];
const MAX_PER_MIN = 9; // marge de sécurité sous la limite de 10
async function slot() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > 60e3) stamps.shift();
    if (stamps.length < MAX_PER_MIN) { stamps.push(now); return; }
    await sleep(stamps[0] + 60e3 - now + 150);
  }
}

export async function getJSON(path, { retried = false } = {}) {
  const relay = getRelay();
  const key = getKey();
  if (!relay && !key) throw new ApiError('nokey');
  await slot();
  let res;
  try {
    res = relay
      ? await fetch(`${relay}/v4${path}`, { headers: { Accept: 'application/json' } })
      : await fetch(BASE + path, { headers: { 'X-Auth-Token': key, Accept: 'application/json' } });
  } catch (e) {
    throw new ApiError('network');
  }
  if (res.status === 429) {
    if (retried) throw new ApiError('rate', 429);
    const wait = Math.min(65, Math.max(5, +res.headers.get('X-RequestCounter-Reset') || +res.headers.get('Retry-After') || 30));
    await sleep(wait * 1000);
    return getJSON(path, { retried: true });
  }
  if (res.status === 400 || res.status === 401) throw new ApiError('badkey', res.status);
  if (res.status === 403) throw new ApiError('forbidden', 403);
  if (res.status === 404) throw new ApiError('notfound', 404);
  if (!res.ok) throw new ApiError('server', res.status);
  try { return await res.json(); } catch (e) { throw new ApiError('server', res.status); }
}

export function describeError(e) {
  switch (e && e.kind) {
    case 'nokey': return 'aucune clé d’accès n’est enregistrée';
    case 'badkey': return 'la clé d’accès est refusée par football-data.org';
    case 'forbidden': return 'cette compétition n’est pas incluse dans l’offre gratuite de la clé';
    case 'notfound': return 'aucune donnée publiée pour cette demande';
    case 'rate': return 'trop de requêtes, réessaie dans une minute';
    case 'network': return 'le service n’est pas joignable (réseau coupé ou accès bloqué)';
    case 'server': return `le service a répondu par une erreur (${e.status})`;
    default: return 'erreur inattendue';
  }
}

// ---------- compactage pour le stockage local ----------
const teamOf = (t) => (t && t.id != null ? { id: t.id, n: t.name || t.shortName || '', s: t.shortName || t.name || '', t: t.tla || '', c: t.crest || '' } : null);

export function compactMatches(list) {
  const teams = {};
  const rows = [];
  for (const m of list || []) {
    const h = teamOf(m.homeTeam), a = teamOf(m.awayTeam);
    if (h) teams[h.id] = h;
    if (a) teams[a.id] = a;
    const ft = (m.score && m.score.fullTime) || {};
    const ht = (m.score && m.score.halfTime) || {};
    rows.push({
      id: m.id, d: m.utcDate, st: m.status, md: m.matchday == null ? null : m.matchday, stg: m.stage || null, grp: m.group || null,
      h: h ? h.id : null, a: a ? a.id : null,
      hs: ft.home == null ? null : ft.home, as: ft.away == null ? null : ft.away,
      hh: ht.home == null ? null : ht.home, ha: ht.away == null ? null : ht.away,
      w: (m.score && m.score.winner) || null, dur: (m.score && m.score.duration) || null,
      ref: ((m.referees || []).find((r) => r.type === 'REFEREE') || {}).name || null,
    });
  }
  return { teams, rows };
}

function compactTable(tbl) {
  return (tbl || []).map((r) => ({
    pos: r.position, t: teamOf(r.team), p: r.playedGames, w: r.won, d: r.draw, l: r.lost,
    pts: r.points, gf: r.goalsFor, ga: r.goalsAgainst, gd: r.goalDifference,
  }));
}

function compactStandings(j) {
  const lists = (j && j.standings) || [];
  const pick = (type) => lists.find((x) => x.type === type && (!x.stage || x.stage === 'REGULAR_SEASON' || x.stage === 'LEAGUE_STAGE')) || lists.find((x) => x.type === type);
  const season = (j && j.season) || {};
  return {
    total: compactTable((pick('TOTAL') || {}).table),
    home: compactTable((pick('HOME') || {}).table),
    away: compactTable((pick('AWAY') || {}).table),
    season: { start: season.startDate || null, end: season.endDate || null, md: season.currentMatchday == null ? null : season.currentMatchday },
  };
}

function compactScorers(j) {
  return ((j && j.scorers) || []).map((x) => ({
    name: x.player && x.player.name, nat: x.player && x.player.nationality, t: teamOf(x.team),
    p: x.playedMatches, g: x.goals, a: x.assists, pen: x.penalties,
  }));
}

// ---------- chargement d'une compétition ----------
const key = (code) => `foot:c:${code}`;
const TTL = { core: 10 * 60e3, scorers: 2 * 3600e3 };
const inflight = new Map();

export function cachedComp(code) { return store.get(key(code)); }

// Renvoie { t, standings, matches, scorers, warnings, stale }. Les morceaux qui échouent gardent
// leur ancienne valeur enregistrée ; sans ancienne valeur, ils restent absents (jamais remplacés).
export function loadComp(code, { force = false } = {}) {
  if (inflight.has(code)) return inflight.get(code);
  const p = (async () => {
    const old = store.get(key(code)) || {};
    const fresh = old.t && Date.now() - old.t < TTL.core;
    if (fresh && !force) return { ...old, warnings: [], stale: false };
    const out = { ...old, warnings: [] };
    let hardError = null;
    const tryPart = async (name, fn) => {
      try { await fn(); } catch (e) {
        if (['nokey', 'badkey', 'forbidden'].includes(e.kind)) hardError = hardError || e;
        out.warnings.push(name);
        out.lastError = e.kind;
      }
    };
    await tryPart('classement', async () => { out.standings = compactStandings(await getJSON(`/competitions/${code}/standings`)); });
    if (hardError) throw hardError;
    await tryPart('matchs', async () => { out.matches = compactMatches((await getJSON(`/competitions/${code}/matches`)).matches); });
    if (!old.ts || Date.now() - old.ts > TTL.scorers || force) {
      await tryPart('buteurs', async () => { out.scorers = compactScorers(await getJSON(`/competitions/${code}/scorers?limit=30`)); out.ts = Date.now(); });
    }
    if (!out.standings && !out.matches) throw new ApiError(out.lastError || 'server');
    if (out.warnings.length < 3) out.t = Date.now();
    out.stale = out.warnings.length > 0;
    store.set(key(code), { t: out.t, ts: out.ts, standings: out.standings, matches: out.matches, scorers: out.scorers });
    return out;
  })().finally(() => inflight.delete(code));
  inflight.set(code, p);
  return p;
}

// Matchs du jour (toutes compétitions suivies) : une seule requête.
export async function loadToday() {
  const day = (off) => new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);
  const codes = COMPS.map((c) => c.code).join(',');
  const j = await getJSON(`/matches?competitions=${codes}&dateFrom=${day(-1)}&dateTo=${day(1)}`);
  const c = compactMatches(j.matches);
  const comp = new Map((j.matches || []).map((m) => [m.id, (m.competition && m.competition.code) || null]));
  c.rows.forEach((r) => { r.comp = comp.get(r.id); });
  return { ...c, t: Date.now() };
}
