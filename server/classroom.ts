import { randomBytes } from 'node:crypto';
import { sql } from './db.js';
import { classCode, hash, HttpError, str, token } from './http.js';
import { askBrief, askHint, cleanPage, config, type Brief } from './mentor.js';
import { sweepQuotas, take } from './quota.js';

export const LIMITS = {
  classesPerHour: 60,
  classesPerViewerPerDay: 10,
  studentsPerClass: 60,
  joinsPerViewerPerHour: 30,
  snapshotBytes: 48_000,
  hintChars: 280,
  pendingHints: 20,
  /** Класс живёт двое суток. */
  classTtlHours: 48,
};

/** Имя комнаты видеосвязи: код класса плюс случайный секрет, который не виден снаружи. */
const makeVideoRoom = (code: string) => `laborant-${code.toLowerCase()}-${randomBytes(12).toString('hex')}`;

/** Комната класса создаётся один раз и живёт вместе с классом. */
async function roomFor(code: string): Promise<string | null> {
  const rows = await sql<{ video_room: string | null }>(`select video_room from classes where code = $1`, [code]);
  if (!rows.length) return null;
  if (rows[0].video_room) return rows[0].video_room;
  const candidate = makeVideoRoom(code);
  await sql(`update classes set video_room = $2 where code = $1 and (video_room is null or video_room = '')`, [code, candidate]);
  const again = await sql<{ video_room: string | null }>(`select video_room from classes where code = $1`, [code]);
  return again[0]?.video_room ?? candidate;
}

/** `viewer` — хэш вошедшего пользователя (server/viewer.ts). */
export async function createClass(viewer: string) {
  await sql(`delete from classes where created_at < now() - make_interval(hours => $1)`, [LIMITS.classTtlHours]);
  await sweepQuotas();
  await take(`class:new:${viewer}`, 86_400, LIMITS.classesPerViewerPerDay, 'на сегодня новых классов хватит, продолжай в уже созданном');
  await take('class:new:app', 3_600, LIMITS.classesPerHour, 'слишком много новых классов, попробуйте позже');
  const teacherToken = token();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = classCode();
    const videoRoom = makeVideoRoom(code);
    const rows = await sql<{ code: string }>(
      `insert into classes (code, teacher_hash, teacher_viewer, video_room) values ($1, $2, $3, $4) on conflict do nothing returning code`,
      [code, hash(teacherToken), viewer, videoRoom],
    );
    if (rows.length) return { code, teacherToken };
  }
  throw new HttpError(503, 'не удалось выдать код, попробуйте ещё раз');
}

/** Повторный вход того же пользователя под тем же именем возвращает его прежнее место. */
export async function joinClass(viewer: string, rawCode: unknown, rawName: unknown, consent: unknown) {
  const code = str(rawCode, 6, 'код').toUpperCase();
  const name = str(rawName, 40, 'имя');
  if (consent !== true) throw new HttpError(400, 'нужно согласие с условиями и политикой конфиденциальности');
  await take(`class:join:${viewer}`, 3_600, LIMITS.joinsPerViewerPerHour, 'слишком много входов подряд, подожди немного');
  const cls = await sql(`select 1 from classes where code = $1`, [code]);
  if (!cls.length) throw new HttpError(404, 'класса с таким кодом нет');
  const t = token();
  const again = await sql<{ id: string }>(
    `update students set token_hash = $4 where class_code = $1 and viewer = $2 and name = $3 returning id`,
    [code, viewer, name, hash(t)],
  );
  if (again.length) return { studentId: again[0].id, token: t, code, name };
  await take(`class:seats:${code}`, LIMITS.classTtlHours * 3_600, LIMITS.studentsPerClass, 'в классе уже нет мест');
  const id = token().slice(0, 12);
  const rows = await sql<{ id: string }>(
    `insert into students (id, class_code, viewer, name, token_hash) values ($1, $2, $3, $4, $5)
     on conflict (class_code, viewer, name) do update set token_hash = excluded.token_hash
     returning id`,
    [id, code, viewer, name, hash(t)],
  );
  return { studentId: rows[0].id, token: t, code, name };
}

/** Удаление своих данных учеником по токену. */
export async function forgetStudent(rawToken: unknown) {
  const t = str(rawToken, 64, 'token');
  const rows = await sql<{ id: string }>(`delete from students where token_hash = $1 returning id`, [hash(t)]);
  for (const row of rows) {
    const peerId = `s-${row.id}`;
    await sql(`delete from video_signals where from_id = $1 or to_id = $1`, [peerId]);
    await sql(`delete from video_peers where peer_id = $1`, [peerId]);
  }
  return { deleted: rows.length };
}

/** Экспорт сохранённых данных ученика. */
export async function exportStudent(rawToken: unknown) {
  const t = str(rawToken, 64, 'token');
  const rows = await sql<{ id: string; class_code: string; name: string; joined_at: string; seen_at: string; snapshot: unknown; page_image: string | null }>(
    `select id, class_code, name, joined_at, seen_at, snapshot, page_image from students where token_hash = $1`,
    [hash(t)],
  );
  if (!rows.length) throw new HttpError(401, 'ученик не найден — войди в класс заново');
  const row = rows[0];
  const hints = await sql<{ text: string; created_at: string; delivered_at: string | null }>(
    `select text, created_at, delivered_at from hints where student_id = $1 order by id`,
    [row.id],
  );
  return {
    exportedAt: new Date().toISOString(),
    service: 'Лаборант',
    student: {
      id: row.id,
      name: row.name,
      classCode: row.class_code,
      joinedAt: row.joined_at,
      lastSeenAt: row.seen_at,
      work: row.snapshot ?? null,
      notebookPhoto: row.page_image ?? null,
      hints: hints.map((h) => ({ text: h.text, createdAt: h.created_at, deliveredAt: h.delivered_at })),
    },
  };
}

/** Наставник удаляет класс вместе со всеми данными учеников. */
export async function deleteClassData(rawCode: unknown, rawToken: unknown) {
  const code = await teacherOf(rawCode, rawToken);
  await sql(`delete from hints where student_id in (select id from students where class_code = $1)`, [code]);
  await sql(`delete from students where class_code = $1`, [code]);
  await sql(`delete from video_signals where class_code = $1`, [code]);
  await sql(`delete from video_peers where class_code = $1`, [code]);
  await sql(`delete from classes where code = $1`, [code]);
  return { deleted: true };
}

/** Ученик присылает снимок стола; в ответ — подсказки наставника, которые он ещё не видел. */
export async function sync(rawToken: unknown, snapshot: unknown) {
  const t = str(rawToken, 64, 'token');
  const text = JSON.stringify(snapshot ?? null);
  if (text.length > LIMITS.snapshotBytes) throw new HttpError(413, 'снимок стола слишком большой');
  const rows = await sql<{ id: string }>(`update students set snapshot = $2::jsonb, seen_at = now() where token_hash = $1 returning id`, [hash(t), text]);
  if (!rows.length) throw new HttpError(401, 'ученик не найден — войди в класс заново');
  const hints = await sql<{ id: number; text: string; created_at: string }>(
    `update hints set delivered_at = now() where student_id = $1 and delivered_at is null returning id, text, created_at`,
    [rows[0].id],
  );
  return { hints: hints.map((h) => ({ id: Number(h.id), text: h.text, at: h.created_at })) };
}

async function teacherOf(rawCode: unknown, rawToken: unknown) {
  const code = str(rawCode, 6, 'код').toUpperCase();
  const t = str(rawToken, 64, 'teacherToken');
  const ok = await sql(`select 1 from classes where code = $1 and teacher_hash = $2`, [code, hash(t)]);
  if (!ok.length) throw new HttpError(401, 'нет доступа к этому классу');
  return code;
}

export async function listStudents(rawCode: unknown, rawToken: unknown) {
  const code = await teacherOf(rawCode, rawToken);
  const rows = await sql<{ id: string; name: string; ago: number; summary: unknown }>(
    `select id, name, extract(epoch from (now() - seen_at))::float as ago, snapshot->'summary' as summary
       from students where class_code = $1 order by joined_at`,
    [code],
  );
  return { code, students: rows.map((r) => ({ id: r.id, name: r.name, seenAgo: Math.round(Number(r.ago)), summary: r.summary ?? null })) };
}

export async function studentBench(rawCode: unknown, rawToken: unknown, rawStudent: unknown) {
  const code = await teacherOf(rawCode, rawToken);
  const id = str(rawStudent, 32, 'studentId');
  const rows = await sql<{ name: string; snapshot: unknown }>(`select name, snapshot from students where id = $1 and class_code = $2`, [id, code]);
  if (!rows.length) throw new HttpError(404, 'ученик не найден');
  return { name: rows[0].name, snapshot: rows[0].snapshot ?? null };
}

const STAGE_RU: Record<string, string> = {
  home: 'выбирает работу',
  explain: 'смотрит урок',
  intro: 'читает задание',
  work: 'за столом',
  check: 'проверяет тетрадь',
};

type Sum = {
  lab?: string | null;
  stage?: string;
  coach?: string | null;
  fault?: string | null;
  trials?: number;
  minRows?: number;
  check?: { ok?: number; bad?: string[] } | null;
  done?: number;
};

const MAX_PHOTOS = 8;

function readingBits(raw: unknown) {
  if (!Array.isArray(raw)) return '';
  const bits = raw.slice(-8).flatMap((row) => {
    const x = row as { key?: unknown; value?: unknown; trial?: unknown };
    if (typeof x.key !== 'string' || typeof x.value !== 'number' || !Number.isFinite(x.value)) return [];
    const trial = typeof x.trial === 'string' && x.trial ? ` ${x.trial.slice(0, 24)}` : '';
    const value = String(Math.round(x.value * 1000) / 1000);
    return [`${x.key}${trial}=${value}`];
  });
  return bits.length ? `приборы: ${bits.join(', ')}` : '';
}

/** Одна строка на ученика: шаг, ошибка, показания приборов и есть ли фото тетради. */
export function rosterLine(name: string, seenAgo: number, summary: unknown, readings?: unknown, photo = false) {
  const net = seenAgo < 8 ? 'в сети' : 'не в сети';
  const s = summary as Sum | null;
  if (!s || typeof s !== 'object') return `${name} | ${net} | ещё не начал`;
  const bits = [name, net, STAGE_RU[s.stage ?? ''] ?? 'в приложении', s.lab || 'работу не открыл'];
  if (typeof s.trials === 'number' && typeof s.minRows === 'number' && s.minRows > 0) bits.push(`опытов ${s.trials} из ${s.minRows}`);
  if (s.fault) bits.push(`ошибка: ${String(s.fault).slice(0, 80)}`);
  else if (s.coach) bits.push(`шаг: ${String(s.coach).slice(0, 80)}`);
  const meters = readingBits(readings);
  if (meters) bits.push(meters);
  const bad = Array.isArray(s.check?.bad) ? s.check.bad.filter((x) => typeof x === 'string').slice(0, 3) : [];
  if (s.check && bad.length) bits.push(`тетрадь: ${bad.join('; ').slice(0, 120)}`);
  else if (s.check) bits.push(`тетрадь сошлась, верных ${s.check.ok ?? 0}`);
  if (photo) bits.push('фото тетради: есть');
  if (s.done) bits.push(`сдано работ: ${s.done}`);
  return bits.join(' | ');
}

type RosterRow = { name: string; ago: number; summary: unknown; readings: unknown; page_image: string | null };

async function roster(code: string) {
  return sql<RosterRow>(
    `select name, extract(epoch from (now() - seen_at))::float as ago,
            snapshot->'summary' as summary, snapshot->'bench'->'readings' as readings, page_image
       from students where class_code = $1 order by joined_at`,
    [code],
  );
}

export type ClassBrief = Brief & { sent: boolean; readings: number; photos: number };

/** Доклад менеджера по всем ученикам. В модель уходят показания и фото тетрадей. Пустой класс не отправляется. */
export async function classReport(rawCode: unknown, rawToken: unknown): Promise<ClassBrief> {
  const code = await teacherOf(rawCode, rawToken);
  const rows = await roster(code);
  if (!rows.length) {
    return { lead: 'В классе пока никого. Доклад появится, когда ученики войдут по коду.', look: [], rest: '', sent: false, readings: 0, photos: 0 };
  }
  if (!config()) throw new HttpError(503, 'Модель не подключена: нет ключа. Доклад никуда не отправлялся.');
  await take(`brief:${code}`, 60, 2, 'доклад только что был, подожди минуту');
  await take(`brief:day:${code}`, 86_400, 40, 'на сегодня докладов по этому классу хватит');
  const withPhoto = rows.filter((r) => r.page_image);
  const photos = withPhoto.slice(0, MAX_PHOTOS).map((r) => ({ name: r.name, image: r.page_image as string }));
  const shown = new Set(photos.map((p) => p.name));
  const lines = rows.map((r) => rosterLine(r.name, Math.round(Number(r.ago)), r.summary, r.readings, shown.has(r.name)));
  const brief = await askBrief(lines, rows.map((r) => r.name), photos);
  const readings = rows.reduce((n, r) => n + (Array.isArray(r.readings) ? r.readings.length : 0), 0);
  return { ...brief, sent: true, readings, photos: photos.length };
}

/** Последнее фото тетради ученика. В снимок стола не кладётся: он уходит каждые пару секунд. */
export async function savePage(rawToken: unknown, image: unknown) {
  const t = str(rawToken, 64, 'token');
  const page = cleanPage(image);
  const rows = await sql(`update students set page_image = $2 where token_hash = $1 returning id`, [hash(t), page]);
  if (!rows.length) throw new HttpError(401, 'ученик не найден — войди в класс заново');
  return { ok: true };
}

/** Черновик подсказки одному ученику по его показаниям и фото. */
export async function hintDraft(rawCode: unknown, rawToken: unknown, rawStudent: unknown) {
  const code = await teacherOf(rawCode, rawToken);
  const id = str(rawStudent, 32, 'studentId');
  const rows = await sql<RosterRow>(
    `select name, extract(epoch from (now() - seen_at))::float as ago,
            snapshot->'summary' as summary, snapshot->'bench'->'readings' as readings, page_image
       from students where id = $1 and class_code = $2`,
    [id, code],
  );
  if (!rows.length) throw new HttpError(404, 'ученик не найден');
  if (!config()) throw new HttpError(503, 'Модель не подключена: нет ключа. Подсказка никуда не отправлялась.');
  await take(`hint-draft:${id}`, 60, 4, 'черновик только что был, подожди минуту');
  const row = rows[0];
  const text = await askHint(rosterLine(row.name, Math.round(Number(row.ago)), row.summary, row.readings, !!row.page_image), row.page_image ?? undefined);
  return { text };
}

type VideoAuth = { code: string; peerId: string; name: string; role: 'student' | 'teacher' };

/** Ученик по токену или наставник по teacherToken. */
async function videoAuth(rawToken: unknown, rawCode: unknown, rawTeacherToken: unknown): Promise<VideoAuth> {
  if (typeof rawToken === 'string' && rawToken.trim()) {
    const t = str(rawToken, 64, 'token');
    const rows = await sql<{ id: string; class_code: string; name: string }>(
      `select id, class_code, name from students where token_hash = $1`,
      [hash(t)],
    );
    if (!rows.length) throw new HttpError(401, 'ученик не найден — войди в класс заново');
    const r = rows[0];
    return { code: r.class_code, peerId: `s-${r.id}`, name: r.name, role: 'student' };
  }
  if (typeof rawTeacherToken === 'string' && rawTeacherToken.trim()) {
    const code = await teacherOf(rawCode, rawTeacherToken);
    return { code, peerId: `t-${code}`, name: 'Наставник', role: 'teacher' };
  }
  throw new HttpError(401, 'нужен токен ученика или наставника');
}

async function videoPrune(code: string) {
  await sql(`delete from video_peers where class_code = $1 and seen_at < now() - interval '45 seconds'`, [code]);
  await sql(`delete from video_signals where class_code = $1 and created_at < now() - interval '180 seconds'`, [code]);
}

async function videoPeers(code: string, self: string) {
  const rows = await sql<{ peer_id: string; name: string; role: string }>(
    `select peer_id, name, role from video_peers
      where class_code = $1 and seen_at > now() - interval '25 seconds' and peer_id <> $2
      order by name`,
    [code, self],
  );
  return rows.map((r) => ({ peerId: r.peer_id, name: r.name, role: r.role }));
}

/** Имя защищённой комнаты класса: одинаковое для наставника и всех учеников. */
export async function videoRoom(rawToken: unknown, rawCode: unknown, rawTeacherToken: unknown) {
  const auth = await videoAuth(rawToken, rawCode, rawTeacherToken);
  const room = await roomFor(auth.code);
  if (!room) throw new HttpError(404, 'класс не найден');
  return { room };
}

/** Войти в комнату звонка класса. */
export async function videoJoin(rawToken: unknown, rawCode: unknown, rawTeacherToken: unknown) {
  const auth = await videoAuth(rawToken, rawCode, rawTeacherToken);
  await videoPrune(auth.code);
  await sql(
    `insert into video_peers (peer_id, class_code, name, role, seen_at) values ($1, $2, $3, $4, now())
     on conflict (peer_id) do update set name = excluded.name, seen_at = now()`,
    [auth.peerId, auth.code, auth.name, auth.role],
  );
  const peers = await videoPeers(auth.code, auth.peerId);
  const room = (await roomFor(auth.code)) ?? makeVideoRoom(auth.code);
  return { peerId: auth.peerId, name: auth.name, role: auth.role, code: auth.code, room, peers };
}

/** Забрать новые сигналы и список участников звонка. */
export async function videoPoll(rawPeer: unknown, rawToken: unknown, rawCode: unknown, rawTeacherToken: unknown) {
  const auth = await videoAuth(rawToken, rawCode, rawTeacherToken);
  const peerId = str(rawPeer, 64, 'peerId');
  await videoPrune(auth.code);
  const mine = await sql(`select 1 from video_peers where peer_id = $1 and class_code = $2`, [peerId, auth.code]);
  if (!mine.length) throw new HttpError(404, 'звонок завершён — нажми «Видеосвязь» заново');
  await sql(`update video_peers set seen_at = now() where peer_id = $1`, [peerId]);
  const peers = await videoPeers(auth.code, peerId);
  const rows = await sql<{ id: string; from_id: string; kind: string; payload: string }>(
    `select id, from_id, kind, payload from video_signals
      where class_code = $1 and to_id = $2 and delivered_at is null order by id`,
    [auth.code, peerId],
  );
  if (rows.length) {
    await sql(`update video_signals set delivered_at = now() where id = any($1::bigint[])`, [rows.map((r) => r.id)]);
  }
  return { peers, signals: rows.map((r) => ({ id: Number(r.id), from: r.from_id, kind: r.kind, payload: r.payload })) };
}

/** Передать offer/answer/ICE-кандидата другому участнику того же класса. */
export async function videoSignal(
  rawPeer: unknown,
  rawTo: unknown,
  rawKind: unknown,
  rawPayload: unknown,
  rawToken: unknown,
  rawCode: unknown,
  rawTeacherToken: unknown,
) {
  const auth = await videoAuth(rawToken, rawCode, rawTeacherToken);
  const peerId = str(rawPeer, 64, 'peerId');
  const to = str(rawTo, 64, 'to');
  if (rawKind !== 'offer' && rawKind !== 'answer' && rawKind !== 'ice' && rawKind !== 'bye') {
    throw new HttpError(400, 'неизвестный тип сигнала');
  }
  const payload = JSON.stringify(rawPayload ?? null);
  if (payload.length > 20_000) throw new HttpError(413, 'слишком большой сигнал звонка');
  const target = await sql(`select 1 from video_peers where peer_id = $1 and class_code = $2`, [to, auth.code]);
  if (!target.length) throw new HttpError(404, 'участник уже вышел');
  await sql(
    `insert into video_signals (class_code, from_id, to_id, kind, payload) values ($1, $2, $3, $4, $5)`,
    [auth.code, peerId, to, rawKind, payload],
  );
  return { ok: true };
}

/** Выйти из звонка и убрать свои сигналы. */
export async function videoLeave(rawPeer: unknown, rawToken: unknown, rawCode: unknown, rawTeacherToken: unknown) {
  const auth = await videoAuth(rawToken, rawCode, rawTeacherToken);
  const peerId = str(rawPeer, 64, 'peerId');
  await sql(`delete from video_signals where class_code = $1 and (from_id = $2 or to_id = $2)`, [auth.code, peerId, peerId]);
  await sql(`delete from video_peers where peer_id = $1 and class_code = $2`, [peerId, auth.code]);
  return { ok: true };
}

export async function sendHint(rawCode: unknown, rawToken: unknown, rawStudent: unknown, rawText: unknown) {
  const code = await teacherOf(rawCode, rawToken);
  const id = str(rawStudent, 32, 'studentId');
  const text = str(rawText, LIMITS.hintChars, 'подсказка');
  const st = await sql(`select 1 from students where id = $1 and class_code = $2`, [id, code]);
  if (!st.length) throw new HttpError(404, 'ученик не найден');
  const [{ n }] = await sql<{ n: number }>(`select count(*)::int as n from hints where student_id = $1 and delivered_at is null`, [id]);
  if (n >= LIMITS.pendingHints) throw new HttpError(429, 'ученик ещё не прочитал прошлые подсказки');
  await sql(`insert into hints (student_id, text) values ($1, $2)`, [id, text]);
  return { ok: true };
}
