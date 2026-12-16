// Бренд-кит WE media group: выбор платформы вкладками-логотипами, карточки
// логотипов и панель «Скачать» (цвет, фон, формат, размер). Готовые файлы
// берутся из downloads/, остальные сочетания собираются прямо в браузере.
(function () {
  "use strict";
  const D = window.BRANDKIT;
  const SLOT = /#C0FF([0-9A-F]{2})/gi;

  const file = (u) => u;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function el(tag, attrs = {}, kids = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("aria-") && typeof v === "boolean") { n.setAttribute(k, String(v)); continue; }
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "html") n.innerHTML = v;
      else if (k === "text") n.textContent = v;
      else if (k === "style") n.style.cssText = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const c of [].concat(kids)) if (c != null) n.append(c);
    return n;
  }
  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  }
  function size(bytes) {
    if (bytes >= 1e6) return (bytes / 1e6).toFixed(bytes >= 1e7 ? 0 : 1).replace(".", ",") + " МБ";
    return Math.max(1, Math.round(bytes / 1e3)) + " КБ";
  }
  const isDark = () => document.documentElement.dataset.theme === "dark";
  const fg = (logo, key) => logo.fg.find((p) => p.key === key) || logo.fg[0];
  const bg = (logo, key) => logo.bg.find((p) => p.key === key) || logo.bg[0];
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  }
  // Цвет по умолчанию: на тёмной теме — версия «для тёмного фона».
  const defaultFg = (logo) => (isDark() ? logo.onDark : "brand");

  // Подложка предпросмотра: выбранный фон, иначе такая, на которой логотип виден.
  function stageColor(logo, fgKey, bgKey) {
    const b = bg(logo, bgKey);
    if (b.color) return b.color;
    const cols = fg(logo, fgKey).colors;
    if (cols.every((c) => lum(c) > 0.6)) return (bg(logo, logo.darkBg).color) || "#121317";
    if (cols.some((c) => lum(c) < 0.15)) return "#f3f3f5";
    return "";
  }

  function inner(logo, colors) {
    const t = logo.template;
    return t.slice(t.indexOf(">") + 1, t.lastIndexOf("</svg>")).replace(SLOT, (m, i) => colors[parseInt(i, 16)] || colors[0]);
  }
  function svg(logo, fgKey) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${logo.w} ${logo.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${logo.name}">${inner(logo, fg(logo, fgKey).colors)}</svg>`;
  }
  function fullSvg(logo, fgKey, bgKey, px) {
    const color = bg(logo, bgKey).color;
    const pad = color ? logo.pad * Math.max(logo.w, logo.h) : 0;
    const w = logo.w + 2 * pad, h = logo.h + 2 * pad;
    const dim = px ? ` width="${px[0]}" height="${px[1]}"` : ` width="${w}" height="${h}"`;
    const body = inner(logo, fg(logo, fgKey).colors);
    return { w, h, text: `<svg xmlns="http://www.w3.org/2000/svg"${dim} viewBox="0 0 ${w} ${h}">` +
      (color ? `<rect width="${w}" height="${h}" fill="${color}"/><g transform="translate(${pad} ${pad})">${body}</g>` : body) + "</svg>" };
  }
  // Готовый файл с сервера для сочетания цвет + фон, если такой есть.
  function ready(logo, fgKey, bgKey, fmt) {
    const v = Object.values(logo.variants).find((x) => x.fg === fgKey && x.bg === bgKey);
    return v && v.files[fmt] ? v.files[fmt] : null;
  }
  const canMake = (fmt) => fmt === "svg" || fmt === "png" || fmt === "jpg";
  // Какие форматы доступны для сочетания (JPG — только с фоном).
  function formats(logo, fgKey, bgKey) {
    return ["png", "svg", "jpg", "pdf", "eps"].filter((f) => {
      if (f === "jpg" && bgKey === "none") return false;
      return ready(logo, fgKey, bgKey, f) || canMake(f);
    });
  }

  function save(url, name) {
    const a = el("a", { href: url, download: name || "" });
    document.body.append(a); a.click(); a.remove();
  }
  function raster(text, px, type) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const c = el("canvas"); c.width = px[0]; c.height = px[1];
        c.getContext("2d").drawImage(img, 0, 0, px[0], px[1]);
        c.toBlob((b) => (b ? res(b) : rej()), type, 0.92);
      };
      img.onerror = rej;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    });
  }
  async function download(logo, fgKey, bgKey, fmt, longSide = 4000) {
    const f = ready(logo, fgKey, bgKey, fmt);
    const tag = fg(logo, fgKey).tag + (bgKey !== "none" ? "-on-" + bg(logo, bgKey).tag : "");
    if (f && (!(fmt === "png" || fmt === "jpg") || longSide === 4000)) {
      save(file(f.url), f.url.split("/").pop());
      toast("Скачивается " + f.url.split("/").pop());
      return;
    }
    if (!canMake(fmt)) { toast("Этот формат есть только в ZIP платформы"); return; }
    const base = fullSvg(logo, fgKey, bgKey);
    let blob, name;
    if (fmt === "svg") {
      blob = new Blob([base.text], { type: "image/svg+xml" });
      name = `${logo.file}_${tag}.svg`;
    } else {
      const k = longSide / Math.max(base.w, base.h);
      const px = [Math.round(base.w * k), Math.round(base.h * k)];
      blob = await raster(fullSvg(logo, fgKey, bgKey, px).text, px, fmt === "png" ? "image/png" : "image/jpeg");
      name = `${logo.file}_${tag}_${px[0]}x${px[1]}.${fmt}`;
    }
    const url = URL.createObjectURL(blob);
    save(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast("Готово: " + name);
  }

  let tt;
  function toast(text) {
    let t = $(".toast");
    if (!t) { t = el("div", { class: "toast", role: "status" }); document.body.append(t); }
    t.textContent = text;
    t.classList.add("is-on");
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove("is-on"), 2200);
  }

  // Образцы шрифтов: @font-face из превью-файлов.
  const faces = new Map();
  function fontFace(fam) {
    if (!faces.has(fam.main)) {
      const name = "pf" + faces.size;
      faces.set(fam.main, name);
      document.head.append(el("style", { text: `@font-face{font-family:"${name}";src:url("${fam.main}") format("woff2");font-display:swap}` }));
    }
    return faces.get(fam.main);
  }
  const PAID = ["Franklin Gothic", "Gotham Pro", "Helvetica", "Gropled"];
  function licLabel(fam) {
    if (fam.license === "OFL") return ["Свободный", false];
    if (fam.license === "free") return ["Бесплатный", false];
    return ["Коммерческий", true];
  }
  function fontRow(fam, sample) {
    const [lic, paid] = licLabel(fam);
    const n = fam.files.length;
    const dl = el("a", { class: "btn btn-sm", href: file(fam.zip.url), download: "", title: "Скачать всё семейство" },
      [el("span", { class: "i i-dl" }), el("span", { text: "ZIP" }), el("span", { class: "meta", text: size(fam.zip.size) })]);
    return el("div", { class: "font-row" }, [
      el("div", { class: "font-name" }, [document.createTextNode(fam.family),
        el("span", { class: "muted" }, [`${n} ${plural(n, "начертание", "начертания", "начертаний")}`,
          el("span", { class: "lic" + (paid ? " is-paid" : ""), text: lic })])]),
      dl,
      el("div", { class: "font-sample", style: `font-family:"${fontFace(fam)}";font-weight:${fam.mainWeight}`, text: sample || "Съешь же ещё этих мягких французских булок" }),
    ]);
  }

  // Тема: «луна» переключает светлую и тёмную; без выбора — как в системе.
  function themeButton() {
    const sys = matchMedia("(prefers-color-scheme: dark)");
    const apply = (t) => {
      document.documentElement.dataset.theme = t;
      const m = $('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#0b0b0f" : "#fafafa";
      document.dispatchEvent(new Event("themechange"));
    };
    let saved = null;
    try { saved = localStorage.getItem("brandkit-theme"); } catch (e) {}
    if (saved !== "light" && saved !== "dark") saved = null;
    document.documentElement.dataset.theme = saved || (sys.matches ? "dark" : "light");
    sys.addEventListener("change", () => {
      let s = null; try { s = localStorage.getItem("brandkit-theme"); } catch (e) {}
      if (s !== "light" && s !== "dark") apply(sys.matches ? "dark" : "light");
    });
    return el("button", { class: "btn btn-icon btn-ghost", title: "Светлая / тёмная тема", "aria-label": "Сменить тему",
      onclick: () => { const t = isDark() ? "light" : "dark"; try { localStorage.setItem("brandkit-theme", t); } catch (e) {} apply(t); } }, el("span", { class: "i i-moon" }));
  }

  // ---------- Страница ----------
  $("#theme").replaceWith(themeButton());
  $("#all").href = file(D.zip.url);
  $("#allSize").textContent = size(D.zip.size);
  const NOTE = { png: "слайды", svg: "сайт", jpg: "почта", pdf: "печать", eps: "типограф." };
  const HINT = { png: "PNG — для презентаций, соцсетей и видео.", svg: "SVG — вектор для сайта и дизайнеров: Figma, Illustrator.",
    jpg: "JPG — для почты и Word, всегда с фоном.", pdf: "PDF — вектор для печати.", eps: "EPS — вектор для типографии." };
  const grad = (c) => (c.length > 1 ? `linear-gradient(135deg, ${c[0]} 50%, ${c[1]} 50%)` : c[0]);
  const st = { brand: null, logo: null, fg: null, bg: "none", px: 4000, fmt: "png" };
  const narrow = () => matchMedia("(max-width: 960px)").matches;

  // Логотип на сцене: выбранный — в цвете и фоне из панели, остальные — как есть.
  function paintStage(stage, logo, fgKey, bgKey) {
    stage.innerHTML = svg(logo, fgKey);
    const b = bg(logo, bgKey).color;
    stage.classList.toggle("is-checker", false);
    stage.style.background = b || stageColor(logo, fgKey, "none");
  }
  const looks = (l) => (l === st.logo ? [st.fg, st.bg] : [defaultFg(l), "none"]);

  function pickers() {
    $("#picker").replaceChildren(...D.brands.map((b) => {
      // Для вкладки — знак без мелкой подписи, если такой есть.
      const l = b.logos.find((x) => /без подписи/.test(x.name)) || b.logos[0];
      const h = Math.min(38, 44 / Math.sqrt(l.w / l.h));
      return el("button", { class: "pick", style: `--h:${h.toFixed(1)}px`, role: "tab", "data-slug": b.slug, title: b.name, "aria-label": b.name,
        "aria-selected": b === st.brand, onclick: () => showBrand(b), html: svg(l, defaultFg(l)) });
    }));
  }

  function logoCard(l) {
    const stage = el("div", { class: "stage" });
    const [f, g] = looks(l);
    paintStage(stage, l, f, g);
    const quick = (fmt) => el("button", { class: "btn btn-sm" + (fmt === "png" ? " btn-primary" : ""), "data-act": fmt, title: `Скачать ${fmt.toUpperCase()} — как на картинке`,
      onclick: (e) => { e.stopPropagation(); const [a, b] = looks(l); download(l, a, b, fmt, st.px); } },
      [fmt === "png" ? el("span", { class: "i i-dl" }) : null, fmt.toUpperCase()]);
    const fgName = fg(l, f).label + (g !== "none" ? " на «" + bg(l, g).label.toLowerCase() + "»" : "");
    return el("article", { class: "lc", "data-logo": l.id, "aria-current": l === st.logo, tabindex: 0,
      onclick: () => select(l, true), onkeydown: (e) => { if (e.key === "Enter") select(l, true); } }, [
      stage,
      el("div", { class: "lc-foot" }, [el("div", { class: "lc-name", title: l.name }, [l.name, el("small", { text: fgName })]),
        el("div", { class: "lc-acts" }, [quick("png"), quick("svg"),
          el("button", { class: "btn btn-sm btn-ghost", "data-act": "set", text: "Настроить", onclick: (e) => { e.stopPropagation(); select(l, true); } })])]),
    ]);
  }

  function panel() {
    const l = st.logo;
    const fmts = formats(l, st.fg, st.bg);
    const pv = el("div", { class: "stage" });
    paintStage(pv, l, st.fg, st.bg);
    if (!fmts.includes(st.fmt)) st.fmt = "png";
    const isRaster = st.fmt === "png" || st.fmt === "jpg";
    const r = ready(l, st.fg, st.bg, st.fmt);
    const sz = r && (!isRaster || st.px === 4000) ? size(r.size) : "";
    return el("aside", { class: "panel", id: "panel", "aria-label": "Скачать логотип" }, [
      el("div", { class: "panel-h" }, [pv, el("div", {}, [el("small", { text: "Скачать логотип" }), el("b", { text: l.name })]),
        el("button", { class: "btn btn-icon btn-ghost sheet-close", "aria-label": "Закрыть", onclick: closeSheet }, el("span", { class: "i i-x" }))]),
      el("div", {}, [el("div", { class: "cap", text: "Цвет" }), el("div", { class: "chips", id: "fgChips" }, l.fg.map((p) => el("button", { class: "chip", "data-key": p.key,
        "aria-pressed": p.key === st.fg, onclick: () => { st.fg = p.key; render(); } }, [el("i", { style: `--c:${grad(p.colors)}` }), p.label])))]),
      l.bg.length > 1 ? el("div", {}, [el("div", { class: "cap", text: "Фон" }), el("div", { class: "chips", id: "bgChips" }, l.bg.map((x) => el("button", { class: "chip", "data-key": x.key,
        "aria-pressed": x.key === st.bg, onclick: () => { st.bg = x.key; render(); } }, [el("i", { class: x.color ? "" : "none", style: x.color ? `--c:${x.color}` : "" }), x.label])))]) : null,
      el("div", {}, [el("div", { class: "cap", text: "Формат" }), el("div", { class: "fmts", role: "group", "aria-label": "Формат" }, ["png", "svg", "jpg", "pdf", "eps"].map((x) => el("button", {
        class: "fmt", "data-fmt": x, "aria-pressed": x === st.fmt, disabled: !fmts.includes(x), title: fmts.includes(x) ? HINT[x] : "JPG бывает только с фоном — выберите фон выше",
        onclick: () => { st.fmt = x; render(); } }, [x.toUpperCase(), el("small", { text: NOTE[x] })]))),
        el("p", { class: "note muted", text: HINT[st.fmt] + (st.bg === "none" && st.fmt !== "jpg" ? " Фон прозрачный." : "") })]),
      isRaster ? el("div", {}, [el("div", { class: "cap", text: "Размер по длинной стороне" }), el("div", { class: "sizes" }, [1000, 2000, 4000].map((x) => el("button", { class: "btn btn-sm",
        "aria-pressed": x === st.px, text: x + " px", onclick: () => { st.px = x; render(); } })))]) : null,
      el("div", { class: "go" }, el("button", { class: "btn btn-primary btn-lg", id: "go", onclick: () => download(l, st.fg, st.bg, st.fmt, st.px) },
        [el("span", { class: "i i-dl" }), `Скачать ${st.fmt.toUpperCase()}` + (sz ? ` · ${sz}` : "")])),
      el("div", { class: "row2" }, [
        el("button", { class: "btn btn-ghost", onclick: copyImage }, "Копировать картинку"),
        el("a", { class: "btn btn-ghost", href: file(l.zip.url), download: "", title: "Все цвета и форматы одним архивом" }, ["Всё · ZIP", el("span", { class: "meta", text: size(l.zip.size) })]),
      ]),
    ]);
  }

  async function copyImage() {
    try {
      const svgText = svg(st.logo, st.fg).replace("<svg ", `<svg width="${Math.round(st.logo.w * 2)}" height="${Math.round(st.logo.h * 2)}" `);
      const img = new Image();
      await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText); });
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d");
      const b = bg(st.logo, st.bg).color; if (b) { ctx.fillStyle = b; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise((r) => c.toBlob(r, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Скопировано — вставьте в презентацию или чат");
    } catch (e) { toast("Браузер не дал скопировать — скачайте PNG"); }
  }

  function materials(b) {
    const out = [];
    if (b.video) out.push(el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: "Шаблоны для видео" }),
      el("p", { class: "muted", text: "Прозрачный PNG размером с кадр — положите на верхнюю дорожку в монтажке." })]),
      el("a", { class: "btn btn-sm btn-ghost", href: file(b.video.zip.url), download: "" }, [el("span", { class: "i i-dl" }), "Все · ZIP", el("span", { class: "meta", text: size(b.video.zip.size) })])]),
      el("div", { class: "mats" }, b.video.items.map((v) => el("article", { class: "mc", "data-item": v.id }, [
        el("div", { class: "mc-img", style: v.logoOnly ? "background:#121317" : "" }, el("img", { src: v.preview, alt: v.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [v.name, el("small", { text: v.size })]),
        el("div", { class: "chips" }, v.files.map((f) => el("a", { class: "btn btn-sm" + (f.key === "guide" ? " btn-ghost" : ""), href: file(f.url), download: "",
          title: f.key === "guide" ? "Схема зон — для проверки, в видео не вставлять" : "Скачать · " + size(f.size), text: f.key === "guide" ? "Схема" : f.label })))]))));
    if (b.extras) out.push(el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: b.extras.title }), el("p", { class: "muted", text: b.extras.lead })]),
      el("a", { class: "btn btn-sm btn-ghost", href: file(b.extras.zip.url), download: "" }, [el("span", { class: "i i-dl" }), "Всё · ZIP", el("span", { class: "meta", text: size(b.extras.zip.size) })])]),
      el("div", { class: "mats" }, b.extras.items.map((x) => el("article", { class: "mc" }, [
        el("div", { class: "mc-img", style: `background:${x.bg}` }, el("img", { src: x.preview, alt: x.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [x.name, el("small", { text: x.note })]),
        el("div", { class: "chips" }, x.files.map((f) => el("a", { class: "btn btn-sm", href: file(f.url), download: "", title: size(f.size), text: f.label })))]))));
    return out;
  }

  function render() {
    const b = st.brand, nl = b.logos.length;
    const scrollY0 = scrollY;
    $("#main").replaceChildren(
      el("div", { class: "ph" }, [el("h1", { class: "display", text: b.name }),
        el("span", { class: "muted", text: `${nl} ${plural(nl, "логотип", "логотипа", "логотипов")} · ${b.fonts.map((f) => f.family).join(", ")}` }),
        el("div", { class: "acts" }, [
          b.guide ? el("a", { class: "btn btn-ghost", href: file(b.guide.url), target: "_blank" }, [el("span", { class: "i i-doc" }), "Гайд"]) : null,
          el("a", { class: "btn btn-ghost", href: file(b.zip.url), download: "" }, [el("span", { class: "i i-dl" }), `Всё для ${b.name}`, el("span", { class: "meta", text: size(b.zip.size) })])])]),
      el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: "Логотипы" }), el("p", { class: "muted hint-d", text: "PNG и SVG — скачать как на картинке. Другой цвет, фон или формат — «Настроить»." }),
        el("p", { class: "muted hint-m", text: "PNG и SVG — как на картинке. Другой цвет, фон или формат — нажмите на логотип." })])]),
      // Логотипы и панель — одна строка: общий верх и общий низ.
      el("div", { class: "grid" + (nl === 1 ? " is-one" : "") }, [el("div", { class: "logos" }, b.logos.map(logoCard)), panel()]),
      // Шрифты и материалы — на всю ширину.
      el("div", { class: "sec-h" }, [el("h2", { text: b.fonts.length > 1 ? "Шрифты" : "Шрифт" })]),
      el("div", { class: "fonts" }, b.fonts.map((f) => el("div", { class: "fc" }, fontRow(f, b.name)))),
      ...materials(b));
    if (sheetOpen) { $("#panel").classList.add("is-open"); }
    scrollTo({ top: scrollY0 });
  }

  let sheetOpen = false;
  function openSheet() { sheetOpen = true; $("#panel").classList.add("is-open"); $("#scrim").classList.add("is-on"); }
  function closeSheet() { sheetOpen = false; const p = $("#panel"); if (p) p.classList.remove("is-open"); $("#scrim").classList.remove("is-on"); }
  $("#scrim").addEventListener("click", closeSheet);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      const i = D.brands.indexOf(st.brand) + (e.key === "ArrowRight" ? 1 : -1);
      if (D.brands[i]) showBrand(D.brands[i]);
    }
  });

  function select(l, byUser) {
    if (l !== st.logo) Object.assign(st, { logo: l, fg: defaultFg(l), bg: "none" });
    render();
    if (byUser && narrow()) openSheet();
  }
  function showBrand(b) {
    closeSheet();
    st.brand = b;
    Object.assign(st, { logo: b.logos[0], fg: defaultFg(b.logos[0]), bg: "none" });
    try { localStorage.setItem("brandkit-brand", b.slug); } catch (e) {}
    history.replaceState(null, "", "#" + b.slug);
    pickers();
    const on = document.querySelector('.pick[aria-selected="true"]');
    if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
    render();
    scrollTo({ top: 0 });
  }
  document.addEventListener("themechange", () => { st.fg = defaultFg(st.logo); pickers(); render(); });
  // Старые ссылки: #платформа и #logo-<id> (открывает нужный логотип).
  let start = decodeURIComponent(location.hash.slice(1)), startLogo = null;
  if (start.startsWith("logo-")) {
    const id = start.slice(5);
    for (const b of D.brands) { const l = b.logos.find((x) => x.id === id); if (l) { start = b.slug; startLogo = l; } }
  }
  try { start = start || localStorage.getItem("brandkit-brand"); } catch (e) {}
  showBrand(D.brands.find((x) => x.slug === start) || D.brands[0]);
  if (startLogo) select(startLogo, false);
})();
