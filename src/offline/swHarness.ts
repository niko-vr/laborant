import { readFileSync } from 'node:fs';
import vm from 'node:vm';

type CacheKey = Request | string | URL;

function keyUrl(key: CacheKey): string {
  if (typeof key === 'string') return key;
  if (key instanceof URL) return key.href;
  return key.url;
}

/** Мини-аналог Cache API для тестов без браузера. */
export class MemoryCache {
  readonly entries = new Map<string, Response>();

  async match(key: CacheKey): Promise<Response | undefined> {
    const stored = this.entries.get(keyUrl(key));
    return stored ? stored.clone() : undefined;
  }

  async put(key: CacheKey, response: Response): Promise<void> {
    // Настоящий Cache API отвергает ответ, полученный после редиректа.
    if (response.redirected) {
      throw new TypeError("Failed to execute 'put' on 'Cache': Redirected response cannot be stored");
    }
    this.entries.set(keyUrl(key), response.clone());
  }

  async keys(): Promise<Request[]> {
    return [...this.entries.keys()].map((url) => new Request(url));
  }
}

export class MemoryCacheStorage {
  readonly stores = new Map<string, MemoryCache>();

  async open(name: string): Promise<MemoryCache> {
    let cache = this.stores.get(name);
    if (!cache) {
      cache = new MemoryCache();
      this.stores.set(name, cache);
    }
    return cache;
  }

  async keys(): Promise<string[]> {
    return [...this.stores.keys()];
  }

  async delete(name: string): Promise<boolean> {
    return this.stores.delete(name);
  }

  async match(key: CacheKey): Promise<Response | undefined> {
    for (const cache of this.stores.values()) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    return undefined;
  }
}

type Listener = (event: Record<string, unknown>) => void;

/** Запрос навигации: Node Request не даёт выставить mode, поэтому задаём свойство сами. */
export function navigateRequest(url: string): Request {
  const request = new Request(url);
  Object.defineProperty(request, 'mode', { value: 'navigate' });
  return request;
}

export type SwRuntime = ReturnType<typeof createSwRuntime>;

/** Загружает настоящий public/sw.js в песочницу с подменёнными cache и сетью. */
export function createSwRuntime(options: {
  origin: string;
  fetch: (request: Request) => Promise<Response>;
  caches: MemoryCacheStorage;
}) {
  const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  const listeners = new Map<string, Listener[]>();
  let claimed = false;
  const self = {
    location: { origin: options.origin, href: `${options.origin}/sw.js` },
    addEventListener(type: string, fn: Listener) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
    skipWaiting: async () => undefined,
    clients: {
      claim: async () => {
        claimed = true;
      },
    },
  };
  const sandbox: Record<string, unknown> = {
    self,
    caches: options.caches,
    fetch: options.fetch,
    Response,
    Request,
    Headers,
    URL,
    setTimeout,
    clearTimeout,
    console,
  };
  sandbox['globalThis'] = sandbox;
  vm.runInNewContext(source, sandbox, { filename: 'public/sw.js' });

  async function lifecycle(type: 'install' | 'activate') {
    const pending: Promise<unknown>[] = [];
    const event = {
      waitUntil(promise: Promise<unknown>) {
        pending.push(Promise.resolve(promise));
      },
    };
    for (const fn of listeners.get(type) ?? []) fn(event);
    await Promise.all(pending);
  }

  return {
    get claimed() {
      return claimed;
    },
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
    message(data: unknown) {
      const pending: Promise<unknown>[] = [];
      const event = {
        data,
        waitUntil(promise: Promise<unknown>) {
          pending.push(Promise.resolve(promise));
        },
      };
      for (const fn of listeners.get('message') ?? []) fn(event);
      return Promise.all(pending);
    },
    dispatch(input: Request | string, init?: RequestInit) {
      const request = typeof input === 'string' ? new Request(new URL(input, options.origin).href, init) : input;
      let responded: Promise<Response> | null = null;
      const background: Promise<unknown>[] = [];
      const event = {
        request,
        respondWith(value: Response | Promise<Response>) {
          responded = Promise.resolve(value);
        },
        waitUntil(promise: Promise<unknown>) {
          background.push(Promise.resolve(promise));
        },
      };
      for (const fn of listeners.get('fetch') ?? []) fn(event);
      return {
        request,
        response: responded ? (responded as Promise<Response>) : Promise.resolve(null),
        background: Promise.allSettled(background),
      };
    },
  };
}
