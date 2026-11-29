// Accès aux données : API publique d'ESPN (calendriers, scores, classements, buts), sans clé ni compte.
// Les réponses sont réduites à l'essentiel et mises en cache dans le navigateur pour limiter les appels.
// Rien n'est inventé : ce que le service ne fournit pas reste absent.

import { store } from './util.js';

export const BASE = 'https://site.api.espn.com/apis';

export const COMPS = [
  { code: 'FL1', slug: 'fra.1', name: 'Ligue 1', country: 'France', site: 'https://www.ligue1.com/' },
  { code: 'PL', slug: 'eng.1', name: 'Premier League', country: 'Angleterre', site: 'https://www.premierleague.com/' },
  { code: 'PD', slug: 'esp.1', name: 'Liga', country: 'Espagne', site: 'https://www.laliga.com/' },
  { code: 'SA', slug: 'ita.1', name: 'Serie A', country: 'Italie', site: 'https://www.legaseriea.it/' },
  { code: 'BL1', slug: 'ger.1', name: 'Bundesliga', country: 'Allemagne', site: 'https://www.bundesliga.com/' },
  { code: 'CL', slug: 'uefa.champions', name: 'Ligue des champions', country: 'Europe', site: 'https://www.uefa.com/uefachampionsleague/' },
];
const slugOf = (code) => (COMPS.find((c) => c.code === code) || {}).slug;

export class ApiError extends Error {
  constructor(kind, status) { super(kind); this.kind = kind; this.status = status || 0; }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lane = 0;
async function throttle(gap = 120) {
  const now = Date.now();
  const start = Math.max(now, lane);
  lane = start + gap;
  if (start > now) await sleep(start - now);
}

export async function getJSON(url, { retries = 2 } = {}) {
  let last;
  for (let i = 0; i <= retries; i++) {
    await throttle();
    let res;
    try { res = await fetch(url, { headers: { Accept: 'application/json' } }); } catch (e) { last = new ApiError('network'); await sleep(600 * (i + 1)); continue; }
    if (res.status === 429 || res.status >= 500) { last = new ApiError(res.status === 429 ? 'rate' : 'server', res.status); await sleep(1500 * (i + 1)); continue; }
    if (res.status === 404) throw new ApiError('notfound', 404);
    if (!res.ok) throw new ApiError('server', res.status);
    try { return await res.json(); } catch (e) { throw new ApiError('server', res.status); }
  }
  throw last || new ApiError('network');
}

export function describeError(e) {
  switch (e && e.kind) {
    case 'notfound': return 'aucune donnée publiée pour cette demande';
    case 'rate': return 'trop de requêtes, réessaie dans une minute';
    case 'network': return 'le service n’est pas joignable (réseau coupé ou accès bloqué)';
    case 'server': return `le service a répondu par une erreur (${e.status})`;
    default: return 'erreur inattendue';
  }
}

// ---------- conversion ----------
const logoOf = (t) => t.logo || (t.logos && t.logos[0] && t.logos[0].href) || '';
function teamOf(t) {
  if (!t || t.id == null) return null;
  return { id: +t.id, n: t.displayName || t.name || '', s: t.shortDisplayName || t.displayName || t.name || '', t: t.abbreviation || '', c: logoOf(t) };
}

const STAGE_BY_SLUG = [[/league/, 'LEAGUE_STAGE'], [/play-?off/, 'PLAYOFFS'], [/round-of-16|last-16/, 'LAST_16'], [/quarter/, 'QUARTER_FINALS'], [/semi/, 'SEMI_FINALS'], [/third/, 'THIRD_PLACE'], [/final/, 'FINAL'], [/group/, 'GROUP_STAGE']];
function stageOf(slug) {
  if (!slug) return null;
  const hit = STAGE_BY_SLUG.find(([re]) => re.test(slug));
  return hit ? hit[1] : null;
}

function statusOf(type) {
  const name = (type && type.name) || '';
  const state = type && type.state;
  if (/POSTPONED/.test(name)) return 'POSTPONED';
  if (/CANCEL/.test(name)) return 'CANCELLED';
  if (/SUSPEND|ABANDON/.test(name)) return 'SUSPENDED';
  if (/HALFTIME/.test(name)) return 'PAUSED';
  if (state === 'in') return 'IN_PLAY';
  if (state === 'post') return 'FINISHED';
  return 'TIMED';
}

function eventsOf(comp, byTeam) {
  const out = [];
  for (const d of comp.details || []) {
    const kind = d.scoringPlay ? (d.ownGoal ? 'own' : d.penaltyKick ? 'pen' : 'goal') : d.redCard ? 'red' : d.yellowCard ? 'yellow' : null;
    if (!kind) continue;
    const who = d.athletesInvolved && d.athletesInvolved[0];
    out.push({ k: kind, m: (d.clock && d.clock.displayValue) || '', t: d.team && d.team.id != null ? +d.team.id : null, p: who ? who.displayName || who.shortName || null : null });
  }
  return out;
}

export function compactEvents(events, compCode) {
  const teams = {};
  const rows = [];
  for (const ev of events || []) {
    const c = (ev.competitions || [])[0];
    if (!c) continue;
    const cs = c.competitors || [];
    const home = cs.find((x) => x.homeAway === 'home') || cs.find((x) => x.order === 1);
    const away = cs.find((x) => x.homeAway === 'away') || cs.find((x) => x.order === 2);
    if (!home || !away) continue;
    const h = teamOf(home.team), a = teamOf(away.team);
    if (!h || !a) continue;
    teams[h.id] = h; teams[a.id] = a;
    const type = (ev.status && ev.status.type) || (c.status && c.status.type) || {};
    const st = statusOf(type);
    const hasScore = type.state === 'in' || type.state === 'post';
    const raw = (x) => (x.score && typeof x.score === 'object' ? (x.score.value != null ? x.score.value : x.score.displayValue) : x.score);
    const sc = (x) => { const v = raw(x); return hasScore && v != null && v !== '' && !isNaN(+v) ? +v : null; };
    const hs = sc(home), as = sc(away);
    const name = type.name || '';
    rows.push({
      id: +ev.id, d: ev.date || c.date, st, md: null, stg: stageOf(ev.season && ev.season.slug), grp: null,
      h: h.id, a: a.id, hs, as, hh: null, ha: null,
      w: hs == null || as == null ? null : hs > as ? 'HOME_TEAM' : hs < as ? 'AWAY_TEAM' : 'DRAW',
      dur: /PEN/.test(name) ? 'PENALTY_SHOOTOUT' : /AET|EXTRA/.test(name) ? 'EXTRA_TIME' : 'REGULAR',
      ref: null, ven: (c.venue && c.venue.fullName) || null, ev: eventsOf(c), comp: compCode || null,
    });
  }
  return { teams, rows };
}

function mergeMatches(oldC, newC) {
  const teams = { ...(oldC ? oldC.teams : {}), ...newC.teams };
  const byId = new Map((oldC ? oldC.rows : []).map((r) => [String(r.id), r]));
  newC.rows.forEach((r) => byId.set(String(r.id), r));
  return { teams, rows: [...byId.values()] };
}

function compactStandings(j) {
  const child = ((j && j.children) || [])[0];
  const entries = (child && child.standings && child.standings.entries) || [];
  const rows = entries.map((e, i) => {
    const st = {};
    (e.stats || []).forEach((x) => { st[x.name || x.type] = x.value; });
    const num = (k) => (st[k] == null || isNaN(+st[k]) ? null : +st[k]);
    return { pos: num('rank') || i + 1, t: teamOf(e.team), p: num('gamesPlayed'), w: num('wins'), d: num('ties'), l: num('losses'), pts: num('points'), gf: num('pointsFor'), ga: num('pointsAgainst'), gd: num('pointDifferential') };
  }).filter((r) => r.t).sort((a, b) => a.pos - b.pos);
  return { total: rows, home: [], away: [], season: { start: null, end: null, md: null } };
}

// ---------- calendrier ----------
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
function seasonStart(now = new Date()) {
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return new Date(Date.UTC(y, 6, 1));
}
function monthChunks(from, to) {
  const out = [];
  let cur = new Date(from);
  while (cur < to) {
    const end = new Date(Math.min(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 0), to.getTime()));
    out.push([ymd(cur), ymd(end)]);
    cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1));
  }
  return out;
}
async function scoreboard(slug, range, code) {
  const url = `${BASE}/site/v2/sports/soccer/${slug}/scoreboard?dates=${range[0]}-${range[1]}`;
  let j;
  try { j = await getJSON(`${url}&limit=500`, { retries: 1 }); } catch (e) { j = await getJSON(url, { retries: 1 }); }
  return compactEvents(j.events, code);
}

// ---------- chargement d'une compétition ----------
const key = (code) => `foot:c4:${code}`;
const TTL = 10 * 60e3;
const inflight = new Map();
export const cachedComp = (code) => store.get(key(code));

export function loadComp(code, { force = false } = {}) {
  if (inflight.has(code)) return inflight.get(code);
  const p = (async () => {
    const slug = slugOf(code);
    const old = store.get(key(code)) || {};
    if (old.t && Date.now() - old.t < TTL && !force) return { ...old, warnings: [], stale: false };
    const out = { ...old, warnings: [] };
    try { out.standings = compactStandings(await getJSON(`${BASE}/v2/sports/soccer/${slug}/standings`)); } catch (e) { out.warnings.push('classement'); out.lastError = e.kind; }
    try {
      const now = new Date();
      let acc = old.matches || null;
      const end = new Date(Date.UTC(seasonStart(now).getUTCFullYear() + 1, 5, 30));
      let ranges;
      if (acc && acc.rows.length) {
        const from = new Date(Math.max(seasonStart(now).getTime(), now.getTime() - 35 * 864e5));
        const to = new Date(Math.min(end.getTime(), now.getTime() + 40 * 864e5));
        ranges = monthChunks(from, to);
      } else ranges = monthChunks(seasonStart(now), end);
      let got = 0, failed = 0;
      for (const r of ranges) {
        try { acc = mergeMatches(acc, await scoreboard(slug, r, code)); got++; } catch (e) { failed++; out.lastError = e.kind; }
      }
      out.diag = { scoreboardRows: acc ? acc.rows.length : 0, failed, chunks: ranges.length };
      // Les matchs à venir ne sont pas toujours dans le calendrier général : on lit alors le calendrier de
      // chaque équipe du classement (au plus toutes les 6 h, car cela représente une vingtaine de requêtes).
      const upcoming = (r) => r.st === 'TIMED' && Date.parse(r.d) > now.getTime();
      const needFixtures = !acc || !acc.rows.some(upcoming);
      out.fxT = old.fxT || null;
      if (needFixtures && out.standings && out.standings.total.length && (!old.fxT || now.getTime() - old.fxT > 6 * 3600e3)) {
        const ids = new Set(out.standings.total.map((r) => r.t.id));
        let n = 0;
        for (const r of out.standings.total) {
          try {
            const j = await getJSON(`${BASE}/site/v2/sports/soccer/${slug}/teams/${r.t.id}/schedule?season=${seasonStart(now).getUTCFullYear()}`, { retries: 1 });
            const evs = (j.events || []).filter((ev) => {
              const lg = (ev.league && (ev.league.slug || ev.league.abbreviation)) || ev.leagueSlug || null;
              if (lg) return String(lg).toLowerCase() === slug;
              if (code === 'CL') return false; // sans indication de compétition, on ne mélange pas avec les championnats
              const cs = ((ev.competitions || [])[0] || {}).competitors || [];
              return cs.length === 2 && cs.every((c) => c.team && ids.has(+c.team.id));
            });
            const part = compactEvents(evs, code);
            if (part.rows.length) { acc = mergeMatches(acc, part); n++; }
          } catch (e) { /* équipe ignorée */ }
        }
        out.fxT = now.getTime();
        out.diag.fallbackTeams = n;
      }
      if (failed) out.warnings.push(got ? 'calendrier partiel' : 'matchs');
      if (acc) out.matches = acc;
    } catch (e) { out.warnings.push('matchs'); out.lastError = e.kind; }
    if (!out.standings && !out.matches) throw new ApiError(out.lastError || 'server');
    if (out.warnings.length < 2) out.t = Date.now();
    out.stale = out.warnings.length > 0;
    store.set(key(code), { t: out.t, standings: out.standings, matches: out.matches, diag: out.diag, fxT: out.fxT });
    return out;
  })().finally(() => inflight.delete(code));
  inflight.set(code, p);
  return p;
}

// Matchs d'hier, d'aujourd'hui et de demain pour les six compétitions.
export async function loadToday() {
  const day = (off) => ymd(new Date(Date.now() + off * 864e5));
  const results = await Promise.allSettled(COMPS.map((c) => scoreboard(c.slug, [day(-1), day(1)], c.code)));
  if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
  const teams = {};
  const rows = [];
  results.forEach((r) => { if (r.status === 'fulfilled') { Object.assign(teams, r.value.teams); rows.push(...r.value.rows); } });
  return { teams, rows, t: Date.now() };
}

// ---------- fiche détaillée d'un match (buts, cartons, compositions, statistiques) ----------
const FR_STATS = [
  ['possessionPct', 'Possession (%)'], ['totalShots', 'Tirs'], ['shotsOnTarget', 'Tirs cadrés'], ['wonCorners', 'Corners'],
  ['foulsCommitted', 'Fautes'], ['offsides', 'Hors-jeu'], ['saves', 'Arrêts'], ['yellowCards', 'Cartons jaunes'], ['redCards', 'Cartons rouges'],
];
const KIND_BY_TEXT = [[/own goal/i, 'own'], [/penalty.*(goal|scored)|goal.*penalty/i, 'pen'], [/^goal|goal$|scored/i, 'goal'], [/yellow/i, 'yellow'], [/red card/i, 'red'], [/substitution/i, 'sub']];

export async function loadSummary(code, eventId) {
  const k = `foot:s1:${code}:${eventId}`;
  const hit = store.get(k);
  if (hit && Date.now() - hit.t < (hit.done ? 24 * 3600e3 : 60e3)) return hit.v;
  const j = await getJSON(`${BASE}/site/v2/sports/soccer/${slugOf(code)}/summary?event=${eventId}`, { retries: 1 });
  const events = [];
  for (const e of j.keyEvents || []) {
    const text = (e.type && (e.type.text || e.type.type)) || '';
    const hitK = KIND_BY_TEXT.find(([re]) => re.test(text));
    const kind = e.scoringPlay ? (/own/i.test(text) ? 'own' : /penalty/i.test(text) ? 'pen' : 'goal') : hitK ? hitK[1] : null;
    if (!kind || kind === 'sub') continue;
    const who = e.participants && e.participants[0] && e.participants[0].athlete;
    events.push({ k: kind, m: (e.clock && e.clock.displayValue) || '', t: e.team && e.team.id != null ? +e.team.id : null, p: who ? who.displayName || null : null });
  }
  const rosters = (j.rosters || []).map((r) => ({
    t: r.team && r.team.id != null ? +r.team.id : null, home: r.homeAway === 'home', formation: r.formation || null,
    players: (r.roster || []).map((p) => ({ n: p.athlete && p.athlete.displayName, no: p.jersey || null, pos: (p.position && p.position.abbreviation) || null, start: !!p.starter }))
      .filter((p) => p.n),
  })).filter((r) => r.players.length);
  const stats = [];
  const teams = (j.boxscore && j.boxscore.teams) || [];
  if (teams.length === 2) {
    for (const [name, label] of FR_STATS) {
      const val = (tm) => { const s = (tm.statistics || []).find((x) => x.name === name); return s ? (s.displayValue != null ? s.displayValue : s.value) : null; };
      const a = val(teams[0]), b = val(teams[1]);
      if (a != null && b != null) stats.push({ label, a: +a, b: +b, ta: teams[0].team && +teams[0].team.id, tb: teams[1].team && +teams[1].team.id });
    }
  }
  const v = { events, rosters, stats };
  store.set(k, { t: Date.now(), done: !!(j.header && j.header.competitions && j.header.competitions[0] && j.header.competitions[0].status && j.header.competitions[0].status.type && j.header.competitions[0].status.type.completed), v });
  return v;
}

// ---------- statistiques par joueur (passes décisives, matchs, cartons…) ----------
// Endpoint utilisé par les pages de statistiques d'ESPN. Sa forme n'est pas documentée : l'analyse est
// volontairement tolérante, et tout ce qui n'est pas reconnu reste absent.
const PLAYER_STATS = { goals: 'g', totalGoals: 'g', goalAssists: 'a', assists: 'a', appearances: 'p', gamesPlayed: 'p', yellowCards: 'y', redCards: 'r', shotsOnTarget: 'sot', totalShots: 'sh', saves: 'sv' };

export async function loadPlayers(code) {
  const k = `foot:p1:${code}`;
  const hit = store.get(k);
  if (hit && Date.now() - hit.t < 3 * 3600e3) return hit.v;
  const year = seasonStart().getUTCFullYear();
  const j = await getJSON(`https://site.web.api.espn.com/apis/common/v3/sports/soccer/${slugOf(code)}/statistics/byathlete?season=${year}&limit=100&page=1`, { retries: 1 });
  const top = {};
  (j.categories || []).forEach((c) => { top[c.name] = c.names || []; });
  const rows = [];
  for (const a of j.athletes || []) {
    const ath = a.athlete || {};
    if (!ath.displayName) continue;
    const st = {};
    for (const c of a.categories || []) {
      const names = c.names || top[c.name] || [];
      const vals = c.values || c.totals || [];
      names.forEach((n, i) => { const key = PLAYER_STATS[n]; const v = vals[i]; if (key && v != null && !isNaN(parseFloat(v)) && st[key] == null) st[key] = parseFloat(v); });
    }
    if (!Object.keys(st).length) continue;
    rows.push({ id: ath.id || null, name: ath.displayName, team: ath.teamShortName || ath.teamName || (ath.team && (ath.team.shortDisplayName || ath.team.displayName)) || null, st });
  }
  const v = { rows, total: (j.pagination && j.pagination.count) || null };
  store.set(k, { t: Date.now(), v });
  return v;
}
