import { LIMITS, sync } from '../server/classroom.js';
import { body, handle, json, sameSite } from '../server/http.js';

/** Снимок стола ученика раз в 1–2 секунды; в ответ — новые подсказки наставника. */
export const POST = handle(async (request) => {
  sameSite(request);
  const b = await body<{ token?: unknown; snapshot?: unknown }>(request, LIMITS.snapshotBytes + 1_000);
  return json(await sync(b.token, b.snapshot));
});
