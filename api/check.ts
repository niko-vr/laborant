import { body, handle, json, sameSite } from '../server/http.js';
import { cleanSpec, config, MAX_IMAGE, rateLimit, recognize } from '../server/mentor.js';
import { viewer } from '../server/viewer.js';

/** Есть ли распознавание (ключ задан в секретах приложения). */
export const GET = handle(async () => json({ available: config() !== null }));

/** Фото страницы → числа из таблицы. Сверку с приборами делает страница по журналу ученика. */
export const POST = handle(async (request) => {
  sameSite(request);
  const who = await viewer(request);
  const b = await body<{ image?: unknown; spec?: unknown }>(request, MAX_IMAGE + 8_000);
  const spec = cleanSpec(b.spec);
  if (!config()) return json({ error: 'not_configured' }, 503);
  await rateLimit(who);
  return json(await recognize(b.image, spec));
});
