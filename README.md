# Бренд-кит WE media group

Сайт, где собраны логотипы и фирменные шрифты всех медиаплатформ группы:
WE media group, WE project (weproject.media, Creative Asia), THE TECH,
Город 24, OFFICE, edubridge, We Kitchen.

На сайте можно:

- скачать любой логотип в **SVG, PDF, EPS** (вектор) и **PNG, JPG** (растр);
- выбрать цвет — фирменный, белый или **любой свой**;
- выбрать фон — прозрачный, белый, чёрный или свой;
- выбрать размер картинки (512–8000 px);
- скачать всё по логотипу, по платформе или весь бренд-кит одним ZIP;
- скачать шрифты — семейством (ZIP) или каждое начертание отдельно;
- скачать готовую графику платформы (у We Kitchen — паттерн и набор иконок
  в PNG/PDF/AI/CDR) и PDF-гайдлайн;
- скопировать прямую ссылку на файл или на раздел платформы.

Внешний вид — как у picta.cc (светлая / тёмная тема, те же шрифты и кнопки).

## Как устроено

- `source/` — исходники в том виде, в каком их прислали (EPS, SVG, PDF, PNG,
  JPG, шрифты, `extras/` — готовая графика, `guides/` — гайдлайны).
  **Сюда кладём новые логотипы и шрифты.**
- `tools/build.py` — собирает из исходников всё остальное: `assets/`,
  `downloads/`, `js/data.js`. Эти папки руками не правим.
- `index.html`, `css/styles.css`, `js/app.js` — сама страница, без сборки и
  фреймворков.

Логотипы We Kitchen — векторные PDF (первая страница каждого файла: основной
цвет; остальные цветовые версии из гайдлайна собираются из неё по палитре).
PDF-гайдлайн We Kitchen сжат до ~4,5 МБ (оригинал 17 МБ — у владельца).

Логотипы OFFICE, THE TECH (обе версии) и Creative Asia пришли только
картинками, их векторные версии получены трассировкой (potrace). Если найдутся
оригиналы в AI/EPS/SVG — положите их в `source/logos/` и пересоберите.

## Пересборка

Нужны: Python 3 с `fonttools` и `brotli`, `ghostscript`, `inkscape`,
`potrace`, `imagemagick`, `librsvg2-bin` (rsvg-convert), `svgo` (npm).

```sh
python3 tools/build.py
```

## Публикация

Адрес: **https://wemedia-group-branding.picta.cc** (файл `CNAME`).

GitHub Pages: Settings → Pages → Deploy from a branch → ветка с сайтом,
папка `/ (root)`. У домена picta.cc — DNS-запись
`CNAME wemedia-group-branding → ehroz1.github.io`.
