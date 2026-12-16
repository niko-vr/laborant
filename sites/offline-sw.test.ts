import { describe, expect, it } from 'vitest';
import worker from './worker.mjs';

describe('раздача service worker сайтом', () => {
  it('отдаёт /sw.js без долгого HTTP-кэша и с областью на весь сайт', async () => {
    const source = 'self.addEventListener("fetch", () => {});';
    const calls: string[] = [];
    const env = {
      ASSETS: {
        fetch: async (request: Request) => {
          calls.push(new URL(request.url).pathname);
          return new Response(source, { status: 200, headers: { 'content-type': 'text/javascript' } });
        },
      },
    };
    const response = await worker.fetch(new Request('https://site.test/sw.js'), env);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('service-worker-allowed')).toBe('/');
    expect(await response.text()).toBe(source);
    expect(calls).toEqual(['/sw.js']);
  });
});
