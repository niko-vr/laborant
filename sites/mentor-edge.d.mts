export class MentorError extends Error {
  status: number;
  constructor(status: number, message: string);
}

export const MAX_IMAGE: number;
export const GEMINI: { base: string; model: string };

export type Spec = {
  title: string;
  trial?: string;
  columns: { key: string; label: string; unit: string }[];
  result?: { key: string; label: string; unit: string };
};
export type Recognized = { readable: boolean; rows: { trial?: string; values: Record<string, number> }[]; result?: number };
export type Brief = { lead: string; look: { name: string; why: string }[]; rest: string };
export type PagePhoto = { name: string; image: string };
export type StudentAsk = { place: 'lesson' | 'bench'; title: string; step: string; readings: string; question: string };
export type VerdictFact = { tie: boolean; named: string[]; step: string | null; lines: string[] };

export function config(): { base: string; model: string; key: string; wire: 'chat' | 'responses' } | null;
export function cleanSpec(raw: unknown): Spec;
export function prompt(spec: Spec): string;
export function parseAnswer(text: string, spec: Spec): Recognized;
export function parseBrief(text: string, names: string[]): Brief;
export function cleanPage(image: unknown): string;
export function briefPrompt(lines: string[], photos: PagePhoto[]): string;
export function askBrief(lines: string[], names: string[], photos?: PagePhoto[]): Promise<Brief>;
export function cleanAsk(raw: unknown): StudentAsk;
export function studentPrompt(ask: StudentAsk): string;
export function explainPrompt(fact: VerdictFact): string;
export function cleanVerdict(raw: unknown): VerdictFact;
export function explainVerdict(fact: VerdictFact): Promise<string>;
export function askStudent(ask: StudentAsk): Promise<string>;
export function askHint(line: string, photo?: string): Promise<string>;
export function recognize(image: unknown, spec: Spec): Promise<Recognized>;
