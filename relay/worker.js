// Relais Cloudflare Workers pour Foot Live.
// Il appelle football-data.org avec la clé gardée côté serveur (secret FD_KEY), ajoute les en-têtes
// CORS que le navigateur exige, et met les réponses en cache 2 minutes pour rester sous la limite
// de 10 requêtes par minute de l'offre gratuite.

const ALLOWED_ORIGIN = 'https://etienner2105.github.io';

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Vary': 'Origin',
    };
    const fail = (status, text) => new Response(text, { status, headers: cors });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return fail(405, 'Méthode refusée');
    if (origin && origin !== ALLOWED_ORIGIN) return fail(403, 'Origine refusée');
    if (!env.FD_KEY) return fail(500, 'Secret FD_KEY manquant');

    const url = new URL(request.url);
    if (!/^\/v4\/(competitions|matches)(\/|$)/.test(url.pathname)) return fail(404, 'Chemin non autorisé');

    const target = 'https://api.football-data.org' + url.pathname + url.search;
    const cache = caches.default;
    const cacheKey = new Request(target);
    let res = await cache.match(cacheKey);
    if (!res) {
      const up = await fetch(target, { headers: { 'X-Auth-Token': env.FD_KEY } });
      res = new Response(up.body, up);
      if (up.ok) {
        res.headers.set('Cache-Control', 'public, max-age=120');
        ctx.waitUntil(cache.put(cacheKey, res.clone()));
      }
    }
    const out = new Response(res.body, res);
    Object.entries(cors).forEach(([k, v]) => out.headers.set(k, v));
    return out;
  },
};
