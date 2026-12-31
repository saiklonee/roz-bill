/* global self, caches, version, files */
// The browser runs this next to the pages, also without internet. app/sw.js/route.ts puts
// "version" and "files" in front of it: all files of this build.
// It keeps only the app itself. Bills and items are in lib/phone/database.ts.

const cacheName = `rozbill-${version}`;

/** One page for every address, built by the phone from its own data. */
const shell = '/offline';

/** Longer than this is as good as no internet. A customer is waiting. */
const patience = 8000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await Promise.all(
        files.map(async (file) => {
          // The name of a file changes with its content, so one from the last version is good.
          const response = (await caches.match(file)) ?? (await fetch(file));
          if (!response.ok) throw new Error(`${file}: ${response.status}`);
          await cache.put(file, response);
        }),
      );
      await cache.add(new Request(shell, { cache: 'reload' }));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== cacheName) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

// A new version waits. A page says when it may start (lib/phone/app-copy.ts).
self.addEventListener('message', (event) => {
  if (event.data !== 'start') return;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      // Another window can have an open bill.
      if (open.length === 1) await self.skipWaiting();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches
        .match(request, { ignoreSearch: true })
        .then((saved) => saved ?? fetch(request)),
    );
  } else if (
    request.mode === 'navigate' &&
    (pathname === '/' ||
      (pathname.startsWith('/shop/') && !pathname.startsWith('/shop/demo')))
  ) {
    event.respondWith(openPage(request));
  }
});

/** The page from the server. Without internet, or when the server is down, our own. */
async function openPage(request) {
  const response = await Promise.race([
    fetch(request).catch(() => undefined),
    new Promise((done) => setTimeout(done, patience)),
  ]);
  if (response && response.status < 500) return response;
  return (await caches.match(shell)) ?? response ?? Response.error();
}
