import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { JITSI_DOMAIN } from '../class/VideoCall';
import { ASK_MAX, ASKS_KEPT } from '../mentor/asks';
import { Legal } from './Legal';
import { privateWordHashesIn } from './personal-word-hashes';

const text = (kind: 'privacy' | 'terms') =>
  renderToStaticMarkup(<Legal kind={kind} />)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ');

describe('правовые страницы', () => {
  const privacy = text('privacy');
  const terms = text('terms');

  it('у обеих есть дата редакции', () => {
    expect(privacy).toContain('Редакция от 16.12.2026');
    expect(terms).toContain('Редакция от 16.12.2026');
  });

  it('политика ссылается на белорусский закон и правила для несовершеннолетних', () => {
    expect(privacy).toContain('№ 99-З');
    expect(privacy).toContain('младше 16 лет');
    expect(privacy).toContain('законный представитель');
    expect(terms).toContain('младше 16 лет');
    expect(privacy).not.toMatch(/Роскомнадзор|GDPR/);
  });

  it('политика описывает то, что делает код: срок, кнопки, ИИ, видео, cookie', () => {
    expect(privacy).toContain('48 часов после создания класса');
    expect(privacy).toContain('Удалить мои данные');
    expect(privacy).toContain('Скачать мои данные');
    expect(privacy).toContain('Удалить класс');
    expect(privacy).toContain('generativelanguage.googleapis.com');
    expect(privacy).toContain(JITSI_DOMAIN);
    expect(privacy).toContain('laborant_seat');
  });

  it('поставщик ИИ назван честно: Google Gemini (США), бесплатный тариф, улучшение моделей', () => {
    expect(privacy).toContain('ИИ-наставник — Google Gemini');
    expect(privacy).toContain('Google LLC, США');
    expect(privacy).toContain('бесплатным тарифом Gemini API');
    expect(privacy).toContain('улучшать и разрабатывать свои продукты, сервисы и технологии машинного обучения');
    expect(privacy).toContain('люди-проверяющие могут читать');
    expect(privacy).toContain('до 8 фото тетрадей');
    expect(privacy).toContain('США, где находится Google LLC');
    expect(privacy).toContain('только с согласия субъекта данных');
    expect(privacy).toContain('не отправляй фото с лицами и документами');
    expect(privacy).toContain('без ключа ИИ-функции выключены и ничего не отправляется');
    const html = renderToStaticMarkup(<Legal kind="privacy" />);
    expect(html).toContain('https://ai.google.dev/gemini-api/terms');
    expect(html).toContain('https://policies.google.com/privacy');
    // STUN-серверы Google для запасного звонка — отдельная история, они остаются
    expect(privacy).toContain('stun.l.google.com');
    expect(terms).toContain('Google Gemini (Google LLC, США)');
    expect(terms).toContain('бесплатном тарифе');
    // прежние посредники в действующей схеме не упоминаются
    for (const page of [privacy, terms]) expect(page).not.toMatch(/Cerebras|jarvisai|nousai|贾维斯/i);
  });

  it('согласие при входе в класс называет поставщика ИИ: Google в США', () => {
    const panel = readFileSync(new URL('../class/ClassPanel.tsx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(panel).toContain('ИИ-наставник Google Gemini в США');
    expect(panel).toContain('Мне есть 16 лет, или мой родитель (законный представитель) разрешил');
    expect(panel).not.toMatch(/Cerebras|jarvisai|nousai/i);
  });

  it('сводка вопросов для учителя названа с теми же числами, что в коде', () => {
    expect(ASKS_KEPT).toBe(3);
    expect(ASK_MAX).toBe(120);
    expect(privacy).toContain('три последних вопроса');
    expect(privacy).toContain(`не длиннее ${ASK_MAX} знаков`);
  });

  it('условия: учебный проект, без гарантий, ответы могут быть неверными', () => {
    expect(terms).toContain('учебный некоммерческий проект');
    expect(terms).toContain('как есть');
    expect(terms).toContain('могут быть неточными или ошибочными');
  });

  it('оператор назван нейтрально, личных данных автора нет', () => {
    for (const page of [privacy, terms]) {
      expect(page).toContain('Автор проекта «Лаборант»');
      expect(page).not.toContain('Каскад');
      expect(page).not.toMatch(/школа имени|niko-vr/i);
      expect(privateWordHashesIn(page)).toEqual([]);
    }
  });

  it('контакт пока заглушка и не выдаёт себя за настоящий адрес', () => {
    expect(privacy).toContain('niko@freebuff.com');
    expect(terms).toContain('niko@freebuff.com');
  });
});
