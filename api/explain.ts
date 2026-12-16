import { body, handle, json, sameSite } from '../server/http.js';
import { askLimit, cleanVerdict, config, explainVerdict } from '../server/mentor.js';
import { viewer } from '../server/viewer.js';

/** Голос Gemini подключён, только если на сервере есть ключ. */
export const GET = handle(async () => json({ available: config() !== null }));

/** Фраза по уже готовому выводу сети. Ситуацию выбирает сеть, не этот маршрут. */
export const POST = handle(async (request) => {
  sameSite(request);
  const who = await viewer(request);
  const fact = cleanVerdict(await body(request, 4_000));
  if (!config()) return json({ error: 'not_configured' }, 503);
  await askLimit(who);
  return json({ text: await explainVerdict(fact) });
});
