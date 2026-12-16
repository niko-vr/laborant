/**
 * Класс на Freebuff Sites: SQLite D1 (env.DB), без Postgres и без входа Cursor.
 * Место ученика — cookie laborant_seat. Токены класса те же, что ждёт клиент.
 */

const SEAT = 'laborant_seat';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const SNAPSHOT_MAX = 48_000;
const HINT_MAX = 280;
const PAGE_MAX = 3_500_000;
const IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const STUDENTS_MAX = 60;
const PENDING_HINTS = 20;
const TTL_HOURS = 48;

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

const fail = (status, error) => json({ error }, status);

function bytes(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

function b64url(raw) {
  let s = '';
  for (const b of raw) s += String.fromCharCode(b);
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const token = () => b64url(bytes(24));
const classCode = () => Array.from(bytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('');
/** Имя комнаты видеосвязи: код класса плюс случайный секрет, который не виден снаружи. */
const makeVideoRoom = (code) =>
  `laborant-${code.toLowerCase()}-${[...bytes(12)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;

/** Комната класса создаётся один раз и живёт вместе с классом. */
async function roomFor(db, code) {
  const rows = await db.all(`select video_room from classes where code = ?`, [code]);
  if (!rows.length) return null;
  if (rows[0].video_room) return rows[0].video_room;
  const candidate = makeVideoRoom(code);
  await db.run(`update classes set video_room = ? where code = ? and (video_room is null or video_room = '')`, [candidate, code]);
  const again = await db.all(`select video_room from classes where code = ?`, [code]);
  return again[0]?.video_room ?? candidate;
}

function cookieSeat(request) {
  const raw = request.headers.get('cookie') ?? '';
  const hit = raw.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${SEAT}=`));
  const value = hit ? decodeURIComponent(hit.slice(SEAT.length + 1)) : '';
  return /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : '';
}

function seatCookie(seat, secure) {
  const parts = [`${SEAT}=${seat}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${TTL_HOURS * 3600}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function clearSeatCookie(secure) {
  const parts = [`${SEAT}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function sameSite(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site === null) {
    const origin = request.headers.get('origin');
    if (origin === null || origin === 'null') return 'запрос не со страницы приложения';
    return '';
  }
  if (site !== 'same-origin' && site !== 'none') return 'запрос не со страницы приложения';
  return '';
}

function str(v, max, what) {
  if (typeof v !== 'string') return { error: `нет поля ${what}` };
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!s) return { error: `пустое поле ${what}` };
  if (s.length > max) return { error: `${what}: не длиннее ${max} символов` };
  return { value: s };
}

/** D1 binding. */
export function d1db(d1) {
  return {
    async all(sql, params = []) {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.all();
      return res.results ?? [];
    },
    async run(sql, params = []) {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      await stmt.run();
    },
  };
}

/** node:sqlite DatabaseSync, для проверки на этой машине. */
export function sqlitedb(database) {
  return {
    async all(sql, params = []) {
      return database.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      database.prepare(sql).run(...params);
    },
  };
}

export async function ensure(db) {
  await db.run(`create table if not exists classes (
    code text primary key,
    teacher_hash text not null,
    created_at text not null,
    video_room text
  )`);
  const classCols = await db.all(`pragma table_info(classes)`);
  if (!classCols.some((col) => col.name === 'video_room')) {
    await db.run(`alter table classes add column video_room text`);
  }
  await db.run(`create table if not exists students (
    id text primary key,
    class_code text not null,
    name text not null,
    viewer text not null,
    token_hash text not null,
    joined_at text not null,
    seen_at text not null,
    snapshot text,
    page_image text,
    unique (class_code, viewer, name)
  )`);
  await db.run(`create table if not exists hints (
    id integer primary key autoincrement,
    student_id text not null,
    text text not null,
    created_at text not null,
    delivered_at text
  )`);
  await db.run(`create table if not exists video_peers (
    peer_id text primary key,
    class_code text not null,
    name text not null,
    role text not null,
    seen_at text not null
  )`);
  await db.run(`create table if not exists video_signals (
    id integer primary key autoincrement,
    class_code text not null,
    from_id text not null,
    to_id text not null,
    kind text not null,
    payload text not null,
    created_at text not null,
    delivered_at text
  )`);
  const cut = new Date(Date.now() - TTL_HOURS * 3600 * 1000).toISOString();
  const old = await db.all(`select code from classes where created_at < ?`, [cut]);
  for (const row of old) {
    const ids = await db.all(`select id from students where class_code = ?`, [row.code]);
    for (const st of ids) await db.run(`delete from hints where student_id = ?`, [st.id]);
    await db.run(`delete from students where class_code = ?`, [row.code]);
    await db.run(`delete from video_signals where class_code = ?`, [row.code]);
    await db.run(`delete from video_peers where class_code = ?`, [row.code]);
    await db.run(`delete from classes where code = ?`, [row.code]);
  }
}

async function create(db) {
  const teacherToken = token();
  const hash = await sha256(teacherToken);
  const now = new Date().toISOString();
  for (let i = 0; i < 5; i += 1) {
    const code = classCode();
    const videoRoom = makeVideoRoom(code);
    const rows = await db.all(
      `insert into classes (code, teacher_hash, created_at, video_room) values (?, ?, ?, ?) on conflict (code) do nothing returning code`,
      [code, hash, now, videoRoom],
    );
    if (rows.length) return { code, teacherToken, videoRoom };
  }
  return fail(503, 'не удалось выдать код, попробуйте ещё раз');
}

async function join(db, body, viewer) {
  const code = str(body.code, 6, 'код');
  if (code.error) return fail(400, code.error);
  const name = str(body.name, 40, 'имя');
  if (name.error) return fail(400, name.error);
  if (body.consent !== true) return fail(400, 'нужно согласие с условиями и политикой конфиденциальности');
  const c = code.value.toUpperCase();
  const cls = await db.all(`select 1 as ok from classes where code = ?`, [c]);
  if (!cls.length) return fail(404, 'класса с таким кодом нет');
  const videoRoom = await roomFor(db, c);
  const t = token();
  const hash = await sha256(t);
  const again = await db.all(
    `update students set token_hash = ? where class_code = ? and viewer = ? and name = ? returning id`,
    [hash, c, viewer, name.value],
  );
  if (again.length) return { studentId: again[0].id, token: t, code: c, name: name.value, ...(videoRoom ? { videoRoom } : {}) };
  const seats = await db.all(`select count(*) as n from students where class_code = ?`, [c]);
  if (Number(seats[0]?.n ?? 0) >= STUDENTS_MAX) return fail(429, 'в классе уже нет мест');
  const id = token().slice(0, 12);
  const now = new Date().toISOString();
  const rows = await db.all(
    `insert into students (id, class_code, viewer, name, token_hash, joined_at, seen_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict (class_code, viewer, name) do update set token_hash = excluded.token_hash
     returning id`,
    [id, c, viewer, name.value, hash, now, now],
  );
  return { studentId: rows[0].id, token: t, code: c, name: name.value, ...(videoRoom ? { videoRoom } : {}) };
}

async function sync(db, body) {
  const t = str(body.token, 64, 'token');
  if (t.error) return fail(400, t.error);
  const text = JSON.stringify(body.snapshot ?? null);
  if (text.length > SNAPSHOT_MAX) return fail(413, 'снимок стола слишком большой');
  const hash = await sha256(t.value);
  const now = new Date().toISOString();
  const rows = await db.all(`update students set snapshot = ?, seen_at = ? where token_hash = ? returning id`, [text, now, hash]);
  if (!rows.length) return fail(401, 'ученик не найден — войди в класс заново');
  const hints = await db.all(
    `update hints set delivered_at = ? where student_id = ? and delivered_at is null returning id, text, created_at`,
    [now, rows[0].id],
  );
  return { hints: hints.map((h) => ({ id: Number(h.id), text: h.text, at: h.created_at })) };
}

async function teacherOf(db, body) {
  const code = str(body.code, 6, 'код');
  if (code.error) return fail(400, code.error);
  const t = str(body.teacherToken, 64, 'teacherToken');
  if (t.error) return fail(400, t.error);
  const hash = await sha256(t.value);
  const ok = await db.all(`select 1 as ok from classes where code = ? and teacher_hash = ?`, [code.value.toUpperCase(), hash]);
  if (!ok.length) return fail(401, 'нет доступа к этому классу');
  return code.value.toUpperCase();
}

function ago(seen) {
  const t = Date.parse(seen);
  if (!Number.isFinite(t)) return 9999;
  return Math.max(0, Math.round((Date.now() - t) / 1000));
}

function summaryOf(snapshot) {
  if (!snapshot) return null;
  try {
    const parsed = JSON.parse(snapshot);
    return parsed?.summary ?? null;
  } catch {
    return null;
  }
}

async function list(db, body) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const rows = await db.all(`select id, name, seen_at, snapshot from students where class_code = ? order by joined_at`, [code]);
  return {
    code,
    students: rows.map((r) => ({ id: r.id, name: r.name, seenAgo: ago(r.seen_at), summary: summaryOf(r.snapshot) })),
  };
}

async function bench(db, body) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const id = str(body.studentId, 32, 'studentId');
  if (id.error) return fail(400, id.error);
  const rows = await db.all(`select name, snapshot from students where id = ? and class_code = ?`, [id.value, code]);
  if (!rows.length) return fail(404, 'ученик не найден');
  let snapshot = null;
  if (rows[0].snapshot) {
    try {
      snapshot = JSON.parse(rows[0].snapshot);
    } catch {
      snapshot = null;
    }
  }
  return { name: rows[0].name, snapshot };
}

async function hint(db, body) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const id = str(body.studentId, 32, 'studentId');
  if (id.error) return fail(400, id.error);
  const text = str(body.text, HINT_MAX, 'подсказка');
  if (text.error) return fail(400, text.error);
  const st = await db.all(`select 1 as ok from students where id = ? and class_code = ?`, [id.value, code]);
  if (!st.length) return fail(404, 'ученик не найден');
  const pending = await db.all(`select count(*) as n from hints where student_id = ? and delivered_at is null`, [id.value]);
  if (Number(pending[0]?.n ?? 0) >= PENDING_HINTS) return fail(429, 'ученик ещё не прочитал прошлые подсказки');
  await db.run(`insert into hints (student_id, text, created_at) values (?, ?, ?)`, [id.value, text.value, new Date().toISOString()]);
  return { ok: true };
}

async function page(db, body) {
  const t = str(body.token, 64, 'token');
  if (t.error) return fail(400, t.error);
  if (typeof body.image !== 'string' || body.image.length > PAGE_MAX || !IMAGE.test(body.image)) return fail(400, 'нужна фотография JPEG, PNG или WebP');
  const hash = await sha256(t.value);
  const rows = await db.all(`update students set page_image = ? where token_hash = ? returning id`, [body.image, hash]);
  if (!rows.length) return fail(401, 'ученик не найден — войди в класс заново');
  return { ok: true };
}

/** Удаление своих данных учеником: по токену или по псевдонимной cookie места. */
async function forget(db, body, seat) {
  let ids = [];
  const t = typeof body.token === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(body.token) ? body.token : '';
  if (t) {
    const hash = await sha256(t);
    const rows = await db.all(`select id from students where token_hash = ?`, [hash]);
    ids = rows.map((r) => r.id);
  }
  if (!ids.length && seat) {
    const rows = await db.all(`select id from students where viewer = ?`, [seat]);
    ids = rows.map((r) => r.id);
  }
  for (const id of ids) {
    await db.run(`delete from hints where student_id = ?`, [id]);
    await db.run(`delete from students where id = ?`, [id]);
    const peerId = `s-${id}`;
    await db.run(`delete from video_signals where from_id = ? or to_id = ?`, [peerId, peerId]);
    await db.run(`delete from video_peers where peer_id = ?`, [peerId]);
  }
  return { deleted: ids.length };
}

/** Экспорт всех сохранённых данных ученика (право на доступ и переносимость). */
async function exportData(db, body) {
  const t = str(body.token, 64, 'token');
  if (t.error) return fail(400, t.error);
  const hash = await sha256(t.value);
  const rows = await db.all(`select id, class_code, name, joined_at, seen_at, snapshot, page_image from students where token_hash = ?`, [hash]);
  if (!rows.length) return fail(401, 'ученик не найден — войди в класс заново');
  const row = rows[0];
  const hints = await db.all(`select text, created_at, delivered_at from hints where student_id = ? order by id`, [row.id]);
  let work = null;
  if (row.snapshot) {
    try {
      work = JSON.parse(row.snapshot);
    } catch {
      work = null;
    }
  }
  return {
    exportedAt: new Date().toISOString(),
    service: 'Лаборант',
    student: {
      id: row.id,
      name: row.name,
      classCode: row.class_code,
      joinedAt: row.joined_at,
      lastSeenAt: row.seen_at,
      work,
      notebookPhoto: row.page_image ?? null,
      hints: hints.map((h) => ({ text: h.text, createdAt: h.created_at, deliveredAt: h.delivered_at })),
    },
  };
}

async function readJson(request) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > PAGE_MAX + 8_000) return { error: fail(413, 'слишком большой запрос') };
  const text = await request.text();
  if (text.length > PAGE_MAX + 8_000) return { error: fail(413, 'слишком большой запрос') };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: fail(400, 'нужен JSON') };
  }
}

const STAGE_RU = {
  home: 'выбирает работу',
  explain: 'смотрит урок',
  intro: 'читает задание',
  work: 'за столом',
  check: 'проверяет тетрадь',
};

function rosterLine(name, seenAgo, summary, readings, photo) {
  const net = seenAgo < 8 ? 'в сети' : 'не в сети';
  if (!summary || typeof summary !== 'object') return `${name} | ${net} | ещё не начал`;
  const bits = [name, net, STAGE_RU[summary.stage ?? ''] ?? 'в приложении', summary.lab || 'работу не открыл'];
  if (typeof summary.trials === 'number' && typeof summary.minRows === 'number' && summary.minRows > 0) bits.push(`опытов ${summary.trials} из ${summary.minRows}`);
  if (summary.fault) bits.push(`ошибка: ${String(summary.fault).slice(0, 80)}`);
  else if (summary.coach) bits.push(`шаг: ${String(summary.coach).slice(0, 80)}`);
  if (Array.isArray(readings) && readings.length) {
    const meters = readings.slice(-8).flatMap((row) => {
      if (typeof row?.key !== 'string' || typeof row?.value !== 'number') return [];
      return [`${row.key}=${String(Math.round(row.value * 1000) / 1000)}`];
    });
    if (meters.length) bits.push(`приборы: ${meters.join(', ')}`);
  }
  if (photo) bits.push('фото тетради: есть');
  return bits.join(' | ');
}

async function report(db, body, mentor) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const rows = await db.all(`select name, seen_at, snapshot, page_image from students where class_code = ? order by joined_at`, [code]);
  if (!rows.length) {
    return { lead: 'В классе пока никого. Доклад появится, когда ученики войдут по коду.', look: [], rest: '', sent: false, readings: 0, photos: 0 };
  }
  if (!mentor?.config?.()) return fail(503, 'Модель не подключена: нет ключа. Доклад никуда не отправлялся.');
  const parsed = rows.map((row) => {
    let snapshot = null;
    try {
      snapshot = row.snapshot ? JSON.parse(row.snapshot) : null;
    } catch {
      snapshot = null;
    }
    const photo = typeof row.page_image === 'string' && row.page_image.startsWith('data:image/');
    return {
      name: row.name,
      line: rosterLine(row.name, ago(row.seen_at), snapshot?.summary ?? null, snapshot?.bench?.readings, photo),
      readings: Array.isArray(snapshot?.bench?.readings) ? snapshot.bench.readings.length : 0,
      image: photo ? row.page_image : '',
    };
  });
  const photos = parsed.filter((row) => row.image).slice(0, 8).map((row) => ({ name: row.name, image: row.image }));
  try {
    const brief = await mentor.askBrief(parsed.map((row) => row.line), parsed.map((row) => row.name), photos);
    return { ...brief, sent: true, readings: parsed.reduce((n, row) => n + row.readings, 0), photos: photos.length };
  } catch (error) {
    return fail(error?.status || 502, error?.message || 'модель не ответила');
  }
}

async function draft(db, body, mentor) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const id = str(body.studentId, 32, 'studentId');
  if (id.error) return fail(400, id.error);
  const rows = await db.all(`select name, seen_at, snapshot, page_image from students where id = ? and class_code = ?`, [id.value, code]);
  if (!rows.length) return fail(404, 'ученик не найден');
  if (!mentor?.config?.()) return fail(503, 'Модель не подключена: нет ключа. Подсказка никуда не отправлялась.');
  const row = rows[0];
  let snapshot = null;
  try {
    snapshot = row.snapshot ? JSON.parse(row.snapshot) : null;
  } catch {
    snapshot = null;
  }
  const photo = typeof row.page_image === 'string' && row.page_image.startsWith('data:image/') ? row.page_image : undefined;
  try {
    const text = await mentor.askHint(rosterLine(row.name, ago(row.seen_at), snapshot?.summary ?? null, snapshot?.bench?.readings, !!photo), photo);
    return { text };
  } catch (error) {
    return fail(error?.status || 502, error?.message || 'модель не написала подсказку');
  }
}

/** Наставник удаляет класс вместе со всеми данными учеников (право на удаление). */
async function deleteClass(db, body) {
  const code = await teacherOf(db, body);
  if (code instanceof Response) return code;
  const rows = await db.all(`select id from students where class_code = ?`, [code]);
  for (const st of rows) await db.run(`delete from hints where student_id = ?`, [st.id]);
  await db.run(`delete from students where class_code = ?`, [code]);
  await db.run(`delete from video_signals where class_code = ?`, [code]);
  await db.run(`delete from video_peers where class_code = ?`, [code]);
  await db.run(`delete from classes where code = ?`, [code]);
  return { deleted: true };
}

/** Видеозвонок класса: ученик по токену или наставник по teacherToken. */
async function videoAuth(db, body) {
  if (typeof body.token === 'string' && body.token) {
    const t = str(body.token, 64, 'token');
    if (t.error) return t;
    const rows = await db.all(`select id, class_code, name from students where token_hash = ?`, [await sha256(t.value)]);
    if (!rows.length) return fail(401, 'ученик не найден — войди в класс заново');
    const r = rows[0];
    return { code: r.class_code, peerId: `s-${r.id}`, name: r.name, role: 'student' };
  }
  if (typeof body.teacherToken === 'string' && body.teacherToken) {
    const code = await teacherOf(db, body);
    if (code instanceof Response) return code;
    return { code, peerId: `t-${code}`, name: 'Наставник', role: 'teacher' };
  }
  return fail(401, 'нужен токен ученика или наставника');
}

async function videoPeers(db, code, self) {
  const cutoff = new Date(Date.now() - 25_000).toISOString();
  const rows = await db.all(
    `select peer_id, name, role from video_peers where class_code = ? and seen_at >= ? and peer_id <> ? order by name`,
    [code, cutoff, self],
  );
  return rows.map((r) => ({ peerId: r.peer_id, name: r.name, role: r.role }));
}

async function videoPrune(db, code) {
  const peerCut = new Date(Date.now() - 45_000).toISOString();
  const signalCut = new Date(Date.now() - 180_000).toISOString();
  await db.run(`delete from video_peers where class_code = ? and seen_at < ?`, [code, peerCut]);
  await db.run(`delete from video_signals where class_code = ? and created_at < ?`, [code, signalCut]);
}

/** Имя защищённой комнаты класса: одинаковое для наставника и всех учеников. */
async function videoRoom(db, body) {
  const auth = await videoAuth(db, body);
  if (auth instanceof Response) return auth;
  const room = await roomFor(db, auth.code);
  if (!room) return fail(404, 'класс не найден');
  return { room };
}

async function videoJoin(db, body) {
  const auth = await videoAuth(db, body);
  if (auth instanceof Response) return auth;
  await videoPrune(db, auth.code);
  const now = new Date().toISOString();
  await db.run(
    `insert into video_peers (peer_id, class_code, name, role, seen_at) values (?, ?, ?, ?, ?)
     on conflict (peer_id) do update set name = excluded.name, seen_at = excluded.seen_at`,
    [auth.peerId, auth.code, auth.name, auth.role, now],
  );
  const peers = await videoPeers(db, auth.code, auth.peerId);
  const room = (await roomFor(db, auth.code)) ?? makeVideoRoom(auth.code);
  return { peerId: auth.peerId, name: auth.name, role: auth.role, code: auth.code, room, peers };
}

async function videoPoll(db, body) {
  const auth = await videoAuth(db, body);
  if (auth instanceof Response) return auth;
  const peerId = str(body.peerId, 64, 'peerId');
  if (peerId.error) return fail(400, peerId.error);
  await videoPrune(db, auth.code);
  const mine = await db.all(`select 1 as ok from video_peers where peer_id = ? and class_code = ?`, [peerId.value, auth.code]);
  if (!mine.length) return fail(404, 'звонок завершён — нажми «Видеосвязь» заново');
  const now = new Date().toISOString();
  await db.run(`update video_peers set seen_at = ? where peer_id = ?`, [now, peerId.value]);
  const peers = await videoPeers(db, auth.code, peerId.value);
  const rows = await db.all(
    `select id, from_id, kind, payload from video_signals where class_code = ? and to_id = ? and delivered_at is null order by id`,
    [auth.code, peerId.value],
  );
  if (rows.length) {
    const maxId = rows[rows.length - 1].id;
    await db.run(`update video_signals set delivered_at = ? where class_code = ? and to_id = ? and delivered_at is null and id <= ?`, [now, auth.code, peerId.value, maxId]);
  }
  return { peers, signals: rows.map((r) => ({ id: Number(r.id), from: r.from_id, kind: r.kind, payload: r.payload })) };
}

async function videoSignal(db, body) {
  const auth = await videoAuth(db, body);
  if (auth instanceof Response) return auth;
  const peerId = str(body.peerId, 64, 'peerId');
  if (peerId.error) return fail(400, peerId.error);
  const to = str(body.to, 64, 'to');
  if (to.error) return fail(400, to.error);
  if (!['offer', 'answer', 'ice', 'bye'].includes(body.kind)) return fail(400, 'неизвестный тип сигнала');
  const payload = JSON.stringify(body.payload ?? null);
  if (payload.length > 20_000) return fail(413, 'слишком большой сигнал звонка');
  const target = await db.all(`select 1 as ok from video_peers where peer_id = ? and class_code = ?`, [to.value, auth.code]);
  if (!target.length) return fail(404, 'участник уже вышел');
  await db.run(
    `insert into video_signals (class_code, from_id, to_id, kind, payload, created_at) values (?, ?, ?, ?, ?, ?)`,
    [auth.code, peerId.value, to.value, body.kind, payload, new Date().toISOString()],
  );
  return { ok: true };
}

async function videoLeave(db, body) {
  const auth = await videoAuth(db, body);
  if (auth instanceof Response) return auth;
  const peerId = str(body.peerId, 64, 'peerId');
  if (peerId.error) return fail(400, peerId.error);
  await db.run(`delete from video_signals where class_code = ? and (from_id = ? or to_id = ?)`, [auth.code, peerId.value, peerId.value]);
  await db.run(`delete from video_peers where peer_id = ? and class_code = ?`, [peerId.value, auth.code]);
  return { ok: true };
}

/** Ответ классных маршрутов. null — путь не классный. `mentor` — вызов Gemini, если ключ есть. */
export async function classResponse(db, request, mentor = null) {
  const url = new URL(request.url);
  const path = url.pathname;
  const classroom = path === '/api/class' || path === '/api/sync' || path === '/api/teacher' || path === '/api/page' || path === '/api/video';
  if (!classroom) return null;
  if (request.method !== 'POST') return fail(405, 'нужен POST');
  const blocked = sameSite(request);
  if (blocked) return fail(403, blocked);
  await ensure(db);
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const body = parsed.body ?? {};
  let seat = cookieSeat(request);
  let minted = '';
  if (!seat) {
    seat = b64url(bytes(18));
    minted = seat;
  }
  const secure = url.protocol === 'https:';
  const stamp = (data, status = 200) => json(data, status, minted ? { 'set-cookie': seatCookie(minted, secure) } : {});

  const finish = (out) => (out instanceof Response ? out : stamp(out));
  const erased = (out) => (out instanceof Response ? out : json(out, 200, { 'set-cookie': clearSeatCookie(secure) }));
  if (path === '/api/class' && body.action === 'create') return finish(await create(db));
  if (path === '/api/class' && body.action === 'join') return finish(await join(db, body, seat));
  if (path === '/api/class' && body.action === 'forget') return erased(await forget(db, body, seat));
  if (path === '/api/class' && body.action === 'export') return finish(await exportData(db, body));
  if (path === '/api/sync') return finish(await sync(db, body));
  if (path === '/api/page') return finish(await page(db, body));
  if (path === '/api/teacher' && body.action === 'list') return finish(await list(db, body));
  if (path === '/api/teacher' && body.action === 'bench') return finish(await bench(db, body));
  if (path === '/api/teacher' && body.action === 'hint') return finish(await hint(db, body));
  if (path === '/api/teacher' && body.action === 'report') return finish(await report(db, body, mentor));
  if (path === '/api/teacher' && body.action === 'draft') return finish(await draft(db, body, mentor));
  if (path === '/api/teacher' && body.action === 'delete') return finish(await deleteClass(db, body));
  if (path === '/api/video' && body.action === 'room') return finish(await videoRoom(db, body));
  if (path === '/api/video' && body.action === 'join') return finish(await videoJoin(db, body));
  if (path === '/api/video' && body.action === 'poll') return finish(await videoPoll(db, body));
  if (path === '/api/video' && body.action === 'signal') return finish(await videoSignal(db, body));
  if (path === '/api/video' && body.action === 'leave') return finish(await videoLeave(db, body));
  if (path === '/api/class' || path === '/api/teacher' || path === '/api/video') return fail(400, 'неизвестное действие');
  return fail(400, 'нужен JSON');
}
