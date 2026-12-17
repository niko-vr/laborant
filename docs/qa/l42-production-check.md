# Л42: проверка Л41 на production — 2026-12-17

Code commit: `9210971c1627148c8b0244d3cddffd2083f0d846` (merge PR #24, `freebuff/l41-laptop-bugs`).
Site: `https://laborant.freebuff.site`, Freebuff Sites project «Лаборант — main 864a75f preview» (`adaf9218-9be6-456b-942b-73d45d05c1de`), environment `production` (`e5130b16-c371-4b47-8ee8-920b1581eb6f`).
Deploy: operation `9f89d977-c107-41c1-9796-2753c5eb7d09`, idempotency key `main-9210971-prod-20261217-0113`, completed `2026-12-17T01:11:28.371Z`, state `succeeded`, published `true`.
Previous live deploy was from chat «Л33: пакет A4 и видео в laborant»; it was replaced with merged main `9210971` (that build's commits are included in `9210971`).

## Доказательство, что live отдаёт сборку из `9210971`

- `git -C laborant-main rev-parse HEAD` = `9210971c1627148c8b0244d3cddffd2083f0d846`; рабочее дерево чистое (только `node_modules` в untracked).
- `npm run build` на этом checkout дал `dist/index.html` со скриптом `/assets/index-DTvGM5vf.js` и стилями `/assets/index-CVPlZ4TF.css`.
- Live HTML `https://laborant.freebuff.site/` отдаёт те же файлы:
  - `/assets/index-DTvGM5vf.js` — SHA-256 `d3b5b117b470e91ee04ca8ebce5ddb5bc632bad21133530dd6d29085db538a39` (совпадает с локальным `dist/`);
  - `/assets/index-CVPlZ4TF.css` — SHA-256 `def0bf0d5d4b27cb25d13ab73f510777789c6bf8fb0b5df47a611bb892d55869` (совпадает с локальным `dist/`, есть правила `l41-fix.css`: `grid-template-rows:minmax(0,1fr) auto;overflow-x:hidden;overflow-y:auto`);
  - `/assets/ExplainVideo-p9HZQwEq.js` — SHA-256 `28bdaea0b3837d72f50d1f8301cdda1033fdc4b92f660948a502bda9a4a823a8` (совпадает с локальным `dist/`).
- В браузере live-страница загрузила `script[src="/assets/index-DTvGM5vf.js"]` и `link[href="/assets/index-CVPlZ4TF.css"]`.
- Дополнительно: `GET /api/check` → `{"available":true}`, `/privacy` и `/terms` → HTTP 200.

## Полный набор тестов на merged main

- Первый прогон: 1 падение по таймауту 5000 мс в `server/mentor.test.ts` («per-user limit holds under parallel requests and does not touch other users»), 2081 прошёл.
- Повторный полный прогон: **69 файлов, 2082 теста — все прошли** (`Test Files 69 passed (69)`, `Tests 2082 passed (2082)`, 26.75 с).
- Сборка `npm run build` (tsc + vite + migrate) прошла.

## Проверка 1. Live-бандл из `9210971`

OK. Live HTML грузит `/assets/index-DTvGM5vf.js`; SHA-256 совпадает со сборкой чистого checkout `9210971` (см. выше).

## Проверка 2. Стол X №4 «ЭДС и r», 1024×600, live

URL: `https://laborant.freebuff.site/?lab=x-4`. Viewport 1024×600 (Chromium, `innerWidth×innerHeight = 1024×600`).

1. **Мышь**: перетащил «Ключ» из комплекта (центр `751.6, 544`) на стол (точка `445, 406`).
   - Во время перетаскивания призрак `.drag-ghost` — ребёнок `BODY`, центр `(445, 406)` совпадает с курсором.
   - После отпускания: `data-part="key"`, `transform="translate(181 179.703125)"`, прямоугольник `x 391..499, y 355..438` внутри стола (`264..626, 226.6..586`), призрака нет, комплект «1 из 5 на столе», плитка `key` помечена `used`. Через 600 мс деталь на месте.
   - Скриншот: [l41-live-01-mouse-drag-placed.webp](screens/l41-live-01-mouse-drag-placed.webp).
2. **Касание (touch emulation)**: CDP `Emulation.setTouchEmulationEnabled` + `Input.dispatchTouchEvent`; перетащил «Амперметр» из комплекта (центр `820, 544`) на стол (`416, 324`).
   - События: `pointerdown` с `pointerType: "touch"` в `(820, 544)`, `pointerup` с `pointerType: "touch"` в `(416, 324)`.
   - Во время перетаскивания призрак `.drag-ghost` — ребёнок `BODY`, центр `(416, 324)` совпадает с пальцем.
   - После отпускания: `data-part="ammeter"`, `transform="translate(152.04000854492188 97.0396728515625)"`, прямоугольник `x 358..474, y 261.6..385.6` внутри стола, призрака нет, комплект «2 из 5 на столе», `key` и `ammeter` помечены `used`. Через 700 мс деталь на месте.
   - Скриншот: [l41-live-02-touch-drag-placed.webp](screens/l41-live-02-touch-drag-placed.webp).
3. **Возврат в комплект**: перетащил уже стоящий на столе «Ключ» мышью на комплект (центр `820, 544`).
   - Над комплектом: `.tray` получил класс `tray drop`, деталь `opacity="0.45"`.
   - После отпускания: `data-part` остался только `ammeter`; «Ключ» снова без `used` в комплекте, «1 из 5 на столе», призрака нет. Скриншот: [l41-live-03-drop-over-kit-returned.webp](screens/l41-live-03-drop-over-kit-returned.webp).

## Проверка 3. Стол виден целиком на 1024×600, live

OK, обрезки нет:
- viewport `1024×600`, документ `scrollWidth×scrollHeight = 1024×600`;
- стол `.table-wrap`: `x=264, y=226.6, w=362, h=359.4`, **bottom = 586** (≤ 600);
- комплект `.dock`/`.tray`: `x=640, y=467, w=360, h=119`, **bottom = 586** (≤ 600), низ плиток `.tray-item` = **586**;
- `.work-body`: `y=226.6, h=373.4`, bottom = 600;
- «Ход работы» `.work-task`: `scrollHeight 285 > clientHeight 224`, `overflow-y: auto` — прокручивается внутри, не режет низ.

## Проверка 4. Видео-объяснение «Почему вольтметр подключают параллельно?»

Через live-UI стола X №4: открыл чат «Лаборант», задал вопрос «Почему вольтметр подключают параллельно?», нажал «Видео-объяснение» 3 раза подряд. Все 3 ответа `POST /api/explain-video` — HTTP 200, клиентский фильтр принял сцену, плеер отрисован (`.mv-panel`, 2 шага, заголовок «Почему вольтметр подключают параллельно»).

| Попытка | HTTP | Время | Результат в UI |
| --- | --- | --- | --- |
| 1 | 200 | 2154 мс | плеер отрисован, 2 шага, «1 / 2», формулы `U = I * R`, `I = U / R` |
| 2 | 200 | 2307 мс | плеер отрисован, 2 шага, «1 / 2» |
| 3 | 200 | 5537 мс | плеер отрисован, 2 шага, «1 / 2» |

Итог: **3 из 3**.

Проверка фильтров на live (отдельные запросы, не входят в 3 попытки):
- **Сервер принимает `>` в formula**: live `POST /api/explain-video` с вопросом, где в `formula` просят `R вольтметра >> R`, → HTTP 200, `formula: "R_в >> R"` (1.99 с).
- **Сервер по-прежнему режет `>` в text**: live `POST /api/explain-video` с просьбой написать `R вольтметра >> R` в `text` первого шага → HTTP 502, `{"error":"модель написала неверное видео: недопустимый текст в текст шага 1"}` (0.99 с).
- **Клиентский фильтр live-бандла**: в live-странице подменил ответ `/api/explain-video` на сцену с `formula: "R вольтметра >> R"` → плеер отрисован, формула на экране; та же строка в `text` → отклонена: «Наставник прислал непонятное видео. Можно посмотреть сохранённый пример.».

Скриншоты в `docs/qa/screens/` — уменьшенные копии 512×300 (WebP, качество 5) снимков live-страницы 1024×600.

## Откат

Не требовался: все проверки на production прошли, ухудшения нет.
