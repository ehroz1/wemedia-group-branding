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

  // ---------- Иконки (набор Lucide, как в bla-bla-text) ----------
  const ICONS = {
    dl: '<path d="M12 15V3M7 10l5 5 5-5M3 17v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65M22 12.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-2.93 1.41-1.41m11.32-11.32 1.41-1.41M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    zip: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18M3 7.5h4M3 12h18M3 16.5h4M17 3v18M17 7.5h4M17 16.5h4"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  const icon = (n) => el("span", { class: "ico", html: ic(n) });
  const paintIcons = (root = document) => $$("[data-i]", root).forEach((n) => { if (!n.firstChild) n.innerHTML = ic(n.dataset.i); });

  // ---------- Тема: как в системе → светлая → тёмная ----------
  function themeButton() {
    const sys = matchMedia("(prefers-color-scheme: dark)");
    const btn = el("button", { class: "btn btn-ghost btn-icon btn-sm", "aria-label": "Сменить тему", style: "width:32px;padding:0" });
    const saved = () => { let s = null; try { s = localStorage.getItem("brandkit-theme"); } catch (e) {} return s === "light" || s === "dark" ? s : "system"; };
    const apply = () => {
      const m = saved(), dark = m === "dark" || (m === "system" && sys.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      const meta = $('meta[name="theme-color"]'); if (meta) meta.content = dark ? "#0a0a0a" : "#ffffff";
      btn.innerHTML = `<span class="ico">${ic(m === "system" ? "monitor" : m === "dark" ? "moon" : "sun")}</span>`;
      btn.title = "Тема: " + (m === "system" ? "как в системе" : m === "dark" ? "тёмная" : "светлая");
      document.dispatchEvent(new Event("themechange"));
    };
    sys.addEventListener("change", () => { if (saved() === "system") apply(); });
    btn.addEventListener("click", () => {
      const next = saved() === "system" ? "light" : saved() === "light" ? "dark" : "system";
      try { next === "system" ? localStorage.removeItem("brandkit-theme") : localStorage.setItem("brandkit-theme", next); } catch (e) {}
      apply();
    });
    apply();
    return btn;
  }

  // ---------- Данные интерфейса ----------
  const USES = [
    { fmt: "png", icon: "image", title: "Презентация и соцсети", sub: "PNG · картинка" },
    { fmt: "svg", icon: "globe", title: "Сайт и дизайн", sub: "SVG · не теряет чёткость" },
    { fmt: "pdf", icon: "print", title: "Печать", sub: "PDF · вектор" },
    { fmt: "jpg", icon: "mail", title: "Почта и Word", sub: "JPG · всегда с фоном" },
    { fmt: "eps", icon: "layers", title: "Типография", sub: "EPS · вектор" },
  ];
  const SIZES = [[1000, "Малый · 1000"], [2000, "Средний · 2000"], [4000, "Большой · 4000"]];
  const grad = (c) => (c.length > 1 ? `linear-gradient(135deg, ${c[0]} 50%, ${c[1]} 50%)` : c[0]);
  const st = { brand: null, logo: null, fg: null, bg: "none", px: 4000, fmt: "png" };
  const goState = { s: "idle" };

  function paintStage(stage, logo, fgKey, bgKey) {
    stage.innerHTML = svg(logo, fgKey);
    stage.style.background = bg(logo, bgKey).color || stageColor(logo, fgKey, "none") || "";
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

  // ---------- Платформы ----------
  function tabs() {
    $("#tabs").replaceChildren(...D.brands.map((b) => {
      const l = b.logos.find((x) => /без подписи/.test(x.name)) || b.logos[0];
      const h = Math.min(28, 36 / Math.sqrt(l.w / l.h));
      return el("button", { class: "tab", style: `--h:${h.toFixed(1)}px`, role: "tab", "data-slug": b.slug, title: b.name, "aria-label": b.name,
        "aria-selected": b === st.brand, onclick: () => showBrand(b), html: svg(l, defaultFg(l)) });
    }));
  }

  const Card = (cls, head, body) => el("section", { class: "card " + (cls || "") }, [head ? el("div", { class: "card-h" }, head) : null, body ? el("div", { class: "card-c" }, body) : null]);
  const Step = (n, title, desc) => el("div", { class: "step-h" }, [el("span", { class: "step-n", text: n }), el("div", {}, [el("div", { class: "card-t", text: title }), desc ? el("div", { class: "card-d", text: desc }) : null])]);

  function logoOpt(l) {
    const stage = el("div", { class: "stage" });
    paintStage(stage, l, l === st.logo ? st.fg : defaultFg(l), l === st.logo ? st.bg : "none");
    return el("button", { class: "opt logo", "data-logo": l.id, "aria-pressed": l === st.logo, type: "button", onclick: () => select(l) }, [stage, el("span", { text: l.name, title: l.name })]);
  }

  function buildBrand() {
    const b = st.brand, nl = b.logos.length;
    const fonts = b.fonts.map((f) => f.family).join(", ");
    const sections = [
      el("div", { class: "grid", id: "logos" }, [
        el("div", { class: "col" }, [
          Card("", Step("1", "Логотип " + b.name, `${nl} ${plural(nl, "вариант", "варианта", "вариантов")} · шрифт ${fonts}`), [el("div", { class: "stage", id: "stage" }), el("div", { class: "thumbs", id: "thumbs" })]),
          Card("", Step("2", "Настройте файл", "Куда вставите логотип, какого цвета и на каком фоне"), el("div", { class: "stack", id: "controls" })),
        ]),
        el("aside", { class: "aside", "aria-label": "Скачать" }, Card("", el("div", {}, [el("div", { class: "card-t", text: "Скачать" }), el("div", { class: "card-d", id: "asideName" })]),
          el("div", { class: "stack", style: "gap:16px", id: "aside" }))),
      ]),
      Card("", el("div", {}, [el("div", { class: "card-t", text: b.fonts.length > 1 ? "Фирменные шрифты" : "Фирменный шрифт" }),
        el("div", { class: "card-d", text: "Скачайте и установите на компьютер — тексты будут в стиле бренда." })]),
        el("div", { class: "list" }, b.fonts.map(fontCard))),
    ];
    sections[1].id = "fonts";
    const mats = materials(b);
    if (mats.length) { mats[0].id = "materials"; }
    $("#view").replaceChildren(...sections, ...mats);
    paintIcons($("#view"));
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
    const lic = fam.license === "OFL" ? ["Свободная лицензия", "ok"] : fam.license === "free" ? ["Бесплатный", "ok"] : ["Нужна лицензия", "warn"];
    const n = fam.files.length;
    return el("div", { class: "fc" }, [
      el("div", { class: "fc-sample", style: `font-family:"${fontFace(fam)}";font-weight:${fam.mainWeight}`, text: "Аа Бб Вв Gg 123 Съешь же ещё этих мягких французских булок" }),
      el("div", { class: "fc-foot" }, [
        el("div", { class: "grow" }, [el("b", { text: fam.family }), el("small", {}, [`${n} ${plural(n, "начертание", "начертания", "начертаний")}`, el("span", { class: "badge " + lic[1], text: lic[0] })])]),
        el("a", { class: "btn btn-outline btn-sm", href: file(fam.zip.url), download: "" }, [icon("dl"), "Скачать", el("span", { class: "meta", text: size(fam.zip.size) })])])]);
  }

  function materials(b) {
    const out = [];
    if (b.video) out.push(Card("", el("div", { class: "sec-h" }, [el("div", {}, [el("div", { class: "card-t", text: "Шаблоны для видео" }), el("div", { class: "card-d", text: "Прозрачная картинка размером с кадр — положите её сверху в программе для монтажа." })]),
      el("a", { class: "btn btn-outline btn-sm", href: file(b.video.zip.url), download: "" }, [icon("zip"), "Все шаблоны", el("span", { class: "meta", text: size(b.video.zip.size) })])]),
      el("div", { class: "list" }, b.video.items.map((v) => el("article", { class: "mc", "data-item": v.id }, [
        el("div", { class: "mc-img", style: v.logoOnly ? "background:#121317" : "" }, el("img", { src: v.preview, alt: v.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [v.name, el("small", { text: v.size })]),
        el("div", { class: "chips" }, v.files.map((f) => el("a", { class: "btn btn-outline btn-sm", href: file(f.url), download: "",
          title: f.key === "guide" ? "Схема зон — для проверки, в видео не вставлять" : "Скачать · " + size(f.size), text: f.key === "guide" ? "Схема" : f.label })))])))));
    if (b.extras) out.push(Card("", el("div", { class: "sec-h" }, [el("div", {}, [el("div", { class: "card-t", text: b.extras.title }), el("div", { class: "card-d", text: b.extras.lead })]),
      el("a", { class: "btn btn-outline btn-sm", href: file(b.extras.zip.url), download: "" }, [icon("zip"), "Всё архивом", el("span", { class: "meta", text: size(b.extras.zip.size) })])]),
      el("div", { class: "list" }, b.extras.items.map((x) => el("article", { class: "mc" }, [
        el("div", { class: "mc-img", style: `background:${x.bg}` }, el("img", { src: x.preview, alt: x.name, loading: "lazy" })),
        el("div", { class: "mc-name" }, [x.name, el("small", { text: x.note })]),
        el("div", { class: "chips" }, x.files.map((f) => el("a", { class: "btn btn-outline btn-sm", href: file(f.url), download: "", title: size(f.size), text: f.label })))])))));
    return out;
  }

  // ---------- Кнопка «Скачать» ----------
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
    const chip = (key, label, dot, on, onclick, none) => el("button", { class: "chip", "data-key": key, title: label, "aria-pressed": on, type: "button", onclick },
      [el("i", { class: none ? "none" : "", style: dot ? `--c:${dot}` : "" }), label]);
    $("#controls").replaceChildren(
      el("div", { class: "field" }, [el("div", { class: "cap" }, "Куда будете вставлять?"),
        el("div", { class: "opts" }, USES.map((u) => {
          const off = u.fmt === "jpg" ? !hasBg : !fmts.includes(u.fmt);
          return el("button", { class: "opt use", "data-fmt": u.fmt, "aria-pressed": u.fmt === st.fmt, disabled: off, type: "button", onclick: () => pickFmt(u.fmt) },
            [icon(u.icon), el("div", {}, [el("b", { text: u.title }), el("small", { text: off ? "для этого логотипа недоступно" : u.sub })]), el("span", { class: "tick" }, icon("check"))]);
        }))]),
      el("div", { class: "field" }, [el("div", { class: "cap" }, ["Цвет логотипа", el("small", { text: fg(l, st.fg).label })]),
        el("div", { class: "chips", id: "fgChips" }, l.fg.map((p) => chip(p.key, p.label, grad(p.colors), p.key === st.fg, () => { st.fg = p.key; update(); })))]),
      l.bg.length > 1 ? el("div", { class: "field" }, [el("div", { class: "cap" }, ["Фон", el("small", { text: bg(l, st.bg).label })]),
        el("div", { class: "chips", id: "bgChips" }, l.bg.map((x) => chip(x.key, x.label, x.color, x.key === st.bg, () => { st.bg = x.key; if (!x.color && st.fmt === "jpg") st.fmt = "png"; update(); }, !x.color)))]) : null,
      isRaster ? el("div", { class: "field" }, [el("div", { class: "cap" }, ["Размер", el("small", { text: "px по длинной стороне" })]),
        el("div", { class: "tabs sm", role: "group" }, SIZES.map(([px, name]) => el("button", { class: "tab", role: "tab", "aria-selected": px === st.px, type: "button", onclick: () => { st.px = px; update(); } }, name)))]) : null);

    const row = (k, v) => el("div", {}, [el("span", { text: k }), el("span", { text: v })]);
    const use = USES.find((u) => u.fmt === st.fmt);
    $("#asideName").textContent = l.name;
    $("#aside").replaceChildren(
      el("div", { class: "sum" }, [row("Для чего", use.title), row("Формат", st.fmt.toUpperCase()), row("Цвет", fg(l, st.fg).label), row("Фон", bg(l, st.bg).label)]),
      el("button", { class: "btn btn-lg btn-block", id: "go", "data-go": "", type: "button", onclick: run }),
      el("div", { class: "row2" }, [
        el("button", { class: "btn btn-outline btn-sm", type: "button", onclick: copyImage }, [icon("copy"), "Скопировать"]),
        el("a", { class: "btn btn-outline btn-sm", href: file(l.zip.url), download: "", title: "Все цвета и форматы одним архивом" }, [icon("zip"), "Всё архивом", el("span", { class: "meta", text: size(l.zip.size) })])]),
      el("div", { class: "sep" }),
      el("div", { class: "row2" }, [
        st.brand.guide ? el("a", { class: "btn btn-outline btn-sm", href: file(st.brand.guide.url), target: "_blank" }, [icon("doc"), "Гайдлайн"]) : null,
        el("a", { class: "btn btn-outline btn-sm", href: file(st.brand.zip.url), download: "", title: `Всё для ${st.brand.name}` }, [icon("zip"), "Вся платформа", el("span", { class: "meta", text: size(st.brand.zip.size) })])]));
    paintIcons($("#controls")); 
  }
  // JPG бывает только с фоном: если фон не выбран, берём тот, на котором логотип виден.
  function pickFmt(f) {
    if (f === "jpg" && st.bg === "none") {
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
  function update() {
    const stage = $("#stage");
    paintStage(stage, st.logo, st.fg, st.bg);
    stage.append(el("span", { class: "stage-tag", text: describe(st.logo) }));
    const th = $("#thumbs");
    th.replaceChildren(...st.brand.logos.map(logoOpt));
    th.hidden = st.brand.logos.length < 2;
    controls();
    paintGo();
  }
  function select(l) {
    if (l !== st.logo) Object.assign(st, { logo: l, fg: defaultFg(l), bg: "none" });
    update();
  }
  function showBrand(b, first) {
    st.brand = b;
    Object.assign(st, { logo: b.logos[0], fg: defaultFg(b.logos[0]), bg: "none" });
    try { localStorage.setItem("brandkit-brand", b.slug); } catch (e) {}
    history.replaceState(null, "", "#" + b.slug);
    $$(".tab[data-slug]").forEach((t) => t.setAttribute("aria-selected", t.dataset.slug === b.slug));
    if (!$(".tab[data-slug]")) tabs();
    const on = $('.tab[aria-selected="true"]'); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
    buildBrand();
    update();
  }

  addEventListener("keydown", (e) => {
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey) {
      const i = D.brands.indexOf(st.brand) + (e.key === "ArrowRight" ? 1 : -1);
      if (D.brands[i]) showBrand(D.brands[i]);
    }
  });
  document.addEventListener("themechange", () => {
    if (!st.brand) return;
    st.fg = defaultFg(st.logo); tabs(); update();
  });
  $$("[data-go-to]").forEach((b) => b.addEventListener("click", () => { const t = document.getElementById(b.dataset.goTo); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }));

  // ---------- Старт ----------
  $("#theme").replaceWith(themeButton());
  $("#all").href = file(D.zip.url);
  $("#allSize").textContent = size(D.zip.size);
  $("#go2").dataset.go = ""; $("#go2").addEventListener("click", run);
  paintIcons(document);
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
})();
