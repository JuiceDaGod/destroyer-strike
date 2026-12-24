const CACHE = 'vegas-experience-v17';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/floor.css',
  './js/ve.js',
  './js/upcoming.js',
  './js/floor.js',
  './js/roulette-ui.js',
  './js/chip-dnd.js',
  './js/app.js',
  './games/destroyer-math.js',
  './games/destroyer-strike.js',
  './games/casino-math.js',
  './games/poker-tables-math.js',
  './games/slot-math.js',
  './js/slot-art.js',
  './games/floor-bets.js',
  './games/blackjack-core.js',
  './games/blackjack.js',
  './games/blackjack-trainer.js',
  './games/free-bet-blackjack.js',
  './games/baccarat-core.js',
  './games/baccarat.js',
  './games/no-commission-baccarat.js',
  './games/roulette.js',
  './games/cosmic-crash.js',
  './games/double-spin-roulette.js',
  './games/craps-table.js',
  './games/bubble-craps.js',
  './games/crapless-craps.js',
  './games/video-poker.js',
  './games/keno.js',
  './games/bingo.js',
  './games/big-six.js',
  './games/casino-war.js',
  './games/three-card-poker.js',
  './games/ultimate-texas-holdem.js',
  './games/mississippi-stud.js',
  './games/let-it-ride.js',
  './games/caribbean-stud.js',
  './games/huff-n-mansion.js',
  './games/dragon-orb.js',
  './games/vegas-triple-7s.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) {
    event.respondWith(fetch(req).catch(() => caches.match('./sw.js')));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
    })
  );
});
