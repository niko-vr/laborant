import { HttpError } from './http.js';
import { sweepQuotas, take } from './quota.js';
import { MentorError } from '../sites/mentor-edge.mjs';
import * as edge from '../sites/mentor-edge.mjs';

export type Spec = edge.Spec;
export type Recognized = edge.Recognized;
export type Brief = edge.Brief;
export type PagePhoto = edge.PagePhoto;
export type StudentAsk = edge.StudentAsk;
export type VerdictFact = edge.VerdictFact;
export type VideoNumber = edge.VideoNumber;
export type VideoVector = edge.VideoVector;
export type VideoStep = edge.VideoStep;
export type VideoScene = edge.VideoScene;

export const MAX_IMAGE = edge.MAX_IMAGE;
export const GEMINI = edge.GEMINI;

function lift(error: unknown): never {
  if (error instanceof MentorError) throw new HttpError(error.status, error.message);
  throw error;
}

function call<A extends unknown[], R>(fn: (...args: A) => R) {
  return (...args: A): R => {
    try {
      const out = fn(...args);
      if (out instanceof Promise) return out.catch(lift) as R;
      return out;
    } catch (error) {
      lift(error);
    }
  };
}

/** Ключ — из секрета MENTOR_API_KEY; без адреса и модели идём в Gemini через его OpenAI-совместимый API. */
export const config = call(edge.config);
export const cleanSpec = call(edge.cleanSpec);
export const prompt = call(edge.prompt);
export const parseAnswer = call(edge.parseAnswer);
export const parseBrief = call(edge.parseBrief);
export const cleanPage = call(edge.cleanPage);
export const briefPrompt = call(edge.briefPrompt);
export const askBrief = call(edge.askBrief);
export const cleanAsk = call(edge.cleanAsk);
export const studentPrompt = call(edge.studentPrompt);
export const explainPrompt = call(edge.explainPrompt);
export const cleanVerdict = call(edge.cleanVerdict);
export const explainVerdict = call(edge.explainVerdict);
export const parseVideoScene = call(edge.parseVideoScene);
export const videoPrompt = call(edge.videoPrompt);
export const askVideoScene = call(edge.askVideoScene);
export const askStudent = call(edge.askStudent);
export const askHint = call(edge.askHint);
export const recognize = call(edge.recognize);

export const AI_LIMITS = { perMinute: 5, perDay: 30, appPer10Min: 60, appPerDay: 300 };

/** Лимиты распознаваний на вошедшего пользователя и на всё приложение. */
export async function rateLimit(who: string) {
  await sweepQuotas();
  const busy = 'слишком много проверок подряд, подожди минуту';
  const today = 'на сегодня проверки по фото закончились, попробуй завтра';
  await take(`ai:min:${who}`, 60, AI_LIMITS.perMinute, busy);
  await take(`ai:day:${who}`, 86_400, AI_LIMITS.perDay, today);
  await take('ai:app:10min', 600, AI_LIMITS.appPer10Min, busy);
  await take('ai:app:day', 86_400, AI_LIMITS.appPerDay, today);
}

/** Вопросы ученика с экрана: отдельно от проверки фото, с общим потолком приложения. */
export async function askLimit(who: string) {
  await sweepQuotas();
  const busy = 'слишком много вопросов подряд, подожди минуту';
  const today = 'на сегодня вопросы наставнику закончились, попробуй завтра';
  await take(`ask:min:${who}`, 60, 6, busy);
  await take(`ask:day:${who}`, 86_400, 40, today);
  await take('ai:app:10min', 600, AI_LIMITS.appPer10Min, busy);
  await take('ai:app:day', 86_400, AI_LIMITS.appPerDay, today);
}
