import { createClass, exportStudent, forgetStudent, joinClass } from '../server/classroom.js';
import { body, handle, HttpError, json, sameSite } from '../server/http.js';
import { viewer } from '../server/viewer.js';

/** Наставник создаёт класс; ученик входит по коду и имени. */
export const POST = handle(async (request) => {
  sameSite(request);
  const who = await viewer(request);
  const b = await body<{ action?: string; code?: unknown; name?: unknown; consent?: unknown; token?: unknown }>(request, 2_000);
  if (b.action === 'create') return json(await createClass(who));
  if (b.action === 'join') return json(await joinClass(who, b.code, b.name, b.consent));
  if (b.action === 'export') return json(await exportStudent(b.token));
  if (b.action === 'forget') return json(await forgetStudent(b.token));
  throw new HttpError(400, 'неизвестное действие');
});
