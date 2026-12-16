import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TREES = ['docs', 'check/l19/evidence'] as const;
const TEXT = /\.(?:md|txt|html|css|csv|json|svg|js|ts)$/i;
const ZIPDOC = /\.(?:docx|pptx)$/i;

const PERSONAL = new RegExp(
  [
    'Ступчик',
    'Юлиан',
    'Yulian',
    'Stupchik',
    'Андрейчук',
    'Ольга[ \\t]+Николаевна',
    'Середа',
    'Ирина[ \\t]+Александровна',
    'Сицко',
    'Владимир[ \\t]+Александрович',
    '[А-ЯЁ][а-яё]+[ \\t]+[А-ЯЁ][а-яё]+(?:вич|вна|чна|овна|евна|ична)\\b',
    'Национальный[ \\t]+детский[ \\t]+технопарк',
    'Технопарк',
    'технопарк',
    'Минск',
    'Гродн',
    'Дубн',
    'Мостов',
    'деревн[яи]',
    'агрогород',
    'школа[ \\t]+имени',
    'школа[ \\t]*№',
    'школы[ \\t]*№',
    'СШ[ \\t]*№',
    'гимназия[ \\t]*№',
    'лицей[ \\t]*№',
    'УО[ \\t]*«(?![ \\t]*\\[)',
    'Учреждение[ \\t]+образования[ \\t]*«(?![ \\t]*\\[)',
    '(?:учащийся|ученик|ученица)[ \\t]+(?:\\d{1,2}|[IVX]+)[ \\t]*(?:[А-ЯA-Z])?[ \\t]*класса',
    '(?:^|[ \\t])(?:ул\\.|улица|проспект|пр-т|переулок|пер\\.)[ \\t]+[А-ЯЁA-Z][а-яёa-z-]+',
    '(?:^|[ \\t])д\\.[ \\t]*\\d+',
    '\\+375',
    '\\b80[ \\t]*\\(?0?(?:29|33|44|25)\\)?[ \\t-]*\\d{3}[ \\t-]*\\d{2}[ \\t-]*\\d{2}',
    '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}',
  ].join('|'),
  'i',
);

const SECRETS = new RegExp(
  [
    'AIza[0-9A-Za-z_-]{20,}',
    'sk-[A-Za-z0-9]{20,}',
    'ghp_[A-Za-z0-9]{20,}',
    'github_pat_[A-Za-z0-9_]{20,}',
    'xox[baprs]-[A-Za-z0-9-]{10,}',
    'AKIA[0-9A-Z]{16}',
    '-----BEGIN [A-Z ]*PRIVATE KEY-----',
    '(?:api[_-]?key|token|secret|password)[ \\t]*[:=][ \\t]*[\'"]?[A-Za-z0-9._-]{12,}',
    'Bearer[ \\t]+[A-Za-z0-9._-]{15,}',
  ].join('|'),
  'i',
);

const PRIVATE_REPO =
  /(?:github\.com\/)?niko-vr\/(?!laborant(?:\.git)?(?:\b|[/?#]))[\w.-]+|github\.com\/[\w.-]+\/(?:kaskad|agent-hq)\b/i;

const filesOf = (rel: string): string[] => {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(full);
    }
  };
  walk(join(ROOT, rel));
  return out;
};

/** Текст всех XML/rels внутри .docx/.pptx: zip читается штатным zlib, без зависимостей. */
const zipText = (buf: Buffer): string => {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('ZIP: не найден конец центрального каталога');
  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) throw new Error('ZIP: битый центральный каталог');
    const method = buf.readUInt16LE(offset + 10);
    const size = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const local = buf.readUInt32LE(offset + 42);
    const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');
    offset += 46 + nameLen + extraLen + commentLen;
    if (!name.endsWith('.xml') && !name.endsWith('.rels')) continue;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('ZIP: битый локальный заголовок');
    const localNameLen = buf.readUInt16LE(local + 26);
    const localExtraLen = buf.readUInt16LE(local + 28);
    const start = local + 30 + localNameLen + localExtraLen;
    const packed = buf.subarray(start, start + size);
    let data: Buffer;
    if (method === 0) data = packed;
    else if (method === 8) data = inflateRawSync(packed);
    else throw new Error(`ZIP: метод сжатия ${method} не поддержан`);
    parts.push(`--- ${name}\n${data.toString('utf8')}`);
  }
  return parts.join('\n');
};

const contentOf = (file: string): string => {
  if (ZIPDOC.test(file)) return zipText(readFileSync(file));
  if (!TEXT.test(file)) return '';
  return readFileSync(file, 'utf8').replace(/data:[^'" )]+;base64,[A-Za-z0-9+/=]+/g, 'data:...');
};

const sources = TREES.flatMap((tree) =>
  filesOf(tree).map((file) => {
    const path = file.slice(ROOT.length).replace(/\\/g, '/');
    return { path, text: `${path}\n${contentOf(file)}` };
  }),
);

describe('публичные документы и доказательства', () => {
  it('проверяются обе папки: docs/ и check/l19/evidence/', () => {
    for (const tree of TREES) expect(filesOf(tree).length, tree).toBeGreaterThan(0);
  });

  it('в docs/ и check/l19/evidence/ нет ФИО, школы, класса, адреса, телефона и личной почты', () => {
    for (const { path, text } of sources) expect(text, path).not.toMatch(PERSONAL);
  });

  it('в docs/ и check/l19/evidence/ нет ключей и токенов', () => {
    for (const { path, text } of sources) expect(text, path).not.toMatch(SECRETS);
  });

  it('в docs/ и check/l19/evidence/ нет ссылок на приватные репозитории', () => {
    for (const { path, text } of sources) expect(text, path).not.toMatch(PRIVATE_REPO);
  });
});
