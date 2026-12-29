# Сцены «Планетария» с моделями на скелете

Скрипты для Blender 5.3 (без окна). Комнаты и свет берутся из соседней папки `render`.

1. Положить модели в `models/`: `Lunokhod.blend`, `Comet.blend`, `Eclipse.blend`, `Sputnik.blend` (в репозитории их нет).
2. Для `ends.py` и `stills.py` нужна библиотека Pillow: в папку `pylib/` или в сам Blender.
3. Запуск: `Blender -b --factory-startup -P скрипт.py -- аргументы`. Аргументы написаны в первой строке каждого скрипта.

| Что | Чем снять | Чем собрать |
|---|---|---|
| Скримеры | `luno.py`, `comet.py`, `eclipse.py` | `post6.py` |
| Гости у двери | `door.py` | `pack_door6.py` |
| Концовки | `ends.py` | `../render/post_end.py` |
| После смерти, «в камеру», «за спиной», меню | `stills.py` | `pack_stills.py` |

Файлы комнат (`room*.blend`) скрипты сохраняют сами при первом запуске.
