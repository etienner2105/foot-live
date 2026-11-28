// Comparateur : deux équipes de la même compétition.

import { h, fmtNum, signed } from '../util.js';
import { teamStats, headToHead } from '../model.js';
import { pageHead, compSelect, select, loadInto, emptyState, crest, teamName, formChips, matchRow } from './common.js';
import { lineChart, duel } from '../charts.js';

export function render(ctx, args) {
  const root = h('div');
  const code = args[0] && /^[A-Z0-9]+$/.test(args[0]) ? args[0] : null;
  root.append(pageHead('Comparateur', 'Choisis deux équipes de la même compétition.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const ids = (D.hasLeagueTable ? D.table.total.map((r) => r.team.id) : [...D.teams.keys()]).filter((id) => D.teams.has(id));
    if (ids.length < 2) return emptyState('Pas assez d’équipes', 'Le comparateur sera disponible avec le classement de la compétition.');
    const same = code === D.code;
    let a = same && ids.includes(+args[1]) ? +args[1] : ids[0];
    let b = same && ids.includes(+args[2]) && +args[2] !== a ? +args[2] : ids.find((x) => x !== a);
    const go = (x, y) => { location.hash = `#/comparateur/${D.code}/${x}/${y}`; };
    const opts = ids.map((id) => ({ value: id, label: D.teams.get(id).name }));
    const A = teamStats(D, a), B = teamStats(D, b);
    const ta = D.teams.get(a), tb = D.teams.get(b);
    const wrap = h('div');
    wrap.append(h('div', { class: 'fields' },
      select({ id: 'cmp-a', label: 'Équipe A', value: a, options: opts, onChange: (v) => go(v, +v === b ? a : b) }),
      select({ id: 'cmp-b', label: 'Équipe B', value: b, options: opts, onChange: (v) => go(+v === a ? b : a, v) })));
    const fp = (v) => (v == null ? '–' : fmtNum(v, 2));
    wrap.append(h('section', { class: 'card' },
      h('div', { class: 'duel-head' },
        h('div', { class: 'ca' }, h('b', null, crest(ta, 28), ta.name), h('small', null, A.rank != null ? `${A.rank}e du classement` : ''), formChips(A.form)),
        h('div', { class: 'cb' }, h('b', null, tb.name, crest(tb, 28)), h('small', null, B.rank != null ? `${B.rank}e du classement` : ''), formChips(B.form))),
      duel([
        { label: 'Points', a: A.points, b: B.points },
        { label: 'Victoires', a: A.total.w, b: B.total.w },
        { label: 'Nuls', a: A.total.d, b: B.total.d },
        { label: 'Défaites', a: A.total.l, b: B.total.l, lower: true },
        { label: 'Buts marqués', a: A.total.gf, b: B.total.gf },
        { label: 'Buts encaissés', a: A.total.ga, b: B.total.ga, lower: true },
        { label: 'Buts par match', a: A.avgFor, b: B.avgFor, fmt: fp },
        { label: 'Encaissés par match', a: A.avgAgainst, b: B.avgAgainst, fmt: fp, lower: true },
        { label: 'Sans encaisser', a: A.total.cs, b: B.total.cs },
        { label: 'Points à domicile', a: A.homePts, b: B.homePts },
        { label: 'Points à l’extérieur', a: A.awayPts, b: B.awayPts },
      ], teamName(ta), teamName(tb)),
      h('p', { class: 'note' }, 'La barre la plus pleine est celle de la plus grande valeur ; la valeur en gras est la meilleure (la plus petite pour les défaites et les buts encaissés). Les statistiques sont celles de cette compétition uniquement.')));
    const n = Math.max(A.cum.length, B.cum.length);
    if (n > 1) {
      const pad = (c) => Array.from({ length: n }, (_, i) => (i < c.length ? c[i] : null));
      wrap.append(h('section', { class: 'card' }, h('h2', null, 'Points cumulés, match après match'),
        lineChart({ series: [{ id: 'a', name: teamName(ta), color: 'var(--c1)', values: pad(A.cum) }, { id: 'b', name: teamName(tb), color: 'var(--c2)', values: pad(B.cum) }], labels: Array.from({ length: n }, (_, i) => String(i + 1)), titles: Array.from({ length: n }, (_, i) => `Après ${i + 1} match${i ? 's' : ''}`), zero: true, height: 260, ariaLabel: 'Points cumulés des deux équipes' }),
        h('p', { class: 'note' }, 'Chaque équipe est tracée selon son propre nombre de matchs joués.')));
    }
    const hh = headToHead(D, a, b);
    wrap.append(h('section', { class: 'card' }, h('h2', null, 'Confrontations cette saison'),
      hh.games.length ? h('div', null, h('p', { class: 'sub' }, `${teamName(ta)} ${hh.wa} victoire${hh.wa > 1 ? 's' : ''}, ${hh.dr} nul${hh.dr > 1 ? 's' : ''}, ${teamName(tb)} ${hh.wb} victoire${hh.wb > 1 ? 's' : ''}.`),
        h('div', { class: 'matches' }, hh.games.map((m) => matchRow(m, D.code, { day: true }))))
        : h('p', { class: 'sub' }, 'Ces équipes ne se sont pas encore affrontées dans cette compétition cette saison.')));
    return wrap;
  });
  return root;
}
