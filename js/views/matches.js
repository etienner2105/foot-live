// Matchs : calendrier par journée, résultats, et fiche d'un match.

import { h, fmtFull, fmtDay, fmtTimeOfDay, fmtDMY } from '../util.js';
import { loadSummary, describeError } from '../api.js';
import { isFinished, isLive, hasScore, stageFR, statusFR, headToHead, teamStats } from '../model.js';
import { pageHead, compSelect, select, matchRow, loadInto, emptyState, teamLink, crest, teamName, unavailableBox, tiles } from './common.js';
import { duel } from '../charts.js';

function eventsList(m) {
  const ev = m.events || [];
  if (!ev.length) {
    return isFinished(m) || isLive(m)
      ? unavailableBox('Buts et cartons', 'Le détail du match n’est pas fourni par la source pour cette rencontre.')
      : h('p', { class: 'sub' }, 'Les buts et les cartons apparaîtront pendant le match.');
  }
  const LABEL = { goal: 'But', pen: 'But sur penalty', own: 'But contre son camp', yellow: 'Carton jaune', red: 'Carton rouge' };
  return h('ul', { class: 'plain events' }, ev.map((e) => h('li', null,
    h('span', { class: 'ev-min' }, e.m || ''), h('b', null, e.p || 'Joueur non précisé'),
    h('span', { class: 'muted' }, ` ${LABEL[e.k]}${e.t != null ? `, ${e.t === (m.home && m.home.id) ? teamName(m.home) : e.t === (m.away && m.away.id) ? teamName(m.away) : ''}` : ''}`))));
}

export function detailCards(D, m) {
  const wrap = h('div', { class: 'stack' });
  const first = h('section', { class: 'card' }, h('h2', null, 'Faits de match'), eventsList(m));
  wrap.append(first);
  if (!(isFinished(m) || isLive(m))) return wrap;
  const holder = h('div', { class: 'stack' });
  wrap.append(holder);
  loadSummary(D.code, m.id).then((s) => {
    if (s.events.length) first.replaceChildren(h('h2', null, 'Faits de match'), eventsList({ ...m, events: s.events }));
    if (s.stats.length) {
      holder.append(h('section', { class: 'card' }, h('h2', null, 'Statistiques du match'), duel(s.stats.map((x) => ({ label: x.label, a: x.a, b: x.b })), teamName(m.home), teamName(m.away))));
    }
    if (s.rosters.length) {
      const col = (r) => {
        const t = r.home ? m.home : m.away;
        const starters = r.players.filter((p) => p.start), subs = r.players.filter((p) => !p.start);
        return h('div', null, h('h3', null, `${teamName(t)}${r.formation ? `, ${r.formation}` : ''}`),
          h('ul', { class: 'plain lineup' }, starters.map((p) => h('li', null, h('span', { class: 'no' }, p.no || ''), h('span', null, p.n), p.pos ? h('small', { class: 'muted' }, p.pos) : null))),
          subs.length ? h('details', null, h('summary', null, `Remplaçants (${subs.length})`), h('ul', { class: 'plain lineup' }, subs.map((p) => h('li', null, h('span', { class: 'no' }, p.no || ''), h('span', null, p.n))))) : null);
      };
      holder.append(h('section', { class: 'card' }, h('h2', null, 'Compositions'), h('div', { class: 'grid-2' }, s.rosters.map(col))));
    }
    if (!s.events.length && !s.stats.length && !s.rosters.length) holder.append(unavailableBox('Détails du match', 'La source ne fournit ni buts, ni statistiques, ni compositions pour cette rencontre.'));
  }).catch((e) => holder.append(unavailableBox('Détails du match', `Non disponibles pour le moment (${describeError(e)}).`)));
  return wrap;
}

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
    if (!D.matches.length) {
      const d = D.diag;
      return emptyState('Calendrier indisponible', 'La source n’a renvoyé aucun match pour cette compétition.',
        d ? h('details', null, h('summary', null, 'Détails techniques'), h('p', { class: 'note' }, `Calendrier général : ${d.scoreboardRows} match(s) reçu(s) sur ${d.chunks} mois demandés (${d.failed} échec(s)). Calendriers par équipe : ${d.fallbackTeams == null ? 'non utilisés' : d.fallbackTeams + ' équipe(s) avec des matchs'}.`)) : null);
    }
    const useMd = D.mds.length > 1;
    let md = args[0] ? +args[0] : D.currentMd;
    if (useMd && !D.mds.includes(md)) md = D.mds[0];
    // Sans numéro de journée fourni, le calendrier est découpé par mois.
    const monthKey = (m) => `${m.date.getFullYear()}-${String(m.date.getMonth() + 1).padStart(2, '0')}`;
    const months = [...new Set(D.matches.map(monthKey))].sort();
    const nowKey = monthKey({ date: new Date() });
    let month = args[0] && months.includes(args[0]) ? args[0] : months.includes(nowKey) ? nowKey : months[months.length - 1];
    const monthLabel = (k) => { const [y, mo] = k.split('-'); const s = new Date(+y, +mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); };
    const body = h('div');
    const paint = () => {
      body.replaceChildren();
      const ms = useMd ? D.matches.filter((m) => m.md === md) : D.matches.filter((m) => monthKey(m) === month);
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
    else {
      wrap.append(h('div', { class: 'fields' }, select({
        id: 'month-select', label: 'Mois', value: month,
        options: months.map((k) => ({ value: k, label: monthLabel(k) })),
        onChange: (v) => { month = v; paint(); },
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
    const box = h('div', { class: 'stack' });
    box.append(pageHead(`${teamName(m.home)} – ${teamName(m.away)}`, `${D.comp.name}${m.md != null && D.mds.length > 1 ? `, journée ${m.md}` : ''}${m.stage && m.stage !== 'REGULAR_SEASON' ? `, ${stageFR(m.stage).toLowerCase()}` : ''}`,
      h('a', { class: 'btn ghost small', href: '#/matchs' }, 'Tous les matchs')));
    const score = hasScore(m) && (isFinished(m) || isLive(m));
    box.append(h('section', { class: 'card scoreboard' },
      h('div', { class: 'sb-team' }, crest(m.home, 56), m.home ? h('a', { class: 'tm', href: `#/equipes/${D.code}/${m.home.id}` }, m.home.name) : 'À déterminer'),
      h('div', { class: 'sb-mid' }, h('span', { class: 'sb-score' }, score ? `${m.hs} – ${m.as}` : fmtTimeOfDay(m.date)),
        h('span', { class: 'sb-state' }, isLive(m) ? h('span', { class: 'live-tag' }, statusFR(m.status)) : statusFR(m.status)),
        isFinished(m) && m.hh != null ? h('span', { class: 'muted' }, `Mi-temps : ${m.hh} – ${m.ha}`) : null),
      h('div', { class: 'sb-team' }, crest(m.away, 56), m.away ? h('a', { class: 'tm', href: `#/equipes/${D.code}/${m.away.id}` }, m.away.name) : 'À déterminer')));
    box.append(h('section', { class: 'card' }, h('h2', null, 'Informations'),
      h('dl', { class: 'facts wide' },
        h('div', null, h('dt', null, 'Date'), h('dd', null, fmtFull(m.date))),
        m.venue ? h('div', null, h('dt', null, 'Stade'), h('dd', null, m.venue)) : null,
        m.ref ? h('div', null, h('dt', null, 'Arbitre'), h('dd', null, m.ref)) : null,
        m.duration && m.duration !== 'REGULAR' ? h('div', null, h('dt', null, 'Déroulement'), h('dd', null, m.duration === 'EXTRA_TIME' ? 'Prolongations' : m.duration === 'PENALTY_SHOOTOUT' ? 'Tirs au but' : m.duration)) : null)));
    box.append(h('section', { class: 'card' }, h('h2', null, 'Faits de match'), unavailableBox('Buts, compositions et statistiques du match', 'La source des classements et des résultats ne les fournit pas. Pendant les matchs, la page Direct les affiche quand la source des scores du jour les publie.')));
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
