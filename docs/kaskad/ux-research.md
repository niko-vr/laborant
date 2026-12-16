# UX-исследование для «Лаборанта»

Дата: 15 декабря 2026. Задача — сделать первый экран понятным без объяснений, вести ученика подсказкой «что дальше», дать крупные элементы для телефона и мультиборда и не терять ИИ-наставника.

## Короткие выводы и источники

### 1. Первый экран: сразу понятно, что это и с чего начать

- **Algodoo** на первом запуске показывает приветствие со ссылками на настройку и встроенные уроки; обучение разбито на короткие сессии. Вывод: на главной нужны название, одна фраза «что это» и очевидная кнопка «Начать». [algodoo.com/learn-it](https://www.algodoo.com/learn-it)
- **PhET** строит обучение через сам интерфейс: меньше лишних настроек, прямые манипуляции, понятные подписи. Вывод: не прятать главное действие за длинным описанием; объяснять в 3 шагах. [phet.colorado.edu/en/about](https://phet.colorado.edu/en/about)
- **NN/g** про онбординг: обучающие подсказки должны быть контекстными, короткими и не мешать основной задаче. [nngroup.com/articles/onboarding-tutorials](https://www.nngroup.com/articles/onboarding-tutorials/)

### 2. Подсказка «что делать сейчас» на каждом шаге

- **Labster** держит задание и подсказки на экране симуляции: навигация и цель постоянно видны, помощь привязана к текущему шагу. Вывод: подсказка должна быть рядом со столом, а не в отдельном меню. [help.labster.com: navigation](https://help.labster.com/en/articles/9177445-how-to-navigate-in-labster-s-new-2024-simulations)
- **Labster UX update**: подсказки появляются, когда ученик застрял. Вывод: при ошибке показывать причину простыми словами и следующий шаг. [labster.com/news/ux-upgrade-april-2023](https://www.labster.com/news/ux-upgrade-april-2023)
- **Algodoo FAQ**: подсказки и постоянный вход в обучение помогают не потеряться в инструментах. [algodoo.com/faq](https://www.algodoo.com/faq)
- **ExploreLearning Gizmos**: учебные листы сочетают свободное исследование с короткими шагами и вопросами. Вывод: чередовать «сделай сам» и «проверь себя». [help.explorelearning.com: gizmo controls](https://help.explorelearning.com/en/articles/8908845-using-a-gizmo), [lesson materials](https://help.explorelearning.com/en/articles/8908851-gizmos-lesson-materials-overview)

### 3. Крупные касания и мультиборд

- **W3C WCAG 2.2, Target Size (Enhanced)**: цель касания — не меньше 44×44 CSS px. [w3.org/WAI/WCAG22/Understanding/target-size-enhanced](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced)
- **web.dev**: для сенсорных экранов рекомендуется около 48×48 px и заметные промежутки. [web.dev/articles/accessible-tap-targets](https://web.dev/articles/accessible-tap-targets)
- **NN/g про очень большие сенсорные экраны**: на мультиборде важны крупные элементы, простые жесты и учёт физического расстояния до экрана. [nngroup.com/articles/very-large-touchscreen-ux-design](https://www.nngroup.com/articles/very-large-touchscreen-ux-design/)
- **Microsoft touch interactions**: элементы должны быть достаточно большими для пальца и не требовать точного наведения. [learn.microsoft.com: touch interactions](https://learn.microsoft.com/en-us/windows/apps/design/input/touch-interactions)

### 4. Знакомые элементы управления симуляцией

- **PhET**: перетаскиваемые объекты, ползунки с мгновенной реакцией, переключатели и отдельная зона сцены от панели управления понятны ученикам. [PhET Look and Feel (PDF)](https://phet.colorado.edu/publications/PhET%20Look%20and%20Feel.pdf), [PhET Interviews II (PDF)](https://phet.colorado.edu/publications/PhET_Interviews_II.pdf)
- **PhET whole-class**: симуляции используют для показа классу на проекторе/экране, значит сцена и подписи должны читаться издалека. [phet.colorado.edu: whole-class](https://phet.colorado.edu/en/teaching-resources/teaching-with-phet/whole-class)
- **PhET device support**: HTML5-симуляции работают на компьютерах, планшетах и Chromebook; не стоит обещать телефон без отдельной проверки. [phet.colorado.edu: help-center/running-sims](https://phet.colorado.edu/en/help-center/running-sims)
- **Labster device requirements**: iPad поддерживается, телефоны — нет; это напоминание явно писать, где сервис работает. [help.labster.com: device requirements](https://help.labster.com/en/articles/1077008-can-my-device-run-labster-simulations)

### 5. ИИ-наставник

- Labster описывает Dr. One как помощника по ходу симуляции и подсказки для застрявших. Вывод: кнопка помощника должна быть видна на каждом столе, а ответ — опираться на текущий шаг и показания приборов; готовое число не называется. [help.labster.com: navigation](https://help.labster.com/en/articles/9177445-how-to-navigate-in-labster-s-new-2024-simulations), [labster.com/news/ux-upgrade-april-2023](https://www.labster.com/news/ux-upgrade-april-2023)

## Что внедрено в «Лаборанте»

- **Главная объясняет себя**: заголовок «Собери установку, сними показания, проверь тетрадь», три шага работы и отдельная карточка работы X № 4 с одной кнопкой «Открыть».
- **Подсказка «Что делать сейчас»** показывается на введении, на столе и при проверке. На столе X № 4 она меняется по этапам: расставь приборы → соедини клеммы → измерь ЭДС → замкни ключ → сдвинь ползунок → проверь тетрадь.
- **Крупные элементы**: основные кнопки не ниже 48–52 px, строки списка и плитки комплекта — 68–84 px, на широких экранах (1366 и 1920 px) увеличены шрифты и зона стола.
- **ИИ-наставник** — заметная кнопка «ИИ-наставник» на каждом столе; панель открывается поверх, вопрос уходит вместе с текущим шагом и показаниями.
- **Один сценарий для трёх экранов**: телефон 375 px, планшет/доска 768 px, ноутбук 1366 px, большой экран 1920 px; проверка — скриншотами и отсутствием горизонтальной прокрутки.

## Оговорки

- Не проверено, использует ли Labster ИИ внутри Dr. One: в открытых материалах это не указано.
- PhET и ExploreLearning описывают показ классу, но не заявляют отдельный режим для интерактивной доски; наш вариант для мультиборда — увеличенные элементы и адаптивный интерфейс.
