# Редизайн «Чертёж» (Grok, 15.12.2026)

- `plan.md` — план редизайна: что выглядит шаблонно, направление, P0/P1, правила. Папки `before/`, `after/`, `refs/` из плана — это изображения в `img/` (сжатые jpg).
- `research.md` — 50 сайтов и что у них украсть.
- Тема лежит в `src/theme-lab.css`, подключена последней в `src/main.tsx`. Шрифты Onest и JetBrains Mono лежат в `src/fonts/` (только cyrillic+latin, веса из темы), npm-зависимости не добавлялись.
- Откат темы: убрать строку `import './theme-lab.css';` из `src/main.tsx`.

## Картинки (`img/`)
| файл | что |
|---|---|
| before-home / after-home | главная, 1920×1200 |
| before-work / after-work | стол с цепью и персонажем, 1920×1200 |
| before-lesson / after-lesson | плеер урока |
| before-mobile-home / after-mobile-home | главная на 390×844 |
| before-mobile-work / after-mobile-work | стол на 390×844 |
| after-character-chat | чат персонажа на новой теме |
| ref-everycircuit, ref-brilliant, ref-linear, ref-mathigon | референсы |

«После» на скринах — первая версия темы: отсюда начинается этап 1 (сделать то же для всех работ и экранов).
