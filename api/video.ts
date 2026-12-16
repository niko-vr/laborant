import { videoJoin, videoLeave, videoPoll, videoRoom, videoSignal } from '../server/classroom.js';
import { body, handle, HttpError, json, sameSite } from '../server/http.js';

/** Видеосвязь класса: имя защищённой комнаты и запасной сигналинг WebRTC. */
export const POST = handle(async (request) => {
  sameSite(request);
  const b = await body<{
    action?: string;
    token?: unknown;
    code?: unknown;
    teacherToken?: unknown;
    peerId?: unknown;
    to?: unknown;
    kind?: unknown;
    payload?: unknown;
  }>(request, 30_000);
  if (b.action === 'room') return json(await videoRoom(b.token, b.code, b.teacherToken));
  if (b.action === 'join') return json(await videoJoin(b.token, b.code, b.teacherToken));
  if (b.action === 'poll') return json(await videoPoll(b.peerId, b.token, b.code, b.teacherToken));
  if (b.action === 'signal') return json(await videoSignal(b.peerId, b.to, b.kind, b.payload, b.token, b.code, b.teacherToken));
  if (b.action === 'leave') return json(await videoLeave(b.peerId, b.token, b.code, b.teacherToken));
  throw new HttpError(400, 'неизвестное действие');
});
