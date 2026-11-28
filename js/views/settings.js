// Réglages : clé d'accès football-data.org (gardée dans ce navigateur uniquement).

import { h } from '../util.js';
import { getKey, setKey, getRelay, setRelay, getJSON, describeError } from '../api.js';
import { pageHead } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Réglages', 'Clé d’accès aux données.'));
  const has = !!getKey();
  const input = h('input', { id: 'key', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: has ? '••••••••••••••••••••••••' : 'Colle ta clé ici', class: 'text-input' });
  const msg = h('p', { class: 'note', role: 'status' });
  const save = h('button', { type: 'button', class: 'btn' }, 'Enregistrer et tester');
  save.addEventListener('click', async () => {
    const v = input.value.trim();
    if (!v) { msg.textContent = 'Colle d’abord ta clé.'; return; }
    save.disabled = true; msg.textContent = 'Test de la clé…';
    const old = getKey();
    setKey(v);
    try {
      await getJSON('/competitions/FL1');
      msg.textContent = 'Clé valide, enregistrée dans ce navigateur.';
      ctx.refresh({ force: true });
      setTimeout(() => { location.hash = '#/'; }, 700);
    } catch (e) {
      setKey(old);
      msg.textContent = `La clé n’a pas pu être validée : ${describeError(e)}.`;
    }
    save.disabled = false;
  });
  const remove = h('button', { type: 'button', class: 'btn ghost', onclick: () => { setKey(''); ctx.clearData(); msg.textContent = 'Clé supprimée de ce navigateur.'; } }, 'Supprimer la clé');
  const rin = h('input', { id: 'relay', type: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://foot-live.nom.workers.dev', value: getRelay(), class: 'text-input' });
  const rmsg = h('p', { class: 'note', role: 'status' });
  const rsave = h('button', { type: 'button', class: 'btn' }, 'Enregistrer et tester');
  rsave.addEventListener('click', async () => {
    const old = getRelay();
    const v = rin.value.trim();
    if (!/^https:\/\/[^\s]+$/.test(v)) { rmsg.textContent = 'Colle une adresse qui commence par https://.'; return; }
    rsave.disabled = true; rmsg.textContent = 'Test du relais…';
    setRelay(v);
    try {
      await getJSON('/competitions/FL1');
      rmsg.textContent = 'Relais valide, enregistré dans ce navigateur.';
      ctx.clearData(); ctx.refresh({ force: true });
      setTimeout(() => { location.hash = '#/'; }, 700);
    } catch (e) {
      setRelay(old);
      rmsg.textContent = `Le relais n’a pas pu être validé : ${describeError(e)}.`;
    }
    rsave.disabled = false;
  });
  root.append(h('section', { class: 'card' }, h('h2', null, 'Relais (recommandé)'),
    h('p', { class: 'sub' }, 'football-data.org peut refuser les appels faits directement depuis un navigateur. Un relais gratuit (Cloudflare) les fait à ta place et garde la clé secrète. Le code du relais est dans le dossier relay/ du dépôt.'),
    h('label', { class: 'field', for: 'relay' }, h('span', null, 'Adresse du relais'), rin),
    h('div', { class: 'row' }, rsave, getRelay() ? h('button', { type: 'button', class: 'btn ghost', onclick: () => { setRelay(''); rin.value = ''; rmsg.textContent = 'Relais supprimé.'; } }, 'Supprimer le relais') : null), rmsg));
  root.append(h('section', { class: 'card' }, h('h2', null, 'Clé football-data.org (sans relais)'),
    h('p', { class: 'sub' }, 'Les données viennent de football-data.org, qui demande une clé personnelle gratuite. Elle reste dans ce navigateur : elle n’est ni dans le code du site ni envoyée ailleurs qu’à football-data.org.'),
    h('ol', { class: 'plain num steps' },
      h('li', null, 'Crée un compte gratuit sur ', h('a', { href: 'https://www.football-data.org/client/register', target: '_blank', rel: 'noopener noreferrer' }, 'football-data.org'), '.'),
      h('li', null, 'Tu reçois ta clé par e-mail.'),
      h('li', null, 'Colle-la ci-dessous.')),
    h('label', { class: 'field', for: 'key' }, h('span', null, has ? 'Une clé est enregistrée. Colle une nouvelle clé pour la remplacer.' : 'Clé d’accès'), input),
    h('div', { class: 'row' }, save, has ? remove : null), msg));
  root.append(h('section', { class: 'card' }, h('h2', null, 'Ce que l’offre gratuite permet'),
    h('ul', { class: 'plain' },
      h('li', null, 'Classements, calendriers, résultats et meilleurs buteurs des six compétitions suivies.'),
      h('li', null, 'Scores avec un léger retard, sans compositions ni statistiques de match : ces éléments ne sont pas affichés.'),
      h('li', null, '10 requêtes par minute : l’application met les données en cache pour rester sous cette limite.'))));
  return root;
}
