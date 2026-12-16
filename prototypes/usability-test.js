// Автотест «сколько усилий нужно человеку»: пять типичных задач на текущем
// сайте и трёх прототипах. Считает клики, ручную прокрутку и проверяет,
// что скачался именно нужный файл.
// Запуск: python3 -m http.server 8765 (в корне репозитория), затем
//   node prototypes/usability-test.js > prototypes/results.json
const { chromium } = require("playwright");
const BASE = "http://localhost:8765/";

const TASKS = [
  { id: "T1", name: "Основной логотип OFFICE, PNG", expect: /office.*\.png$/i },
  { id: "T2", name: "Белый логотип THE TECH, SVG", expect: /the-tech.*white.*\.svg$/i },
  { id: "T3", name: "Шрифт платформы «Город 24»", expect: /\.zip$/i },
  { id: "T4", name: "Видео-шаблон Reels edubridge, белый", expect: /reels_overlay_white\.png$/i },
  { id: "T5", name: "Белый WE project на чёрном фоне, JPG", expect: /we-?project.*white.*black.*\.jpg$/i },
];

// Путь для каждого варианта: самый короткий, каким пошёл бы человек.
const nav = (sel) => ({ click: sel, nav: true });
const PATHS = {
  current: {
    url: "index.html",
    T1: [nav('.platform-tab[data-slug="office"]'), { click: "#office .logo-card .btn-primary" }],
    T2: [nav('.platform-tab[data-slug="the-tech"]'), { click: '#the-tech .logo-card >> nth=0 >> [data-look="dark"]' }, { click: "#the-tech .logo-card >> nth=0 >> .btn-soft" }],
    T3: [nav('.platform-tab[data-slug="gorod24"]'), { click: '#gorod24 .font-card >> nth=0 >> a:has-text("Скачать семейство")' }],
    T4: [nav('.platform-tab[data-slug="edubridge"]'), { click: '#edubridge .video-card >> nth=0 >> a:has-text("Белый")' }],
    T5: [nav('.platform-tab[data-slug="we-project"]'), { click: "#we-project .logo-stage >> nth=0" }, { click: '#fgSwatches [data-key="white"]' },
      { click: '#bgSwatches [data-key="black"]' }, { click: '.format-tab:has-text("JPG")' }, { click: "#modalDownload" }],
  },
  a: {
    url: "prototypes/a.html",
    T1: [nav('#nav a[data-slug="office"]'), { click: '#office [data-act="png"]' }],
    T2: [nav('#nav a[data-slug="the-tech"]'), { click: '#the-tech .tile >> nth=0 >> .dot[data-key="white"]' }, { click: '#the-tech .tile >> nth=0 >> [data-act="svg"]' }],
    T3: [nav('#nav a[data-slug="gorod24"]'), { click: "#gorod24 .font-row a.btn" }],
    T4: [nav('#nav a[data-slug="edubridge"]'), { click: "#edubridge summary.more-row >> nth=0" }, { click: '#edubridge .more-li >> nth=0 >> a:has-text("Белый")' }],
    T5: [nav('#nav a[data-slug="we-project"]'), { click: '#we-project .tile >> nth=0 >> .dot[data-key="white"]' }, { click: '#we-project .tile >> nth=0 >> [data-act="more"]' },
      { click: '.pop .dot[aria-label="Чёрный"]' }, { click: '.pop [data-fmt="jpg"]' }],
  },
  b: {
    url: "prototypes/b.html",
    T1: [{ click: '.pick[data-slug="office"]' }, { click: '.lc >> nth=0 >> [data-act="png"]' }],
    T2: (m) => [{ click: '.pick[data-slug="the-tech"]' }, ...(m ? [{ click: ".lc >> nth=0" }] : []), { click: '#fgChips [data-key="white"]' }, { click: '.fmts [data-fmt="svg"]' }, { click: "#go" }],
    T3: [{ click: '.pick[data-slug="gorod24"]' }, { click: ".fc .font-row a.btn" }],
    T4: [{ click: '.pick[data-slug="edubridge"]' }, { click: '.mc[data-item="reels"] a:has-text("Белый")' }],
    T5: (m) => [{ click: '.pick[data-slug="we-project"]' }, ...(m ? [{ click: ".lc >> nth=0" }] : []), { click: '#fgChips [data-key="white"]' }, { click: '#bgChips [data-key="black"]' }, { click: '.fmts [data-fmt="jpg"]' }, { click: "#go" }],
  },
  c: {
    url: "prototypes/c.html",
    pick: (slug, mobile) => (mobile ? { click: `.mob-pick .btn[data-slug="${slug}"]` } : { click: `.grp[data-slug="${slug}"] .grp-h` }),
    T1: (m) => [PATHS.c.pick("office", m), { click: "#go" }],
    T2: (m) => [PATHS.c.pick("the-tech", m), { click: '.ctrl > div:nth-child(2) .chip:has-text("Белый")' }, { click: '.seg [data-fmt="svg"]' }, { click: "#go" }],
    T3: (m) => [PATHS.c.pick("gorod24", m), { click: ".below .font-row a.btn" }],
    T4: (m) => [PATHS.c.pick("edubridge", m), { click: "summary.more-row >> nth=0" }, { click: '.more-li >> nth=0 >> a:has-text("Белый")' }],
    T5: (m) => [PATHS.c.pick("we-project", m), { click: '.ctrl > div:nth-child(2) .chip:has-text("Белый")' }, { click: '.ctrl > div:nth-child(3) .chip:has-text("Чёрный")' },
      { click: '.seg [data-fmt="jpg"]' }, { click: "#go" }],
  },
};

const DEVICES = { desktop: { viewport: { width: 1440, height: 900 } }, mobile: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };

async function run(browser, variant, task, device) {
  const ctx = await browser.newContext({ ...DEVICES[device], colorScheme: "light", acceptDownloads: true });
  const page = await ctx.newPage();
  await page.goto(BASE + PATHS[variant].url, { waitUntil: "networkidle" });
  const vh = DEVICES[device].viewport.height;
  let steps = PATHS[variant][task.id];
  if (typeof steps === "function") steps = steps(device === "mobile");
  let clicks = 0, scroll = 0, file = null, noMenu = null;
  const dl = page.waitForEvent("download", { timeout: 15000 }).then((d) => (file = d.suggestedFilename())).catch(() => {});
  for (const s of steps) {
    const loc = page.locator(s.click).first();
    await loc.waitFor({ state: "attached", timeout: 5000 });
    // Ручная прокрутка: насколько пришлось прокрутить страницу, чтобы увидеть кнопку.
    const before = await page.evaluate(() => scrollY);
    await loc.evaluate((n) => {
      // Закреплённая кнопка (нижняя панель на телефоне) видна всегда.
      for (let e = n; e; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return;
      const r = n.getBoundingClientRect();
      const top = 70, bottom = innerHeight - (document.querySelector(".go") && innerWidth < 760 ? 80 : 0);
      if (r.top < top || r.bottom > bottom) scrollBy({ top: r.top - Math.max(top, (innerHeight - r.height) / 2), behavior: "instant" });
    });
    const after = await page.evaluate(() => scrollY);
    scroll += Math.abs(after - before);
    if (s.nav && noMenu === null) {
      // Без меню: сколько листать от верха страницы до нужной платформы.
      const target = await loc.getAttribute("href");
      noMenu = await page.evaluate((h) => document.querySelector(h).getBoundingClientRect().top + scrollY, target);
    }
    await loc.click({ timeout: 5000 });
    clicks++;
    await page.waitForTimeout(s.nav ? 900 : 250);
  }
  await dl;
  const pageScreens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  await ctx.close();
  return { clicks, scrollPx: Math.round(scroll), scrollScreens: +(scroll / vh).toFixed(2), noMenuScreens: noMenu === null ? null : +((noMenu + scroll) / vh).toFixed(1), file, ok: !!file && task.expect.test(file), pageScreens: +pageScreens.toFixed(1) };
}

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const device of Object.keys(DEVICES))
    for (const variant of Object.keys(PATHS))
      for (const task of TASKS) {
        let r;
        try { r = await run(browser, variant, task, device); }
        catch (e) { r = { error: e.message.split("\n")[0] }; }
        // Оценка времени по модели KLM: клик ≈ 1,1 с наведение + 0,2 с нажатие
        // + 1,35 с «подумать», прокрутка ≈ 1,2 с на экран.
        if (!r.error) r.seconds = +(r.clicks * 2.65 + r.scrollScreens * 1.2).toFixed(1);
        out.push({ device, variant, task: task.id, ...r });
        console.error(device, variant, task.id, JSON.stringify(r));
      }
  await browser.close();
  console.log(JSON.stringify({ tasks: TASKS.map(({ id, name }) => ({ id, name })), results: out }, null, 1));
})();
