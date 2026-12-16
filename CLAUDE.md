# Бренд-кит WE media group — заметки для Claude

- Владелец не программист: сообщения ему — на русском, простыми словами.
  Английский — только в коде, коммитах и PR.
- Чистые HTML/CSS/JS без сборки. Дизайн повторяет picta.cc (репозиторий
  ehroz1/toptop-photo), но шрифты свои: Medeo Sans (текст интерфейса,
  исходник в source/site-fonts/, OFL) и (Medeo Sans Display больше не используется), см. tools/webfonts.py;
  дизайн интерфейса один в один как bla-bla-text (ehroz1/bla-bla-text: shadcn neutral); токены в `:root`,
  тёмная тема через `data-theme` и `prefers-color-scheme`.
- `assets/`, `downloads/`, `js/data.js` генерирует `tools/build.py` из
  `source/` — руками не править, после изменения исходников пересобрать.
- Новая платформа или логотип — добавить в `BRANDS` в `tools/build.py`;
  свои версии цвета/фоны — ключи `fg`, `bg`, `variants` (пример — edubridge),
  (растровый исходник — ещё и в `TRACE`); шаблоны для видео — ключ `video`
  (файлы в source/video/<бренд>/); готовая графика (паттерн, иконки) — ключ
  `extras` (файлы в source/extras/<бренд>/, пример — wekitchen);
  логотип может быть многостраничным PDF — берётся первая страница.
- Franklin Gothic и Gotham Pro — коммерческие шрифты; Bravo Pro — бесплатный
  (автор раздаёт свободно, `license: "free"`), остальные — OFL.
