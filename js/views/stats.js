// Statistiques de la compétition, calculées à partir des scores des matchs terminés.

import { h, fmtNum, signed } from '../util.js';
import { compStats, isFinished } from '../model.js';
import { pageHead, compSelect, loadInto, tiles, emptyState, table, teamLink, matchRow } from './common.js';
import { hbars, lineChart } from '../charts.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Statistiques', 'Chiffres calculés à partir des résultats officiels.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const st = compStats(D);
    if (!st) return emptyState('Pas encore de statistiques', 'Elles apparaissent après les premiers matchs terminés.');
    const wrap = h('div');
    const pc = (v) => Math.round(v * 100) + ' %';
    wrap.append(tiles([
      { label: 'Matchs joués', value: st.matches },
      { label: 'Buts', value: st.goals, sub: `${fmtNum(st.perMatch, 2)} par match` },
      { label: 'Victoires à domicile', value: pc(st.homeWin) },
      { label: 'Matchs nuls', value: pc(st.draw) },
      { label: 'Victoires à l’extérieur', value: pc(st.awayWin) },
      { label: '3 buts ou plus', value: pc(st.over25), sub: 'des matchs' },
      { label: 'Deux équipes marquent', value: pc(st.btts), sub: 'des matchs' },
    ]));
    // Buts par journée
    if (D.mds.length > 1) {
      const byMd = D.mds.map((md) => { const g = D.finished.filter((m) => m.md === md); return g.length ? (g.reduce((a, m) => a + m.hs + m.as, 0)) / g.length : null; });
      const last = byMd.reduce((a, v, i) => (v != null ? i : a), -1);
      if (last >= 1) wrap.append(h('section', { class: 'card' }, h('h2', null, 'Buts par match, journée après journée'),
        lineChart({ series: [{ id: 'g', name: 'Buts par match', color: 'var(--c1)', values: byMd.slice(0, last + 1) }], labels: D.mds.slice(0, last + 1).map(String), titles: D.mds.slice(0, last + 1).map((m) => `Journée ${m}`), yFmt: (v) => fmtNum(v, 1), height: 220, ariaLabel: 'Buts par match et par journée', zero: true })));
    }
    const bars = (title, arr, val, text, sub) => h('section', { class: 'card' }, h('h2', null, title),
      hbars(arr.map((x, i) => ({ label: x.team.short || x.team.name, sub: sub ? sub(x) : null, value: val(x), text: text(x), mark: i === 0 }))));
    wrap.append(h('div', { class: 'grid-3' },
      bars('Meilleures attaques', st.bestAttack, (x) => x.total.gf, (x) => `${x.total.gf} buts`, (x) => `${fmtNum(x.avgFor, 2)} par match`),
      bars('Meilleures défenses', st.bestDefence, (x) => Math.max(0.05, 3 - x.total.ga / x.total.played), (x) => `${x.total.ga} encaissés`, (x) => `${fmtNum(x.avgAgainst, 2)} par match`),
      bars('Matchs sans encaisser', st.cleanSheets, (x) => x.total.cs, (x) => String(x.total.cs), (x) => `sur ${x.total.played} matchs`)));
    wrap.append(h('div', { class: 'grid-2' },
      h('section', { class: 'card' }, h('h2', null, 'Plus larges victoires'), h('div', { class: 'matches' }, st.biggestWins.map((m) => matchRow(m, D.code, { day: true })))),
      h('section', { class: 'card' }, h('h2', null, 'Matchs avec le plus de buts'), h('div', { class: 'matches' }, st.highest.map((m) => matchRow(m, D.code, { day: true }))))));
    const per = st.per.slice().sort((a, b) => b.points - a.points);
    wrap.append(h('section', { class: 'card' }, h('h2', null, 'Toutes les équipes'),
      table([
        { label: 'Équipe', align: 'l', get: (s) => teamLink(D.code, s.team) },
        { label: 'Pts', cls: 'strong', get: (s) => s.points },
        { label: 'Pts dom.', hide: 'hide-s', title: 'Points pris à domicile', get: (s) => s.homePts },
        { label: 'Pts ext.', hide: 'hide-s', title: 'Points pris à l’extérieur', get: (s) => s.awayPts },
        { label: 'Buts/match', hide: 'hide-s', get: (s) => fmtNum(s.avgFor, 2) },
        { label: 'Enc./match', hide: 'hide-s', title: 'Buts encaissés par match', get: (s) => fmtNum(s.avgAgainst, 2) },
        { label: 'Diff.', get: (s) => signed(s.total.gf - s.total.ga) },
      ], per, { caption: 'Statistiques par équipe' }),
      h('p', { class: 'note' }, 'Les points à domicile et à l’extérieur sont recalculés à partir des scores.')));
    return wrap;
  });
  return root;
}
