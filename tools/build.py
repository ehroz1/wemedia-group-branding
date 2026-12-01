#!/usr/bin/env python3
"""Сборка бренд-кита WE media group.

Берёт исходники из source/ (логотипы и шрифты в том виде, в каком их прислали)
и собирает всё, что раздаёт сайт:

  assets/logos/<logo>/  — каждый логотип в 4 вариантах (чёрный и белый, без
                          фона и с фоном) и форматах SVG, PDF, EPS, PNG, JPG;
  assets/fonts/<brand>/ — шрифты, по семейству ZIP-архив;
  assets/preview/       — облегчённые woff2 для образцов шрифтов на сайте;
  assets/extras/        — готовые файлы «Графика» (паттерн, иконки и т.п.);
  downloads/            — ZIP «всё про платформу» и «весь бренд-кит»;
  js/data.js            — описание всего этого для страницы (генерируется).

Нужны: python3 + fonttools + brotli, ghostscript, inkscape, potrace,
imagemagick (convert), rsvg-convert, svgo. Запуск: python3 tools/build.py
"""

import json
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "source"
ASSETS = ROOT / "assets"
DOWNLOADS = ROOT / "downloads"

# Цвета-заглушки в шаблоне SVG: #C0FF00 — первый цвет логотипа, #C0FF01 —
# второй и т.д. Вместо них подставляются цвета нужной версии.
def ph(i: int) -> str:
    return "#C0FF%02X" % i
WHITE = "#FFFFFF"
BLACK = "#000000"
# Цвета edubridge из брендбука.
EB_BLUE, EB_INK, EB_LIME, EB_LIGHT = "#0A34F5", "#121418", "#C8F169", "#5C7CFF"
# Палитра We Kitchen из гайдлайна (HEX). В PDF-исходниках цвета отличаются на
# единицу (#4E3B2C, #CE491C) — подставляем точные значения из гайда.
WK_BROWN, WK_IVORY, WK_MUSTARD, WK_ORANGE, WK_TEAL = "#4E3B2B", "#E8E3C3", "#DEA937", "#CE4A1C", "#0C8E90"
WK_SRC_BROWN, WK_SRC_ORANGE = "#4E3B2C", "#CE491C"  # как лежат в исходном PDF
PNG_SIZE = 4000  # длинная сторона готовых PNG/JPG, px
PAD = 0.2  # поле вокруг логотипа в вариантах с фоном, доля длинной стороны

def _wk(key, label, tag, brown, orange):
    """Двухцветная версия We Kitchen: brown — слот «WE, дверь, подпись», orange — «KIT CHEN»."""
    return {"key": key, "label": label, "tag": tag, "map": {WK_SRC_BROWN: brown, WK_SRC_ORANGE: orange}}


def _wk_mono(key, label, tag, color):
    return {"key": key, "label": label, "tag": tag, "color": color}


# 11 цветовых версий из гайдлайна (по порядку файлов -01 … -11).
WK_FG = [
    _wk("brand", "Основной", "main", WK_BROWN, WK_ORANGE),
    _wk("brown-mustard", "Коричневый + горчичный", "brown-mustard", WK_BROWN, WK_MUSTARD),
    _wk("brown-teal", "Коричневый + бирюзовый", "brown-teal", WK_BROWN, WK_TEAL),
    _wk("ivory-orange", "Светлый + оранжевый", "ivory-orange", WK_IVORY, WK_ORANGE),
    _wk("ivory-mustard", "Светлый + горчичный", "ivory-mustard", WK_IVORY, WK_MUSTARD),
    _wk("ivory-teal", "Светлый + бирюзовый", "ivory-teal", WK_IVORY, WK_TEAL),
    _wk_mono("orange", "Оранжевый", "orange", WK_ORANGE),
    _wk_mono("mustard", "Горчичный", "mustard", WK_MUSTARD),
    _wk_mono("teal", "Бирюзовый", "teal", WK_TEAL),
    _wk_mono("brown", "Коричневый", "brown", WK_BROWN),
    _wk_mono("ivory", "Светлый", "ivory", WK_IVORY),
]
# Все 11 версий без фона + сочетания с фоном, как на странице 10 гайдлайна.
WK_VARIANTS = [(f["key"], "none") for f in WK_FG] + [
    ("brand", "ivory"), ("ivory-orange", "brown"), ("ivory-mustard", "orange"),
    ("ivory-orange", "mustard"), ("ivory", "teal"), ("brown", "ivory"),
]

BRANDS = [
    {
        "id": "wemedia",
        "name": "WE media group",
        "slug": "we-media-group",
        "logos": [
            {"id": "wemedia", "name": "WE media group", "src": "wemedia.svg", "file": "we-media-group"},
        ],
        "fonts": [
            {"family": "Non Bureau Extended", "dir": ".", "glob": "NonBureauExtended-*.otf", "license": "OFL"},
            {"family": "Inter", "dir": "Inter", "glob": "*.ttf", "license": "OFL"},
        ],
    },
    {
        "id": "weproject",
        "name": "WE project",
        "slug": "we-project",
        "logos": [
            {"id": "weproject", "name": "WE project", "src": "weproject.eps", "file": "we-project"},
            {"id": "weproject-media", "name": "weproject.media", "src": "weproject-media.eps"},
            {"id": "creative-asia", "name": "Creative Asia", "src": "creative-asia.png", "traced": True},
        ],
        "fonts": [
            {"family": "Raleway", "dir": "Raleway", "glob": "*.ttf", "license": "OFL"},
        ],
    },
    {
        "id": "thetech",
        "name": "THE TECH",
        "slug": "the-tech",
        "logos": [
            {"id": "thetech", "name": "THE TECH", "src": "thetech.jpg", "traced": True, "file": "the-tech"},
            {"id": "thetech-stacked", "name": "THE TECH — в две строки", "src": "thetech-stacked.jpg", "traced": True, "file": "the-tech-stacked"},
        ],
        "fonts": [
            {"family": "Franklin Gothic", "dir": ".", "glob": "FranklinGothic-*.ttf", "license": "commercial"},
        ],
    },
    {
        "id": "gorod24",
        "name": "Город 24",
        "slug": "gorod24",
        "logos": [
            {"id": "gorod24", "name": "Город 24", "src": "gorod24.eps"},
        ],
        "fonts": [
            {"family": "Bravo Pro", "dir": ".", "glob": "BravoPro.otf", "license": "free"},
        ],
    },
    {
        "id": "office",
        "name": "OFFICE",
        "slug": "office",
        "logos": [
            {"id": "office", "name": "OFFICE", "src": "office.png", "traced": True},
        ],
        "fonts": [
            {"family": "Gotham Pro", "dir": "GothamPro", "glob": "*.ttf", "license": "commercial"},
        ],
    },
    {
        "id": "edubridge",
        "name": "edubridge",
        "slug": "edubridge",
        # Инструкция из бренд-кита: версии логотипа, охранное поле, шрифты.
        "guide": "edubridge-guide.pdf",
        # Готовые оверлеи для видео (source/video/edubridge): логотип уже стоит
        # в кадре на своём месте. Схемы guides/ — только для проверки.
        "video": {
            "dir": "edubridge",
            "instruction": "instruction.md",
            "items": [
                {"id": "reels", "name": "Reels", "size": "1080 × 1920", "note": "Подходит и для YouTube Shorts и TikTok",
                 "white": "reels_overlay_white.png", "color": "reels_overlay_color.png", "guide": "guides/reels_guide.png"},
                {"id": "stories", "name": "Stories", "size": "1080 × 1920",
                 "white": "stories_overlay_white.png", "color": "stories_overlay_color.png", "guide": "guides/stories_guide.png"},
                {"id": "youtube-1080p", "name": "YouTube", "size": "1920 × 1080",
                 "white": "youtube-1080p_overlay_white.png", "color": "youtube-1080p_overlay_color.png", "guide": "guides/youtube-1080p_guide.png"},
                {"id": "youtube-4k", "name": "YouTube 4K", "size": "3840 × 2160",
                 "white": "youtube-4k_overlay_white.png", "color": "youtube-4k_overlay_color.png", "guide": "guides/youtube-4k_guide.png"},
                {"id": "logo", "name": "Логотип для монтажа", "size": "2000 px", "note": "Прозрачный фон, охранное поле уже заложено",
                 "white": "logo_white_2000px.png", "color": "logo_color_2000px.png"},
            ],
        },
        # Фоны из брендбука edubridge (Bridge Blue, Ink, Lime).
        "bg": [
            {"key": "none", "label": "Без фона", "tag": ""},
            {"key": "white", "label": "Белый", "tag": "white", "color": WHITE},
            {"key": "blue", "label": "Bridge Blue", "tag": "blue", "color": EB_BLUE},
            {"key": "ink", "label": "Ink", "tag": "ink", "color": EB_INK},
            {"key": "lime", "label": "Lime", "tag": "lime", "color": EB_LIME},
        ],
        "darkBg": "ink",
        "logos": [
            {
                "id": "edubridge", "name": "edubridge", "src": "edubridge.svg", "file": "edubridge-logo",
                # Пять версий из брендбука: основная, на синем (всё белое),
                # на тёмном (дуга Bridge Light), монохромные Ink и белая.
                "fg": [
                    {"key": "brand", "label": "Основной", "tag": "main"},
                    {"key": "dark", "label": "Для тёмного фона", "tag": "for-dark",
                     "map": {EB_INK: WHITE, EB_BLUE: EB_LIGHT}},
                    {"key": "white", "label": "Белый", "tag": "white", "color": WHITE},
                    {"key": "ink", "label": "Ink", "tag": "ink", "color": EB_INK},
                ],
                "variants": [("brand", "none"), ("brand", "white"), ("white", "blue"), ("dark", "none"),
                             ("dark", "ink"), ("ink", "none"), ("ink", "lime"), ("white", "none")],
                "onDark": "dark",
            },
            {
                "id": "edubridge-arc", "name": "Знак-дуга", "src": "edubridge-arc.svg", "file": "edubridge-arc",
                "fg": [
                    {"key": "brand", "label": "Bridge Blue", "tag": "blue"},
                    {"key": "white", "label": "Белый", "tag": "white", "color": WHITE},
                    {"key": "ink", "label": "Ink", "tag": "ink", "color": EB_INK},
                    {"key": "lime", "label": "Lime", "tag": "lime", "color": EB_LIME},
                ],
                "variants": [("brand", "none"), ("white", "none"), ("ink", "none"), ("lime", "none"),
                             ("white", "blue"), ("lime", "ink"), ("brand", "white")],
            },
            {
                "id": "edubridge-avatar", "name": "Аватар", "src": "edubridge-avatar.svg", "file": "edubridge-avatar",
                "fg": [
                    {"key": "brand", "label": "Основной", "tag": "main"},
                    {"key": "light", "label": "Светлый", "tag": "light", "map": {EB_BLUE: WHITE, WHITE: EB_BLUE}},
                ],
                "bg": [{"key": "none", "label": "Без фона", "tag": ""}],
                "variants": [("brand", "none"), ("light", "none")],
                "onDark": "brand",
                "custom": False,
            },
            {
                "id": "edubridge-favicon", "name": "Фавикон и иконка приложения", "src": "edubridge-favicon.svg",
                "file": "edubridge-favicon",
                "fg": [{"key": "brand", "label": "Основной", "tag": "main"}],
                "bg": [{"key": "none", "label": "Без фона", "tag": ""}],
                "variants": [("brand", "none")],
                "onDark": "brand",
                "custom": False,
            },
        ],
        "fonts": [
            {"family": "Onest", "dir": "Onest", "glob": "*.ttf", "license": "OFL"},
            {"family": "Unbounded", "dir": "Unbounded", "glob": "*.ttf", "license": "OFL"},
        ],
    },
    {
        "id": "wekitchen",
        "name": "We Kitchen",
        "slug": "we-kitchen",
        # Гайдлайн (сжат до ~4 МБ для сайта — оригинал 17 МБ у владельца).
        "guide": "wekitchen-guide.pdf",
        # Паттерн и иконки: готовые файлы без обработки (source/extras/wekitchen).
        "extras": {
            "dir": "wekitchen",
            "title": "Паттерн и иконки",
            "lead": "Фирменная графика We Kitchen: паттерн из «открытой двери» логотипа и набор иконок. Исходники для дизайнера — AI и CDR.",
            "items": [
                {"id": "pattern", "name": "Паттерн", "note": "Прозрачный PNG 4167 × 4167 px — кладётся поверх фона, цвет фона виден сквозь рисунок",
                 "preview": "pattern.png", "bg": WK_IVORY,
                 "files": [("PNG", "pattern.png"), ("AI", "pattern.ai"), ("CDR", "pattern.cdr")]},
                {"id": "icons", "name": "Набор иконок", "note": "Стрелки и значки в стиле бренда · вектор",
                 "preview": "icons.pdf", "bg": WHITE,
                 "files": [("PDF", "icons.pdf"), ("AI", "icons.ai"), ("CDR", "icons.cdr")]},
            ],
        },
        # Фоны — цвета палитры из гайда.
        "bg": [
            {"key": "none", "label": "Без фона", "tag": ""},
            {"key": "ivory", "label": "Vintage Ivory", "tag": "ivory", "color": WK_IVORY},
            {"key": "brown", "label": "Walnut Radio", "tag": "brown", "color": WK_BROWN},
            {"key": "teal", "label": "Analog Teal", "tag": "teal", "color": WK_TEAL},
            {"key": "orange", "label": "Burnt Orange", "tag": "orange", "color": WK_ORANGE},
            {"key": "mustard", "label": "Mustard Gold", "tag": "mustard", "color": WK_MUSTARD},
        ],
        "darkBg": "brown",
        "logos": [
            {
                "id": "wekitchen", "name": "We Kitchen — основной", "src": "wekitchen-primary.pdf", "file": "we-kitchen",
                "fg": WK_FG, "variants": WK_VARIANTS, "onDark": "ivory-orange",
            },
            {
                "id": "wekitchen-short", "name": "We Kitchen — без подписи", "src": "wekitchen-secondary.pdf", "file": "we-kitchen-short",
                "fg": WK_FG, "variants": WK_VARIANTS, "onDark": "ivory-orange",
            },
        ],
        "fonts": [
            {"family": "Gropled", "dir": ".", "glob": "GROPLED-*.TTF", "license": "commercial"},
            {"family": "Helvetica", "dir": ".", "glob": "HELVETICA_*.OTF", "license": "commercial"},
        ],
    },
]

# Версии логотипа по умолчанию. fg — «цвет знака»: brand (фирменные цвета
# исходника) или один цвет на всё; bg — фон (none — прозрачный). tag идёт в
# имя файла. Бренд или логотип может задать свои списки (см. edubridge).
FG_DEFAULT = [
    {"key": "brand", "label": "Фирменный", "tag": "black"},
    {"key": "white", "label": "Белый", "tag": "white", "color": WHITE},
]
BG_DEFAULT = [
    {"key": "none", "label": "Без фона", "tag": ""},
    {"key": "white", "label": "Белый", "tag": "white", "color": WHITE},
    {"key": "black", "label": "Чёрный", "tag": "black", "color": BLACK},
]
VARIANTS_DEFAULT = [("brand", "none"), ("white", "none"), ("brand", "white"), ("white", "black")]

# Трассировка растровых логотипов: во сколько раз увеличить перед potrace
# и насколько размыть (сглаживает «лесенку» пикселей).
TRACE = {
    "office.png": {"alpha": True, "scale": 800, "blur": 9},
    "creative-asia.png": {"alpha": True, "scale": 800, "blur": 8},
    "thetech.jpg": {"alpha": False, "scale": 800, "blur": 4},
    "thetech-stacked.jpg": {"alpha": False, "scale": 400, "blur": 3},
}


def run(*cmd, **kw):
    subprocess.run([str(c) for c in cmd], check=True, capture_output=True, **kw)


def inkscape_plain(src: Path, dst: Path):
    """SVG/PDF → простой SVG, обрезанный точно по рисунку (у многостраничного
    PDF берётся первая страница — у We Kitchen это основной цвет)."""
    run("inkscape", src, "--pdf-page=1", "--export-type=svg", "--export-plain-svg",
        "--export-area-drawing", "--export-text-to-path", "-o", dst)


def trace(src: Path, dst: Path, tmp: Path):
    opt = TRACE[src.name]
    pbm = tmp / (src.stem + ".pbm")
    cmd = ["convert", src]
    cmd += ["-alpha", "extract", "-negate"] if opt["alpha"] else ["-colorspace", "gray"]
    cmd += ["-trim", "+repage", "-filter", "Lanczos", "-resize", f"{opt['scale']}%",
            "-blur", f"0x{opt['blur']}", "-threshold", "50%", pbm]
    run(*cmd)
    raw = tmp / (src.stem + ".potrace.svg")
    run("potrace", "-s", "--flat", "-a", "1.2", "-O", "0.8", "-t", "20", pbm, "-o", raw)
    inkscape_plain(raw, dst)


def detect_color(svg_text: str) -> str:
    """Самый частый непрозрачный цвет в исходнике — «фирменный чёрный»."""
    found = re.findall(r'(?:fill|stroke)(?:=\"|:)\s*(#[0-9a-fA-F]{3,6}|rgb\([^)]*\))', svg_text)
    colors = {}
    for c in found:
        colors[c] = colors.get(c, 0) + 1
    if not colors:
        return "#000000"
    c = max(colors, key=colors.get)
    if c.startswith("rgb"):
        parts = [p.strip() for p in c[4:-1].split(",")]
        vals = [round(float(p[:-1]) * 2.55) if p.endswith("%") else int(p) for p in parts]
        c = "#%02X%02X%02X" % tuple(vals)
    if len(c) == 4:
        c = "#" + "".join(ch * 2 for ch in c[1:])
    c = c.upper()
    # Белый логотип в исходнике (WE media group) — фирменным считаем чёрный.
    return "#000000" if c == WHITE else c


def norm_color(v: str) -> str | None:
    v = v.strip()
    if v in ("none", "transparent", "currentColor") or v.startswith("url("):
        return None
    if v.startswith("rgb"):
        parts = [p.strip() for p in v[v.index("(") + 1:-1].split(",")]
        vals = [round(float(p[:-1]) * 2.55) if p.endswith("%") else int(p) for p in parts[:3]]
        return "#%02X%02X%02X" % tuple(vals)
    if re.fullmatch(r"#[0-9a-fA-F]{3}", v):
        v = "#" + "".join(ch * 2 for ch in v[1:])
    return v.upper() if v.startswith("#") else {"white": WHITE, "black": BLACK}.get(v.lower(), v)


def to_template(plain: Path) -> tuple[str, float, float, list[str]]:
    """Шаблон: каждый цвет исходника → своя заглушка ph(i), viewBox от 0,0.
    Возвращает ещё список исходных цветов в порядке заглушек."""
    ET.register_namespace("", "http://www.w3.org/2000/svg")
    tree = ET.parse(plain)
    root = tree.getroot()
    vb = [float(v) for v in root.get("viewBox").split()]
    palette: list[str] = []

    def slot(v: str) -> str:
        c = norm_color(v)
        if c is None:
            return v
        if c not in palette:
            palette.append(c)
        return ph(palette.index(c))

    # Корень с fill="none" (так в исходнике WE media group) — снимаем, иначе
    # элементы без своего fill пропадут.
    if root.get("fill") == "none":
        del root.attrib["fill"]
    for el in root.iter():
        for attr in ("fill", "stroke"):
            v = el.get(attr)
            if v:
                el.set(attr, slot(v))
        style = el.get("style")
        if style:
            style = re.sub(r"(fill|stroke):\s*([^;]+)", lambda m: f"{m.group(1)}:{slot(m.group(2))}", style)
            el.set("style", style)
        for attr in list(el.attrib):
            if attr in ("id",) or attr.startswith("{http://www.inkscape.org") or attr.startswith("{http://sodipodi"):
                del el.attrib[attr]
    if not palette:
        palette.append(BLACK)
    if not root.get("fill"):
        root.set("fill", ph(0))
    inner = "".join(ET.tostring(ch, encoding="unicode") for ch in root)
    inner = re.sub(r'\sxmlns(:\w+)?="[^"]+"', "", inner)
    # fill корня переносим на обёртку — у шаблона свой корень.
    w, h = vb[2], vb[3]
    body = f'<g fill="{root.get("fill")}" transform="translate({-vb[0]:.4f} {-vb[1]:.4f})">{inner}</g>'
    return body, w, h, palette


def paint(body: str, colors: list[str] | None) -> str:
    if colors is None:
        return body
    return re.sub(r"#C0FF([0-9A-F]{2})", lambda m: colors[int(m.group(1), 16)], body)


def svg_doc(body: str, w: float, h: float, colors: list[str] | None, bg: str | None) -> str:
    content = paint(body, colors)
    if bg is None:
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.2f}" height="{h:.2f}" '
                f'viewBox="0 0 {w:.4f} {h:.4f}">{content}</svg>')
    p = PAD * max(w, h)
    W, H = w + 2 * p, h + 2 * p
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W:.2f}" height="{H:.2f}" '
            f'viewBox="0 0 {W:.4f} {H:.4f}"><rect width="{W:.4f}" height="{H:.4f}" fill="{bg}"/>'
            f'<g transform="translate({p:.4f} {p:.4f})">{content}</g></svg>')


def raster_size(w, h, long_side):
    if w >= h:
        return long_side, max(1, round(h * long_side / w))
    return max(1, round(w * long_side / h)), long_side


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


def fsize(p: Path) -> int:
    return p.stat().st_size


def build_logo(brand, logo, tmp: Path):
    src = SRC / "logos" / logo["src"]
    plain = tmp / f"{logo['id']}.plain.svg"
    if src.suffix == ".eps":
        pdf = tmp / f"{logo['id']}.pdf"
        # -dNoOutputFonts: надписи сразу в кривые — иначе inkscape подменит
        # шрифт, которого нет в системе, и текст «поедет».
        run("gs", "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-dEPSCrop", "-dNoOutputFonts",
            "-sDEVICE=pdfwrite", f"-sOutputFile={pdf}", src)
        inkscape_plain(pdf, plain)
        color = detect_color(plain.read_text())
    elif src.suffix == ".svg":
        inkscape_plain(src, plain)
        color = detect_color(src.read_text())
    elif src.suffix == ".pdf":
        inkscape_plain(src, plain)
        color = detect_color(plain.read_text())
    else:
        trace(src, plain, tmp)
        color = "#000000"

    body, w, h, source_palette = to_template(plain)
    # Фирменные цвета: у одноцветного логотипа — «фирменный чёрный» из
    # исходника, у многоцветного — все его цвета как есть.
    brand_colors = source_palette if len(source_palette) > 1 else [color]
    n = len(brand_colors)

    def resolve(preset):
        if "color" in preset:
            return [preset["color"]] * n
        if "map" in preset:
            return [preset["map"].get(c, c) for c in source_palette]
        return list(brand_colors)

    fg_presets = [{**p, "colors": resolve(p)} for p in logo.get("fg", FG_DEFAULT)]
    bg_presets = logo.get("bg", brand.get("bg", BG_DEFAULT))
    fg_by, bg_by = {p["key"]: p for p in fg_presets}, {p["key"]: p for p in bg_presets}

    out = ASSETS / "logos" / logo["id"]
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    base = logo.get("file", logo["id"])

    variants = {}
    for fg_key, bg_key in logo.get("variants", VARIANTS_DEFAULT):
        fgp, bgp = fg_by[fg_key], bg_by[bg_key]
        colors, bg = fgp["colors"], bgp.get("color")
        vid = fgp["tag"] + (f"-on-{bgp['tag']}" if bg else "")
        stem = out / f"{base}_{vid}"
        svg = stem.with_suffix(".svg")
        svg.write_text(svg_doc(body, w, h, colors, bg))
        run("svgo", "-q", "--multipass", "-i", svg, "-o", svg)
        pdf, eps, png = stem.with_suffix(".pdf"), stem.with_suffix(".eps"), stem.with_suffix(".png")
        run("inkscape", svg, "--export-type=pdf", "--export-text-to-path", "-o", pdf)
        run("inkscape", svg, "--export-type=eps", "--export-text-to-path", "-o", eps)
        sw = w + (2 * PAD * max(w, h) if bg else 0)
        sh = h + (2 * PAD * max(w, h) if bg else 0)
        pw, ph_ = raster_size(sw, sh, PNG_SIZE)
        run("rsvg-convert", "-w", pw, "-h", ph_, svg, "-o", png)
        files = {"svg": svg, "pdf": pdf, "eps": eps, "png": png}
        if bg:
            jpg = stem.with_suffix(".jpg")
            run("convert", png, "-background", bg, "-flatten", "-quality", "92", jpg)
            files["jpg"] = jpg
        variants[vid] = {
            "fg": fg_key,
            "bg": bg_key,
            "px": [pw, ph_],
            "files": {k: {"url": rel(f), "size": fsize(f)} for k, f in files.items()},
        }

    # Всё про один логотип — одним архивом, по папкам форматов.
    zpath = out / f"{base}_all-formats.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for vid, v in variants.items():
            for fmt, f in v["files"].items():
                z.write(ROOT / f["url"], f"{logo['name'].replace('—', '-')}/{fmt.upper()}/{Path(f['url']).name}")

    # Шаблон — для раскраски в свой цвет и предпросмотра прямо на странице.
    return {
        "id": logo["id"],
        "name": logo["name"],
        "file": base,
        "traced": bool(logo.get("traced")),
        "w": round(w, 2),
        "h": round(h, 2),
        "pad": PAD,
        "template": svg_doc(body, w, h, None, None),
        "fg": [{k: p[k] for k in ("key", "label", "tag", "colors")} for p in fg_presets],
        "bg": [{"key": p["key"], "label": p["label"], "tag": p["tag"], "color": p.get("color")} for p in bg_presets],
        "onDark": logo.get("onDark", "white"),
        "darkBg": logo.get("darkBg", brand.get("darkBg", "black")),
        "custom": logo.get("custom", True),
        "variants": variants,
        "zip": {"url": rel(zpath), "size": fsize(zpath)},
    }


STYLE_NAMES = [
    ("boldoblique", "Bold Oblique", 700, True), ("lightoblique", "Light Oblique", 300, True),
    ("oblique", "Oblique", 400, True),
    ("extrabolditalic", "ExtraBold Italic", 800, True), ("extralightitalic", "ExtraLight Italic", 200, True),
    ("semibolditalic", "SemiBold Italic", 600, True), ("blackitalic", "Black Italic", 900, True),
    ("bolditalic", "Bold Italic", 700, True), ("mediumitalic", "Medium Italic", 500, True),
    ("lightitalic", "Light Italic", 300, True), ("thinitalic", "Thin Italic", 100, True),
    ("extrabold", "ExtraBold", 800, False), ("extralight", "ExtraLight", 200, False),
    ("semibold", "SemiBold", 600, False), ("black", "Black", 900, False), ("bold", "Bold", 700, False),
    ("medium", "Medium", 500, False), ("light", "Light", 300, False), ("thin", "Thin", 100, False),
    ("demi", "Demi", 600, False), ("italic", "Italic", 400, True), ("regular", "Regular", 400, False),
]

PREVIEW_TEXT = ("АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя"
                "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
                " .,:;!?-–—«»\"'()&@#%№/+=*")


def font_style(path: Path):
    f = TTFont(path)
    name = f["name"]
    sub = (name.getDebugName(17) or name.getDebugName(2) or "Regular").strip()
    variable = "fvar" in f
    stem = path.stem.lower().replace("-", "").replace("_", "")
    label, weight, italic = sub, f["OS/2"].usWeightClass, bool(f["OS/2"].fsSelection & 1)
    for key, lab, wgt, it in STYLE_NAMES:
        if stem.endswith(key):
            label, weight, italic = lab, wgt, it
            break
    else:
        if variable:
            label = "Variable Italic" if "italic" in stem else "Variable"
    extra = ""
    m = re.search(r"_(\d+)pt", path.stem)
    if m:
        extra = f" · {m.group(1)}pt"
    if "narrow" in stem:
        extra += " · Narrow"
    if "cond" in stem:
        extra += " · Condensed"
    return {"label": label + extra, "weight": weight, "italic": italic, "variable": variable}


def opsz(label: str) -> int:
    m = re.search(r"(\d+)pt", label)
    return int(m.group(1)) if m else 0


def build_fonts(brand):
    out_root = ASSETS / "fonts" / brand["id"]
    if out_root.exists():
        shutil.rmtree(out_root)
    prev_root = ASSETS / "preview"
    prev_root.mkdir(parents=True, exist_ok=True)
    families = []
    for fam in brand["fonts"]:
        src_dir = SRC / "fonts" / brand["id"] / fam["dir"]
        files = sorted(src_dir.glob(fam["glob"]))
        fam_slug = fam["family"].replace(" ", "")
        out = out_root / fam_slug
        out.mkdir(parents=True)
        items = []
        for f in files:
            dst = out / f.name
            shutil.copy2(f, dst)
            st = font_style(f)
            prev = prev_root / f"{fam_slug}-{re.sub(r'[^A-Za-z0-9]+', '-', f.stem)}.woff2"
            opts = subset.Options()
            opts.flavor = "woff2"
            opts.layout_features = ["*"]
            fnt = TTFont(f)
            sub = subset.Subsetter(opts)
            sub.populate(text=PREVIEW_TEXT)
            sub.subset(fnt)
            fnt.flavor = "woff2"
            fnt.save(prev)
            items.append({**st, "file": f.name, "url": rel(dst), "size": fsize(dst), "preview": rel(prev)})
        lic = src_dir / "OFL.txt"
        if lic.exists():
            shutil.copy2(lic, out / "OFL.txt")
        # Порядок: сначала обычные, по жирности; вариативные в конце.
        items.sort(key=lambda i: (i["variable"], opsz(i["label"]), i["italic"], i["weight"]))
        zpath = out_root / f"{fam_slug}.zip"
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
            for p in sorted(out.iterdir()):
                z.write(p, f"{fam['family']}/{p.name}")
        # Образец на карточке — обычное начертание (или ближайшее к 400/500).
        statics = [i for i in items if not i["variable"] and not i["italic"]] or items
        main = min(statics, key=lambda i: (opsz(i["label"]), abs(i["weight"] - 500)))
        families.append({
            "family": fam["family"],
            "license": fam["license"],
            "files": items,
            "main": main["preview"],
            "mainWeight": main["weight"],
            "zip": {"url": rel(zpath), "size": fsize(zpath)},
        })
    return families


def build_video(brand):
    """Шаблоны для наложения в видео: копии файлов, превью и общий ZIP."""
    cfg = brand.get("video")
    if not cfg:
        return None
    src = SRC / "video" / cfg["dir"]
    out = ASSETS / "video" / brand["id"]
    out.mkdir(parents=True)
    items = []
    for it in cfg["items"]:
        files = []
        for key, label in (("white", "Белый"), ("color", "Цветной"), ("guide", "Схема зон")):
            if not it.get(key):
                continue
            dst = out / it[key]
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src / it[key], dst)
            files.append({"key": key, "label": label, "url": rel(dst), "size": fsize(dst)})
        # Превью: схема зон (в ней логотип на месте), а у логотипа — он сам.
        prev = out / "preview" / f"{it['id']}.png"
        prev.parent.mkdir(exist_ok=True)
        run("convert", src / (it.get("guide") or it["white"]), "-resize", "720x720>", "-strip", prev)
        w, h = (int(v) for v in subprocess.run(["identify", "-format", "%w %h", str(src / it["white"])],
                                               capture_output=True, text=True, check=True).stdout.split())
        items.append({"id": it["id"], "name": it["name"], "size": it["size"], "note": it.get("note", ""),
                      "w": w, "h": h, "logoOnly": not it.get("guide"),
                      "preview": rel(prev), "files": files})
    instruction = (src / cfg["instruction"]).read_text()
    shutil.copy2(src / cfg["instruction"], out / "Инструкция.md")
    zpath = out / f"{brand['slug']}_video-templates.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(out.rglob("*")):
            if p.is_file() and p != zpath and "preview" not in p.parts:
                z.write(p, f"{brand['name']} — шаблоны для видео/{p.relative_to(out).as_posix()}")
    return {"items": items, "instruction": instruction, "zip": {"url": rel(zpath), "size": fsize(zpath)}}


def build_extras(brand):
    """Готовые файлы «Графика» (паттерн, иконки): копии, превью и общий ZIP."""
    cfg = brand.get("extras")
    if not cfg:
        return None
    src = SRC / "extras" / cfg["dir"]
    out = ASSETS / "extras" / brand["id"]
    (out / "preview").mkdir(parents=True)
    items = []
    for it in cfg["items"]:
        files = []
        for label, name in it["files"]:
            dst = out / f"{brand['slug']}_{name}"
            shutil.copy2(src / name, dst)
            files.append({"label": label, "url": rel(dst), "size": fsize(dst)})
        # Превью: рисунок на фирменном фоне (паттерн прозрачный, без фона его не видно).
        prev = out / "preview" / f"{it['id']}.png"
        srcp = src / it["preview"]
        pre = ["-density", "100"] if srcp.suffix == ".pdf" else []
        run("convert", *pre, f"{srcp}[0]", "-background", it["bg"], "-alpha", "remove", "-alpha", "off",
            "-resize", "900x900>", "-strip", prev)
        items.append({"id": it["id"], "name": it["name"], "note": it.get("note", ""),
                      "bg": it["bg"], "preview": rel(prev), "files": files})
    zpath = out / f"{brand['slug']}_graphics.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(out.iterdir()):
            if p.is_file() and p != zpath:
                z.write(p, f"{brand['name']} — {cfg['title']}/{p.name}")
    return {"title": cfg["title"], "lead": cfg["lead"], "items": items,
            "zip": {"url": rel(zpath), "size": fsize(zpath)}}


def main():
    for d in (ASSETS, DOWNLOADS):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)
    data = {"brands": []}
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        for brand in BRANDS:
            logos = [build_logo(brand, l, tmp) for l in brand["logos"]]
            fonts = build_fonts(brand)
            print(f"✓ {brand['name']}: логотипов {len(logos)}, семейств шрифтов {len(fonts)}")
            entry = {"id": brand["id"], "name": brand["name"], "slug": brand["slug"]}
            if brand.get("guide"):
                gdir = ASSETS / "guides"
                gdir.mkdir(exist_ok=True)
                g = gdir / brand["guide"]
                shutil.copy2(SRC / "guides" / brand["guide"], g)
                entry["guide"] = {"url": rel(g), "size": fsize(g)}
            video = build_video(brand)
            if video:
                entry["video"] = video
            extras = build_extras(brand)
            if extras:
                entry["extras"] = extras
            data["brands"].append({**entry,
                                   "logos": logos, "fonts": fonts})

    # ZIP по платформе: все логотипы во всех видах + шрифты.
    everything = DOWNLOADS / "wemedia-group_brand-kit.zip"
    with zipfile.ZipFile(everything, "w", zipfile.ZIP_DEFLATED) as zall:
        for b in data["brands"]:
            zpath = DOWNLOADS / f"{b['slug']}_brand-kit.zip"
            with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
                for l in b["logos"]:
                    for v in l["variants"].values():
                        for fmt, f in v["files"].items():
                            arc = f"Логотипы/{l['name'].replace('—', '-')}/{fmt.upper()}/{Path(f['url']).name}"
                            z.write(ROOT / f["url"], f"{b['name']}/{arc}")
                            zall.write(ROOT / f["url"], f"WE media group — бренд-кит/{b['name']}/{arc}")
                for fam in b["fonts"]:
                    fam_dir = ROOT / Path(fam["files"][0]["url"]).parent
                    for p in sorted(fam_dir.iterdir()):
                        arc = f"Шрифты/{fam['family']}/{p.name}"
                        z.write(p, f"{b['name']}/{arc}")
                        zall.write(p, f"WE media group — бренд-кит/{b['name']}/{arc}")
                if b.get("video"):
                    with zipfile.ZipFile(ROOT / b["video"]["zip"]["url"]) as vz:
                        for name in vz.namelist():
                            data_ = vz.read(name)
                            arc = "Видео/" + name.split("/", 1)[1]
                            z.writestr(f"{b['name']}/{arc}", data_)
                            zall.writestr(f"WE media group — бренд-кит/{b['name']}/{arc}", data_)
                if b.get("extras"):
                    with zipfile.ZipFile(ROOT / b["extras"]["zip"]["url"]) as ez:
                        for name in ez.namelist():
                            data_ = ez.read(name)
                            arc = "Графика/" + name.split("/", 1)[1]
                            z.writestr(f"{b['name']}/{arc}", data_)
                            zall.writestr(f"WE media group — бренд-кит/{b['name']}/{arc}", data_)
                if b.get("guide"):
                    g = ROOT / b["guide"]["url"]
                    z.write(g, f"{b['name']}/{g.name}")
                    zall.write(g, f"WE media group — бренд-кит/{b['name']}/{g.name}")
            b["zip"] = {"url": rel(zpath), "size": fsize(zpath)}
    data["zip"] = {"url": rel(everything), "size": fsize(everything)}

    js = ("// Сгенерировано tools/build.py — руками не править.\n"
          f"window.BRANDKIT = {json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n")
    (ROOT / "js" / "data.js").write_text(js)
    print(f"✓ Весь бренд-кит: {fsize(everything) / 1e6:.1f} МБ")


if __name__ == "__main__":
    main()
