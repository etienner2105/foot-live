# Foot Live

Application web (installable) de suivi du football : tableau de bord, classements, matchs, scores du jour, équipes, buteurs, statistiques, comparateur d'équipes et actualités, pour la Ligue 1, la Premier League, la Liga, la Serie A, la Bundesliga et la Ligue des champions.

Site statique : aucun serveur, aucune compilation. Hébergé avec GitHub Pages (Settings → Pages → branche `main`, dossier `/`).

## Données

Source unique : [football-data.org](https://www.football-data.org/) (offre gratuite). Elle demande une clé personnelle gratuite, saisie dans la page **Réglages** de l'application et conservée uniquement dans le navigateur de la personne : **aucune clé n'est dans le code**.

Si le navigateur ne peut pas appeler football-data.org directement (règle CORS), utilise le relais gratuit `relay/worker.js` (Cloudflare Workers, secret `FD_KEY`) et saisis son adresse dans Réglages. La clé reste alors côté serveur.

Rien n'est inventé : si une donnée n'est pas fournie, la page l'indique.

## Limites de l'offre gratuite

- Scores avec un léger retard : la page « Direct » n'est pas du temps réel.
- Pas de compositions, ni de buteurs ou statistiques par match : ces éléments ne sont pas affichés.
- 10 requêtes par minute : l'application les espace et met les données en cache.
- Les actualités sont des résumés construits à partir des scores, avec des liens vers les sites officiels.

## Structure

`index.html`, `css/app.css`, `js/` (modules ES : `api`, `model`, `charts`, `util`, `views/*`), `sw.js` (hors ligne), `manifest.webmanifest`.
