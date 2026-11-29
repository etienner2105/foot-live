// Modèle de données : transforme les réponses compactées de l'API en objets prêts à afficher.
// Fonctions pures, sans accès au réseau ni au DOM. Rien n'est inventé : une valeur absente reste null.

import { sum, mean } from './util.js';

const FINISHED = new Set(['FINISHED', 'AWARDED']);
const LIVE = new Set(['IN_PLAY', 'PAUSED', 'LIVE']);

export const isFinished = (m) => FINISHED.has(m.status);
export const isLive = (m) => LIVE.has(m.status);
export const isUpcoming = (m) => m.status === 'SCHEDULED' || m.status === 'TIMED';
export const hasScore = (m) => m.hs != null && m.as != null;

export function normMatch(r, teams) {
  const team = (id) => { const x = id != null && teams[id]; return x ? { id: x.id, name: x.n, short: x.s, tla: x.t, crest: x.c } : null; };
  return {
    id: r.id, date: new Date(r.d), status: r.st, md: r.md, stage: r.stg, group: r.grp,
    home: team(r.h), away: team(r.a), hs: r.hs, as: r.as, hh: r.hh, ha: r.ha, winner: r.w, duration: r.dur, ref: r.ref, venue: r.ven || null, events: r.ev || [], comp: r.comp || null,
  };
}

const STAGE_FR = {
  REGULAR_SEASON: 'Saison régulière', LEAGUE_STAGE: 'Phase de ligue', PLAYOFFS: 'Barrages', LAST_16: 'Huitièmes de finale',
  QUARTER_FINALS: 'Quarts de finale', SEMI_FINALS: 'Demi-finales', FINAL: 'Finale', PRELIMINARY_ROUND: 'Tour préliminaire',
  GROUP_STAGE: 'Phase de groupes', THIRD_PLACE: 'Match pour la troisième place',
};
export const stageFR = (s) => STAGE_FR[s] || (s ? s.replace(/_/g, ' ').toLowerCase() : '');

export const STATUS_FR = {
  SCHEDULED: 'À venir', TIMED: 'À venir', IN_PLAY: 'En cours', PAUSED: 'Mi-temps', FINISHED: 'Terminé', POSTPONED: 'Reporté',
  SUSPENDED: 'Suspendu', CANCELLED: 'Annulé', CANCELED: 'Annulé', AWARDED: 'Match décidé sur tapis vert',
};
export const statusFR = (s) => STATUS_FR[s] || s || '';

// Résultat du point de vue d'une équipe : 'V', 'N', 'D' ou null.
export function outcome(m, teamId) {
  if (!isFinished(m) || !hasScore(m)) return null;
  const mine = m.home && m.home.id === teamId ? m.hs : m.away && m.away.id === teamId ? m.as : null;
  const their = m.home && m.home.id === teamId ? m.as : m.hs;
  if (mine == null) return null;
  return mine > their ? 'V' : mine < their ? 'D' : 'N';
}

function tableRows(rows) {
  return (rows || []).map((r) => ({ pos: r.pos, team: r.t, played: r.p, w: r.w, d: r.d, l: r.l, pts: r.pts, gf: r.gf, ga: r.ga, gd: r.gd }));
}

export function buildComp(raw, comp) {
  const teams = new Map();
  const matches = [];
  if (raw.matches) {
    Object.values(raw.matches.teams || {}).forEach((t) => teams.set(t.id, { id: t.id, name: t.n, short: t.s, tla: t.t, crest: t.c }));
    raw.matches.rows.forEach((r) => matches.push(normMatch(r, raw.matches.teams)));
    matches.sort((a, b) => a.date - b.date || a.id - b.id);
  }
  const st = raw.standings;
  const table = st ? { total: tableRows(st.total), home: tableRows(st.home), away: tableRows(st.away) } : null;
  if (table) {
    for (const key of ['total', 'home', 'away']) {
      table[key].forEach((r) => {
        if (r.team && !teams.has(r.team.id)) teams.set(r.team.id, { id: r.team.id, name: r.team.n, short: r.team.s, tla: r.team.t, crest: r.team.c });
      });
    }
  }
  const finished = matches.filter((m) => isFinished(m) && hasScore(m));
  if (table && table.total.length) {
    for (const side of ['home', 'away']) if (!table[side].length) table[side] = derivedTable(finished, table.total, side);
  }
  const mds = [...new Set(matches.map((m) => m.md).filter((x) => x != null))].sort((a, b) => a - b);
  const apiMd = st && st.season && st.season.md;
  const D = {
    code: comp.code, comp, raw, teams, matches, finished, table, mds,
    scorers: null,
    season: (st && st.season) || null,
    diag: raw.diag || null, updatedAt: raw.t || null, stale: !!raw.stale, warnings: raw.warnings || [],
    hasLeagueTable: !!(table && table.total.length),
  };
  D.scorers = raw.scorers && raw.scorers.length
    ? { coverage: 1, list: raw.scorers.map((x) => ({ name: x.name, nat: x.nat, team: x.t ? { id: x.t.id, name: x.t.n, short: x.t.s, tla: x.t.t, crest: x.t.c } : null, goals: x.g, assists: x.a, pens: x.pen, played: x.p })) }
    : computeScorers(finished);
  D.currentMd = apiMd != null ? apiMd : (finished.length ? finished[finished.length - 1].md : mds[0] || null);
  return D;
}

export const teamById = (D, id) => D.teams.get(+id) || null;

export function teamMatches(D, id) {
  return D.matches.filter((m) => (m.home && m.home.id === id) || (m.away && m.away.id === id));
}

const emptyRec = () => ({ played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, cs: 0, fts: 0 });
function addTo(rec, gf, ga) {
  rec.played++; rec.gf += gf; rec.ga += ga;
  if (gf > ga) rec.w++; else if (gf < ga) rec.l++; else rec.d++;
  if (ga === 0) rec.cs++;
  if (gf === 0) rec.fts++;
}

// Statistiques d'une équipe calculées sur ses matchs terminés de la compétition.
export function teamStats(D, id) {
  id = +id;
  const team = teamById(D, id);
  const total = emptyRec(), home = emptyRec(), away = emptyRec();
  const results = [];
  const cum = [];
  let pts = 0;
  for (const m of teamMatches(D, id)) {
    if (!isFinished(m) || !hasScore(m)) continue;
    const isHome = m.home.id === id;
    const gf = isHome ? m.hs : m.as, ga = isHome ? m.as : m.hs;
    addTo(total, gf, ga); addTo(isHome ? home : away, gf, ga);
    const o = outcome(m, id);
    pts += o === 'V' ? 3 : o === 'N' ? 1 : 0;
    cum.push(pts);
    results.push({ m, o, gf, ga, home: isHome, opp: isHome ? m.away : m.home, pts });
  }
  const row = D.table && D.table.total.find((r) => r.team && r.team.id === id);
  const homeRow = D.table && D.table.home.find((r) => r.team && r.team.id === id);
  const awayRow = D.table && D.table.away.find((r) => r.team && r.team.id === id);
  const pt = (r) => 3 * r.w + r.d;
  return {
    team, total, home, away, results, cum, row, homeRow, awayRow,
    points: row ? row.pts : pt(total), computedPoints: pt(total),
    rank: row ? row.pos : null,
    form: results.slice(-5).map((r) => r.o),
    avgFor: total.played ? total.gf / total.played : null,
    avgAgainst: total.played ? total.ga / total.played : null,
    ppg: total.played ? pt(total) / total.played : null,
    homePts: pt(home), awayPts: pt(away),
  };
}

// Confrontations de la saison entre deux équipes.
export function headToHead(D, a, b) {
  a = +a; b = +b;
  const games = D.finished.filter((m) => m.home && m.away && ((m.home.id === a && m.away.id === b) || (m.home.id === b && m.away.id === a)));
  let wa = 0, wb = 0, dr = 0;
  games.forEach((m) => { const o = outcome(m, a); if (o === 'V') wa++; else if (o === 'D') wb++; else dr++; });
  return { games, wa, wb, dr };
}

// Statistiques générales de la compétition.
export function compStats(D) {
  const g = D.finished;
  if (!g.length) return null;
  const goals = g.map((m) => m.hs + m.as);
  const hw = g.filter((m) => m.hs > m.as).length, aw = g.filter((m) => m.hs < m.as).length, dr = g.length - hw - aw;
  const byDiff = g.slice().sort((x, y) => Math.abs(y.hs - y.as) - Math.abs(x.hs - x.as) || (y.hs + y.as) - (x.hs + x.as));
  const byGoals = g.slice().sort((x, y) => (y.hs + y.as) - (x.hs + x.as));
  const teamIds = [...D.teams.keys()].filter((id) => teamMatches(D, id).some((m) => isFinished(m) && hasScore(m)));
  const per = teamIds.map((id) => teamStats(D, id));
  return {
    matches: g.length, goals: sum(goals), perMatch: mean(goals),
    homeWin: hw / g.length, draw: dr / g.length, awayWin: aw / g.length,
    over25: goals.filter((x) => x >= 3).length / g.length,
    btts: g.filter((m) => m.hs > 0 && m.as > 0).length / g.length,
    biggestWins: byDiff.slice(0, 5), highest: byGoals.slice(0, 5),
    per,
    bestAttack: per.slice().sort((x, y) => y.total.gf - x.total.gf).slice(0, 5),
    bestDefence: per.filter((x) => x.total.played >= 3).sort((x, y) => x.total.ga / x.total.played - y.total.ga / y.total.played).slice(0, 5),
    cleanSheets: per.slice().sort((x, y) => y.total.cs - x.total.cs).slice(0, 5),
  };
}

export const matchesOfDay = (matches, day) => matches.filter((m) => m.date.toDateString() === day.toDateString());

export function nextMatches(D, n = 6) {
  const now = Date.now();
  return D.matches.filter((m) => isUpcoming(m) && m.date.getTime() > now - 3 * 3600e3).slice(0, n);
}
export function lastMatches(D, n = 6) {
  return D.finished.slice(-n).reverse();
}

// Classement domicile / extérieur recalculé à partir des scores (le fournisseur ne le publie pas).
function derivedTable(finished, total, side) {
  const rec = new Map(total.map((r) => [r.team.id, { team: r.team, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }]));
  for (const m of finished) {
    const t = side === 'home' ? m.home : m.away;
    const r = t && rec.get(t.id);
    if (!r) continue;
    const gf = side === 'home' ? m.hs : m.as, ga = side === 'home' ? m.as : m.hs;
    r.played++; r.gf += gf; r.ga += ga;
    if (gf > ga) r.w++; else if (gf < ga) r.l++; else r.d++;
  }
  return [...rec.values()].map((r) => ({ ...r, pts: 3 * r.w + r.d, gd: r.gf - r.ga }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf).map((r, i) => ({ pos: i + 1, ...r }));
}

// Buteurs : somme des buts relevés dans les événements des matchs (hors contre son camp).
// coverage = part des matchs dont tous les buts sont détaillés ; en dessous, le classement est incomplet.
function computeScorers(finished) {
  const withGoals = finished.filter((m) => m.hs + m.as > 0);
  if (!withGoals.length) return null;
  const byPlayer = new Map();
  let covered = 0;
  for (const m of withGoals) {
    const goals = m.events.filter((e) => e.k === 'goal' || e.k === 'pen' || e.k === 'own');
    if (goals.length === m.hs + m.as) covered++;
    for (const e of goals) {
      if (e.k === 'own' || !e.p) continue;
      const team = e.t != null && m.home && m.home.id === e.t ? m.home : e.t != null && m.away && m.away.id === e.t ? m.away : null;
      const key = `${e.p}|${e.t}`;
      const r = byPlayer.get(key) || { name: e.p, team, goals: 0, pens: 0 };
      r.goals++; if (e.k === 'pen') r.pens++;
      byPlayer.set(key, r);
    }
  }
  const coverage = covered / withGoals.length;
  const list = [...byPlayer.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name)).slice(0, 30);
  return list.length ? { list, coverage } : null;
}
