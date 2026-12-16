# Defence rehearsal — «Лаборант» (Л37)

- Date: 16.12.2026.
- Live site: https://laborant.freebuff.site/
- Browser: Chromium (Playwright, full browser), viewport 1920×1200.
- Branch: `freebuff/l37-rehearsal`, base `main` `0a2adc7`.
- Task due: 17.12.2026 12:00. Scenario/cheat-sheet/print pack say 17.12.2026 16:10 — confirm the real time.
- Source note: `docs/defence/script.md` is not in the repository (checked `main` `0a2adc7` and all branches). The rehearsal used `docs/defence/scenario.md`. No “gap map” section or file exists in the repo; `scenario.md` ends at the one-pager.

## Live build during the rehearsal

The live site was redeployed twice while the rehearsal was running:

1. Start: `assets/index-ChmXf01Z.js`, no service worker (`/sw.js` returned HTML).
2. Mid-run: `assets/index-Duw1Oqdo.js`, no service worker. The already-open old tab broke when opening «Проверить тетрадь»: lazy chunk `assets/Check-k4Hlo5L2.js` returned HTML (`text/html`), console error `Failed to load module script... MIME type "text/html"`, screen went blank. A fresh reload fixed it.
3. Final: `assets/index-l9cSzIyj.js` (main `0a2adc7`), real `/sw.js` (8471 bytes, `text/javascript`, `service-worker-allowed: /`), service worker active, caches `laborant-shell-v1`, `laborant-assets-v1`, `laborant-api-v1`.

All scenario checks below were repeated on the final build unless noted.

## Scenario steps

| Step | Verdict | Note |
| --- | --- | --- |
| 1. Home | PASS | Title «Лаборант», class X, works X № 1–4, scroll 1920×1200, no console errors. |
| 2. Work X № 4 intro | PASS | «Измерение ЭДС и внутреннего сопротивления источника тока», button «К столу». |
| 3. Place 5 parts | PASS | Source, key, ammeter, voltmeter, rheostat; tray shows «5 из 5 на столе». |
| 4. Six wires | PASS | All 6 pairs connected; hint «ЭДС записана. Замкни ключ — коснись его на столе.». |
| 5. Close key | PASS | Key closed; hint «Первая строка готова. Сдвинь ползунок реостата и повтори опыт — нужна ещё одна строка (1 из 2).». |
| 6. Move rheostat | PASS | Slider moved left; hint «Данных достаточно. Нажми «Проверить тетрадь» — сверю таблицу с приборами.», button «Проверить тетрадь»; mentor line about the correct circuit shown. |
| 7. Lesson and back | PASS | «Закон Ома для полной электрической цепи», subtitle «X · Постоянный электрический ток»; «Назад» returns to the same bench: 5 parts, 6 wires, same hint. |
| 8. Check notebook (sample) | PASS with script mismatch | «Проверить тетрадь» → «Посмотреть на примере» → 3 green rows: «ЭДС: 4,5 В — Совпадает с прибором.», «Опыт 1: I = 0,43 А, U = 4,3 В, r = 0,47 Ом — Отсчёты совпадают с приборами, расчёт верный.», «Опыт 2: I = 0,62 А, U = 4,2 В, r = 0,48 Ом — Отсчёты совпадают с приборами, расчёт верный.». Page SVG height 744 px = 62vh at 1200 (frame 788 px with label). Rows are below the fold: scroll needed (scrollTop 312). Click-to-zoom opens 900×1120 sheet (top 40, bottom 1160), Esc closes. «Завершить работу» works. **Scenario says row 2 shows the U/I error — after PR #15 the sample is all-green and «Сеть по честной странице» is hidden.** |
| 9. Reopen finished work | PASS with wording mismatch | Home shows «1 из 36 выполнено» and a done check on X № 4. There is **no button «Открыть снова»**. Clicking the done row opens the intro; «К столу» returns 5 parts, 6 wires, key closed, hint ready. Scenario says «1 из 36 работ» and «Открыть снова» — update the talk. |
| 10. Class mode | PASS | Teacher created a class; student «Аня Тест» joined by code with consent; opened X № 4 → «К столу». Teacher card showed «X № 4 · ЭДС и r», stage «за столом», live bench. Chip «Проверь расчёт по своим же числам.» → «Отправить подсказку»; student got toast «Подсказка наставника» with the same text. Test class deleted afterwards. No console errors. |
| 11. One-pager | PASS | https://laborant.freebuff.site/docs/defence/one-pager returns 200, title «Лаборант — школьная лаборатория физики в браузере», headings «ЧТО ЭТО», «ДЛЯ КОГО И КАКУЮ ПРОБЛЕМУ РЕШАЕТ», «КАК ИДЁТ РАБОТА», «ЧТО ВИДИТ УЧЕНИК», «ЧТО ВИДИТ УЧИТЕЛЬ»; scroll 1920×1200. Live file hash matches `docs/defence/one-pager.html`. No gap map. |

Final clean run console: `console.error` 0, `pageerror` 0, `requestfailed` 0.

## Live mentor

- Panel: «Лаборант», role «подсказки, не ответы».
- Question asked through the app on the X № 4 bench: «Почему при разомкнутом ключе вольтметр показывает ЭДС источника, а при замкнутом — напряжение меньше?»
- Time from «Спросить» to answer: **53.110 s (53.1 s)**.
- Answer received: «При разомкнутом ключе ток почти не идёт, поэтому внутри источника почти нет падения напряжения. Как думаешь, что происходит с напряжением на внутреннем сопротивлении, когда ключ замыкают и появляется ток?»
- Verdict: PASS — a real answer arrived, in Russian, as a guiding question without a ready number. **RISK: 53.1 s is over 30 s and close to the 60 s server timeout.**

## Notebook scan and check flow (PR #15)

| Check | Verdict | Note |
| --- | --- | --- |
| Photo upload and local OCR, gridded printed page | PASS (graceful failure) | Uploaded a printed X-4 table with grid lines. Local OCR took 2.375 s and showed «Цифры не разобрались. Нужна ровная таблица с печатными числами: почерк этот способ почти не читает.». No crash, no console errors. |
| Photo upload and local OCR, clean printed table | PASS | Clean printed rows `4,5 0,43 4,3 0,47` / `4,5 0,62 4,2 0,48`: OCR took 0.305 s (worker already loaded). «Твоя страница», both rows green with E/I/U/r, info «Цифры прочитаны в браузере, показания приборов — твои.». Photo frame 596 px (image 552 px = 46vh), zoom 900×540 fits, Esc closes. |
| Sample page and zoom | PASS | See step 8: page fits 62vh, click-to-zoom works, Esc closes. |
| Service OCR «Почерк через сервис» | NOT RUN | Button is present (`GET /api/check` → `{"available":true}`), but the service path was not exercised. |

## Fallbacks

| Fallback | Verdict | Note |
| --- | --- | --- |
| Mentor timeout | PASS (simulated) | Returned HTTP 502 `{"error":"модель не ответила вовремя"}` in the browser. Panel shows «модель не ответила вовремя» under the question; no crash. Input is cleared and there is no retry button — the user must type the question again. |
| Mentor network failure | PASS (simulated) | Fetch rejected: panel shows «Нет связи с наставником.». |
| Cold reload offline | PASS on final build | With CDP offline mode, `fetch('https://example.com/...')` failed (`Failed to fetch`), then reload rendered the cached home screen («Лаборант», class X list) with service worker controller active. Earlier builds without `/sw.js` would show a browser error; the final build has the offline shell. First-ever visit still needs network. |

## Print pack and video

| Asset | Verdict | Note |
| --- | --- | --- |
| Print pack | PASS | `docs/defence/print/laborant-defence-print-pack.pdf` exists (82,265 bytes, PDF 1.4, 6 pages) and opens in the Chromium PDF viewer (HTTP 200, `application/pdf`). `docs/defence/print/print-pack.html` also opens: title «Лаборант — печатный комплект к защите 17.12.2026». |
| Video | PASS with path mismatch | Video is **not** in `docs/defence/`; it is `docs/video/walkthrough.mp4` (12,626,782 bytes). It opens and plays in the browser: duration 166.6 s, 1920×1080, readyState 4, playback reached 1.2 s. Scenario mentions `backup.mp4` (3:46) — that file is not in the public repo. |

## Cheat sheet vs live site

`docs/defence/cheat-sheet.md` has stale lines that contradict the live site:

- Header `main bf5ef6f` and «56 файлов, 2005 тестов» — old snapshot; current `main` is `0a2adc7` (61 test files in the tree). Update the commit and test numbers.
- «Холодная перезагрузка без сети не откроется — офлайн-оболочки нет» and «Офлайн-старт: сервис-воркера нет» — wrong on live: `/sw.js` is live, service worker is active, offline cold reload renders the cached home screen.
- «Без `MENTOR_API_KEY` наставник выключен: `GET` → `available:false`, `POST` → 503» and «на проде секретов нет» — wrong on live: `GET /api/ask` and `GET /api/check` return `{"available":true}`; the live mentor answered a real question.
- «Класс на хостинге требует D1 (`env.DB`); без привязки маршруты класса → 503» — live class mode works (class created, student joined, hint delivered), so D1 is bound.
- Demo table says «вкладка «Работы»» — on desktop the visible sidebar button is «Лабораторные» (live headings: «Лабораторные», «Уроки по темам», «Мой класс»).
- «186 уроков» here vs «46 тем уроков» in `scenario.md` — the two docs disagree; the live UI does not show a total. Confirm the number before saying it aloud.

What matches live wording: «Проверить тетрадь», «Посмотреть на примере», «Завершить работу», «Урок по теме», «Проверь себя», «Мой класс», «Я наставник — создать класс», «Отправить подсказку», «Подсказка наставника», «Печатные цифры читаются в браузере», «Отсчёты совпадают с приборами, расчёт верный», «Оценки не ставятся» (no grade shown), class data 48 hours, and the mentor wording «готовое число не называет — только наводящие вопросы и подсказки».

## Risks

1. **Step 8 (deploy during defence):** a live redeploy during the rehearsal broke an already-open tab — the old lazy `Check` chunk returned HTML and the screen went blank. Reload before the demo and do not deploy during the defence.
2. **Step 8 (script text):** scenario says the sample page shows the U/I error in row 2; live PR #15 sample is all-green and «Сеть по честной странице» is hidden. Update the spoken text.
3. **Step 8 (scroll):** check rows are below the fold; scroll down before showing them.
4. **Step 9 (script text):** scenario says «1 из 36 работ» and button «Открыть снова»; live shows «1 из 36 выполнено» and a done row (click it → intro → «К столу»). Update the spoken text.
5. **Step 10 / step 5 (offline claims):** scenario and cheat sheet say there is no offline shell and cold reload fails; live has a service worker and offline cold reload works. Update both docs.
6. **Mentor (if shown live):** real answer took 53.1 s, over 30 s and close to the 60 s server timeout. Do not rely on a live mentor answer inside the 10-minute talk without a prepared fallback.
7. **Step 8 / notebook scan:** local OCR reads clean printed numbers (0.3 s) but failed gracefully on a gridded printed page; handwriting is not supported. For the live scan use a clean printed page or «Посмотреть на примере».
8. **Step 4 / assets:** video is in `docs/video/walkthrough.mp4`, not `docs/defence/`; `backup.mp4` is absent; `docs/defence/script.md` and the “gap map” are absent. Fix paths and script source before the defence.
9. **Prep / time:** task says due 17.12 12:00; scenario, cheat sheet and print pack say 16:10. Confirm the real slot.
10. **Cheat sheet:** several status lines are stale (main hash, tests, mentor off, offline absent, D1). Update before the defence.

## Verdict

**Not ready as-is.** The live app passes the full scenario on the final build with zero console errors, the mentor answers, the notebook scan works on clean printed numbers, class mode works, the one-pager works, and the print pack/video open. The defence is blocked by stale talk materials: `scenario.md` and `cheat-sheet.md` contradict the live site on steps 8, 9, 10 and the mentor/offline status; `script.md` and the gap map are missing; the video path is wrong; and the live mentor wait is 53.1 s. After those docs are updated, the app itself is ready.
