// Tableau de bord : prochain match, derniers résultats, classement, buteurs, chiffres de la saison.

import { h, fmtFull, fmtDMY, fmtNum, countdownParts, pad2, fmtStamp } from '../util.js';
import { compStats, nextMatches, lastMatches, isLive } from '../model.js';
import { pageHead, compSelect, matchRow, loadInto, crest, teamName, teamLink, table, tiles, emptyState } from './common.js';

export function render(ctx) {
  const root = h('div');
  let timer = null;
  root.destroy = () => { if (timer) clearInterval(timer); };
  root.append(pageHead('Tableau de bord', 'Le point sur la compétition choisie.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const wrap = h('div');
    const nxt = nextMatches(D, 6);
    const lst = lastMatches(D, 6);
    const live = D.matches.filter(isLive);
    const first = live[0] || nxt[0];

    if (first) {
      const m = first;
      const cd = h('div', { class: 'cd', role: 'timer', 'aria-label': 'Compte à rebours' });
      const paint = () => {
        const left = m.date.getTime() - Date.now();
        if (left <= 0) { cd.replaceChildren(h('span', { class: 'next-label' }, isLive(m) ? 'Match en cours' : 'Coup d’envoi imminent ou donné')); return; }
        const p = countdownParts(left);
        cd.replaceChildren(...[['d', 'jours'], ['h', 'heures'], ['m', 'min'], ['s', 'sec']].map(([k, u]) => h('div', null, h('span', { class: 'n' }, k === 'd' ? p[k] : pad2(p[k])), h('span', { class: 'u' }, u))));
      };
      paint();
      timer = setInterval(paint, 1000);
      wrap.append(h('section', { class: 'card hero' },
        h('div', { class: 'hero-main' },
          h('span', { class: 'kicker' }, `${D.comp.name}${m.md != null && D.mds.length > 1 ? `, journée ${m.md}` : ''}`),
          h('div', { class: 'hero-title hero-vs' }, h('span', null, crest(m.home, 40), teamName(m.home)), h('span', { class: 'vs' }, isLive(m) && m.hs != null ? `${m.hs} – ${m.as}` : 'contre'), h('span', null, crest(m.away, 40), teamName(m.away))),
          h('p', { class: 'kicker' }, fmtFull(m.date)),
          h('div', { class: 'hero-cd' }, cd),
          h('div', { class: 'hero-links' }, h('a', { class: 'btn', href: `#/match/${D.code}/${m.id}` }, 'Voir le match'), h('a', { class: 'btn ghost', href: '#/direct' }, 'Scores du jour'))),
        h('div', null, h('h2', null, 'Prochains matchs'), h('div', { class: 'matches compact' }, nxt.slice(isLive(m) ? 0 : 1, 5).map((x) => matchRow(x, D.code, { day: true }))))));
    } else {
      wrap.append(h('section', { class: 'card hero' }, h('div', { class: 'hero-main' },
        h('div', { class: 'hero-title' }, 'Aucun match à venir'),
        h('p', { class: 'kicker' }, D.matches.length ? `La source ne publie aucun match à venir pour cette compétition (${D.matches.length} matchs connus, le dernier le ${fmtDMY(D.matches[D.matches.length - 1].date)}). Elle est terminée, en pause, ou le calendrier n’est pas encore publié.` : 'La source n’a pas publié de calendrier pour cette compétition.'))));
    }

    const grid = h('div', { class: 'grid-2' });
    grid.append(h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', null, 'Derniers résultats'), h('a', { href: '#/matchs' }, 'Tous les matchs')),
      lst.length ? h('div', { class: 'matches compact' }, lst.map((x) => matchRow(x, D.code, { day: true }))) : emptyState('Pas encore de résultat', 'Ils apparaîtront après les premiers matchs.')));
    const top = D.hasLeagueTable ? D.table.total.slice(0, 6) : [];
    grid.append(h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', null, 'Classement'), h('a', { href: '#/classements' }, 'Classement complet')),
      top.length ? table([
        { label: '#', get: (r) => h('span', { class: 'pos' + (r.pos === 1 ? ' p1' : '') }, r.pos) },
        { label: 'Équipe', align: 'l', get: (r) => teamLink(D.code, D.teams.get(r.team.id)) },
        { label: 'J', get: (r) => r.played },
        { label: 'Diff.', hide: 'hide-s', get: (r) => (r.gd > 0 ? '+' : '') + r.gd },
        { label: 'Pts', cls: 'strong', get: (r) => r.pts },
      ], top, { caption: 'Début du classement' }) : emptyState('Classement indisponible', 'Il apparaîtra dès que le fournisseur le publie.')));
    wrap.append(grid);

    const grid2 = h('div', { class: 'grid-2' });
    const sc = D.scorers && D.scorers.coverage >= 0.5 ? D.scorers.list.slice(0, 5) : [];
    grid2.append(h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', null, 'Meilleurs buteurs'), h('a', { href: '#/buteurs' }, 'Voir tout')),
      sc.length ? table([
        { label: '#', get: (r, i) => i + 1 },
        { label: 'Joueur', align: 'l', get: (r) => h('span', { class: 'who' }, h('b', null, r.name), h('small', null, r.team ? r.team.short : '')) },
        { label: 'Buts', cls: 'strong', get: (r) => r.goals },
      ], sc, { caption: 'Meilleurs buteurs' }) : emptyState('Buteurs indisponibles', 'Le classement des buteurs n’est pas fourni pour cette compétition pour l’instant.')));
    const st = compStats(D);
    grid2.append(h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', null, 'La saison en chiffres'), h('a', { href: '#/stats' }, 'Statistiques')),
      st ? tiles([
        { label: 'Matchs joués', value: st.matches },
        { label: 'Buts', value: st.goals, sub: `${fmtNum(st.perMatch, 2)} par match` },
        { label: 'Victoires à domicile', value: Math.round(st.homeWin * 100) + ' %' },
        { label: 'Matchs nuls', value: Math.round(st.draw * 100) + ' %' },
      ]) : emptyState('Pas encore de statistiques', 'Elles se calculent à partir des matchs terminés.')));
    wrap.append(grid2);
    if (D.updatedAt) wrap.append(h('p', { class: 'note' }, `Données générées le ${fmtStamp(D.updatedAt)} (vérifiées toutes les 30 minutes). Pour les scores en cours, ouvre la page Direct.`));
    return wrap;
  });
  return root;
}
