import { useEffect, useRef, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

const standaloneDisplay = '(display-mode: standalone)'
const updateCheckInterval = 60_000

function checkOfflineCache(worker: ServiceWorker): Promise<boolean> {
  const channel = new MessageChannel()
  return new Promise((resolve) => {
    const finish = (ready: boolean) => {
      window.clearTimeout(timeout)
      channel.port1.close()
      resolve(ready)
    }
    const timeout = window.setTimeout(() => finish(false), 3_000)
    channel.port1.onmessage = (event: MessageEvent<unknown>) => finish(event.data === true)
    try {
      worker.postMessage('CACHE_STATUS', [channel.port2])
    } catch {
      finish(false)
    }
  })
}

export function usePwa() {
  const serviceWorker = useRef<ServiceWorkerRegistration | null>(null)
  const reloadOnUpdate = useRef(false)
  const installPrompt = useRef<InstallPromptEvent | null>(null)
  const [offlineReady, setOfflineReady] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [installReady, setInstallReady] = useState(false)
  const [standalone, setStandalone] = useState(() =>
    window.matchMedia(standaloneDisplay).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true)
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      installPrompt.current = event as InstallPromptEvent
      setInstallReady(true)
    }
    const onInstalled = () => {
      installPrompt.current = null
      setInstallReady(false)
      setStandalone(window.matchMedia(standaloneDisplay).matches)
    }
    const displayMode = window.matchMedia(standaloneDisplay)
    const onDisplayMode = (event: MediaQueryListEvent) => setStandalone(event.matches)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    displayMode.addEventListener('change', onDisplayMode)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      displayMode.removeEventListener('change', onDisplayMode)
    }
  }, [])

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

    let stopped = false
    let lastUpdateCheck = Date.now()
    let cacheCheck = 0
    const detach: (() => void)[] = []
    const container = navigator.serviceWorker

    async function checkCache() {
      const active = container.controller
      if (!active) return
      const request = ++cacheCheck
      const ready = await checkOfflineCache(active)
      if (!stopped && request === cacheCheck && active === container.controller) {
        setOfflineReady(ready)
      }
    }

    function checkForUpdate() {
      const registration = serviceWorker.current
      if (!registration || registration.waiting || registration.installing || !navigator.onLine) return
      const now = Date.now()
      if (now - lastUpdateCheck < updateCheckInterval) return
      lastUpdateCheck = now
      void registration.update().catch(() => undefined)
    }

    function onReturn() {
      if (document.visibilityState !== 'visible') return
      void checkCache()
      checkForUpdate()
    }

    function onControllerChange() {
      if (reloadOnUpdate.current) {
        window.location.reload()
        return
      }
      setUpdateReady(Boolean(serviceWorker.current?.waiting))
      void checkCache()
    }

    const base = new URL(import.meta.env.BASE_URL, document.baseURI)
    const workerUrl = new URL('sw.js', base)
    container.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('online', onReturn)
    window.addEventListener('pageshow', onReturn)
    // A previous worker may already be controlling an offline navigation.
    // It can report readiness without waiting for a network registration.
    void checkCache()

    void container.register(workerUrl, { updateViaCache: 'none' }).then(async (registration) => {
      if (stopped) return
      serviceWorker.current = registration
      setUpdateReady(Boolean(registration.waiting && container.controller))
      const syncWorkerState = () => {
        if (stopped) return
        setUpdateReady(Boolean(registration.waiting && container.controller))
      }
      const watchInstall = () => {
        const worker = registration.installing
        if (!worker) return
        worker.addEventListener('statechange', syncWorkerState)
        detach.push(() => worker.removeEventListener('statechange', syncWorkerState))
      }
      registration.addEventListener('updatefound', watchInstall)
      detach.push(() => registration.removeEventListener('updatefound', watchInstall))
      watchInstall()
      await container.ready
      await checkCache()
    }).catch(() => undefined)

    return () => {
      stopped = true
      container.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('online', onReturn)
      window.removeEventListener('pageshow', onReturn)
      detach.forEach((removeListener) => removeListener())
    }
  }, [])

  async function install() {
    const prompt = installPrompt.current
    if (!prompt) return
    installPrompt.current = null
    setInstallReady(false)
    try {
      await prompt.prompt()
    } catch {
      // The browser can invalidate a prompt after it has been dispatched.
    }
  }

  function applyUpdate() {
    const waiting = serviceWorker.current?.waiting
    if (!waiting) return
    reloadOnUpdate.current = true
    waiting.postMessage('ACTIVATE_UPDATE')
  }

  return { offlineReady, updateReady, installReady, isIos, standalone, install, applyUpdate }
}
