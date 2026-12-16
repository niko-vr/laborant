/**
 * Freebuff Sites worker for Лаборант: serves the static Vite build from dist/.
 *
 * Класс живёт в D1 (env.DB). Без этой привязки маршруты класса отвечают 503,
 * а не HTML. Фото, вопрос, доклад и фраза Gemini идут в модель, только если
 * в секретах среды есть MENTOR_API_KEY. Без ключа GET {available:false} и POST 503.
 */
import { classResponse, d1db } from './classdb.mjs';
import * as edge from './mentor-edge.mjs';
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

/** База Sites — D1, привязка env.DB. Без неё класс честно не притворяется работающим. */
const CLASSROOM_OFFLINE = 'классный режим не подключён: у этого адреса нет базы D1';

function arm(env) {
  globalThis.__LABORANT_MENTOR_KEY = typeof env?.MENTOR_API_KEY === 'string' ? env.MENTOR_API_KEY.trim() : '';
  globalThis.__LABORANT_MENTOR_BASE = typeof env?.MENTOR_BASE_URL === 'string' ? env.MENTOR_BASE_URL.trim() : '';
  globalThis.__LABORANT_MENTOR_MODEL = typeof env?.MENTOR_MODEL === 'string' ? env.MENTOR_MODEL.trim() : '';
  globalThis.__LABORANT_MENTOR_WIRE_API = typeof env?.MENTOR_WIRE_API === 'string' ? env.MENTOR_WIRE_API.trim() : '';
  // Unset stays undefined (the edge defaults to 'low'); an explicit empty string turns reasoning off.
  globalThis.__LABORANT_MENTOR_REASONING_EFFORT =
    typeof env?.MENTOR_REASONING_EFFORT === 'string' ? env.MENTOR_REASONING_EFFORT.trim() : undefined;
  // Optional vision config for image requests; each empty/unset field falls back to its MENTOR_* counterpart in the edge.
  globalThis.__LABORANT_MENTOR_VISION_KEY = typeof env?.MENTOR_VISION_API_KEY === 'string' ? env.MENTOR_VISION_API_KEY.trim() : '';
  globalThis.__LABORANT_MENTOR_VISION_BASE = typeof env?.MENTOR_VISION_BASE_URL === 'string' ? env.MENTOR_VISION_BASE_URL.trim() : '';
  globalThis.__LABORANT_MENTOR_VISION_MODEL = typeof env?.MENTOR_VISION_MODEL === 'string' ? env.MENTOR_VISION_MODEL.trim() : '';
  globalThis.__LABORANT_MENTOR_VISION_WIRE_API = typeof env?.MENTOR_VISION_WIRE_API === 'string' ? env.MENTOR_VISION_WIRE_API.trim() : '';
  globalThis.__LABORANT_MENTOR_VISION_REASONING_EFFORT =
    typeof env?.MENTOR_VISION_REASONING_EFFORT === 'string' ? env.MENTOR_VISION_REASONING_EFFORT.trim() : undefined;
  return edge.config();
}

function pageRequest(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site === null) {
    const origin = request.headers.get('origin');
    return origin !== null && origin !== 'null';
  }
  return site === 'same-origin' || site === 'none';
}

async function mentorCall(request, run) {
  if (!pageRequest(request)) return json({ error: 'запрос не со страницы приложения' }, 403);
  let body;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return json({ error: 'нужен JSON' }, 400);
  }
  try {
    return json(await run(body));
  } catch (error) {
    const status = Number(error?.status) || 500;
    return json({ error: error?.message || 'ошибка сервера' }, status);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const mentor = arm(env);

    if (path === '/api/check' || path === '/api/ask' || path === '/api/explain' || path === '/api/explain-video') {
      if (request.method === 'GET' || request.method === 'HEAD') return json({ available: mentor !== null });
      if (!mentor) return json({ error: 'not_configured' }, 503);
      if (path === '/api/explain-video') {
        return mentorCall(request, async (body) => edge.askVideoScene(edge.cleanAsk(body)));
      }
      if (path === '/api/explain') {
        return mentorCall(request, async (body) => ({ text: await edge.explainVerdict(edge.cleanVerdict(body)) }));
      }
      if (path === '/api/check') {
        return mentorCall(request, async (body) => edge.recognize(body?.image, edge.cleanSpec(body?.spec)));
      }
      return mentorCall(request, async (body) => ({ text: await edge.askStudent(edge.cleanAsk(body)) }));
    }
    if (path === '/api/class' || path === '/api/sync' || path === '/api/teacher' || path === '/api/page' || path === '/api/video') {
      if (!env.DB) return json({ error: CLASSROOM_OFFLINE }, 503);
      return classResponse(d1db(env.DB), request, mentor ? edge : null);
    }
    if (path.startsWith('/api/')) return json({ error: 'not_found' }, 404);

    // Service worker must update on the next visit, never from a long HTTP cache.
    if (path === '/sw.js') {
      const sw = await env.ASSETS.fetch(request);
      if (sw.status !== 404) {
        const headers = new Headers(sw.headers);
        headers.set('cache-control', 'no-cache');
        headers.set('service-worker-allowed', '/');
        return new Response(sw.body, { status: sw.status, headers });
      }
    }

    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;

    url.pathname = '/index.html';
    return env.ASSETS.fetch(new Request(url, { method: 'GET', headers: request.headers }));
  },
};
