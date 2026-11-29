// Récupère les données sur football-data.org et les enregistre dans data/*.json.
// Lancé par GitHub Actions (voir .github/workflows/update-data.yml) avec la clé dans le secret FD_KEY.
// La clé n'est jamais écrite dans un fichier. Un fichier n'est remplacé que si la récupération réussit.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const KEY = process.env.FD_KEY;
if (!KEY) { console.error('Secret FD_KEY manquant.'); process.exit(1); }
const BASE = 'https://api.football-data.org/v4';
const CODES = ['FL1', 'PL', 'PD', 'SA', 'BL1', 'CL'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(BASE + path, { headers: { 'X-Auth-Token': KEY, Accept: 'application/json' } });
    if (res.status === 429) { const w = Math.min(70, +res.headers.get('X-RequestCounter-Reset') || 60); console.log(`429, pause ${w}s`); await sleep(w * 1000 + 500); continue; }
    if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
    const j = await res.json();
    await sleep(6500); // 10 requêtes par minute au maximum sur l'offre gratuite
    return j;
  }
  throw new Error(`${path} -> trop de tentatives`);
}

const teamOf = (t) => (t && t.id != null ? { id: t.id, n: t.name || t.shortName || '', s: t.shortName || t.name || '', t: t.tla || '', c: t.crest || '' } : null);

function compactMatches(list) {
  const teams = {};
  const rows = [];
  for (const m of list || []) {
    const h = teamOf(m.homeTeam), a = teamOf(m.awayTeam);
    if (h) teams[h.id] = h;
    if (a) teams[a.id] = a;
    const ft = (m.score && m.score.fullTime) || {};
    const ht = (m.score && m.score.halfTime) || {};
    const n = (v) => (v == null ? null : v);
    rows.push({
      id: m.id, d: m.utcDate, st: m.status, md: n(m.matchday), stg: m.stage || null, grp: m.group || null,
      h: h ? h.id : null, a: a ? a.id : null, hs: n(ft.home), as: n(ft.away), hh: n(ht.home), ha: n(ht.away),
      w: (m.score && m.score.winner) || null, dur: (m.score && m.score.duration) || null,
      ref: ((m.referees || []).find((r) => r.type === 'REFEREE') || {}).name || null,
    });
  }
  return { teams, rows };
}

const compactTable = (tbl) => (tbl || []).map((r) => ({ pos: r.position, t: teamOf(r.team), p: r.playedGames, w: r.won, d: r.draw, l: r.lost, pts: r.points, gf: r.goalsFor, ga: r.goalsAgainst, gd: r.goalDifference }));

function compactStandings(j) {
  const lists = (j && j.standings) || [];
  const pick = (type) => lists.find((x) => x.type === type && (!x.stage || x.stage === 'REGULAR_SEASON' || x.stage === 'LEAGUE_STAGE')) || lists.find((x) => x.type === type);
  const season = (j && j.season) || {};
  return {
    total: compactTable((pick('TOTAL') || {}).table), home: compactTable((pick('HOME') || {}).table), away: compactTable((pick('AWAY') || {}).table),
    season: { start: season.startDate || null, end: season.endDate || null, md: season.currentMatchday == null ? null : season.currentMatchday },
  };
}

const compactScorers = (j) => ((j && j.scorers) || []).map((x) => ({ name: x.player && x.player.name, nat: x.player && x.player.nationality, t: teamOf(x.team), p: x.playedMatches, g: x.goals, a: x.assists, pen: x.penalties }));

mkdirSync('data', { recursive: true });
const status = { checkedAt: new Date().toISOString(), comps: {} };
let ok = 0;
for (const code of CODES) {
  const file = `data/${code}.json`;
  try {
    const standings = compactStandings(await get(`/competitions/${code}/standings`));
    const matches = compactMatches((await get(`/competitions/${code}/matches`)).matches);
    let scorers = null;
    try { scorers = compactScorers(await get(`/competitions/${code}/scorers?limit=30`)); } catch (e) { console.log(`${code}: buteurs indisponibles (${e.message})`); }
    const body = { standings, matches, scorers };
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    const same = prev && JSON.stringify({ standings: prev.standings, matches: prev.matches, scorers: prev.scorers }) === JSON.stringify(body);
    if (!same) writeFileSync(file, JSON.stringify({ t: Date.now(), ...body }));
    status.comps[code] = { ok: true, changed: !same, matches: matches.rows.length };
    ok++;
    console.log(`${code}: ${matches.rows.length} matchs${same ? ' (inchangé)' : ''}`);
  } catch (e) {
    status.comps[code] = { ok: false, error: String(e.message).slice(0, 120) };
    console.log(`${code}: échec, fichier précédent conservé (${e.message})`);
  }
}
console.log(JSON.stringify(status));
if (!ok) process.exit(1);
