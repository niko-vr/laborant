import { describe, expect, it, vi } from 'vitest';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
import { classResponse, sqlitedb } from './classdb.mjs';
import worker from './worker.mjs';

const post = (path: string, body: unknown, cookie = '') =>
  new Request(`https://site.test${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'sec-fetch-site': 'same-origin',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });

function memory() {
  return sqlitedb(new DatabaseSync(':memory:'));
}

function d1Shim(database: DatabaseSync) {
  return {
    prepare(sql: string) {
      const run = (params: unknown[]) => ({
        all: async () => ({ results: database.prepare(sql).all(...(params as never[])) }),
        run: async () => database.prepare(sql).run(...(params as never[])),
      });
      return { ...run([]), bind: (...params: unknown[]) => run(params) };
    },
  };
}

describe('класс на D1', () => {
  it('создаёт класс, пускает ученика и доносит подсказку', async () => {
    const db = memory();
    const created = await classResponse(db, post('/api/class', { action: 'create' }));
    expect(created.status).toBe(200);
    const seat = created.headers.get('set-cookie') ?? '';
    expect(seat.startsWith('laborant_seat=')).toBe(true);
    const { code, teacherToken, videoRoom: createdVideoRoom } = await created.json();

    const joined = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Аня', consent: true }, seat.split(';')[0]));
    expect(joined.status).toBe(200);
    const pupil = await joined.json();
    expect(pupil.code).toBe(code);
    expect(pupil.videoRoom).toBe(createdVideoRoom);
    expect(pupil.videoRoom).toMatch(new RegExp(`^laborant-${code.toLowerCase()}-[0-9a-f]{24}$`));

    const snap = await classResponse(
      db,
      post('/api/sync', { token: pupil.token, snapshot: { summary: { lab: 'X-4', stage: 'work', fault: 'Короткое замыкание' }, bench: null } }),
    );
    expect(await snap.json()).toEqual({ hints: [] });

    const listed = await classResponse(db, post('/api/teacher', { action: 'list', code, teacherToken }));
    const roster = await listed.json();
    expect(roster.students).toEqual([
      expect.objectContaining({ id: pupil.studentId, name: 'Аня', summary: expect.objectContaining({ fault: 'Короткое замыкание' }) }),
    ]);
    expect(roster.students[0].seenAgo).toBeLessThan(5);

    const hinted = await classResponse(db, post('/api/teacher', { action: 'hint', code, teacherToken, studentId: pupil.studentId, text: 'Разомкни источник' }));
    expect(hinted.status).toBe(200);

    const delivered = await classResponse(db, post('/api/sync', { token: pupil.token, snapshot: null }));
    const hints = (await delivered.json()).hints;
    expect(hints).toHaveLength(1);
    expect(hints[0].text).toBe('Разомкни источник');

    const empty = await classResponse(db, post('/api/sync', { token: pupil.token, snapshot: null }));
    expect(await empty.json()).toEqual({ hints: [] });

    const again = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Аня', consent: true }, seat.split(';')[0]));
    const back = await again.json();
    expect(back.studentId).toBe(pupil.studentId);
    const after = await classResponse(db, post('/api/sync', { token: back.token, snapshot: null }));
    expect(await after.json()).toEqual({ hints: [] });
  });

  it('чужой запрос и чужой токен не проходят', async () => {
    const db = memory();
    const outside = new Request('https://site.test/api/class', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create' }),
    });
    expect((await classResponse(db, outside)).status).toBe(403);

    const created = await classResponse(db, post('/api/class', { action: 'create' }));
    const { code } = await created.json();
    const missing = await classResponse(db, post('/api/class', { action: 'join', code: 'NOPE00', name: 'Аня', consent: true }));
    expect(missing.status).toBe(404);
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
  });

  it('экспортирует и удаляет данные ученика, удаляет класс', async () => {
    const db = memory();
    const created = await classResponse(db, post('/api/class', { action: 'create' }));
    const { code, teacherToken } = await created.json();

    const noConsent = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Аня' }));
    expect(noConsent.status).toBe(400);

    const joined = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Аня', consent: true }));
    const pupil = await joined.json();
    await classResponse(db, post('/api/sync', { token: pupil.token, snapshot: { summary: { stage: 'work' }, bench: null } }));
    await classResponse(db, post('/api/teacher', { action: 'hint', code, teacherToken, studentId: pupil.studentId, text: 'Подсказка' }));

    const exported = await classResponse(db, post('/api/class', { action: 'export', token: pupil.token }));
    expect(exported.status).toBe(200);
    const data = await exported.json();
    expect(data.student.name).toBe('Аня');
    expect(data.student.hints).toHaveLength(1);
    expect(data.student.work.summary.stage).toBe('work');

    const forgotten = await classResponse(db, post('/api/class', { action: 'forget', token: pupil.token }));
    expect(await forgotten.json()).toEqual({ deleted: 1 });
    expect(forgotten.headers.get('set-cookie')).toContain('Max-Age=0');
    const after = await classResponse(db, post('/api/teacher', { action: 'list', code, teacherToken }));
    expect((await after.json()).students).toEqual([]);

    const boris = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Борис', consent: true }));
    expect(boris.status).toBe(200);
    const removed = await classResponse(db, post('/api/teacher', { action: 'delete', code, teacherToken }));
    expect(await removed.json()).toEqual({ deleted: true });
    const gone = await classResponse(db, post('/api/teacher', { action: 'list', code, teacherToken }));
    expect(gone.status).toBe(401);
  });

  it('проводит видеосигнал между учеником и наставником и убирает его при выходе', async () => {
    const db = memory();
    const created = await classResponse(db, post('/api/class', { action: 'create' }));
    const { code, teacherToken } = await created.json();
    const joined = await classResponse(db, post('/api/class', { action: 'join', code, name: 'Аня', consent: true }));
    const pupil = await joined.json();

    const tJoin = await classResponse(db, post('/api/video', { action: 'join', code, teacherToken }));
    expect(tJoin.status).toBe(200);
    const teacher = await tJoin.json();
    expect(teacher.role).toBe('teacher');
    expect(teacher.room).toMatch(new RegExp(`^laborant-${code.toLowerCase()}-[0-9a-f]{24}$`));
    expect(teacher.room).not.toBe(`laborant-${code}`);

    const tRoom = await classResponse(db, post('/api/video', { action: 'room', code, teacherToken }));
    expect(await tRoom.json()).toEqual({ room: teacher.room });
    const sRoom = await classResponse(db, post('/api/video', { action: 'room', token: pupil.token }));
    expect(await sRoom.json()).toEqual({ room: teacher.room });

    const other = await classResponse(db, post('/api/class', { action: 'create' }));
    const otherClass = await other.json();
    const otherRoom = await classResponse(db, post('/api/video', { action: 'room', code: otherClass.code, teacherToken: otherClass.teacherToken }));
    expect((await otherRoom.json()).room).not.toBe(teacher.room);
    const stranger = await classResponse(db, post('/api/video', { action: 'room', token: 'wrong-token' }));
    expect(stranger.status).toBe(401);

    const sJoin = await classResponse(db, post('/api/video', { action: 'join', token: pupil.token }));
    expect(sJoin.status).toBe(200);
    const student = await sJoin.json();
    expect(student.peerId).toBe(`s-${pupil.studentId}`);
    expect(student.room).toBe(teacher.room);
    expect(student.peers).toEqual([{ peerId: teacher.peerId, name: 'Наставник', role: 'teacher' }]);

    const sig = await classResponse(
      db,
      post('/api/video', {
        action: 'signal',
        token: pupil.token,
        peerId: student.peerId,
        to: teacher.peerId,
        kind: 'offer',
        payload: { type: 'offer', sdp: 'v=0' },
      }),
    );
    expect(sig.status).toBe(200);

    const polled = await classResponse(db, post('/api/video', { action: 'poll', code, teacherToken, peerId: teacher.peerId }));
    const got = await polled.json();
    expect(got.signals).toHaveLength(1);
    expect(got.signals[0].from).toBe(student.peerId);
    expect(JSON.parse(got.signals[0].payload).sdp).toBe('v=0');
    const again = await classResponse(db, post('/api/video', { action: 'poll', code, teacherToken, peerId: teacher.peerId }));
    expect((await again.json()).signals).toEqual([]);

    const left = await classResponse(db, post('/api/video', { action: 'leave', token: pupil.token, peerId: student.peerId }));
    expect(await left.json()).toEqual({ ok: true });
    const after = await classResponse(db, post('/api/video', { action: 'poll', code, teacherToken, peerId: teacher.peerId }));
    expect((await after.json()).peers).toEqual([]);
  });

  it('воркер без базы честно отвечает 503, с базой создаёт класс', async () => {
    const offline = await worker.fetch(post('/api/class', { action: 'create' }), {}, {});
    expect(offline.status).toBe(503);
    expect(await offline.json()).toEqual({ error: 'классный режим не подключён: у этого адреса нет базы D1' });

    const database = new DatabaseSync(':memory:');
    const live = await worker.fetch(post('/api/sync', { token: 'nope' }), { DB: d1Shim(database) }, {});
    expect(live.status).toBe(401);

    const created = await worker.fetch(post('/api/class', { action: 'create' }), { DB: d1Shim(database) }, {});
    expect(created.status).toBe(200);
    expect((await created.json()).code).toMatch(/^[A-Z2-9]{6}$/);
  });

  it('фраза Gemini произносит уже названную ничью и не получает чисел страницы', async () => {
    const off = await worker.fetch(new Request('https://site.test/api/explain'), {});
    expect(await off.json()).toEqual({ available: false });

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Ничья: источник и нагрузка. Разомкни ключ.' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const spoken = await worker.fetch(
      post('/api/explain', {
        tie: true,
        named: ['Вольтметр на клеммах источника', 'Вольтметр на нагрузке'],
        step: 'Разомкни ключ.',
        lines: [],
      }),
      { MENTOR_API_KEY: 'test-key' },
    );
    expect(spoken.status).toBe(200);
    expect(await spoken.json()).toEqual({ text: 'Ничья: источник и нагрузка. Разомкни ключ.' });
    const body = String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body);
    expect(body).toContain('Не выбирай другую ситуацию');
    expect(body).toContain('Ничья: да');
    expect(body).not.toContain('4,5');
    vi.unstubAllGlobals();
  });
});
