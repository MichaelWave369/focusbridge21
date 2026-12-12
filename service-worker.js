const CACHE_NAME = "focusbridge21-v3-7-human-code12-gateway-v1-f02-f03-f04-quiet-voyager-v1-room-acoustics";
const APP_SHELL = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.webmanifest",
  "./docs/index.html",
  "./docs/starship/",
  "./docs/starship/index.html",
  "./docs/starship/voyager.css",
  "./docs/starship/voyager.mjs",
  "./docs/starship/engine.mjs",
  "./docs/starship/worklet.mjs",
  "./docs/starship/scenes.mjs",
  "./docs/starship/offline.js",
  "./docs/styles.css",
  "./docs/upgrade.css",
  "./docs/pwa-coach.css",
  "./docs/pattern-lab.css",
  "./docs/fb21-v06-lab.css",
  "./docs/fb21-v07-masterylab.css",
  "./docs/fb21-v08-guidancelab.css",
  "./docs/fb21-v09-audiolab.css",
  "./docs/fb21-v10-releasehub.css",
  "./docs/fb21-v10-layout-fix.css",
  "./docs/fb21-v11-commandhub.css",
  "./docs/fb21-v12-experience.css",
  "./docs/fb21-audio-engine.js",
  "./docs/fb21-soundscape.js",
  "./docs/fb21-react.js",
  "./docs/fb21-pwa-coach.js",
  "./docs/fb21-pattern-lab.js",
  "./docs/fb21-v06-lab.js",
  "./docs/fb21-v07-masterylab.js",
  "./docs/fb21-v08-guidancelab.js",
  "./docs/fb21-v09-audiolab.js",
  "./docs/fb21-v10-releasehub.js",
  "./docs/fb21-v11-commandhub.js",
  "./docs/fb21-v12-experience.js",
  "./docs/fb21-focus-sync.js",
  "./docs/fb21-voice-guide.js",
  "./docs/fb21-sleep-studio.js",
  "./docs/fb21-intention-studio.js",
  "./docs/fb21-rife-lab.js",
  "./docs/fb21-qmm.js",
  "./docs/fb21-gdm.js",
  "./docs/fb21-breathing-energy.js",
  "./docs/fb21-tele-visualization.js",
  "./docs/fb21-body-atlas.js",
  "./docs/fb21-chapters45.js",
  "./docs/fb21-chapter6-energy.js",
  "./docs/fb21-chapter7-cleansing.js",
  "./docs/fb21-human-code12.js",
  "./docs/fb21-gateway-research.js",
  "./docs/fb21-gateway-research.css",
  "./docs/f02/index.html",
  "./docs/f02/styles.css",
  "./docs/f02/protocol.mjs",
  "./docs/f02/studio.mjs",
  "./docs/f03/index.html",
  "./docs/f03/studio.mjs",
  "./docs/f03/registry.mjs",
  "./docs/f04/index.html",
  "./docs/f04/studio.mjs",
  "./docs/f04/protocol.mjs",
  "./docs/f04/roster.mjs",
  "./docs/f04/statistics.mjs",
  "./docs/f04/analysis.mjs",
  "./docs/fb21-v13-quiet-deck.js",
  "./docs/fb21-human-code12.css",
  "./docs/fb21-v13-quiet-deck.css",
  "./docs/icon.svg",
  "./docs/FocusBridge21_Master_Spec_v0.2.md",
  "https://unpkg.com/react@18/umd/react.production.min.js",
  "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("focusbridge21-v") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && new URL(request.url).origin === self.location.origin) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cached) => cached || fetch(request).then((response) => {
        if (!response || response.status !== 200) return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      }))
      .catch(() => caches.match("./index.html"))
  );
});
