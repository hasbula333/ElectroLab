const APP_FILES = self.__ELECTROLAB_FILES__
const INTEGRITY = self.__ELECTROLAB_INTEGRITY__
const VERSION = self.__ELECTROLAB_VERSION__
const scope = self.registration.scope
const cachePrefix = `electrolab:${scope}:`
const cacheName = `${cachePrefix}${VERSION}`
const urls = APP_FILES.map((path) => new URL(path, scope).href)
const precached = new Set(urls)
const indexUrl = new URL('index.html', scope).href

async function installCache() {
  const cache = await caches.open(cacheName)
  try {
    // Revalidation lets the HTTP cache reuse unchanged bytes. During a deploy,
    // an integrity mismatch keeps a mixed revision from activating.
    await cache.addAll(urls.map((url, index) =>
      new Request(url, { cache: 'no-cache', integrity: INTEGRITY[index] })))
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

async function previousCaches() {
  return (await caches.keys()).filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
}

self.addEventListener('install', (event) => {
  event.waitUntil(installCache())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const olderCaches = await previousCaches()
    // One older cache lets open tabs finish loading chunks from their original build.
    await Promise.all(olderCaches.slice(0, -1).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data === 'ACTIVATE_UPDATE') {
    event.waitUntil(self.skipWaiting())
  }
  if (event.data === 'CACHE_STATUS' && event.ports[0]) {
    const reply = event.ports[0]
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName)
      const entries = new Set((await cache.keys()).map((request) => request.url))
      reply.postMessage(urls.every((url) => entries.has(url)))
    })().catch(() => reply.postMessage(false)))
  }
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName)
      return await cache.match(indexUrl) ?? fetch(request)
    })())
    return
  }

  event.respondWith((async () => {
    if (precached.has(request.url)) {
      const cache = await caches.open(cacheName)
      // These build assets are identical for the same URL. Their preload and
      // module fetch may carry different Origin headers on some static hosts.
      return await cache.match(request, { ignoreVary: true }) ?? fetch(request)
    }

    for (const name of (await previousCaches()).reverse()) {
      const old = await (await caches.open(name)).match(request, { ignoreVary: true })
      if (old) return old
    }
    return fetch(request)
  })())
})
