import { body, handle, json, sameSite } from '../server/http.js';
import { askLimit, askStudent, cleanAsk, config } from '../server/mentor.js';
import { viewer } from '../server/viewer.js';

/** Есть ли наставник на этом адресе (ключ задан в секретах приложения). */
export const GET = handle(async () => json({ available: config() !== null }));

/** Вопрос по открытому уроку или столу. Готовое число модель не называет. */
export const POST = handle(async (request) => {
  sameSite(request);
  const who = await viewer(request);
  const ask = cleanAsk(await body(request, 8_000));
  if (!config()) return json({ error: 'not_configured' }, 503);
  await askLimit(who);
  return json({ text: await askStudent(ask) });
});
