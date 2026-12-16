// Общие функции прототипов: данные бренд-кита, отрисовка логотипа в любом
// цвете, скачивание готового файла или сборка его в браузере.
(function () {
  "use strict";
  const D = window.BRANDKIT;
  const SLOT = /#C0FF([0-9A-F]{2})/gi;

  // Где лежат файлы для скачивания: рядом с сайтом или (в превью) на живом сайте.
  const FILES = window.PROTO_FILES || "../";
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
    const a = el("a", { href: url, download: name || "", target: window.PROTO_FILES ? "_blank" : null });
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
    if (window.PROTO_FILES) { toast("В превью такой файл не собирается — на сайте он скачается"); return; }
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
      document.head.append(el("style", { text: `@font-face{font-family:"${name}";src:url("../${fam.main}") format("woff2");font-display:swap}` }));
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

  // Тема: переключатель «луна».
  function themeButton() {
    const saved = localStorage.getItem("proto-theme");
    const set = (t) => { document.documentElement.dataset.theme = t; localStorage.setItem("proto-theme", t); document.dispatchEvent(new Event("themechange")); };
    if (saved) document.documentElement.dataset.theme = saved;
    else if (matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.dataset.theme = "dark";
    return el("button", { class: "btn btn-icon btn-ghost", title: "Светлая / тёмная тема", "aria-label": "Сменить тему",
      onclick: () => set(isDark() ? "light" : "dark") }, el("span", { class: "i i-moon" }));
  }

  function tile(logo) {
    let fgKey = defaultFg(logo);
    const stage = el("div", { class: "stage" });
    const dots = el("div", { class: "dots", role: "group", "aria-label": "Цвет" });
    const shown = logo.fg.slice(0, 5);
    const png = el("button", { class: "btn btn-primary btn-sm", "data-act": "png", onclick: () => download(logo, fgKey, "none", "png") },
      [el("span", { class: "i i-dl" }), el("span", { text: "PNG" })]);
    const sv = el("button", { class: "btn btn-sm", "data-act": "svg", onclick: () => download(logo, fgKey, "none", "svg") }, "SVG");
    const more = el("button", { class: "btn btn-sm btn-icon", "data-act": "more", title: "Фон и другие форматы", "aria-label": "Фон и другие форматы",
      onclick: (e) => openPop(e.currentTarget, logo, () => fgKey) }, el("span", { class: "i i-more" }));
    function paint() {
      stage.innerHTML = svg(logo, fgKey);
      stage.style.background = stageColor(logo, fgKey, "none");
      for (const d of dots.children) d.setAttribute("aria-pressed", d.dataset.key === fgKey);
      const p = fg(logo, fgKey);
      png.title = `PNG без фона, 4000 px — ${p.label}`;
    }
    for (const p of shown) {
      dots.append(el("button", { class: "dot", "data-key": p.key, title: p.label, "aria-label": p.label,
        style: `--c:${p.colors.length > 1 ? `linear-gradient(135deg, ${p.colors[0]} 50%, ${p.colors[1]} 50%)` : p.colors[0]}`,
        onclick: () => { fgKey = p.key; paint(); } }));
    }
    if (logo.fg.length > shown.length) dots.append(el("span", { class: "muted", style: "font-size:12px;align-self:center", text: "+" + (logo.fg.length - shown.length) }));
    document.addEventListener("themechange", () => { fgKey = defaultFg(logo); paint(); });
    paint();
    return el("div", { class: "tile", "data-logo": logo.id }, [stage,
      el("div", { class: "tile-row" }, [el("div", { class: "tile-name", text: logo.name, title: logo.name })]),
      el("div", { class: "tile-row" }, [dots]),
      el("div", { class: "tile-dl" }, [png, sv, more])]);
  }

  // Поповер «⋯»: все цвета, фон, размер и любой формат — каждая кнопка формата сразу скачивает.
  function openPop(anchor, logo, getFg) {
    closePop();
    let fgKey = getFg(), bgKey = "none", px = 4000;
    const scrim = el("div", { class: "pop-scrim", onclick: closePop });
    const pop = el("div", { class: "pop", role: "dialog", "aria-label": "Скачать с фоном или в другом формате" });
    const fgDots = el("div", { class: "dots" }), bgDots = el("div", { class: "dots" }), fm = el("div", { class: "fmts" }), sz = el("div", { class: "sizes" });
    function render() {
      fgDots.replaceChildren(...logo.fg.map((p) => el("button", { class: "dot", title: p.label, "aria-label": p.label, "aria-pressed": p.key === fgKey,
        style: `--c:${p.colors.length > 1 ? `linear-gradient(135deg, ${p.colors[0]} 50%, ${p.colors[1]} 50%)` : p.colors[0]}`, onclick: () => { fgKey = p.key; render(); } })));
      bgDots.replaceChildren(...logo.bg.map((b) => el("button", { class: "dot" + (b.color ? "" : " is-none"), title: b.label, "aria-label": b.label,
        "aria-pressed": b.key === bgKey, style: b.color ? `--c:${b.color}` : "", onclick: () => { bgKey = b.key; render(); } })));
      sz.replaceChildren(...[1000, 2000, 4000].map((s) => el("button", { class: "btn btn-sm", "aria-pressed": s === px, text: s + " px", onclick: () => { px = s; render(); } })));
      fm.replaceChildren(...formats(logo, fgKey, bgKey).map((f) => el("button", { class: "btn btn-sm" + (f === "png" ? " btn-primary" : ""), "data-fmt": f,
        onclick: () => { download(logo, fgKey, bgKey, f, px); closePop(); } }, [el("span", { class: "i i-dl" }), el("span", { text: f.toUpperCase() })])));
    }
    render();
    pop.append(el("div", { class: "grp" }, [el("h4", { text: "Цвет" }), fgDots]), el("div", { class: "grp" }, [el("h4", { text: "Фон" }), bgDots]),
      el("div", { class: "grp" }, [el("h4", { text: "Размер PNG / JPG" }), sz]), el("div", {}, [el("h4", { text: "Скачать" }), fm]));
    document.body.append(scrim, pop);
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.min(innerWidth - 292, Math.max(8, r.right - 280)) + "px";
    pop.style.top = (r.bottom + 6 + 330 > innerHeight ? Math.max(8, r.top - 330) : r.bottom + 6) + "px";
    addEventListener("keydown", escClose);
  }
  function escClose(e) { if (e.key === "Escape") closePop(); }
  function closePop() { document.querySelectorAll(".pop,.pop-scrim").forEach((n) => n.remove()); removeEventListener("keydown", escClose); }

  function extrasBlock(b) {
    const extras = [];
    if (b.video) extras.push(["Шаблоны для видео", `${b.video.items.length} шт · Reels, Stories, YouTube`, b.video.items.map((v) => v.preview), b.video.zip,
      b.video.items.map((v) => [v.name, v.size, v.files])]);
    if (b.extras) extras.push([b.extras.title, b.extras.items.map((i) => i.name).join(", "), b.extras.items.map((i) => i.preview), b.extras.zip,
      b.extras.items.map((i) => [i.name, "", i.files])]);
    if (!extras.length) return null;
    return (el("div", { class: "more" }, [el("h3", { text: "Ещё материалы" }), ...extras.map(([t, s, imgs, zip, items]) =>
      el("details", { class: "more-item" }, [
        el("summary", { class: "more-row" }, [el("div", { class: "thumbs" }, imgs.slice(0, 2).map((src) => el("img", { src: "../" + src, alt: "", loading: "lazy" }))),
          el("div", { class: "t" }, [el("b", { text: t }), el("span", { class: "muted", text: s })]),
          el("span", { class: "i i-chev" })]),
        el("div", { class: "more-list" }, [
          ...items.map(([name, sz, files]) => el("div", { class: "more-li" }, [el("span", { class: "n" }, [name, sz ? el("span", { class: "muted", text: " · " + sz }) : null]),
            el("span", { class: "fl" }, files.map((f) => el("a", { class: "btn btn-sm", href: file(f.url), download: "", title: size(f.size) }, f.label || f.key)))])),
          zip ? el("a", { class: "btn btn-sm btn-ghost", href: file(zip.url), download: "" }, [el("span", { class: "i i-dl" }), "Всё одним ZIP", el("span", { class: "meta", text: size(zip.size) })]) : null,
        ])]))]));
  }

  if (window.PROTO_FILES) document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="http"]');
    if (a) a.target = "_blank";
  }, true);
  window.P = { file, D, $, $$, el, plural, size, isDark, fg, bg, defaultFg, stageColor, svg, ready, formats, download, toast, fontRow, fontFace, themeButton, save, tile, extrasBlock };
})();
