async function post<T>(path: string, data: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const out = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(out.error ?? `ошибка ${res.status}`), { status: res.status });
  return out;
}

export type Summary = {
  labId: string | null;
  lab: string | null;
  stage: 'home' | 'explain' | 'intro' | 'work' | 'check';
  /** Что подсказывает стол прямо сейчас (следующее действие). */
  coach: string | null;
  /** Ошибка на столе (короткое замыкание, прибор зашкалило…). */
  fault: string | null;
  trials: number;
  minRows: number;
  /** Итог сверки тетради, если ученик уже проверял. */
  check: { ok: number; bad: string[] } | null;
  done: number;
  /** Последние вопросы ИИ-наставнику (до 3), для сводки учителя. */
  asks?: string[];
};

export type Snapshot = { summary: Summary; bench: { labId: string; state: unknown; readings: unknown[] } | null };
export type Hint = { id: number; text: string; at: string };
export type StudentRow = { id: string; name: string; seenAgo: number; summary: Summary | null };
export type ClassBrief = { lead: string; look: { name: string; why: string }[]; rest: string; sent: boolean; readings: number; photos: number };
export type VideoPeer = { peerId: string; name: string; role: 'student' | 'teacher' };
export type StudentExport = {
  exportedAt: string;
  service: string;
  student: {
    id: string;
    name: string;
    classCode: string;
    joinedAt: string;
    lastSeenAt: string;
    work: Snapshot | null;
    notebookPhoto: string | null;
    hints: { text: string; createdAt: string; deliveredAt: string | null }[];
  };
};

export const api = {
  create: () => post<{ code: string; teacherToken: string }>('/api/class', { action: 'create' }),
  join: (code: string, name: string, consent: boolean) =>
    post<{ studentId: string; token: string; code: string; name: string }>('/api/class', { action: 'join', code, name, consent }),
  exportData: (token: string) => post<StudentExport>('/api/class', { action: 'export', token }),
  forget: (token?: string) => post<{ deleted: number }>('/api/class', { action: 'forget', token }),
  deleteClass: (code: string, teacherToken: string) => post<{ deleted: true }>('/api/teacher', { action: 'delete', code, teacherToken }),
  sync: (token: string, snapshot: Snapshot | null) => post<{ hints: Hint[] }>('/api/sync', { token, snapshot }),
  list: (code: string, teacherToken: string) => post<{ code: string; students: StudentRow[] }>('/api/teacher', { action: 'list', code, teacherToken }),
  bench: (code: string, teacherToken: string, studentId: string) =>
    post<{ name: string; snapshot: Snapshot | null }>('/api/teacher', { action: 'bench', code, teacherToken, studentId }),
  hint: (code: string, teacherToken: string, studentId: string, text: string) => post<{ ok: true }>('/api/teacher', { action: 'hint', code, teacherToken, studentId, text }),
  report: (code: string, teacherToken: string) => post<ClassBrief>('/api/teacher', { action: 'report', code, teacherToken }),
  draft: (code: string, teacherToken: string, studentId: string) => post<{ text: string }>('/api/teacher', { action: 'draft', code, teacherToken, studentId }),
  page: (token: string, image: string) => post<{ ok: true }>('/api/page', { token, image }),
};
