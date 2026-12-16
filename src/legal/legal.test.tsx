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
    expect(privacy).toContain('https://jarvisai.to/v1');
    expect(privacy).toContain(JITSI_DOMAIN);
    expect(privacy).toContain('laborant_seat');
  });

  it('запросы без фото идут в Cerebras (США): без хранения и без обучения', () => {
    expect(privacy).toContain('ИИ-наставник, запросы без фото — Cerebras');
    expect(privacy).toContain('Cerebras Systems Inc., США');
    expect(privacy).toContain('https://api.cerebras.ai/v1');
    expect(privacy).toContain('не хранит запросы и ответы модели');
    expect(privacy).toContain('не используются для обучения моделей');
    // доклад и подсказка без фото тоже идут в Cerebras, как в коде (hasImage в mentor-edge)
    expect(privacy).toContain('если ни у кого в классе нет фото тетради');
    expect(privacy).toContain('если у этого ученика нет фото тетради');
    expect(privacy).toContain('США, где находится Cerebras');
    expect(terms).toContain('Cerebras (США)');
  });

  it('поставщик ИИ для фото назван честно: посредник jarvisai.to в Китае, обучение и продажа данных', () => {
    expect(privacy).not.toMatch(/Gemini|generativelanguage|ИИ Google/);
    expect(privacy).toContain('ИИ-наставник, запросы с фото — сервис-посредник jarvisai.to');
    expect(privacy).toContain('Сюда уходят только запросы с фото');
    expect(privacy).toContain('если хотя бы у одного ученика есть фото тетради');
    // jarvisai больше не получает все вопросы ученика
    expect(privacy).not.toContain('вопросы и фото уходят через сторонний сервис-посредник');
    expect(terms).not.toContain('вопросы и фото уходят стороннему сервису-посреднику');
    expect(privacy).toContain('Китае (КНР)');
    expect(privacy).toContain('вышестоящим поставщикам моделей ИИ');
    expect(privacy).toContain('для обучения моделей');
    expect(privacy).toContain('продавать, лицензировать и сублицензировать');
    expect(privacy).toContain('посредник может их сохранить');
    expect(privacy).toContain('только с согласия субъекта данных');
    expect(privacy).toContain('не отправляй фото с лицами и документами');
    expect(privacy).toContain('без ключа ИИ-функции выключены и ничего не отправляется');
    // STUN-серверы Google для запасного звонка — отдельная история, они остаются
    expect(privacy).toContain('stun.l.google.com');
    expect(terms).not.toMatch(/Gemini|ИИ Google/);
    expect(terms).toContain('jarvisai.to');
  });

  it('согласие при входе в класс называет обоих посредников ИИ', () => {
    const panel = readFileSync(new URL('../class/ClassPanel.tsx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(panel).toContain('запросы без фото через Cerebras в США');
    expect(panel).toContain('запросы с фото через посредника jarvisai.to в Китае');
    expect(panel).toContain('Мне есть 16 лет, или мой родитель (законный представитель) разрешил');
    expect(panel).not.toMatch(/Gemini|ИИ Google|ИИ через посредника jarvisai/);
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
