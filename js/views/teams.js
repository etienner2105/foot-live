// Équipes : liste et fiche détaillée d'une équipe.

import { h, fmtNum, fmtDMY, signed } from '../util.js';
import { teamStats } from '../model.js';
import { pageHead, compSelect, loadInto, crest, formChips, tiles, table, emptyState, teamName, matchRow, select } from './common.js';
import { lineChart } from '../charts.js';

export function render(ctx, args) {
  return args.length >= 2 ? detail(ctx, args[0], +args[1]) : list(ctx);
}

function list(ctx) {
  const root = h('div');
  root.append(pageHead('Équipes', 'Toutes les équipes de la compétition, avec leur classement et leur forme.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const ids = D.hasLeagueTable ? D.table.total.map((r) => r.team.id) : [...D.teams.keys()];
    if (!ids.length) return emptyState('Aucune équipe', 'Le fournisseur n’a pas publié d’équipes pour cette compétition.');
    return h('div', { class: 'cards' }, ids.map((id) => {
      const t = D.teams.get(id); if (!t) return null;
      const s = teamStats(D, id);
      return h('a', { class: 'team-card', href: `#/equipes/${D.code}/${id}` },
        crest(t, 40),
        h('span', { class: 'tc-body' }, h('b', null, t.name), h('small', null, s.rank != null ? `${s.rank}e, ${s.points} pts` : `${s.total.played} match${s.total.played > 1 ? 's' : ''} joué${s.total.played > 1 ? 's' : ''}`)),
        formChips(s.form));
    }));
  });
  return root;
}

function detail(ctx, code, id) {
  const root = h('div');
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const t = D.teams.get(id);
    if (!t) return emptyState('Équipe introuvable', 'Elle n’est pas dans les données de cette compétition.', h('a', { class: 'btn ghost', href: '#/equipes' }, 'Retour aux équipes'));
    const s = teamStats(D, id);
    const wrap = h('div');
    wrap.append(pageHead(t.name, `${D.comp.name}${s.rank != null ? `, ${s.rank}e du classement` : ''}`,
      h('a', { class: 'btn ghost small', href: `#/comparateur/${D.code}/${id}` }, 'Comparer avec une autre équipe')));
    if (!s.total.played) { wrap.append(emptyState('Pas encore de match joué', 'Les statistiques apparaîtront après son premier match.')); }
    else {
      wrap.append(tiles([
        { label: 'Points', value: s.points, sub: s.ppg != null ? `${fmtNum(s.ppg, 2)} par match` : null },
        { label: 'Bilan', value: `${s.total.w}-${s.total.d}-${s.total.l}`, sub: 'victoires, nuls, défaites' },
        { label: 'Buts marqués', value: s.total.gf, sub: `${fmtNum(s.avgFor, 2)} par match` },
        { label: 'Buts encaissés', value: s.total.ga, sub: `${fmtNum(s.avgAgainst, 2)} par match` },
        { label: 'Matchs sans encaisser', value: s.total.cs },
        { label: 'Matchs sans marquer', value: s.total.fts },
      ]));
      wrap.append(h('div', { class: 'grid-2' },
        h('section', { class: 'card' }, h('h2', null, 'Forme'), h('div', { class: 'big-form' }, formChips(s.form)),
          h('dl', { class: 'facts' },
            h('div', null, h('dt', null, 'À domicile'), h('dd', null, `${s.home.w} V, ${s.home.d} N, ${s.home.l} D, ${s.home.gf}-${s.home.ga} (${s.homePts} pts)`)),
            h('div', null, h('dt', null, 'À l’extérieur'), h('dd', null, `${s.away.w} V, ${s.away.d} N, ${s.away.l} D, ${s.away.gf}-${s.away.ga} (${s.awayPts} pts)`)))),
        h('section', { class: 'card' }, h('h2', null, 'Points cumulés'),
          s.cum.length > 1 ? lineChart({
            series: [{ id: 'p', name: t.name, color: 'var(--c1)', values: s.cum }],
            labels: s.results.map((_, i) => String(i + 1)), titles: s.results.map((r, i) => `Match ${i + 1} : ${r.home ? teamName(t) : teamName(r.opp)} ${r.m.hs}-${r.m.as} ${r.home ? teamName(r.opp) : teamName(t)}`),
            zero: true, height: 220, ariaLabel: `Points cumulés de ${t.name}`,
          }) : h('p', { class: 'sub' }, 'Le graphique apparaît à partir de deux matchs.'))));
      wrap.append(h('section', { class: 'card' }, h('h2', null, 'Résultats'),
        table([
          { label: 'Date', align: 'l', get: (r) => fmtDMY(r.m.date).replace(/ \d{4}$/, '') },
          { label: 'Lieu', hide: 'hide-s', get: (r) => (r.home ? 'Domicile' : 'Extérieur') },
          { label: 'Adversaire', align: 'l', get: (r) => h('a', { href: `#/equipes/${D.code}/${r.opp.id}` }, teamName(r.opp)) },
          { label: 'Score', get: (r) => h('a', { href: `#/match/${D.code}/${r.m.id}` }, `${r.gf} – ${r.ga}`) },
          { label: '', get: (r) => formChips([r.o]) },
        ], s.results.slice().reverse(), { caption: `Résultats de ${t.name}` })));
    }
    const upcoming = D.matches.filter((m) => (m.home && m.home.id === id || m.away && m.away.id === id) && !D.finished.includes(m)).slice(0, 5);
    wrap.append(h('section', { class: 'card' }, h('h2', null, 'Prochains matchs'),
      upcoming.length ? h('div', { class: 'matches' }, upcoming.map((m) => matchRow(m, D.code, { day: true }))) : h('p', { class: 'sub' }, 'Aucun match à venir dans le calendrier publié.')));
    return wrap;
  });
  return root;
}
