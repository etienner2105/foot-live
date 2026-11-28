// Meilleurs buteurs de la compétition.

import { h } from '../util.js';
import { pageHead, compSelect, loadInto, table, teamLink, unavailableBox, crest } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Buteurs', 'Classement des meilleurs buteurs de la compétition.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const sc = D.scorers;
    if (!sc || !sc.length) return unavailableBox('Buteurs indisponibles', 'Le fournisseur n’a pas publié de classement des buteurs pour cette compétition, ou pas encore de but.');
    const any = (k) => sc.some((x) => x[k] != null);
    return h('section', { class: 'card' }, h('h2', null, `Meilleurs buteurs, ${D.comp.name}`),
      table([
        { label: '#', get: (r, i) => i + 1 },
        { label: 'Joueur', align: 'l', get: (r) => h('span', { class: 'who' }, h('b', null, r.name), r.nat ? h('small', null, r.nat) : null) },
        { label: 'Équipe', align: 'l', get: (r) => (r.t ? teamLink(D.code, { id: r.t.id, name: r.t.n, short: r.t.s, tla: r.t.t, crest: r.t.c }) : null) },
        { label: 'Matchs', hide: 'hide-s', get: (r) => r.p },
        { label: 'Buts', cls: 'strong', get: (r) => r.g },
        any('a') ? { label: 'Passes', title: 'Passes décisives', hide: 'hide-s', get: (r) => r.a } : null,
        any('pen') ? { label: 'Pén.', title: 'Buts sur penalty', hide: 'hide-m', get: (r) => r.pen } : null,
      ].filter(Boolean), sc, { caption: 'Meilleurs buteurs' }),
      h('p', { class: 'note' }, 'Les colonnes absentes ne sont pas fournies par le service pour cette compétition.'));
  });
  return root;
}
