import { createHash, randomBytes, randomInt } from 'node:crypto';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** Тело запроса как JSON с ограничением размера. */
export async function body<T>(request: Request, maxBytes: number): Promise<T> {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > maxBytes) throw new HttpError(413, 'слишком большой запрос');
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'слишком большой запрос');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, 'нужен JSON');
  }
}

/** Изменяющие запросы принимаем только со своих страниц. */
export function sameSite(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site === null) {
    const origin = request.headers.get('origin');
    if (origin === null || origin === 'null') throw new HttpError(403, 'запрос не со страницы приложения');
    return;
  }
  if (site !== 'same-origin' && site !== 'none') throw new HttpError(403, 'запрос не со страницы приложения');
}

export function handle(fn: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      return await fn(request);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error('api error', e instanceof Error ? e.message : 'unknown');
      return json({ error: 'ошибка сервера' }, 500);
    }
  };
}

export const token = () => randomBytes(24).toString('base64url');
export const hash = (s: string) => createHash('sha256').update(s).digest('hex');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const classCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export function str(v: unknown, max: number, what: string): string {
  if (typeof v !== 'string') throw new HttpError(400, `нет поля ${what}`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!s) throw new HttpError(400, `пустое поле ${what}`);
  if (s.length > max) throw new HttpError(400, `${what}: не длиннее ${max} символов`);
  return s;
}
