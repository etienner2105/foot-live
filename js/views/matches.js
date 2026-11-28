// Matchs : calendrier par journée, résultats, et fiche d'un match.

import { h, fmtFull, fmtDay, fmtTimeOfDay, fmtDMY } from '../util.js';
import { isFinished, isLive, hasScore, stageFR, statusFR, headToHead, teamStats } from '../model.js';
import { pageHead, compSelect, select, matchRow, loadInto, emptyState, teamLink, crest, teamName, unavailableBox, tiles } from './common.js';

function dayGroups(list) {
  const out = [];
  list.forEach((m) => {
    const k = m.date.toDateString();
    const last = out[out.length - 1];
    if (last && last.k === k) last.list.push(m); else out.push({ k, date: m.date, list: [m] });
  });
  return out;
}

export function render(ctx, args) {
  if (args[0] === 'match') return detail(ctx, args);
  return list(ctx, args);
}

function list(ctx, args) {
  const root = h('div');
  root.append(pageHead('Matchs', 'Calendrier et résultats, journée par journée.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const wrap = h('div');
    if (!D.matches.length) return emptyState('Calendrier indisponible', 'Le fournisseur n’a pas publié de matchs pour cette compétition.');
    const useMd = D.mds.length > 1;
    let md = args[0] ? +args[0] : D.currentMd;
    if (useMd && !D.mds.includes(md)) md = D.mds[0];
    const body = h('div');
    const paint = () => {
      body.replaceChildren();
      const ms = useMd ? D.matches.filter((m) => m.md === md) : D.matches;
      if (!ms.length) { body.append(emptyState('Aucun match', 'Rien à afficher pour cette sélection.')); return; }
      dayGroups(ms).forEach((g) => body.append(h('section', { class: 'card' }, h('h2', null, fmtDay(g.date)),
        h('div', { class: 'matches' }, g.list.map((m) => matchRow(m, D.code, { })))),
      ));
      const stage = ms[0].stage;
      if (stage && stage !== 'REGULAR_SEASON') body.prepend(h('p', { class: 'note' }, stageFR(stage)));
    };
    if (useMd) {
      wrap.append(h('div', { class: 'fields' }, select({
        id: 'md-select', label: 'Journée', value: md,
        options: D.mds.map((x) => ({ value: x, label: `Journée ${x}${x === D.currentMd ? ' (en cours)' : ''}` })),
        onChange: (v) => { md = +v; paint(); },
      })));
    }
    wrap.append(body);
    paint();
    return wrap;
  });
  return root;
}

function detail(ctx, args) {
  const code = args[1], id = +args[2];
  const root = h('div');
  const host = h('div');
  root.append(host);
  const run = (D) => {
    const m = D.matches.find((x) => x.id === id);
    if (!m) return emptyState('Match introuvable', 'Ce match n’est pas dans les données de la compétition.', h('a', { class: 'btn ghost', href: '#/matchs' }, 'Retour aux matchs'));
    const box = h('div');
    box.append(pageHead(`${teamName(m.home)} – ${teamName(m.away)}`, `${D.comp.name}${m.md != null && D.mds.length > 1 ? `, journée ${m.md}` : ''}${m.stage && m.stage !== 'REGULAR_SEASON' ? `, ${stageFR(m.stage).toLowerCase()}` : ''}`,
      h('a', { class: 'btn ghost small', href: '#/matchs' }, 'Tous les matchs')));
    const score = hasScore(m) && (isFinished(m) || isLive(m));
    box.append(h('section', { class: 'card scoreboard' },
      h('div', { class: 'sb-team' }, crest(m.home, 56), teamLink(D.code, m.home, { long: true })),
      h('div', { class: 'sb-mid' }, h('span', { class: 'sb-score' }, score ? `${m.hs} – ${m.as}` : fmtTimeOfDay(m.date)),
        h('span', { class: 'sb-state' }, isLive(m) ? h('span', { class: 'live-tag' }, statusFR(m.status)) : statusFR(m.status)),
        isFinished(m) && m.hh != null ? h('span', { class: 'muted' }, `Mi-temps : ${m.hh} – ${m.ha}`) : null),
      h('div', { class: 'sb-team' }, crest(m.away, 56), teamLink(D.code, m.away, { long: true }))));
    box.append(h('section', { class: 'card' }, h('h2', null, 'Informations'),
      h('dl', { class: 'facts wide' },
        h('div', null, h('dt', null, 'Date'), h('dd', null, fmtFull(m.date))),
        m.ref ? h('div', null, h('dt', null, 'Arbitre'), h('dd', null, m.ref)) : null,
        m.duration && m.duration !== 'REGULAR' ? h('div', null, h('dt', null, 'Déroulement'), h('dd', null, m.duration === 'EXTRA_TIME' ? 'Prolongations' : m.duration === 'PENALTY_SHOOTOUT' ? 'Tirs au but' : m.duration)) : null),
      unavailableBox('Buteurs, compositions et statistiques du match', 'L’offre gratuite de football-data.org ne les fournit pas : ils ne sont donc pas affichés.')));
    if (m.home && m.away) {
      const hh = headToHead(D, m.home.id, m.away.id).games.filter((x) => x.id !== m.id);
      const sa = teamStats(D, m.home.id), sb = teamStats(D, m.away.id);
      box.append(h('section', { class: 'card' }, h('h2', null, 'Avant ce match'),
        tiles([
          { label: `${teamName(m.home)}, classement`, value: sa.rank == null ? null : sa.rank + 'e', sub: sa.row ? `${sa.points} pts` : null },
          { label: `${teamName(m.away)}, classement`, value: sb.rank == null ? null : sb.rank + 'e', sub: sb.row ? `${sb.points} pts` : null },
        ]),
        hh.length
          ? h('div', null, h('h3', null, 'Confrontations cette saison'), h('div', { class: 'matches' }, hh.map((x) => matchRow(x, D.code, { day: true }))))
          : h('p', { class: 'sub' }, 'Aucune autre confrontation entre ces équipes cette saison dans cette compétition.')));
    }
    return box;
  };
  loadInto(ctx, host, run, { code });
  return root;
}
