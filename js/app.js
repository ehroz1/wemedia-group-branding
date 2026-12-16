// Бренд-кит WE media group. Выбор платформы стеклянными вкладками, большой предпросмотр
// и панель «Скачать» простыми словами. Готовые файлы берутся из downloads/, остальные
// сочетания цвета и фона собираются прямо в браузере.
(function () {
  "use strict";
  const D = window.BRANDKIT;
  const SLOT = /#C0FF([0-9A-F]{2})/gi;

  // Файлы для скачивания; в превью (без своих файлов) — адрес живого сайта.
  const FILES = window.SITE_FILES || "";
  const file = (u) => FILES + u;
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
    if (cols.some((c) => lum(c) < 0.15)) return "#f5f5f5";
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
    const a = el("a", { href: url, download: name || "", target: FILES ? "_blank" : null });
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
      return;
    }
    if (!canMake(fmt)) { toast("Этот формат есть только в ZIP платформы"); return; }
    if (FILES) { toast("В предпросмотре такой файл не собирается — на сайте он скачается"); return; }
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
  }


  // ---------- Всплывашка ----------
  let tt;
  function toast(text) {
    const t = $("#toast");
    t.textContent = text;
    t.classList.add("is-on");
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove("is-on"), 2600);
  }

  // ---------- Иконки (в стиле SF Symbols: тонкая линия, скруглённые концы) ----------
  const ICONS = {
    dl: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><circle cx="9" cy="10" r="1.7"/><path d="m21 16-4.6-4.6L7 19.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.1 3.2 14.9 0 18M12 3c-3.2 3.1-3.2 14.9 0 18"/>',
    print: '<path d="M7 9V4h10v5M7 17H5.5A2.5 2.5 0 0 1 3 14.5v-3A2.5 2.5 0 0 1 5.5 9h13a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5H17"/><rect x="7" y="14" width="10" height="6.5" rx="1.5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="m3.5 8 8.5 6 8.5-6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    moon: '<path d="M20 14.2A8.2 8.2 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
    copy: '<rect x="9" y="9" width="11.5" height="11.5" rx="3.5"/><path d="M5.5 15.5V7A3.5 3.5 0 0 1 9 3.5h8"/>',
    zip: '<rect x="3" y="4" width="18" height="5.5" rx="2"/><path d="M5 9.5V17a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V9.5M10 13.5h4"/>',
    check: '<path d="m5 12.5 4.6 4.6L19 7.5"/>',
    doc: '<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8l-5-5Z"/><path d="M13.5 3v5H19M9 13h6M9 16.5h4"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  const icon = (n) => el("span", { class: "ico", html: ic(n) });
  const paintIcons = (root = document) => $$("[data-i]", root).forEach((n) => { if (!n.firstChild) n.innerHTML = ic(n.dataset.i); });

  // ---------- Пружина: упругая анимация, как в iOS ----------
  // Кривая перелёта (≈8 %) для CSS: если браузер не знает linear(), остаётся cubic-bezier из таблицы стилей.
  (function () {
    if (!(window.CSS && CSS.supports && CSS.supports("transition-timing-function", "linear(0, 1)"))) return;
    const pts = [];
    for (let i = 0; i <= 36; i++) { const t = i / 36; pts.push((1 - Math.exp(-7 * t) * Math.cos(9.4 * t)).toFixed(3)); }
    pts[pts.length - 1] = "1";
    document.documentElement.style.setProperty("--spring", `linear(${pts.join(",")})`);
  })();
  const SPRING = getComputedStyle(document.documentElement).getPropertyValue("--spring").trim() || "cubic-bezier(.34,1.45,.64,1)";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Преломление: стекло гнёт то, что за ним (Chrome, Edge, Opera) ----------
  // Карту смещения строим по размеру каждой поверхности; в Safari и Firefox остаётся
  // размытие и насыщенность, выглядит чуть проще, но так же чисто.
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
  const refractable = chromium && CSS.supports("backdrop-filter", "blur(1px)");
  let fid = 0;
  const ro = refractable ? new ResizeObserver((es) => es.forEach((e) => refract(e.target))) : null;
  function refract(host) {
    const w = Math.round(host.offsetWidth), h = Math.round(host.offsetHeight);
    if (!w || !h) return;
    const r = Math.min(+host.dataset.refract || 24, h / 2), bezel = Math.min(18, h / 3);
    const map = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>` +
      `<linearGradient id="a" x1="100%" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>` +
      `<linearGradient id="b" x1="0" y1="0" x2="0" y2="100%"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>` +
      `<filter id="f"><feGaussianBlur stdDeviation="${bezel * .55}"/></filter></defs>` +
      `<rect width="${w}" height="${h}" fill="#808080"/>` +
      `<rect width="${w}" height="${h}" rx="${r}" fill="url(#a)"/>` +
      `<rect width="${w}" height="${h}" rx="${r}" fill="url(#b)" style="mix-blend-mode:screen"/>` +
      `<rect x="${bezel}" y="${bezel}" width="${w - 2 * bezel}" height="${h - 2 * bezel}" rx="${Math.max(0, r - bezel / 2)}" fill="#808080" filter="url(#f)"/></svg>`;
    const id = host.dataset.fid || (host.dataset.fid = "lg" + ++fid);
    let f = document.getElementById(id);
    if (!f) {
      $("#filters").insertAdjacentHTML("beforeend", `<svg width="0" height="0"><filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
        `<feImage result="m" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" scale="26" xChannelSelector="R" yChannelSelector="B"/></filter></svg>`);
      f = document.getElementById(id);
    }
    const im = f.querySelector("feImage");
    im.setAttribute("href", "data:image/svg+xml;charset=utf-8," + encodeURIComponent(map));
    im.setAttribute("width", w); im.setAttribute("height", h);
    host.style.backdropFilter = `blur(var(--blur)) saturate(var(--sat)) url(#${id})`;
  }
  function enhance(root = document) {
    paintIcons(root);
    if (!ro) return;
    $$("[data-refract]", root).forEach((h) => { if (!h.dataset.ro) { h.dataset.ro = "1"; ro.observe(h); } });
  }
  // Блик за курсором.
  document.addEventListener("pointermove", (e) => {
    const g = e.target.closest && e.target.closest(".glass");
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty("--mx", e.clientX - r.left + "px");
    g.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });

  // ---------- Тема ----------
  function themeButton() {
    const sys = matchMedia("(prefers-color-scheme: dark)");
    const btn = el("button", { class: "btn btn-icon", title: "Светлая / тёмная тема", "aria-label": "Сменить тему" });
    const apply = (t) => {
      document.documentElement.dataset.theme = t;
      const m = $('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#08090d" : "#f2f3f8";
      btn.innerHTML = `<span class="ico">${ic(t === "dark" ? "sun" : "moon")}</span>`;
      document.dispatchEvent(new Event("themechange"));
    };
    const saved = () => { let s = null; try { s = localStorage.getItem("brandkit-theme"); } catch (e) {} return s === "light" || s === "dark" ? s : null; };
    apply(saved() || (sys.matches ? "dark" : "light"));
    sys.addEventListener("change", () => { if (!saved()) apply(sys.matches ? "dark" : "light"); });
    btn.addEventListener("click", () => { const t = isDark() ? "light" : "dark"; try { localStorage.setItem("brandkit-theme", t); } catch (e) {} apply(t); });
    return btn;
  }

  // ---------- Данные интерфейса ----------
  // Форматы простыми словами: куда будете вставлять логотип.
  const USES = [
    { fmt: "png", icon: "image", color: "#0a84ff", title: "Презентация и соцсети", sub: "PNG · картинка" },
    { fmt: "svg", icon: "globe", color: "#30b565", title: "Сайт и дизайн", sub: "SVG · не теряет чёткость" },
    { fmt: "pdf", icon: "print", color: "#ff8a1f", title: "Печать", sub: "PDF · вектор" },
    { fmt: "jpg", icon: "mail", color: "#ff4f7b", title: "Почта и Word", sub: "JPG · всегда с фоном" },
    { fmt: "eps", icon: "layers", color: "#8a5cf6", title: "Типография", sub: "EPS · вектор" },
  ];
  const SIZES = [[1000, "Малый"], [2000, "Средний"], [4000, "Большой"]];
  const grad = (c) => (c.length > 1 ? `linear-gradient(135deg, ${c[0]} 50%, ${c[1]} 50%)` : c[0]);
  const st = { brand: null, logo: null, fg: null, bg: "none", px: 4000, fmt: "png" };
  const goState = { s: "idle" };

  function paintStage(stage, logo, fgKey, bgKey) {
    stage.innerHTML = svg(logo, fgKey);
    stage.style.background = bg(logo, bgKey).color || stageColor(logo, fgKey, "none");
  }
  const describe = (l) => {
    const f = fg(l, st.fg).label, b = bg(l, st.bg);
    return b.color ? `${f} на «${b.label.toLowerCase()}»` : `${f}, без фона`;
  };
  const sizeNow = () => {
    const r = ready(st.logo, st.fg, st.bg, st.fmt);
    const raster = st.fmt === "png" || st.fmt === "jpg";
    return r && (!raster || st.px === 4000) ? size(r.size) : "";
  };

  // ---------- Вкладки-платформы ----------
  function tabs() {
    $("#tabs").replaceChildren($("#lens"), ...D.brands.map((b) => {
      const l = b.logos.find((x) => /без подписи/.test(x.name)) || b.logos[0];
      const h = Math.min(30, 38 / Math.sqrt(l.w / l.h));
      return el("button", { class: "tab", style: `--h:${h.toFixed(1)}px`, role: "tab", "data-slug": b.slug, title: b.name, "aria-label": b.name,
        "aria-selected": b === st.brand, onclick: () => showBrand(b), html: svg(l, defaultFg(l)) });
    }));
  }
  // Линза плывёт к выбранной вкладке и чуть растягивается в пути.
  let lensAt = null;
  function moveLens(animate) {
    const t = $('.tab[aria-selected="true"]'), lens = $("#lens");
    if (!t) return;
    const to = { x: t.offsetLeft, w: t.offsetWidth };
    lens.style.width = to.w + "px";
    if (animate && lensAt && !calm) {
      const stretch = Math.min(1.18, 1 + Math.abs(to.x - lensAt.x) / 900);
      lens.animate([
        { transform: `translateX(${lensAt.x}px) scale(1, 1)`, width: lensAt.w + "px" },
        { transform: `translateX(${(lensAt.x + to.x) / 2}px) scale(${stretch}, .94)`, width: (lensAt.w + to.w) / 2 + "px", offset: .35 },
        { transform: `translateX(${to.x}px) scale(1, 1)`, width: to.w + "px" },
      ], { duration: 650, easing: SPRING });
    }
    lens.style.transform = `translateX(${to.x}px)`;
    lensAt = to;
    const box = $("#tabs");
    box.scrollTo({ left: to.x - (box.clientWidth - to.w) / 2, behavior: animate && !calm ? "smooth" : "auto" });
  }

  // ---------- Блоки страницы ----------
  function logoThumb(l) {
    const stage = el("div", { class: "stage" });
    paintStage(stage, l, l === st.logo ? st.fg : defaultFg(l), l === st.logo ? st.bg : "none");
    return el("button", { class: "thumb", "data-logo": l.id, "aria-pressed": l === st.logo, onclick: () => select(l) }, [stage, el("span", { text: l.name, title: l.name })]);
  }

  function buildBrand() {
    const b = st.brand, nl = b.logos.length;
    const fonts = b.fonts.map((f) => f.family).join(", ");
    $("#main").replaceChildren(
      el("section", { class: "hero" }, [
        el("div", {}, [el("h1", { text: b.name }), el("p", { class: "muted", text: `${nl} ${plural(nl, "логотип", "логотипа", "логотипов")} · шрифт ${fonts}` })]),
        el("div", { class: "acts" }, [
          b.guide ? el("a", { class: "btn", href: file(b.guide.url), target: "_blank" }, [icon("doc"), "Гайдлайн"]) : null,
          el("a", { class: "btn", href: file(b.zip.url), download: "" }, [icon("zip"), `Всё для ${b.name}`, el("span", { class: "meta", text: size(b.zip.size) })])])]),
      el("section", { class: "studio" }, [
        el("div", { class: "preview card glass", "data-refract": 30 }, [el("div", { class: "stage", id: "stage" }), el("div", { class: "thumbs", id: "thumbs" })]),
        el("aside", { class: "controls card glass", id: "controls", "data-refract": 30, "aria-label": "Скачать логотип" }),
      ]),
      el("section", { class: "sec" }, [
        el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: b.fonts.length > 1 ? "Фирменные шрифты" : "Фирменный шрифт" }),
          el("p", { class: "muted", text: "Скачайте и установите на компьютер — тексты будут в стиле бренда." })])]),
        el("div", { class: "fonts" }, b.fonts.map(fontCard))]),
      ...materials(b));
    enhance($("#main"));
  }

  const faces = new Map();
  function fontFace(fam) {
    if (!faces.has(fam.main)) {
      const name = "pf" + faces.size;
      faces.set(fam.main, name);
      document.head.append(el("style", { text: `@font-face{font-family:"${name}";src:url("${fam.main}") format("woff2");font-display:swap}` }));
    }
    return faces.get(fam.main);
  }
  function fontCard(fam) {
    const lic = fam.license === "OFL" ? ["Свободная лицензия", false] : fam.license === "free" ? ["Бесплатный", false] : ["Нужна лицензия", true];
    const n = fam.files.length;
    return el("article", { class: "fc glass", "data-refract": 30 }, [
      el("div", { class: "fc-sample", style: `font-family:"${fontFace(fam)}";font-weight:${fam.mainWeight}`, text: "Аа Бб Вв Gg 123 Съешь же ещё этих мягких французских булок" }),
      el("div", { class: "fc-foot" }, [
        el("div", { class: "grow" }, [el("b", { text: fam.family }), el("small", {}, [`${n} ${plural(n, "начертание", "начертания", "начертаний")}`, el("span", { class: "lic" + (lic[1] ? " is-paid" : ""), text: lic[0] })])]),
        el("a", { class: "btn", href: file(fam.zip.url), download: "" }, [icon("dl"), "Скачать", el("span", { class: "meta", text: size(fam.zip.size) })])])]);
  }

  function materials(b) {
    const out = [];
    if (b.video) out.push(el("section", { class: "sec" }, [
      el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: "Шаблоны для видео" }), el("p", { class: "muted", text: "Прозрачная картинка размером с кадр — положите её сверху в программе для монтажа." })]),
        el("a", { class: "btn", href: file(b.video.zip.url), download: "" }, [icon("zip"), "Все шаблоны", el("span", { class: "meta", text: size(b.video.zip.size) })])]),
      el("div", { class: "mats" }, b.video.items.map((v) => el("article", { class: "mc glass", "data-item": v.id }, [
        el("div", { class: "mc-img", style: v.logoOnly ? "background:#121317" : "" }, el("img", { src: v.preview, alt: v.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [v.name, el("small", { text: v.size })]),
        el("div", { class: "chips" }, v.files.map((f) => el("a", { class: "btn btn-sm", href: file(f.url), download: "",
          title: f.key === "guide" ? "Схема зон — для проверки, в видео не вставлять" : "Скачать · " + size(f.size), text: f.key === "guide" ? "Схема" : f.label })))])))]));
    if (b.extras) out.push(el("section", { class: "sec" }, [
      el("div", { class: "sec-h" }, [el("div", {}, [el("h2", { text: b.extras.title }), el("p", { class: "muted", text: b.extras.lead })]),
        el("a", { class: "btn", href: file(b.extras.zip.url), download: "" }, [icon("zip"), "Всё архивом", el("span", { class: "meta", text: size(b.extras.zip.size) })])]),
      el("div", { class: "mats" }, b.extras.items.map((x) => el("article", { class: "mc glass" }, [
        el("div", { class: "mc-img", style: `background:${x.bg}` }, el("img", { src: x.preview, alt: x.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [x.name, el("small", { text: x.note })]),
        el("div", { class: "chips" }, x.files.map((f) => el("a", { class: "btn btn-sm", href: file(f.url), download: "", title: size(f.size), text: f.label })))])))]));
    return out;
  }

  // ---------- Панель «Скачать» ----------
  function goLabel() {
    if (goState.s === "busy") return [el("span", { class: "spin" }), "Готовим файл…"];
    if (goState.s === "done") return [icon("check"), "Готово"];
    const sz = sizeNow();
    return [icon("dl"), `Скачать ${st.fmt.toUpperCase()}` + (sz ? ` · ${sz}` : "")];
  }
  function paintGo() {
    for (const b of $$("[data-go]")) { b.dataset.state = goState.s; b.replaceChildren(...goLabel()); }
    $("#dockName").textContent = st.logo.name;
    $("#dockInfo").textContent = describe(st.logo);
  }
  async function run() {
    if (goState.s !== "idle") return;
    goState.s = "busy"; paintGo();
    const t0 = Date.now();
    try { await download(st.logo, st.fg, st.bg, st.fmt, st.px); } catch (e) { toast("Не получилось скачать — попробуйте другой формат"); }
    setTimeout(() => {
      goState.s = "done"; paintGo();
      setTimeout(() => { goState.s = "idle"; paintGo(); }, 1700);
    }, Math.max(0, 450 - (Date.now() - t0)));
  }

  function controls() {
    const l = st.logo;
    const fmts = formats(l, st.fg, st.bg);
    const hasBg = l.bg.some((x) => x.color);
    if (!fmts.includes(st.fmt)) st.fmt = "png";
    const isRaster = st.fmt === "png" || st.fmt === "jpg";
    const go = el("div", { class: "go" }, el("button", { class: "btn btn-tint btn-lg", id: "go", "data-go": "", type: "button", onclick: run }));
    $("#controls").replaceChildren(
      el("div", {}, [el("div", { class: "cap" }, "Куда будете вставлять?"),
        el("div", { class: "uses" }, USES.map((u) => {
          const off = u.fmt === "jpg" ? !hasBg : !fmts.includes(u.fmt);
          return el("button", { class: "use", "data-fmt": u.fmt, "aria-pressed": u.fmt === st.fmt, disabled: off, type: "button",
            onclick: () => pickFmt(u.fmt) }, [el("i", { style: `--c:${u.color}` }, icon(u.icon)),
            el("div", {}, [el("b", { text: u.title }), el("small", { text: off ? "для этого логотипа недоступно" : u.sub })]), el("span", { class: "tick" }, icon("check"))]);
        }))]),
      el("div", { class: "pair" }, [
      el("div", {}, [el("div", { class: "cap" }, ["Цвет логотипа", el("small", { text: fg(l, st.fg).label })]),
          el("div", { class: "swatches", id: "fgChips" }, l.fg.map((p) => el("button", { class: "sw", "data-key": p.key, title: p.label, "aria-label": p.label, "aria-pressed": p.key === st.fg, type: "button",
            style: `--c:${grad(p.colors)}`, onclick: () => { st.fg = p.key; update(); } })))]),
        l.bg.length > 1 ? el("div", {}, [el("div", { class: "cap" }, ["Фон", el("small", { text: bg(l, st.bg).label })]),
          el("div", { class: "swatches", id: "bgChips" }, l.bg.map((x) => el("button", { class: "sw" + (x.color ? "" : " none"), "data-key": x.key, title: x.label, "aria-label": x.label, "aria-pressed": x.key === st.bg, type: "button",
            style: x.color ? `--c:${x.color}` : "", onclick: () => { st.bg = x.key; if (!x.color && st.fmt === "jpg") st.fmt = "png"; update(); } })))]) : null]),
      isRaster ? el("div", {}, [el("div", { class: "cap" }, ["Размер", el("small", { text: "по длинной стороне" })]),
        el("div", { class: "seg" }, SIZES.map(([px, name]) => el("button", { "aria-pressed": px === st.px, type: "button", onclick: () => { st.px = px; update(); } }, [name, el("small", { text: px + " px" })])))]) : null,
      go,
      el("div", { class: "row2" }, [
        el("button", { class: "btn", type: "button", onclick: copyImage }, [icon("copy"), "Скопировать"]),
        el("a", { class: "btn", href: file(l.zip.url), download: "", title: "Все цвета и форматы одним архивом" }, [icon("zip"), "Всё архивом", el("span", { class: "meta", text: size(l.zip.size) })])]));
    enhance($("#controls"));
  }
  // JPG бывает только с фоном: если фон не выбран, берём первый.
  function pickFmt(f) {
    if (f === "jpg" && st.bg === "none") {
      // Фон подбираем так, чтобы логотип был виден: светлому логотипу — тёмный, остальным — белый.
      const light = fg(st.logo, st.fg).colors.every((c) => lum(c) > 0.6);
      const cols = st.logo.bg.filter((x) => x.color);
      const b = (light ? cols.find((x) => x.key === st.logo.darkBg) || cols.find((x) => lum(x.color) < 0.3) : cols.find((x) => lum(x.color) > 0.9)) || cols[0];
      if (b) st.bg = b.key;
    }
    st.fmt = f; update();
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
      toast("Скопировано — можно вставлять в презентацию или чат");
    } catch (e) { toast("Браузер не дал скопировать — нажмите «Скачать»"); }
  }

  // ---------- Обновление экрана ----------
  function update(popStage) {
    const stage = $("#stage");
    paintStage(stage, st.logo, st.fg, st.bg);
    $$(".stage-tag", stage).forEach((n) => n.remove());
    stage.append(el("span", { class: "stage-tag", text: describe(st.logo) }));
    if (popStage && !calm) { stage.classList.remove("pop"); void stage.offsetWidth; stage.classList.add("pop"); }
    const th = $("#thumbs");
    th.replaceChildren(...st.brand.logos.map(logoThumb));
    th.hidden = st.brand.logos.length < 2;
    controls();
    paintGo();
  }
  function select(l) {
    if (l !== st.logo) Object.assign(st, { logo: l, fg: defaultFg(l), bg: "none" });
    update(true);
  }
  function showBrand(b, first) {
    st.brand = b;
    Object.assign(st, { logo: b.logos[0], fg: defaultFg(b.logos[0]), bg: "none" });
    try { localStorage.setItem("brandkit-brand", b.slug); } catch (e) {}
    history.replaceState(null, "", "#" + b.slug);
    $$(".tab").forEach((t) => t.setAttribute("aria-selected", t.dataset.slug === b.slug));
    if (!$(".tab")) tabs();
    moveLens(!first);
    buildBrand();
    update(!first);
    if (!first) scrollTo({ top: Math.min(scrollY, 0), behavior: "auto" });
  }

  addEventListener("keydown", (e) => {
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey) {
      const i = D.brands.indexOf(st.brand) + (e.key === "ArrowRight" ? 1 : -1);
      if (D.brands[i]) showBrand(D.brands[i]);
    }
  });
  addEventListener("resize", () => { lensAt = null; moveLens(false); });
  document.addEventListener("themechange", () => {
    if (!st.brand) return;
    st.fg = defaultFg(st.logo); tabs(); moveLens(false); update();
  });

  // ---------- Старт ----------
  $("#theme").replaceWith(themeButton());
  $("#all").href = file(D.zip.url);
  $("#go2").dataset.go = ""; $("#go2").addEventListener("click", run);
  $("#allSize").textContent = size(D.zip.size);
  enhance(document);
  tabs();
  // Старые ссылки: #платформа и #logo-<id> (открывает нужный логотип).
  let start = decodeURIComponent(location.hash.slice(1)), startLogo = null;
  if (start.startsWith("logo-")) {
    const id = start.slice(5);
    for (const b of D.brands) { const l = b.logos.find((x) => x.id === id); if (l) { start = b.slug; startLogo = l; } }
  }
  try { start = start || localStorage.getItem("brandkit-brand"); } catch (e) {}
  showBrand(D.brands.find((x) => x.slug === start) || D.brands[0], true);
  if (startLogo) select(startLogo);
  (document.fonts && document.fonts.ready || Promise.resolve()).then(() => { lensAt = null; moveLens(false); });
})();
