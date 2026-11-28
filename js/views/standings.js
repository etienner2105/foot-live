// Classements : général, domicile, extérieur, avec la forme calculée sur les 5 derniers matchs.

import { h, signed } from '../util.js';
import { teamStats } from '../model.js';
import { pageHead, compSelect, table, teamLink, formChips, loadInto, unavailableBox, emptyState } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Classements', 'Classement officiel, à domicile et à l’extérieur.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const box = h('section', { class: 'card' });
    if (!D.hasLeagueTable) {
      box.append(unavailableBox('Classement indisponible', 'Le fournisseur n’a pas publié de classement pour cette compétition.'));
      return box;
    }
    let mode = 'total';
    const body = h('div');
    const paint = () => {
      body.replaceChildren();
      const rows = D.table[mode];
      if (!rows.length) { body.append(emptyState('Pas encore de données', 'Ce classement apparaîtra après les premiers matchs.')); return; }
      const forms = new Map(rows.filter((r) => r.team).map((r) => [r.team.id, teamStats(D, r.team.id).form]));
      body.append(table([
        { label: '#', cls: 'pos-col', get: (r) => h('span', { class: 'pos' + (r.pos === 1 ? ' p1' : '') }, r.pos) },
        { label: 'Équipe', align: 'l', get: (r) => teamLink(D.code, D.teams.get(r.team.id) || { id: r.team.id, name: r.team.n, short: r.team.s, tla: r.team.t, crest: r.team.c }) },
        { label: 'J', title: 'Matchs joués', get: (r) => r.played },
        { label: 'G', title: 'Victoires', hide: 'hide-s', get: (r) => r.w },
        { label: 'N', title: 'Nuls', hide: 'hide-s', get: (r) => r.d },
        { label: 'P', title: 'Défaites', hide: 'hide-s', get: (r) => r.l },
        { label: 'BP', title: 'Buts pour', hide: 'hide-m', get: (r) => r.gf },
        { label: 'BC', title: 'Buts contre', hide: 'hide-m', get: (r) => r.ga },
        { label: 'Diff.', title: 'Différence de buts', hide: 'hide-s', get: (r) => signed(r.gd) },
        { label: 'Pts', cls: 'strong', get: (r) => r.pts },
        { label: 'Forme', hide: 'hide-m', get: (r) => (mode === 'total' ? formChips(forms.get(r.team.id)) : null) },
      ], rows, { caption: `Classement ${D.comp.name}` }));
    };
    const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Type de classement' },
      [['total', 'Général'], ['home', 'Domicile'], ['away', 'Extérieur']].map(([k, l]) => {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': k === mode ? 'true' : 'false' }, l);
        b.addEventListener('click', () => { mode = k; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false')); paint(); });
        return b;
      }));
    box.append(h('div', { class: 'row between' }, h('h2', null, D.comp.name), seg), body,
      h('p', { class: 'note' }, 'La forme reprend les cinq derniers résultats de la compétition (V victoire, N nul, D défaite), calculés à partir des scores. Les places qualificatives ne sont pas affichées car le fournisseur ne les publie pas.'));
    paint();
    return box;
  });
  return root;
}
