"""Record the spare Labорант walkthrough video at 1920x960 (padded to 1080p with captions in post)."""
import json
import os
import shutil
import time
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE, "raw")
URL = "http://127.0.0.1:5180/"
EXE = os.environ.get("CHROME_PATH", "C:/Users/pc/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe")
W, H = 1920, 960

if os.path.isdir(RAW_DIR):
    shutil.rmtree(RAW_DIR)
os.makedirs(RAW_DIR, exist_ok=True)

CURSOR_INIT = r"""
(() => {
  const install = () => {
    if (document.getElementById('vid-cursor')) return;
    const el = document.createElement('div');
    el.id = 'vid-cursor';
    el.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:36px;height:36px;';
    el.innerHTML = '<svg width="36" height="36" viewBox="0 0 24 24"><path d="M4 2l14 8-6 1.6L9 18z" fill="#ffffff" stroke="#111827" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(el);
    window.__cur = { x: 1150, y: 300 };
    const draw = () => { el.style.transform = `translate(${window.__cur.x - 4}px, ${window.__cur.y - 4}px)`; };
    draw();
    document.addEventListener('pointermove', (e) => { window.__cur.x = e.clientX; window.__cur.y = e.clientY; draw(); }, true);
    document.addEventListener('pointerdown', () => { el.style.transform = `translate(${window.__cur.x - 4}px, ${window.__cur.y - 4}px) scale(0.82)`; }, true);
    document.addEventListener('pointerup', () => { el.style.transform = `translate(${window.__cur.x - 4}px, ${window.__cur.y - 4}px)`; }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
"""

marks = []
t0 = 0.0
cur = [1150.0, 300.0]


def now():
    return time.time() - t0


def caption(text):
    marks.append({"t": round(now(), 2), "text": text})
    print(f"[{now():6.1f}] CAPTION: {text}", flush=True)


def wait(sec):
    time.sleep(sec)


def glide(page, x, y, duration=1.0):
    """Slow eased mouse glide from the current position to (x, y)."""
    x0, y0 = cur
    dist = ((x - x0) ** 2 + (y - y0) ** 2) ** 0.5
    if dist < 1:
        return
    steps = max(10, int(duration * 60))
    for i in range(1, steps + 1):
        t = i / steps
        e = t * t * (3 - 2 * t)
        page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e)
        time.sleep(duration / steps)
    cur[0], cur[1] = x, y


def center_of(locator):
    box = locator.bounding_box()
    if not box:
        raise RuntimeError("no bounding box")
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def click_at(page, locator, move=1.0, pause=0.25):
    x, y = center_of(locator)
    glide(page, x, y, move)
    time.sleep(0.12)
    page.mouse.down()
    time.sleep(0.09)
    page.mouse.up()
    time.sleep(pause)


def apply_cursor_after_nav(page):
    page.evaluate(CURSOR_INIT)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=EXE)
    ctx = browser.new_context(
        viewport={"width": W, "height": H},
        device_scale_factor=1,
        record_video_dir=RAW_DIR,
        record_video_size={"width": W, "height": H},
    )
    ctx.add_init_script(CURSOR_INIT)
    page = ctx.new_page()
    t0 = time.time()
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("text=Лаборант", timeout=20000)
    apply_cursor_after_nav(page)
    page.mouse.move(*cur)
    time.sleep(0.4)

    # --- Scene 1: home ---
    caption("Лаборант — школьная лаборатория по физике в браузере")
    wait(4.2)
    # point at the X-4 row slowly
    x4_row = page.get_by_role("button", name="4 Измерение ЭДС и внутреннего сопротивления источника тока")
    glide(page, *center_of(x4_row), 1.2)
    caption("Открывается без входа и установки")
    wait(3.6)

    # --- Scene 2: class card ---
    class_tab = page.get_by_role("button", name="Мой класс").first
    click_at(page, class_tab, move=1.2, pause=0.4)
    time.sleep(0.6)
    caption("Вкладка «Мой класс»: ученик входит по коду")
    # glide to the join card fields
    glide(page, 800, 320, 1.1)
    wait(3.8)
    create_btn = page.get_by_role("button", name="Я наставник — создать класс")
    click_at(page, create_btn, move=1.3, pause=0.5)
    page.wait_for_selector(".class-code", timeout=20000)
    time.sleep(1.0)
    caption("Наставник создаёт класс и получает код")
    code = page.locator(".class-code").first.inner_text().strip()
    print("class code:", code, flush=True)
    wait(2.0)

    # --- Hidden student joins the class and opens the bench ---
    sctx = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    spage = sctx.new_page()
    spage.goto(URL, wait_until="networkidle")
    spage.wait_for_selector("text=Лаборант", timeout=20000)
    spage.get_by_role("button", name="Мой класс").first.click()
    spage.wait_for_selector('input[aria-label="Код класса"]')
    spage.fill('input[aria-label="Код класса"]', code)
    spage.fill('input[aria-label="Имя"]', "Аня Тест")
    spage.check('input[aria-label="Согласие на обработку данных"]')
    spage.get_by_role("button", name="Войти", exact=True).click()
    spage.wait_for_selector(".student-class-card", timeout=15000)
    spage.get_by_role("button", name="Лабораторные").first.click()
    spage.wait_for_selector("text=Лабораторные работы")
    spage.get_by_role("button", name="4 Измерение ЭДС и внутреннего сопротивления источника тока").click()
    spage.wait_for_selector("text=Лабораторная № 4")
    spage.get_by_role("button", name="К столу").click()
    spage.wait_for_selector('[data-tray="source"]')
    for ident in ["source", "voltmeter", "key"]:
        spage.locator(f'[data-tray="{ident}"]').click()
        time.sleep(0.3)
    print("student visibility:", spage.evaluate("document.visibilityState"), flush=True)

    # main dashboard should now show the student card
    page.wait_for_selector('[data-student="Аня Тест"]', timeout=12000)
    time.sleep(0.6)
    caption("Ученик ввёл код и сразу появился в классе")
    card = page.locator('[data-student="Аня Тест"]')
    glide(page, *center_of(card), 1.2)
    wait(4.6)

    # --- Scene 3: bench and experiment ---
    labs_btn = page.get_by_role("button", name="Лабораторные").first
    click_at(page, labs_btn, move=1.2, pause=0.5)
    page.wait_for_selector("text=Лабораторные работы")
    time.sleep(0.4)
    caption("Работа X № 4: ЭДС и внутреннее сопротивление")
    x4_row = page.get_by_role("button", name="4 Измерение ЭДС и внутреннего сопротивления источника тока")
    click_at(page, x4_row, move=1.3, pause=0.7)
    page.wait_for_selector("text=Лабораторная № 4")
    wait(1.0)
    glide(page, 1360, 600, 1.0)
    wait(3.2)
    to_bench = page.get_by_role("button", name="К столу")
    click_at(page, to_bench, move=1.3, pause=0.5)
    page.wait_for_selector('[data-tray="source"]')
    time.sleep(1.2)
    caption("Стол и полка приборов «Комплект»")
    glide(page, 1280, 660, 1.2)
    wait(2.4)
    glide(page, 1400, 758, 0.9)
    wait(2.8)

    caption("Берём приборы с полки по одному")
    for ident in ["source", "voltmeter", "key", "ammeter", "rheostat"]:
        click_at(page, page.locator(f'[data-tray="{ident}"]'), move=0.95, pause=0.65)
    time.sleep(1.0)
    glide(page, 900, 560, 1.0)
    wait(2.2)

    caption("Соединяем провода: клемма, затем вторая")
    pairs = [
        ("voltmeter:+", "source:+"),
        ("voltmeter:-", "source:-"),
        ("source:+", "key:a"),
        ("key:b", "ammeter:+"),
        ("ammeter:-", "rheostat:a"),
        ("rheostat:b", "source:-"),
    ]
    for i, (a, c) in enumerate(pairs):
        for term in (a, c):
            loc = page.locator(f'[data-terminal="{term}"]')
            click_at(page, loc, move=1.05, pause=0.28)
        time.sleep(0.55)
        if i == 2:
            caption("Вольтметр — на клеммы источника, остальные — последовательно")
    time.sleep(1.4)
    caption("Вольтметр показывает ЭДС. Замыкаем ключ")
    # pause long enough to read before the click
    wait(3.2)
    key_loc = page.locator('[data-part="key"]')
    click_at(page, key_loc, move=1.1, pause=0.2)
    wait(1.0)
    glide(page, 1220, 690, 1.4)
    wait(3.6)
    caption("Двигаем ползунок реостата — стрелки меняются")
    slider = page.locator('[data-part="rheostat"] [data-slider]')
    sx, sy = center_of(slider)
    glide(page, sx, sy, 1.3)
    time.sleep(0.3)
    page.mouse.down()
    # slow drag to the left by 30 px
    for i in range(1, 46):
        page.mouse.move(sx - 30 * (i / 45), sy)
        time.sleep(0.025)
    page.mouse.up()
    time.sleep(0.7)
    glide(page, 1010, 520, 1.3)
    wait(3.2)
    caption("Второй опыт записан. Можно проверить тетрадь")
    wait(4.6)

    # keep the student alive and visible for the teacher view
    try:
        spage.bring_to_front()
        time.sleep(0.1)
        page.bring_to_front()
    except Exception:
        pass

    # --- Scene 4: teacher view ---
    class_tab = page.get_by_role("button", name="Мой класс").first
    click_at(page, class_tab, move=1.2, pause=0.6)
    page.wait_for_selector(".teacher", timeout=12000)
    page.wait_for_selector('[data-student="Аня Тест"]', timeout=14000)
    time.sleep(0.8)
    caption("Вид учителя: ученики в сети и за столом")
    glide(page, 1080, 190, 1.1)
    wait(4.4)
    caption("Учитель открывает стол ученика в реальном времени")
    click_at(page, page.locator('[data-student="Аня Тест"]'), move=1.2, pause=0.8)
    page.wait_for_selector('[role="dialog"]', timeout=8000)
    # wait for the student's live bench to render inside the dialog
    try:
        page.wait_for_selector('[role="dialog"] [data-part="source"]', timeout=8000)
    except Exception:
        pass
    time.sleep(1.2)
    glide(page, 900, 600, 1.2)
    wait(4.6)
    hint_box = page.locator('[role="dialog"] textarea')
    caption("Здесь же — подсказка для ученика")
    if hint_box.count():
        glide(page, *center_of(hint_box), 1.2)
    wait(5.6)
    # final hold
    wait(1.5)

    print("total script time:", round(now(), 2), flush=True)
    total = round(now(), 2)
    video = page.video
    page.close()
    raw_out = os.path.join(BASE, "raw.webm")
    video.save_as(raw_out)
    ctx.close()
    sctx.close()
    browser.close()

with open(os.path.join(BASE, "marks.json"), "w", encoding="utf-8") as f:
    json.dump({"duration": total, "marks": marks, "raw_video": raw_out}, f, ensure_ascii=False, indent=2)
print("saved raw.webm", os.path.getsize(raw_out) if os.path.exists(raw_out) else "MISSING", flush=True)
