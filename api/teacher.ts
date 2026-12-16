import { classReport, deleteClassData, hintDraft, listStudents, sendHint, studentBench } from '../server/classroom.js';
import { body, handle, HttpError, json, sameSite } from '../server/http.js';

/** Наставник: список учеников со сводкой, стол одного ученика, подсказка. */
export const POST = handle(async (request) => {
  sameSite(request);
  const b = await body<{ action?: string; code?: unknown; teacherToken?: unknown; studentId?: unknown; text?: unknown }>(request, 4_000);
  if (b.action === 'list') return json(await listStudents(b.code, b.teacherToken));
  if (b.action === 'bench') return json(await studentBench(b.code, b.teacherToken, b.studentId));
  if (b.action === 'hint') return json(await sendHint(b.code, b.teacherToken, b.studentId, b.text));
  if (b.action === 'report') return json(await classReport(b.code, b.teacherToken));
  if (b.action === 'draft') return json(await hintDraft(b.code, b.teacherToken, b.studentId));
  if (b.action === 'delete') return json(await deleteClassData(b.code, b.teacherToken));
  throw new HttpError(400, 'неизвестное действие');
});
