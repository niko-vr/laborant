import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITS, classReport, createClass, deleteClassData, exportStudent, forgetStudent, hintDraft, joinClass, listStudents, rosterLine, savePage, sendHint, studentBench, sync, videoRoom } from './classroom.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('classroom', () => {
  it('teacher creates a class, students join, sync and receive hints once', async () => {
    const { code, teacherToken } = await createClass('t1');
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const a = await joinClass('v1', code.toLowerCase(), '  Аня  ', true);
    const b = await joinClass('v2', code, 'Борис', true);
    expect(a.name).toBe('Аня');

    await sync(a.token, { summary: { labId: 'ix-4', stage: 'work', trials: 1 }, bench: { state: { loads: 1 } } });
    const list = await listStudents(code, teacherToken);
    expect(list.students.map((s) => s.name)).toEqual(['Аня', 'Борис']);
    expect(list.students[0].summary).toEqual({ labId: 'ix-4', stage: 'work', trials: 1 });
    expect(list.students[1].summary).toBeNull();

    const bench = await studentBench(code, teacherToken, a.studentId);
    expect(bench.snapshot).toMatchObject({ bench: { state: { loads: 1 } } });

    await sendHint(code, teacherToken, a.studentId, 'Удлинение — это разность отсчётов');
    expect((await sync(a.token, null)).hints.map((h) => h.text)).toEqual(['Удлинение — это разность отсчётов']);
    expect((await sync(a.token, null)).hints).toEqual([]);
    expect((await sync(b.token, null)).hints).toEqual([]);
  });

  it('rejects wrong tokens, foreign students, unknown codes and oversized input', async () => {
    const one = await createClass('t1');
    const two = await createClass('t1');
    const s = await joinClass('v1', two.code, 'Вера', true);
    await expect(listStudents(one.code, 'wrong-token')).rejects.toMatchObject({ status: 401 });
    await expect(listStudents(two.code, one.teacherToken)).rejects.toMatchObject({ status: 401 });
    await expect(studentBench(one.code, one.teacherToken, s.studentId)).rejects.toMatchObject({ status: 404 });
    await expect(sendHint(one.code, one.teacherToken, s.studentId, 'x')).rejects.toMatchObject({ status: 404 });
    await expect(joinClass('v1', 'ZZZZZZ', 'Гена', true)).rejects.toMatchObject({ status: 404 });
    await expect(joinClass('v1', two.code, 'x'.repeat(41), true)).rejects.toMatchObject({ status: 400 });
    await expect(joinClass('v1', two.code, 'Гена', false)).rejects.toMatchObject({ status: 400 });
    await expect(sync('nope', null)).rejects.toMatchObject({ status: 401 });
    await expect(sync(s.token, { big: 'x'.repeat(50_000) })).rejects.toMatchObject({ status: 413 });
  });

  it('same viewer and name get their seat back; seats and new classes are capped', async () => {
    const { code } = await createClass('t2');
    const first = await joinClass('v3', code, 'Дима', true);
    const again = await joinClass('v3', code, 'Дима', true);
    expect(again.studentId).toBe(first.studentId);
    await expect(sync(first.token, null)).rejects.toMatchObject({ status: 401 });
    await sync(again.token, null);

    const joins = Array.from({ length: LIMITS.studentsPerClass + 5 }, (_, i) => joinClass(`s${i}`, code, `Ученик ${i}`, true));
    const results = await Promise.allSettled(joins);
    const taken = results.filter((r) => r.status === 'fulfilled').length;
    expect(taken).toBe(LIMITS.studentsPerClass - 1);

    const made = await Promise.allSettled(Array.from({ length: LIMITS.classesPerViewerPerDay + 3 }, () => createClass('t3')));
    expect(made.filter((r) => r.status === 'fulfilled').length).toBe(LIMITS.classesPerViewerPerDay);
  });

  it('gives the teacher and every student the same secret video room, different per class', async () => {
    const one = await createClass('video-t1');
    const two = await createClass('video-t2');
    const anya = await joinClass('video-v1', one.code, 'Аня', true);
    const boris = await joinClass('video-v2', one.code, 'Борис', true);
    const forTeacher = await videoRoom(undefined, one.code, one.teacherToken);
    expect(forTeacher.room).toMatch(new RegExp(`^laborant-${one.code.toLowerCase()}-[0-9a-f]{24}$`));
    expect(forTeacher.room).not.toBe(`laborant-${one.code}`);
    expect((await videoRoom(anya.token, undefined, undefined)).room).toBe(forTeacher.room);
    expect((await videoRoom(boris.token, undefined, undefined)).room).toBe(forTeacher.room);
    const other = await videoRoom(undefined, two.code, two.teacherToken);
    expect(other.room).not.toBe(forTeacher.room);
    await expect(videoRoom('wrong-token', undefined, undefined)).rejects.toMatchObject({ status: 401 });
    await expect(videoRoom(undefined, one.code, 'wrong-teacher')).rejects.toMatchObject({ status: 401 });
  });

  it('reports an empty class without calling the model', async () => {
    const { code, teacherToken } = await createClass('t-brief-empty');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const brief = await classReport(code, teacherToken);
    expect(brief.sent).toBe(false);
    expect(brief.lead).toMatch(/пока никого/);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(classReport(code, 'wrong-token')).rejects.toMatchObject({ status: 401 });
  });

  it('asks the model about every student and drops a name that is not in the class', async () => {
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'm');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const { code, teacherToken } = await createClass('t-brief');
    const anya = await joinClass('brief-a', code, 'Аня', true);
    await joinClass('brief-b', code, 'Борис', true);
    await sync(anya.token, {
      summary: { lab: 'Закон Гука', stage: 'work', fault: 'короткое замыкание', trials: 1, minRows: 4, done: 0 },
      bench: { readings: [{ key: 'F', value: 1.25, trial: '1' }] },
    });
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    await savePage(anya.token, photo);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"lead":"Сначала Аня.","look":[{"name":"Аня","why":"Замыкание."},{"name":"Лишний","why":"нет"}],"rest":"Борис ещё не начал."}' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const brief = await classReport(code, teacherToken);
    expect(brief.sent).toBe(true);
    expect(brief.look.map((row) => row.name)).toEqual(['Аня']);
    expect(brief.rest).toMatch(/Борис/);
    const body = String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body);
    expect(body).toContain('Аня');
    expect(body).toContain('Борис');
    expect(body).toContain('короткое замыкание');
    expect(body).toContain('приборы: F 1=1.25');
    expect(body).toContain(photo);
    expect(body).toContain('image_url');
    expect(body).not.toContain('bench');
    expect(brief.readings).toBe(1);
    expect(brief.photos).toBe(1);
  });

  it('drafts a hint from the same readings and photo', async () => {
    vi.stubEnv('MENTOR_BASE_URL', 'https://llm.example/v1');
    vi.stubEnv('MENTOR_MODEL', 'm');
    vi.stubEnv('MENTOR_API_KEY', 'k');
    const { code, teacherToken } = await createClass('t-draft');
    const anya = await joinClass('draft-a', code, 'Аня', true);
    await sync(anya.token, { summary: { lab: 'Гук', stage: 'work', fault: 'замыкание' }, bench: { readings: [{ key: 'x', value: 2 }] } });
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Посмотри, сошлась ли сила с удлинением.' } }] })));
    vi.stubGlobal('fetch', fetchMock);
    const draft = await hintDraft(code, teacherToken, anya.studentId);
    expect(draft.text).toMatch(/удлинением/);
    const body = String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body);
    expect(body).toContain('x=2');
    await expect(savePage(anya.token, 'not-a-photo')).rejects.toMatchObject({ status: 400 });
  });

  it('exports, forgets and deletes class data on request', async () => {
    const { code, teacherToken } = await createClass('t-gdpr');
    const anya = await joinClass('gdpr-a', code, 'Аня', true);
    await sync(anya.token, { summary: { stage: 'work' }, bench: null });
    await sendHint(code, teacherToken, anya.studentId, 'Подсказка');
    const data = await exportStudent(anya.token);
    expect(data.student.name).toBe('Аня');
    expect(data.student.hints).toHaveLength(1);
    expect(data.student.work).toMatchObject({ summary: { stage: 'work' } });
    expect(await forgetStudent(anya.token)).toEqual({ deleted: 1 });
    expect((await listStudents(code, teacherToken)).students).toEqual([]);
    const boris = await joinClass('gdpr-b', code, 'Борис', true);
    await sendHint(code, teacherToken, boris.studentId, 'Ещё подсказка');
    expect(await deleteClassData(code, teacherToken)).toEqual({ deleted: true });
    await expect(listStudents(code, teacherToken)).rejects.toMatchObject({ status: 401 });
  });

  it('writes a roster line from the summary only', () => {
    expect(rosterLine('Аня', 2, { stage: 'work', lab: 'Гук', fault: 'замыкание', trials: 1, minRows: 3 }, [{ key: 'F', value: 0.5 }], true)).toMatch(
      /Аня \| в сети \| за столом \| Гук \| опытов 1 из 3 \| ошибка: замыкание \| приборы: F=0.5 \| фото тетради: есть/,
    );
    expect(rosterLine('Борис', 30, null)).toBe('Борис | не в сети | ещё не начал');
  });
});
