import { body, handle, json, sameSite } from '../server/http.js';
import { askLimit, askVideoScene, cleanAsk, config } from '../server/mentor.js';
import { viewer } from '../server/viewer.js';

/** Есть ли наставник на этом адресе (ключ задан в секретах приложения). */
export const GET = handle(async () => json({ available: config() !== null }));

/** Короткое объяснение-анимация по вопросу ученика: наставник отдаёт строгий JSON. */
export const POST = handle(async (request) => {
  sameSite(request);
  const who = await viewer(request);
  const ask = cleanAsk(await body(request, 8_000));
  if (!config()) return json({ error: 'not_configured' }, 503);
  await askLimit(who);
  return json(await askVideoScene(ask));
});
