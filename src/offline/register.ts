/** Регистрирует офлайн-оболочку в собранном приложении (в dev-сервере не нужна). */
export function registerOfflineShell() {
  if (!import.meta.env.PROD) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  const start = () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const send = () => {
          const sw = navigator.serviceWorker.controller ?? reg.active;
          if (!sw) return;
          const urls = performance
            .getEntriesByType('resource')
            .map((entry) => (entry as PerformanceResourceTiming).name)
            .filter((name) => {
              try {
                const url = new URL(name);
                return url.origin === location.origin && !url.pathname.startsWith('/api/') && url.pathname !== '/sw.js';
              } catch {
                return false;
              }
            })
            .map((name) => {
              const url = new URL(name);
              return url.pathname + url.search;
            });
          sw.postMessage({ type: 'CACHE_URLS', urls: [...new Set(urls)] });
        };
        if (navigator.serviceWorker.controller) send();
        else navigator.serviceWorker.addEventListener('controllerchange', send, { once: true });
      })
      .catch(() => undefined);
  };

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
