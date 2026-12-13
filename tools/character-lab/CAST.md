# Персонажі кампанії

## v810 · Окремі комплекти країн

[Боси](../../docs/benchmarks/cast.jpg) · [Місцеві персонажі](../../docs/benchmarks/regional.jpg) · [Попередні моделі](../../docs/benchmarks/regional-before.jpg)

У вебпакеті 81 файл у `assets/cast`. Кожен із 27 персонажів має три сітки з однаковою ієрархією кісток. Для початку гри потрібні п’ять спільних персонажів. При вході в одну з одинадцяти країн клієнт завантажує її боса й одного місцевого персонажа. Окремо використовуються 24 сітки тварин у `assets/fauna` і 12 файлів із комплектами об’єктів у `assets/scenery`.

| Країна | Бос | Персонаж | Орієнтир або рухома модель |
|---|---|---|---|
| Україна | king | walker | Вітряк і лопаті |
| Польща | frost | conductor | Локомотив і вагони |
| Німеччина | baron | clockwork | Вантажівки конвою |
| Франція | chef | souffle | Ейфелева вежа |
| Іспанія | torero | bravo | Віз фієсти |
| Португалія | captain | surf | Рибальське судно |
| Італія | caesar | laurel | Фонтан |
| Туреччина | pasha | vendor | Пором |
| Швеція | jarl | flurry | Ніс дракара |
| Єгипет | pharaoh | linen | Сфінкс |
| Японія | sumo | kabuto | Лисиці та барабан |
| Китай | emperor | kiln | Теракотова варта |

Команди перезаписують відповідні локальні проєкти Blender та GLB. Для однієї країни можна додати `-- ITA` після шляху до сценарію. Для тварин передай назву виду, наприклад `-- foxes`.

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/character-lab/build_world_cast.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/character-lab/build_regional.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/character-lab/build_fauna.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/character-lab/build_scenery.py
node test/regional-cast.mjs
node test/cast-motion.mjs
node test/cast-integration.mjs
node test/scene-dispose.mjs
node tools/character-lab/world_cast.mjs --video
```

У `shots/v810/art/` зберігаються парні ракурси й відео босів. У грі файл вибирається через `REGIONAL_ACTORS` і `COUNTRY_ACTORS` у `src/cast.js`. У разі пошкодження однієї сітки гра підставить попередню модель цього персонажа. Нову назву слід додати до списку ресурсів у `sw.js`.

## Персонажі «Сонячного»

[Усі четверо у WebGL](../../docs/benchmarks/cast-team.png) · [Ракурс ближче](../../docs/benchmarks/cast.png)

У [hero.blend](hero.blend), [runner.blend](runner.blend), [tank.blend](tank.blend) і [king.blend](king.blend) кожному скелету відповідають три сітки. У Blender увімкнено найдетальнішу. Щоб оглянути іншу, в Outliner приховай поточну й увімкни потрібну. Волоцюга має окрему [історію прототипу](README.md) і [проєкт для гри](walker-game.blend).

## Перебудова й перегляд

З кореня проєкту запусти команди для Blender 5.3.1. Перша перезапише три проєкти персонажів та дев’ять GLB у `assets/cast`. Друга створить окремий `walker-game.blend` і три GLB волоцюги для гри. Ключ `--game` залишає файли пілотного стенда без змін. Третя перебудує лише короля Сонячного. Ручні зміни в цих проєктах варто зберігати окремо.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  --python tools/character-lab/build_cast.py
blender -b --factory-startup --disable-autoexec assets/models/zombie_hd.blend \
  --python-exit-code 1 --python tools/character-lab/build_walker.py -- --game
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  --python tools/character-lab/build_king.py
```

Для перевірки готових GLB потрібні залежності з `npm ci` і Chromium для Playwright. Встановлений Chrome можна вибрати змінною `ZR_GPU=1`. Кожен наступний рядок запускається окремо. Для відео потрібен FFmpeg із кодером libx264.

```sh
ZR_PORT=8891 node test/cast-motion.mjs
ZR_PORT=8891 node tools/character-lab/show_cast.mjs
ZR_PORT=8891 node tools/character-lab/show_cast.mjs --team
ZR_PORT=8891 node tools/character-lab/show_cast.mjs --video
```

Знімки зберігаються у `docs/benchmarks/` і `shots/v800/`, відео — у `shots/v800/cast-motion.mp4`. Вітрина використовує завантажувач і пози гри зі студійним освітленням. П’ятисекундний ролик обходить персонажів з усіх боків і складається зі 120 окремо відрендерених кадрів. Його частота кадрів задається при кодуванні.

## Де змінювати форму й рух

- [build_cast.py](build_cast.py) задає профілі сітки, кольори й ваги вершин. LOD0, LOD1 і LOD2 використовують ті самі назви кісток та ідентичну позу прив’язки. Одна сітка має один матеріал із кольорами вершин.
- [build_walker.py](build_walker.py) із ключем `--game` бере голову, тулуб і кисті волоцюги з `zombie_hd.blend`. Згини кінцівок, манжети й взуття будуються через спільний клас `Sculpt`.
- [build_king.py](build_king.py) створює корону, мантію з підкладкою, горностаєвий комір, рельєфні камені, камзол і чоботи на скелеті з 13 кісток. Мантія рухається разом із тулубом. Ігрові габарити та масштаб 2,7 збігаються з процедурним королем. Пороги зміни сітки враховують цей масштаб.
- [cast.js](../../src/cast.js) перевіряє GLB, пакує нормалі й ваги, задає масштаб. Довжина стегна дорівнює довжині гомілки в межах кожного скелета. Для волоцюги це 0,355 м, для решти 0,39 м до масштабування.
- [castMotion.js](../../src/castMotion.js) наприкінці `updateRig` обчислює повороти ліктів, колін, стоп і рюкзака. Підошви лежать на локальній площині y = 0. На опорній фазі змінюється висота таза. Коротший правий крок волоцюги компенсується більшим згином коліна. Окремого підбору нахилу кожної стопи під схил немає.
- [cast-motion.mjs](../../test/cast-motion.mjs) перевіряє нові скелети. Максимальну похибку контакту визначає за фактично деформованими вершинами, 16 фазами кожного з десяти циклів ходьби та бігу на кожній сітці. Також перевіряє клонування вже переміщеного актора, перехід між сітками, стрибок, приземлення, падіння і кріплення спорядження.
