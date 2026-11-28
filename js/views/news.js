// Actualités : résumés des derniers matchs construits à partir des scores, et liens vers les sources officielles.
// Aucun article n'est recopié et rien n'est inventé.

import { h, fmtDMY } from '../util.js';
import { COMPS } from '../api.js';
import { lastMatches, teamStats } from '../model.js';
import { pageHead, compSelect, loadInto, emptyState, teamName } from './common.js';

function story(D, m) {
  const out = [];
  const diff = Math.abs(m.hs - m.as);
  const w = m.hs > m.as ? m.home : m.hs < m.as ? m.away : null;
  const l = w === m.home ? m.away : m.home;
  if (w) out.push(`${teamName(w)} s’impose ${Math.max(m.hs, m.as)} à ${Math.min(m.hs, m.as)} face à ${teamName(l)}${diff >= 3 ? ', une large victoire' : ''}.`);
  else out.push(`${teamName(m.home)} et ${teamName(m.away)} se quittent sur un match nul ${m.hs} partout.`);
  if (m.hh != null && m.ha != null) out.push(`Score à la mi-temps : ${m.hh} – ${m.ha}.`);
  if (m.hs + m.as >= 5) out.push(`${m.hs + m.as} buts dans la rencontre.`);
  return out;
}

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Actualités', 'Résumés des derniers matchs construits à partir des scores, et liens vers les sources officielles.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const wrap = h('div');
    const ms = lastMatches(D, 8);
    wrap.append(h('section', { class: 'card' }, h('h2', null, `Derniers matchs, ${D.comp.name}`),
      ms.length ? h('div', { class: 'stories' }, ms.map((m) => h('article', { class: 'story' },
        h('h3', null, h('a', { href: `#/match/${D.code}/${m.id}` }, `${teamName(m.home)} ${m.hs} – ${m.as} ${teamName(m.away)}`)),
        h('p', { class: 'sub' }, fmtDMY(m.date)),
        story(D, m).map((t) => h('p', null, t)))))
        : emptyState('Pas encore de résumé', 'Ils apparaîtront après les premiers matchs.')));
    if (D.hasLeagueTable) {
      const top = D.table.total.slice(0, 3), bottom = D.table.total.slice(-3);
      wrap.append(h('section', { class: 'card' }, h('h2', null, 'Au classement'),
        h('p', null, `Tête : ${top.map((r) => `${r.pos}. ${r.team.s || r.team.n} (${r.pts} pts)`).join(', ')}.`),
        bottom.length && D.table.total.length > 6 ? h('p', null, `Bas de tableau : ${bottom.map((r) => `${r.pos}. ${r.team.s || r.team.n} (${r.pts} pts)`).join(', ')}.`) : null));
    }
    wrap.append(h('section', { class: 'card' }, h('h2', null, 'Pour aller plus loin'),
      h('p', { class: 'sub' }, 'Les articles, transferts, blessures et déclarations se lisent sur les sites officiels. Cette application n’en recopie aucun et n’invente aucune information.'),
      h('div', { class: 'cards' }, COMPS.map((c) => h('a', { class: 'src-card', href: c.site, target: '_blank', rel: 'noopener noreferrer' }, h('b', null, c.name), h('small', null, `Site officiel, ${c.country}`))))));
    return wrap;
  });
  return root;
}
