// Ongi service worker: app shell offline + runtime cache for map tiles and fonts.
const VERSION = 'ongi-v24'
const SHELL = `${VERSION}-shell`
const RUNTIME = `${VERSION}-runtime`
const TILES = `${VERSION}-tiles`
const MAX_TILES = 400

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL)
    // index.html lists the hashed JS/CSS; cache it and everything it references.
    const res = await fetch('./', { cache: 'no-cache' })
    const html = await res.clone().text()
    await cache.put('./', res)
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|png|webp|webmanifest))"/g)].map(m => m[1])
    await cache.addAll([...new Set(assets)].filter(u => !u.startsWith('http')))
    self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k)
    await self.clients.claim()
  })())
})

async function trim(cacheName, max) {
  const c = await caches.open(cacheName)
  const keys = await c.keys()
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i])
}

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Page navigations: network first, fall back to the cached shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('./', { cacheName: SHELL })))
    return
  }
  // Map tiles: cache what the user has already viewed (no prefetching), capped.
  if (url.hostname.endsWith('tile.openstreetmap.org')) {
    event.respondWith((async () => {
      const c = await caches.open(TILES)
      const hit = await c.match(req)
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(TILES, MAX_TILES) }
        return res
      } catch { return hit || Response.error() }
    })())
    return
  }
  // Fonts and same-origin assets: cache first, then network.
  if (url.origin === location.origin || url.hostname.includes('fonts.g')) {
    event.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok || res.type === 'opaque') (await caches.open(RUNTIME)).put(req, res.clone())
      return res
    })())
  }
})
