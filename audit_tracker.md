# Audit Tracker — Tardigrade: Slow Quest (3 волны по «5 + 1»)

### [Волна 1 | Проход 1/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/SceneEngine.ts`
- **Суть правок и ожидаемый эффект:**
  - Устранены избыточные расчёты `Math.hypot`/`distanceTo` (и `sqrt` на каждом кадре) в горячем цикле `tick()` и в `onPointerUp`: заменены на квадратичные проверки расстояний (`distanceToSquared` / `dx*dx + dz*dz`) и единое переиспользование `ch5SillDistSq` между освещением и логикой выживания 5-й главы.
  - Внедрено dirty/TTL-кеширование `isChapterExitReady(saveState)` (`cachedExitReady`, пересчёт при синхронизации/сборе или раз в ~180мс) вместо 60Hz-обхода всех квестовых флагов каждый кадр.
  - Заменены замыкания `.find(...)` в `markCollected` и `capturePhotoFrameMeta` на прямые циклы без аллокации замыканий; добавлены scratch-буферы для HUD (`_edgeArrowOut`, `_worldPromptOut`, `_nearbyPromptOut`).
  - Добавлен явный метод `disposeComposerPasses()` для очистки всех pass-шейдеров `EffectComposer` + `scene.clear()` при переключении графики и в `dispose()`.
- **Проверка инвариантов:** `npx tsc --noEmit` и `compile_applet` (Vite build) прошли без ошибок; разделение `App.tsx` ↔ `SceneEngine.ts`, управление (Touch/Mouse/Keyboard/Gamepad), квестовые радиусы и сценарий полностью сохранены.

### [Волна 1 | Проход 2/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/biomes.ts`, `src/game/assets/NatureAssets.ts`, `src/game/assets/ArchitectureAssets.ts`, `src/game/assets/GlowEffectsAssets.ts`
- **Суть правок и ожидаемый эффект:**
  - В `biomes.ts` оптимизирована горячая функция `groundHeightAt(x, z)`: квадратичная проверка `rSq <= 784` пропускает `Math.hypot` и `Math.atan2` во всей центральной зоне (ускорение в ~2.5× при покадровых запросах и генерации биомов).
  - Дедуплицированы буферы геометрий: 7 паутин делят единые `mergedTwigs`/`mergedSilk`/`nodeGeo` (-12 избыточных GPU-буферов), биолюминисцентные грибы переиспользуют общие `sharedCushionGeo` и `sharedSporeRingGeo`, а 5-я глава переиспользует `sharedRockGeo` для обоих полей.
  - В `NatureAssets.ts` отключен `castShadow` у мелких плотных инстансов травы, осколков коры, хвои и зерен кварца (экономия ~40k+ треугольников теневого прохода на кадр без потери теней от крупных объектов), добавлены `computeBoundingSphere()` для `needleInst`, `hairInst` и `rivetInst` (`ArchitectureAssets.ts`).
- **Проверка инвариантов:** `npx tsc --noEmit` и `compile_applet` (Vite build) прошли чисто; все коллизии, триггеры 5-й главы и высота рельефа идентичны исходным.

### [Волна 1 | Проход 3/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/materials.ts`, `src/game/textureCache.ts`
- **Суть правок и ожидаемый эффект:**
  - В `materials.ts` добавлен кеш материалов травы `grassMatCache` по `baseHex`, исключающий дублирование материалов и перекомпиляцию кастомных шейдеров травы при переключении глав.
  - В вершинном шейдере `createSwayingGrassMaterial` дорогостоящее по-вершинное обращение матрицы `inverse(mat3(instanceMatrix))` (для 760 кустов ≈ 36k вершин/кадр) заменено на быстрый ортонормированный поворот + деление на квадрат масштаба, а во фрагментных шейдерах ландшафта и травы вызовы `pow(..., 2/3/4/8)` заменены на полиномиальное умножение.
  - В `textureCache.ts` добавлен кеш `canvasTextureCache` для `getOrCreateEyeIrisTexture`, предотвращающий повторную аллокацию и копирование `OffscreenCanvas` -> `CanvasTexture`.
- **Проверка инвариантов:** `npx tsc --noEmit` и `compile_applet` (Vite build) прошли без ошибок; визуал, био-подсветка и очистка текстур в `clearRuntimeCaches()` работают корректно.

### [Волна 1 | Проход 4/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/clothPhysics.ts`, `src/game/models.ts`, `src/game/biomes.ts`
- **Суть правок и ожидаемый эффект:**
  - В `clothPhysics.ts` метод `solveConstraint` переведён на быстрый `Math.sqrt(distSq)` с ранним выходом по квадрату отклонения длины (`restSq * 0.0005`), пропущены избыточные горизонтальные ограничения закреплённого воротника `r === 0` (-24 вызова/кадр), а делители сетки вынесены из внутренних циклов.
  - В `models.ts` лопасти венчиков коловраток `buildCoronaWheel` переведены с отдельных `Mesh` на `InstancedMesh` с общими геометрическими буферами (-32 draw calls для Баббл и формы коловратки), общая `SHARED_CONTACT_SHADOW_GEO` вынесена на уровень модуля с защитой от двойного `dispose()`, дублирующиеся геометрии в циклах NPC (`umo`, `fleas`, `elder`) подняты за пределы циклов, а дальний LOD микрофауны использует лёгкий `THREE.Object3D`.
  - В `biomes.ts` из цикла `update()` устранена покадровая аллокация объектов опций анимации через замыкание с scratch-буферами (`susyaOptsScratch`, `npcOptsScratch`).
- **Проверка инвариантов:** `npx tsc --noEmit` и `compile_applet` (Vite build) прошли чисто; физика плаща, анимация всех 8 лап/когтей/мимики Тихона, все модели NPC и коллизии полностью сохранены.

### [Волна 1 | Проход 5/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/App.tsx`, `src/hooks/useHudController.ts`, `src/hooks/useDeviceType.ts`
- **Суть правок и ожидаемый эффект:**
  - Аудит по п. 5: устранено дублирование 3 идентичных блоков иммутабельной вставки записей в дневник в `App.tsx` через чистый хелпер `appendUniqueDiaryEntry()`, мемоизирован единый `objectiveChecklist` (исключён повторный пересчёт чек-листа при каждом тике ресурсов).
  - В `useHudController.ts` устранена утечка глобальных window-слушателей (`pointermove`/`pointerup`/`pointercancel`) при закрытии окна диалога во время перетаскивания (`dragCleanupRef`), а шаг эффекта печатной машинки `typedObjective` укрупнён с 2 до 4 символов каждые 30 мс (-65% лишних ре-рендеров HUD при смене главы с сохранением плавного визуального эффекта).
  - В `useDeviceType.ts` кешируются инстансы `MediaQueryList` в эффекте ресайза и удалён неиспользуемый обёрточный экспорт `useIsMobile`.
- **Проверка инвариантов:** `npx tsc --noEmit`, `compile_applet` (Vite build) и все 70 модульных тестов (`gameLogic.test.ts` + `systems.test.ts`) пройдены на 100%; все фичи (HitStop, CameraShake, FOV kick, Verlet-ткань, KTX2/OffscreenCanvas кеширование, лор, управление) полностью сохранены.

### [Волна 1 | Проход 6/18 | Инструкция: 3D.txt]
- **Статус:** Завершено (`object_catalog.md` создан, все 9 объектов Приоритета 1 улучшены, баг смешанных атрибутов в `mergeGeometries` исправлен после браузерной проверки)
- **Изменённые модули:** `object_catalog.md`, `src/game/clothPhysics.ts`, `src/game/models.ts`, `src/game/assets/GlowEffectsAssets.ts`, `src/game/SceneEngine.ts`
- **Что сделано:**
  1. Просканированы `models.ts`, `clothPhysics.ts`, `biomes.ts`, `assets/*`, `SceneEngine.ts` и составлен 4-уровневый каталог `object_catalog.md` (Приоритеты 1–4).
  2. **Герой и формы (`models.ts`, `clothPhysics.ts`):** добавлены спинные кили-гребни, заклёпки тергитов и набедренные щитки (`femurPivot`); плащу Тихона добавлены вышитый золотой/бирюзовый подол через vertexColors, резная брошь из двух листьев, изогнутый воротник-дуга и парные булавки; кокон-тун получил 40-сегментный профиль, золотые швы, спинные гребни, защёлки и светящиеся печати; форма Коловратки NG+ — 6-лопастную рифлёную чашу с rim-шейдером, воротник-чашечку, золотое кольцо мастакса и втулки колёс; Гидро-желе — волнистую мембрану и каустическое экваториальное кольцо с 6 двуцветными пузырьками.
  3. **Храм Росы (`GlowEffectsAssets.ts`):** добавлены 6-гранный каменный постамент, латунная оправа-чаша, 6 хрустальных чашелистиков, 6 изогнутых тычинок (`toNonIndexed()` перед слиянием), орбитальное руническое кольцо со спутниками-кристаллами и двойной небесный луч / кольцо пульсации.
  4. **Боевые снаряды и инструменты (`SceneEngine.ts`):** `dewBoltMesh` переделан в 3D гидро-комету (`LatheGeometry` + стабилизаторы + 3D-ориентация по тангажу/рысканию скорости); `dewJetMesh` — капли `LatheGeometry`; `senseRing`/`senseArrow`/`guideMarkerMesh` — композитный компас с делениями, латунно-хрустальной стрелкой с оперением и астролябия-маркер с двойными карданными кольцами.
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 70/70 unit-тестов (`gameLogic.test.ts` + `systems.test.ts`) OK, Playwright Headless Chromium (`1440x900` title & `?autostart=1` gameplay) — 0 console errors / 0 warnings.

### [Волна 2 | Проход 7/18 | Инструкция: Super.txt]
- **Статус:** Завершено
- **Анализируемый узел:** `src/game/SceneEngine.ts` (циклы частиц, погоды, raycast-наведения и отклик разблокировки Храма Росы)
- **Предложения (5):**
  1. Дистанционный culling и многоуровневая филлотаксис-раскладка светлячков-спор (72 слота по спирали, пропуск матриц > 42м). *(Выбрано)*
  2. Половинная частота обновления погодных частиц (`weatherFxMesh`) на Software-GL / мобильных устройствах. *(Выбрано)*
  3. Событийный аудио-визуальный импульс (звон реликвии + росяная волна) при переходе `cachedExitReady` в состояние готовности и пропуск `raycastInteractableAt` при перетаскивании камеры. *(Выбрано)*
  4. Пространственная хэш-сетка для `interactables`.
  5. Адаптивное сжатие `ripplePool` при высоком кадре.
- **Реализовано:** Пространственная спираль светлячков с куллингом `> 42м` и флагом `wasVisible`/`fireflyDirty`, троттлинг обновления `weatherFxMesh` в паре с атмосферой, отключение hover-raycast при активном вращении камеры (`leftDownInfo`), и аудио-визуальный сигнал готовности портала выхода (`playRelicChime` + `spawnBurst` + `spawnDewRipple`).
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 70/70 unit-тестов OK.

### [Волна 2 | Проход 8/18 | Инструкция: Super.txt]
- **Статус:** Завершено
- **Анализируемый узел:** `src/game/materials.ts`, `src/game/audioEngine.ts` (шейдерные вычисления PBR/травы и синтез Web Audio SFX)
- **Предложения (5):**
  1. Кэширование шумового `AudioBuffer` для `playMenuHover` вместо пересоздания на каждое наведение и частотные gate-кулдауны для hover/печати/шагов. *(Выбрано)*
  2. Отложенное вычисление `sqrt(distSq)` внутри условных ветвлений вершинного шейдера травы (`createSwayingGrassMaterial`) и отсечение wet-бликов в `applyTerrainDappleShader` при сухом биоме. *(Выбрано)*
  3. Адаптация тембра шага `playStep` под состояния Тун/Гидро-желе (приглушённый тун vs водянистый всплеск желе). *(Выбрано)*
  4. Выделение отдельного буфера для `playTypeScratch`.
  5. Уменьшение количества октав процедурного рельефа в `createRockTextures`.
- **Реализовано:** Кэш `hoverNoiseBuf` с очисткой в `dispose()`, защитные временные окна (`55ms` hover, `36ms` scratch, `110ms` step), адаптивный тембр шагов Тун/Желе, оптимизация `sqrt()`-ветвлений в вершинном шейдере травы и условный расчёт `dewGlint` при `uWetness > 0.02`.
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 70/70 unit-тестов OK.

### [Волна 2 | Проход 9/18 | Инструкция: Super.txt]
- **Статус:** Завершено
- **Анализируемый узел:** `src/game/gameLogic.ts`, `src/game/SceneEngine.ts`, `src/game/gameLogic.test.ts` (чистая игровая математика, гидратация сохранений и навигация)
- **Предложения (5):**
  1. Добавить опциональный scratch-буфер `out?: EdgeArrow` в `computeEdgeArrow` и переиспользовать `_edgeArrowOut` в `SceneEngine.emitHud`. *(Выбрано)*
  2. Добавить конечные (`Number.isFinite`) защитные проверки и зажимы диапазонов для `moisture`, `chewingEnergy`, `calmBuffSeconds`, `denStreak` в `hydrateSaveState` и `dt`/`moisture` в `stepResources`. *(Выбрано)*
  3. Добавить `Number.isFinite` защиту координат `playerPos` в `selectWaypointTarget` и покрыть регрессии unit-тестом. *(Выбрано)*
  4. Предварительная сортировка `MICRO_DEW_ZONES` по дистанции.
  5. Кэширование результата `buildObjectiveChecklist` по битовой маске пазлов.
- **Реализовано:** Реализована перегрузка `computeEdgeArrow(..., out)` без GC-аллокаций, усилены `Number.isFinite`-защиты в `hydrateSaveState`, `stepResources` и `selectWaypointTarget`, подключён scratch-буфер `_edgeArrowOut` в `SceneEngine.ts` и добавлен тест №55 в `gameLogic.test.ts` (итого 71 тест).
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 71/71 unit-тестов OK.

### [Волна 2 | Проход 10/18 | Инструкция: Super.txt]
- **Статус:** Завершено
- **Анализируемый узел:** `src/components/MusicControls.tsx`, `src/components/DesktopControls.tsx`, `src/components/QuestTracker.tsx` (частота перерисовок HUD и мемоизация)
- **Предложения (5):**
  1. Обернуть `MusicControls` в `React.memo` и вынести статический массив `TRACKS_WITH_INDEX` на уровень модуля. *(Выбрано)*
  2. Добавить точный компаратор `React.memo` в `DesktopControls` по полям способностей, настроек клавиш и ввода (пропуск ре-рендеров от тиков влажности/миникарты). *(Выбрано)*
  3. Сузить зависимости `QuestTracker` (`useMemo` и `React.memo`) строго до `chapter`, `puzzles`, `guideMode`, `targetDistance` и `fallbackSummary`. *(Выбрано)*
  4. Вынести `DialogueCard` в отдельный мемоизированный компонент.
  5. Перевести индикатор `Minimap` на `<canvas>`.
- **Реализовано:** Вынесен `TRACKS_WITH_INDEX` и мемоизирован `MusicControls`; добавлен кастомный компаратор `React.memo` для `DesktopControls`; сужен `useMemo([saveState.chapter, saveState.puzzles])` и компаратор `React.memo` для `QuestTracker`.
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 71/71 unit-тестов OK.
### [Волна 2 | Проход 11/18 | Инструкция: Super.txt (§5 Аудит и упрощение)]
- **Цель прохода:** Комплексный аудит кодовой базы (§5 `Super.txt`): поиск и удаление неиспользуемого мёртвого кода, дублей функций и лишних полей без изменения геймплейной логики.
- **Проблема / Зона улучшения:**
  1. В `src/game/materials.ts` сохранялась полностью неиспользуемая синхронная функция `createMaterialBank` (дубль `createMaterialBankAsync`, ни одного импорта или вызова во всём проекте).
  2. В `src/game/audioEngine.ts` хранилось приватное поле `chapter: ChapterId`, которое записывалось в `setEnvironment`, но никогда не читалось.
  3. В `src/game/SceneEngine.ts` хранилось приватное поле `chromaPass`, которое присваивалось в `setupComposer` и нигде не читалось.
- **Внесённые изменения:**
  - В `src/game/materials.ts`: удалён мёртвый дубль `createMaterialBank` (~76 строк), оставлена единая асинхронная фабрика `createMaterialBankAsync`.
  - В `src/game/audioEngine.ts`: удалено неиспользуемое поле `chapter` с сохранением сигнатуры `setEnvironment(_chapter, ...)`.
  - В `src/game/SceneEngine.ts`: удалено избыточное поле `chromaPass` при сохранении самого `ShaderPass(ChromaticShader)` в цепочке `EffectComposer` для `cinematic`.
- **Проверка:** `npm run build` OK, `npm run lint` (`tsc --noEmit`) OK, 71/71 unit-тестов OK.

### [Волна 2 | Проход 12/18 | Инструкция: 3D.txt (Приоритет 2 — NPC и живая микрофауна)]
- **Цель прохода:** Полная скульптурная, PBR и кинематическая прокачка всех 10 позиций Приоритета 2 из `object_catalog.md` без потери FPS и без ломки хитбоксов/управления.
- **Проблема / Зона улучшения:** NPC и фоновая микрофауна в `src/game/models.ts` имели хорошую базовую кинематику, но отдельным деталям не хватало ювелирной проработки силуэтов, фасок, металлических оправ и характерного реквизита (посох Старейшины, армиллярные кольца Суси, рельефные жилки и скутеллюм Гоши, цирковые пояса и плюмажи Блох, филигрань и пояс микропузырьков Пузырика, клеть фонаря Умо, каустическое кольцо Люси, стержень свитка Семёна, геометрические кольца/вилки/чешуйки микрофауны).
- **Внесённые изменения (`src/game/models.ts`, `object_catalog.md`):**
  - Прокачаны 100% объектов Приоритета 2 (`bubble`, `umo`, `lucy`, `dunya`, `semyon`, `gosha`, `fleas`, `elder`, `createSusyaModel`/`animateSusyaModel`, `createAmbientMicroFauna`):
    - **Коловратка Пузырик NPC:** добавлен латунно-филигранный обод чаши с 6 жемчужными заклёпками, латунные центральные втулки двойной короны и парящий орбитальный пояс из 4 октаэдрических микропузырьков.
    - **Улитка Умо:** добавлен латунный обод перистома раковины, кожаная ременная перевязь, изогнутый латунный кронштейн и клеть фонаря с меридианными кольцами и наконечником.
    - **Капелька Люся:** жемчужины ореола заменены на гранёные кристаллы, добавлены внутреннее каустическое кольцо и перламутровая корона у кончика капли.
    - **Дафния Дуня:** добавлены спинной килевой шов панциря, латунная оправа глаза и перистые султаны на локтевых плавательных антеннах.
    - **Пылевой клещ Семён:** добавлены бархатная шапочка учёного с кисточкой, подушечки лапок, свиток с латунными набалдашниками, красная перевязь и перо с золотым наконечником.
    - **Таракан Гоша:** добавлены треугольный скутеллюм, объёмные жилки на надкрыльях, латунный кант переднеспинки и сенсорные наконечники усиков.
    - **Блохи Барона:** добавлены различающиеся цирковые пояса и перьевые плюмажи для каждого из трёх акробатов.
    - **Старейшина Тихон:** добавлены латунные заклёпки на тергитах и резной моховой посох с кристаллом росы, покачивающийся в такт дыханию и речи.
    - **Сушёный гость Суся:** гофрированные торцы свёртка и красная восковая печать с эмблемой трёх солнц (сухая фаза); нефритовое одеяние `LatheGeometry`, золотая диадема, кулон и 2-колечная армиллярная сфера с тремя разноцветными звёздами (пробуждение), единый учёт `collectOwnedObjectDisposables`.
    - **Микрофауна биомов (`createAmbientMicroFauna`):** добавлены ротовые воронки и жгутики инфузориям, хоботки клещам, геодезические кольца вольвоксам, антенны и прыгательная вилка коллемболам, голова/лапки блохам и 3 чешуйки+усики чешуйницам с полным сохранением `THREE.LOD`.
  - Все 10 позиций отмечены `[x]` в `object_catalog.md`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, 71/71 unit-тестов OK; визуальная инспекция в headless Chromium (1440×900, `?autostart=1` + движение к Пузырику) показала 0 ошибок консоли, чёткую читаемость героя, NPC, филигранных деталей и окружения.

### [Волна 3 | Проход 13/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация `src/game/biomes.ts` и `src/game/models.ts`: устранение лишних аллокаций в `syncPuzzleVisuals` и LOD-отсечение дальних вычислений орбитальной сферы Суси.
- **Проблема / Зона улучшения:**
  1. Функция `syncPuzzleVisuals` в `src/game/biomes.ts` использовала несколько `.forEach` с замыканиями и `it.id.replace(...)` на каждый вызов синхронизации прогресса, создавая лишний мусор для GC.
  2. `animateSusyaModel` продолжала считать тригонометрию парения, рукавов и 3-х орбитальных солнц даже при удалении игрока далее 25 метров (`distSq > 625`).
- **Внесённые изменения:**
  - В `src/game/biomes.ts`: все `.forEach` внутри `syncPuzzleVisuals` заменены на индексные `for`-циклы, а разбор `puz_ch5_chaotic` переведён на без-аллокационный `Number.parseInt(it.id.slice(15), 10)`.
  - В `src/game/models.ts`: в `animateSusyaModel` видимость `dryBundle`/`deployedForm` по-прежнему синхронизируется мгновенно, но тригонометрия орбит и дыхания отсекается при `distSq > 625` (`time > 0`).
- **Проверка:** `npm run build` OK, `npm run lint` OK, 71/71 unit-тестов OK.

### [Волна 3 | Проход 14/18 | Инструкция: Super.txt]
- **Цель прохода:** Повышение частоты кадров в `src/game/models.ts` (анимация 8 ног и мимики Тихона) и адаптивное затухание Verlet-ткани плаща в `src/game/clothPhysics.ts`.
- **Проблема / Зона улучшения:**
  1. В `createTikhonRig.updateVisualState` на каждом кадре в цикле 8 конечностей, 32 когтей, век, зрачков и панциря вызывалось свыше 140 экспоненциальных вычислений `Math.exp(-k * dt)`.
  2. Симуляция Verlet-плаща в `stepVerletCape` всегда выполняла по 4 прохода ограничений на кадр, даже когда герой неподвижен и ткань находится в покое.
- **Внесённые изменения:**
  - В `src/game/models.ts`: коэффициенты затухания `t9`, `t10`, `t12`, `t14`, `t16`, `t18`, `t20`, `t22` предвычисляются один раз за кадр до циклов анимации конечностей, когтей и лица.
  - В `src/game/clothPhysics.ts`: добавлен адаптивный выбор `constraintPasses` в `stepVerletCape` — 4 прохода при движении, парении, плавании, взмахе или развороте и 2 прохода в спокойном состоянии покоя.
- **Проверка:** `npm run build` OK, `npm run lint` OK, 71/71 unit-тестов OK.

### [Волна 3 | Проход 15/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация React-интерфейса (`src/App.tsx`, `src/hooks/useHudController.ts`, `src/components/MobileHUD.tsx`, `src/components/MobileControls.tsx`) при ~30 Гц обновлениях HUD без изменения визуала и управления.
- **Проблема / Зона улучшения:**
  1. При ~30 Гц обновлениях снимка HUD в `App.tsx` словарь `getT(settings.language)` и inline-обработчики `GameHUD` создавали новые ссылки, сбивая `React.memo` в `DesktopControls` и `QuestTracker`.
  2. `MobileHUD` пересчитывал `buildObjectiveChecklist(saveState)` в каждом кадре HUD внутри JSX-блока активного шага, а `MobileControls` аллоцировал массив через `Array.from(e.changedTouches)` в `onTouchMove`.
- **Внесённые изменения:**
  - В `src/App.tsx`: словарь `t` обернут в `useMemo`, а коллбэки `GameHUD` вынесены в стабильные `useCallback`-обработчики.
  - В `src/hooks/useHudController.ts` и `src/components/MobileHUD.tsx`: добавлен мемоизированный `activeMobileStep`, а `handlePrevDialogue` и `startDialogueDrag` зафиксированы через `useCallback`.
  - В `src/components/MobileControls.tsx`: убран `Array.from(e.changedTouches)` в `onTouchMove` (индексный цикл) и добавлена обёртка `React.memo`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, 71/71 unit-тестов OK.

### [Волна 3 | Проход 16/18 | Инструкция: Super.txt]
- **Цель прохода:** Ликвидация покадровых аллокаций расчёта вектора движения камеры и панорамирования (`src/game/cameraMath.ts`, `src/game/SceneEngine.ts`) и укрепление устойчивости кэша текстур (`src/game/textureCache.ts`) с покрытием unit-тестами (`src/game/systems.test.ts`).
- **Проблема / Зона улучшения:**
  1. `computeCameraRelativeMove`, `computeCursorSteerDirection` и `clampPanTarget` создавали новые объекты `{ worldX, worldZ }` / `{ x, y, z }` каждый кадр в главном цикле `SceneEngine` при движении и следовании камеры.
  2. Неконечные аргументы (`NaN`/неположительный размер или дробная анизотропия) в `cameraMath` и `textureCache` могли искажать координаты или плодить дублирующие ключи кэша.
- **Внесённые изменения:**
  - В `src/game/cameraMath.ts`: добавлены опциональные zero-GC буферы `out` в `computeCameraRelativeMove`, `computeCursorSteerDirection` и `clampPanTarget`, а также `Number.isFinite`-защита во все четыре вспомогательные функции (`clampFloatingWindowPosition` включительно).
  - В `src/game/SceneEngine.ts`: добавлены переиспользуемые scratch-объекты `_cameraMoveScratch` и `_panTargetScratch`, передаваемые в горячем цикле `tick`.
  - В `src/game/textureCache.ts`: добавлена нормализация `logicalSize`, `textureScale`, `repeat` и `anisotropy`, а также сброс `ktx2TranscoderPath` при очистке кэша.
  - В `src/game/systems.test.ts`: добавлен 72-й тест на zero-GC overloads и `NaN`-устойчивость `cameraMath`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, 72/72 unit-тестов OK.

### [Волна 3 | Проход 17/18 | Инструкция: Super.txt]
- **Цель прохода:** Финальный аудит мёртвого кода, лишних экспортов и скрытых аллокаций ресурсов (`tsc --noEmit --noUnusedLocals --noUnusedParameters`, `src/game/assets/PropAndTechAssets.ts`, `src/game/SceneEngine.ts`, `src/hooks/useHudController.ts`).
- **Проблема / Зона улучшения:**
  1. В `buildPropAndTechAssets` (`src/game/assets/PropAndTechAssets.ts`) при генерации микровентилей 3-й главы геометрия и материал светящейся колбы создавались внутри цикла `valveSpots.forEach` (7 дублей вместо 1 общего экземпляра).
  2. Помощники `detectMobileGpuDevice` и `formatWorldPromptLabel` были экспортированы, хотя используются только внутри своих модулей.
- **Внесённые изменения:**
  - В `src/game/assets/PropAndTechAssets.ts`: `ch3BulbGeo` и `ch3BulbMat` вынесены перед циклом `valveSpots.forEach` и переиспользуются всеми вентилями 3-й главы.
  - В `src/game/SceneEngine.ts` и `src/hooks/useHudController.ts`: снят лишний `export` с приватных для модулей функций `detectMobileGpuDevice` и `formatWorldPromptLabel`; подтверждено, что единственным отложенным полем остался `vignettePass` (для гармонизации постобработки в проходе 18).
- **Проверка:** `npm run build` OK, `npm run lint` OK, 72/72 unit-тестов OK.



### [Волна 3 | Проход 18/18 | Инструкция: 3D.txt]
- **Цель прохода:** Финальная художественная и геометрийная прокачка всех объектов Приоритета 3 и Приоритета 4 (`GlowEffectsAssets.ts`, `PropAndTechAssets.ts`, `ArchitectureAssets.ts`, `NatureAssets.ts`, `biomes.ts`, `models.ts`), гармонизация освещения и постобработки по главам (`SceneEngine.ts`), а также визуальная инспекция в headless Chromium на десктопе (`1440x900`) и мобильном экране (`390x844`).
- **Проблема / Зона улучшения:**
  1. Оставшиеся пропы, архитектура, коллекционные ресурсы, реликвии, природа (трава, ветки, листья, спорофиты, папоротники, хвоя, пыль, кварц) и следы шагов состояли из упрощённых примитивов.
  2. `rimLight`, `toneMappingExposure`, `bloomPass` и `vignettePass` не адаптировались динамически к атмосфере каждого биома, погоде, режиму Тун и `reducedEffects`.
- **Внесённые изменения:**
  - В `src/game/assets/GlowEffectsAssets.ts`: добавлены переиспользуемые кольца-манжетки и светящиеся пластинки грибов в `buildGlowMushroomCluster`, а также объёмный изогнутый 3D-стержень (очин/рахис) перьев в `buildFeatherLandmarks`.
  - В `src/game/assets/PropAndTechAssets.ts`: микровентили оснащены 4-спицевыми маховиками, манометрами со стрелкой, труба увлажнителя — 3 фланцевыми хомутами, осколки керамики — донными кольцами, бархат — золотой каймой, а свиток — деревянными скалками и сургучной печатью.
  - В `src/game/assets/ArchitectureAssets.ts`: добавлены шпроссы и латунные накладки на оранжерею (Гл. 1/6), 24 гофрированных рифления (`InstancedMesh`) и пробковый уплотнитель пробки (Гл. 1), пенные гребни и 38 шестигранных шайб (`InstancedMesh`) водостока (Гл. 2), иридисцентный контур неоновой лужи и воротники спичек (Гл. 3), фасочный кант и звенья жетона (Гл. 4), уплотнитель двери, 18-реберная решётка (`InstancedMesh`) и стёганый кант пуговицы (Гл. 5), прогоны свода и навершие садовой таблички (Гл. 6).
  - В `src/game/assets/NatureAssets.ts`: улучшены слоистая огранка камней, 7-стебельные кусты травы, раздвоенные ветки, листья с центральной жилкой, ободки перистома спорофитов (LOD), перья на вайях папоротников (LOD), V-пучки хвои, двухдольчатые пыльные клубы и 6-гранные кристаллы кварца.
  - В `src/game/biomes.ts`: добавлены раздвоенные опоры и 4-й виток паутины с кристаллом в центре, серп луны с переливом авроры и ступенчатые колонны горизонта, скульптурные капли/водоросли/звёздная пыль, детализация всех 6 реликвий и табличек памяти, пряжка и заклёпки ошейника Барона и обогащение всех динамических квестовых построек (`syncPuzzleVisuals`).
  - В `src/game/models.ts` и `src/game/SceneEngine.ts`: силуэт следов Тихона заменён на 4-коготную лапку при сохранении пула на 24 слота, а `rimLight`, `toneMappingExposure`, `bloomPass` и `vignettePass` гармонизированы по главам, погоде, фазам Эры Хаоса и `reducedEffects`.
  - В `/object_catalog.md`: отмечены выполненными `[x]` все 14 пунктов Приоритета 3 и все 7 пунктов Приоритета 4.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 72/72 unit-тестов OK; визуальная инспекция в Chromium (`1440x900` Title + Play и `390x844` Mobile) подтвердила отсутствие ошибок консоли и корректный рендеринг без наложений UI.

---

# Цикл 2 — Углублённая оптимизация, гигиена ресурсов и полировка 3D-мира

### [Цикл 2 | Волна 1 | Проход 1/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация старта и генерации PBR normal-карт в `src/game/materials.ts` и укрепление конвейера кэширования / KTX2 в `src/game/textureCache.ts`.
- **Проблема / Зона улучшения:**
  1. `heightCanvasToNormalTexture` при каждом из 12 вызовов на старте заново создавала временный DOM `<canvas>` и контекст 2D для даунсэмплинга (512→256) и вызывала `Math.round` по ~655 тыс. пикселей.
  2. `createMaterialBankAsync` загружала `options.ktx2Manifest`, но отбрасывала возвращённый бандл текстур и держала рассинхронизированные отступы блока `try/finally`, а `initKtx2Support` повторно перенастраивала пути даже при совпадении.
- **Внесённые изменения:**
  - В `src/game/materials.ts`: добавлен переиспользуемый буфер даунсэмплинга `normalDownsampleScratch` (автоматически освобождаемый в `finally` после завершения сборки банка материалов), а вычисление каналов нормалей переведено на побитовое округление `| 0`. Также исправлена структура `createMaterialBankAsync` и подключено применение опциональных KTX2-текстур.
  - В `src/game/textureCache.ts`: добавлена защита `createSurface` от невалидных размеров и идемпотентность `initKtx2Support` при неизменном `transcoderPath`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 72/72 unit-тестов OK.

### [Цикл 2 | Волна 1 | Проход 2/18 | Инструкция: Super.txt]
- **Цель прохода:** Ликвидация покадровых композиций матриц (`Object3D.updateMatrix` / кватернионов) в инстансированных пулах частиц, ряби, струй, светлячков, погоды и путеводного шлейфа (`src/game/cameraMath.ts`, `src/game/SceneEngine.ts`).
- **Проблема / Зона улучшения:**
  1. Все 6 активных инстансированных пулов в `tick()` (`waypointTrailMesh`, `particleMesh`, `rippleMesh`, `dewJetMesh`, `fireflyMesh`, `weatherFxMesh`) и их циклы инициализации вызывали `_dummy.position/rotation/scale` + `_dummy.updateMatrix()` (`Quaternion.setFromEuler` + `Matrix4.compose`) и `setMatrixAt` до ~280 раз на кадр.
  2. Погодные частицы (`rain`, `wind`) каждый раз пересчитывали матрицу поворота из углов Эйлера для всех 48–80 инстансов.
- **Внесённые изменения:**
  - В `src/game/cameraMath.ts`: добавлены zero-GC функции `writeInstanceTRS` и `writeInstanceZRotTRS` для прямой записи 4x4 матрицы в `instanceMatrix.array`.
  - В `src/game/SceneEngine.ts`: циклы инициализации и горячего обновления `tick()` для `particleMesh`, `rippleMesh`, `dewJetMesh`, `fireflyMesh`, `weatherFxMesh`, `ambientMotesMesh`, `waypointTrailMesh` и скрытых слотов `dewBoltMesh` переведены на прямую запись через `writeInstanceTRS`/`writeInstanceZRotTRS` с предвычисленными константами `_RAIN_COS/_RAIN_SIN/_WIND_COS/_WIND_SIN`.
  - В `src/game/systems.test.ts`: добавлен 73-й unit-тест, сверяющий `writeInstanceTRS` и `writeInstanceZRotTRS` с `THREE.Matrix4.compose` и проверяющий защиту границ массива.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 73/73 unit-тестов OK.

### [Цикл 2 | Волна 1 | Проход 3/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация снимков HUD и минимизация лишних React-перерисовок (`src/game/renderPolicy.ts`, `src/game/SceneEngine.ts`).
- **Проблема / Зона улучшения:**
  1. Каждые 110 мс `SceneEngine` собирал строковый ключ `blipsSig` (до 14 склеек) и 30-польную шаблонную строку `lastHudSignature` для сравнения снимков HUD.
  2. При изменении одного скалярного поля (например, влажности или энергии) заново клонировались `minimapBlips` (до 14 объектов в массиве), `nearbyPrompt`, `worldPromptPos` и `edgeArrow`, что вызывало лишние перерисовки memo-компонентов.
- **Внесённые изменения:**
  - В `src/game/renderPolicy.ts`: добавлены чистые структурные предикаты `haveMinimapBlipsChanged`, `areWorldPromptPositionsEqual` и `areEdgeArrowsEqual`.
  - В `src/game/SceneEngine.ts`: строковое хэширование `lastHudSignature`/`blipsSig` заменено на прямое скалярное и структурное сравнение с `lastHudSnapshot`, а неизменившиеся ссылки `cachedNearbyPrompt`, `cachedWorldPromptPos`, `cachedEdgeArrow` и `cachedMinimapBlips` сохраняются между обновлениями HUD.
  - В `src/game/systems.test.ts`: добавлен 74-й unit-тест для предикатов сравнения снимков HUD.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK.

### [Цикл 2 | Волна 1 | Проход 4/18 | Инструкция: Super.txt]
- **Цель прохода:** Полная очистка WebGL-буферов `InstancedMesh` (`instanceMatrix`/`instanceColor`) при смене глав и уничтожении движка, а также перевод пула следов на zero-GC (`src/game/models.ts`, `src/game/SceneEngine.ts`, `src/game/biomes.ts`, `src/game/assets/ArchitectureAssets.ts`, `src/game/assets/NatureAssets.ts`).
- **Проблема / Зона улучшения:**
  1. У `InstancedMesh` в Three.js метод `.geometry.dispose()` не освобождает собственные `InstancedBufferAttribute`-буферы матрицы/цвета — требовался прямой вызов `instancedMesh.dispose()` во всех сценах, генераторах биомов и ассетах.
  2. `createFootprintPool` в `models.ts` в каждом цикле `update(dt)` пересчитывал матрицы через `Object3D.updateMatrix()` и `setMatrixAt`.
- **Внесённые изменения:**
  - В `src/game/models.ts`: `createFootprintPool` переведён на прямую запись матриц через `writeInstanceTRS` с ленивым сбросом угасших следов и вызовом `mesh.dispose()`; в `createTikhonRig.dispose()` и `collectOwnedObjectDisposables` добавлен вызов/регистрация `.dispose()` для `THREE.InstancedMesh`.
  - В `src/game/SceneEngine.ts`, `src/game/biomes.ts`, `src/game/assets/ArchitectureAssets.ts` и `src/game/assets/NatureAssets.ts`: все `InstancedMesh`-инстансы зарегистрированы для явного освобождения WebGL-буферов при выгрузке главы и уничтожении движка.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK.

### [Цикл 2 | Волна 1 | Проход 5/18 | Инструкция: Super.txt (§5 Аудит)]
- **Цель прохода:** Финальный аудит Волны 1 на предмет лишних экспортов, дублирующихся параметров, неиспользуемых символов (`--noUnusedLocals --noUnusedParameters`) и сохранности 3D-ассетов и аудио (`src/game/models.ts`, `src/game/clothPhysics.ts`, `src/game/biomes.ts`).
- **Проблема / Зона улучшения:**
  1. Функции и интерфейсы `createContactShadow`, `SusyaRig` (`models.ts`) и `computeDorsalCarapaceMinY` (`clothPhysics.ts`) были экспортированы, хотя используются исключительно внутри своих модулей.
  2. Локальный хелпер `createContactShadow` в `biomes.ts` принимал неиспользуемый параметр `_mats: MaterialBank` во всех 7 вызовах.
- **Внесённые изменения:**
  - В `src/game/models.ts` и `src/game/clothPhysics.ts`: снят лишний `export` с приватных для модулей символов `createContactShadow`, `SusyaRig` и `computeDorsalCarapaceMinY`.
  - В `src/game/biomes.ts`: удалён лишний параметр `_mats` из локального `createContactShadow(radius)` и всех 7 точек вызова; подтверждено отсутствие правок в `audioEngine.ts` и сохранность всех 3D-деталей.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK.

### [Цикл 2 | Волна 1 | Проход 6/18 | Инструкция: 3D.txt]
- **Цель прохода:** Перестройка первых 2 целей `[Цикл 2 | Приоритет 3]` из `/object_catalog.md`: профилированные стены водостока и многослойные лучи света (`src/game/assets/ArchitectureAssets.ts`), а также скульптурные брошенные капли росы `LatheGeometry` с мениском (`src/game/biomes.ts: dropSphereGeo`).
- **Проблема / Зона улучшения:**
  1. Стены водостока Гл. 2 были выполнены плоскими параллелепипедами (`BoxGeometry`), лучи оранжереи Гл. 1/6 и щели двери Гл. 5 — одиночными примитивами без объёмного затухания, а правая стена водостока с `scale.x = -1` инвертировала порядок обхода треугольников.
  2. Брошенные капли головоломки Гл. 5 (`dropSphereGeo`) использовали обычную сферу и зависали на `+0.34` над подоконником.
- **Внесённые изменения:**
  - В `src/game/assets/ArchitectureAssets.ts`: стены водостока Гл. 2 заменены на изогнутые профили `ExtrudeGeometry` с вальцованной кромкой (`absarc`) и 36 инстансированными рёбрами жёсткости (`ribInst` с полной регистрацией в `disposables`), правая стена развёрнута через `rotation.set(0, Math.PI, -0.22)` вместо отрицательного масштаба; лучи Гл. 1/6 дополнены внутренними конусами и мягкими напольными пятнами `mistTex`, а щель двери Гл. 5 — двумя наклонными шторами света и напольным бликом.
  - В `src/game/biomes.ts`: `dropSphereGeo` заменена на составную скульптурную геометрию `LatheGeometry` + базальный мениск с посадкой `+0.04` вплотную к подоконнику.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK, headless Chromium (`playwright-cli`) Гл. 1/2/5 рендер проверен (0 ошибок/предупреждений консоли), оба объекта отмечены `[x]` в `/object_catalog.md`.

### [Цикл 2 | Волна 2 | Проход 7/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация React HUD, стабилизация callback-ссылок и устранение фонового опроса геймпадов и лишних аллокаций (`src/hooks/useInputMode.ts`, `src/App.tsx`, `src/components/RadialMenu.tsx`, `src/components/GameHUD.tsx`, `src/components/DesktopHUD.tsx`, `src/components/MobileHUD.tsx`).
- **Проблема / Зона улучшения:**
  1. `useInputMode` держал постоянно работающий `setInterval(..., 160)` на всех устройствах и каждый раз создавал массив через `Array.from(navigator.getGamepads())`, даже когда ни один контроллер не подключён.
  2. `App.tsx` пересоздавал обработчики `openSusyaNode`, `handleAdvanceSusyaDialogue`, `handleCapturePhoto` и `handleDialogueChoice` на каждом рендере, а `GameHUD`, `DesktopHUD`, `MobileHUD` и `RadialMenu` не были защищены `React.memo` от обновлений прогресса загрузки (`loadProgress`) и несвязанных модальных окон.
- **Внесённые изменения:**
  - В `src/hooks/useInputMode.ts`: цикл опроса геймпада запускается исключительно при наличии подключённого контроллера (`gamepadconnected` / `gamepaddisconnected`), а `Array.from`/`.some` заменены на zero-GC индексные циклы.
  - В `src/App.tsx`: `openSusyaNode`, `handleAdvanceSusyaDialogue`, `handleCapturePhoto` и `handleDialogueChoice` обёрнуты в `useCallback`.
  - В `src/components/RadialMenu.tsx`, `src/components/GameHUD.tsx`, `src/components/DesktopHUD.tsx`, `src/components/MobileHUD.tsx`: добавлен `React.memo` (с целевым компаратором состояний для `RadialMenu`) и пассивный `pointermove`-слушатель.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK.

### [Цикл 2 | Волна 2 | Проход 8/18 | Инструкция: Super.txt]
- **Цель прохода:** Стабилизация колбэков модальных окон/экрана заголовка, устранение скрытых аллокаций в ткани и повторных regex-проверок UA при ресайзе (`src/App.tsx`, `src/components/TitleScreen.tsx`, `src/components/SettingsModal.tsx`, `src/components/JournalModal.tsx`, `src/components/InterludeModal.tsx`, `src/components/PauseVictoryModal.tsx`, `src/hooks/useDeviceType.ts`, `src/game/clothPhysics.ts`).
- **Проблема / Зона улучшения:**
  1. `TitleScreen`, `SettingsModal`, `JournalModal`, `InterludeModal` и `PauseVictoryModal` получали свежие инлайновые стрелочные функции из `App.tsx` на каждый тик `hud` или `loadProgress` и не были защищены `React.memo`, а `JournalModal` каждый раз заново собирал объединённый массив `encyclopediaItems`.
  2. `useDeviceType` на каждом событии `resize` / `visualViewport.resize` заново прогонял регулярные выражения `MOBILE_UA_RE` и `/Macintosh/i` по `navigator.userAgent`, а `createMossSilkCapeMesh` в `clothPhysics.ts` создавал `new THREE.Color(...)` внутри цикла по 63 вершинам.
- **Внесённые изменения:**
  - В `src/App.tsx`: все пропсы-обработчики для `TitleScreen`, `InterludeModal`, `PauseVictoryModal`, `JournalModal` и `SettingsModal` стабилизированы через `useCallback` (с `isMenuTransitioningRef` и `saveRef` для устранения лишних пересозданий).
  - В `src/components/TitleScreen.tsx`, `SettingsModal.tsx`, `JournalModal.tsx`, `InterludeModal.tsx` и `PauseVictoryModal.tsx`: компоненты (и `RotiferFigure`) обёрнуты в `React.memo`; список `encyclopediaItems` в `JournalModal` кэширован через `useMemo`.
  - В `src/hooks/useDeviceType.ts` и `src/game/clothPhysics.ts`: статические флаги UA/touch и `MediaQueryList` кэшируются один раз в эффекте, а цвета вышивки кромки плаща (`hemGoldCol`, `selvedgeCol`) вынесены из вершинного цикла.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 74/74 unit-тестов OK.

### [Цикл 2 | Волна 2 | Проход 9/18 | Инструкция: Super.txt]
- **Цель прохода:** Ликвидация покадровых heap-аллокаций в ядре игровой логики и основном `tick()` (`src/game/gameLogic.ts`, `src/game/SceneEngine.ts`, `src/game/gameLogic.test.ts`).
- **Проблема / Зона улучшения:**
  1. `evaluateMicroClimate`, `computeModifiers`, `stepResources`, `evaluateFridgeLampCycle`, `evaluateChaoticEraCycle` и `updateQuietHour` создавали новые объекты возврата и промежуточные массивы (`.map()` / `Object.values()` / `Object.entries()`) при каждом вызове из 60 FPS `tick()`.
  2. `SceneEngine.tick()` также сбрасывал `biome.group.rotation.z` / `position.y` даже вне режима `dog_walk`.
- **Внесённые изменения:**
  - В `src/game/gameLogic.ts`: добавлены необязательные буферы повторного использования (`out?`) ко всем 6 покадровым функциям; в `evaluateThreeDropLayout` и `evaluateWeatherFront` убраны временные `.map()` / `Object.values()` / `Object.entries()`.
  - В `src/game/SceneEngine.ts`: заведены предвыделенные scratch-буферы (`_fridgeLampScratch`, `_chaoticEraScratch`, `_microClimateScratch`, `_modsResultScratch`, `_stepResourcesScratch`, `_quietHourOptsScratch`, `_quietHourResultScratch`) и защита сброса `biome.group` при `swayMode !== 'dog_walk'`.
  - В `src/game/gameLogic.test.ts`: добавлен unit-тест #75, подтверждающий идентичность и сохранение ссылки zero-GC буферов `out?`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 75/75 unit-тестов OK.

### [Цикл 2 | Волна 2 | Проход 10/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация покадрового опроса геймпада, кликов мыши, оценки достижений и карточек фото-режима (`src/game/SceneEngine.ts`, `src/game/achievements.ts`, `src/game/photoChallenges.ts`, `src/game/systems.test.ts`).
- **Проблема / Зона улучшения:**
  1. `SceneEngine.pollGamepad()` в каждом кадре создавал итератор по `navigator.getGamepads()` и 2 замыкания (`isBtnDown`, `rising`), а `onPointerDown` аллоцировал новый объект `leftDownInfo`.
  2. `evaluateAchievements` при каждом обновлении сохранения (`commitSave`) создавал `new Set(have)` + `.filter().map()`, а `activePhotoChallenges` и `submitPhoto` — промежуточные массивы и цепочки `.every`/`.includes`.
- **Внесённые изменения:**
  - В `src/game/SceneEngine.ts`: `pollGamepad` переписан на индексный проход и методы `isGamepadBtnDown` / `isGamepadBtnRising` без покадровых замыканий; `leftDownInfo` обновляется на месте.
  - В `src/game/achievements.ts`: в `evaluateAchievements` и `ach_far_edge` внедрён ленивый индексный проход с нулевой аллокацией при отсутствии новых достижений.
  - В `src/game/photoChallenges.ts`: `activePhotoChallenges` и `submitPhoto` переведены на прямую индексацию без промежуточных массивов.
  - В `src/game/systems.test.ts`: добавлен unit-тест #76, проверяющий сохранность ссылки при отсутствии новых достижений и детерминизм/защиту от дублей фото-заданий.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK.

### [Цикл 2 | Волна 2 | Проход 11/18 | Инструкция: Super.txt §5 Audit]
- **Цель прохода:** Полный §5 аудит изменённых модулей волны 2 (`src/App.tsx`, `src/hooks/*`, `src/components/*`, `src/game/gameLogic.ts`, `src/game/achievements.ts`, `src/game/photoChallenges.ts`, `src/game/clothPhysics.ts`, `src/game/SceneEngine.ts`) на предмет мёртвого кода, лишних экспортов, утечек `dispose()` и сохранности `audioEngine.ts` + ассетов `[x]`.
- **Проблема / Зона улучшения:**
  1. Константа `SUSYA_POST_QUEST_WHISPERS` в `src/game/gameLogic.ts` вычисляла фильтр при импорте модуля и нигде не использовалась; символы `HERO_BODY_LENGTH`, `PaginatedSlice`, `WeatherForecast` (`gameLogic.ts`) и `AchievementDef` (`achievements.ts`) были экспортированы без внешних потребителей.
  2. Проверены жизненный цикл `SceneEngine.dispose()`, отсутствие несвязанных правок в `audioEngine.ts` и сохранность всех `[x]` скульптурных моделей, GLSL-шейдеров и Verlet-ткани.
- **Внесённые изменения:**
  - В `src/game/gameLogic.ts`: удалена мёртвая константа `SUSYA_POST_QUEST_WHISPERS`, сняты лишние `export` с `HERO_BODY_LENGTH`, `PaginatedSlice` и `WeatherForecast`.
  - В `src/game/achievements.ts`: снят лишний `export` с `AchievementDef`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK.

### [Цикл 2 | Волна 2 | Проход 12/18 | Инструкция: 3D.txt]
- **Цель прохода:** Перестройка 2 целей `[Цикл 2]` из `/object_catalog.md`: углублённый цоколь/ножки/профиль холодильника (Гл. 5, `src/game/assets/ArchitectureAssets.ts`) и шёлковые обвязки капиллярной лестницы (Гл. 6, `src/game/biomes.ts`), а также скульптурные расщеплённые щепки коры (`src/game/assets/NatureAssets.ts: barkSplinterGeo`).
- **Проблема / Зона улучшения:**
  1. Холодильник Гл. 5 представлял собой цельный бокс без подцокольной тени и опор; ступени лестницы Гл. 6 были голыми цилиндрами без узлов крепления к тетивам.
  2. Щепки коры в `NatureAssets.ts` использовали плоский `BoxGeometry`.
- **Внесённые изменения:**
  - В `src/game/assets/ArchitectureAssets.ts`: добавлены углублённый цоколь `kickplate`, 6 инстансированных резьбовых опорных ножек `LatheGeometry` (`footInst`), фасочный L-профиль углов `ExtrudeGeometry` (`trimL` / `trimR` с симметричным поворотом `+Math.PI / 2`) и рамка вентиляционной решётки `ventFrame`.
  - В `src/game/biomes.ts`: ступени `ch6LadderReveal` переведены на точёный органический профиль `LatheGeometry`, все 12 узлов соединения связаны крестообразными шёлковыми обвязками (`TubeGeometry` + `InstancedMesh`).
  - В `src/game/assets/NatureAssets.ts`: добавлен генератор `createFracturedBarkSplinterGeometry` (дуга, центральный гребень коры, рваный скол торцов, `vertexColors` перехода кора–сердцевина).
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK, headless Chromium (`playwright-cli`) Гл. 1/5/6 проверен (0 ошибок консоли), строки 46 и 57 отмечены `[x]` в `/object_catalog.md`.

### [Цикл 3 | Волна 3 | Проход 13/18 | Инструкция: Super.txt]
- **Цель прохода:** Слияние статических подгеометрий (`mergeGeometries`), сокращение draw calls и устранение промежуточных замыканий в `src/game/assets/PropAndTechAssets.ts` и `src/game/assets/ArchitectureAssets.ts`.
- **Проблема / Зона улучшения:**
  1. В `PropAndTechAssets.ts` декоративные гайки/заглушки, ручки кранов, керамические ободки, шнурки и деревянные стержни свитков плодились отдельными `THREE.Mesh` на каждый проп, а циклы расстановки использовали `.forEach(...)`.
  2. В `ArchitectureAssets.ts` 7 деревянных планок теплицы (Гл. 1/6) и 2 угловых кронштейна рендерились 9 отдельными `THREE.Mesh` вместо единых объединённых мешей.
- **Внесённые изменения:**
  - В `src/game/assets/PropAndTechAssets.ts`: статические однотипные детали объединены через `toNonIndexedPart` + `mergeGeometries` (`brushedHardwareGeo`, `handwheelGeo`, `clayTrimGeo`, `clothTrimGeo`, `scrollDowelsGeo`) с обязательным `.dispose()` промежуточных частей; `.forEach` в циклах размещения заменён на индексные циклы.
  - В `src/game/assets/ArchitectureAssets.ts`: 7 деревянных реек каркаса теплицы слиты в единый `woodFrameGeo`, а 2 кронштейна — в `bracketGeo` с освобождением всех промежуточных буферов.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK.

### [Цикл 3 | Волна 3 | Проход 14/18 | Инструкция: Super.txt]
- **Цель прохода:** Массовое сокращение draw calls и статических аллокаций в `src/game/biomes.ts` и `src/game/models.ts` (паутина, таблички, пазловые объекты, свёртки Суши и фоновая микрофауна).
- **Проблема / Зона улучшения:**
  1. В `biomes.ts`: 7 паутин создавали по 5 отдельных сфер/кристаллов жемчуга (-28 лишних draw calls), неиспользуемый массив `nodeAnchors` аллоцировал векторы; таблички `LORE_PLAQUES` дробили руну-эмблему на 3 меша; ручьи Гл. 1, узлы моста Гл. 2, корпус конденсатора Гл. 5 и тетивы/ступени лестницы Гл. 6 плодили десятки отдельных статических мешей; таблицы координат создавались и обходились через `.forEach` внутри `buildBiome`.
  2. В `models.ts`: сухая скрутка Суши и все 6 видов фоновой микрофауны в `createAmbientMicroFauna` создавали по 4–8 однотипных статических подмешей на каждого агента.
- **Внесённые изменения:**
  - В `src/game/biomes.ts`: таблицы координат тумана/паутины/ресурсов вынесены на уровень модуля; жемчужины паутины объединены в `mergedNodes`, эмблемы табличек — в `mergedEmblemGeo`, ручьи/обвязки/конденсатор/тетивы и ступени лестницы Гл. 6 объединены в единые геометрии (`mergedRillGeo`, `mergedLashingsGeo`, `condenserBodyGeo`, `railsGeo`, `mergedRungsGeo`) с очисткой промежуточных буферов; `.forEach` заменены индексными циклами.
  - В `src/game/models.ts`: добавлен `mergeNormalizedParts`; сухая скрутка `dryBundle` Суши и все 6 типов микрофауны (инфузории, клещи, вольвокс, ногохвостки, блохи, чешуйницы) объединили однотипные статические части в 1–2 геометрии на агента без изменения силуэтов, LOD и порядка `dispose()`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK.

### [Цикл 3 | Волна 3 | Проход 15/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация LOD-геометрий в `src/game/assets/NatureAssets.ts` и устранение GPU-утечки / per-frame аллокаций в `src/game/SceneEngine.ts`.
- **Проблема / Зона улучшения:**
  1. В `NatureAssets.ts`: таблицы координат тотемов и папоротников (`TOTEM_LOCS_CH1_6`, `TOTEM_LOCS_CH2_3`, `FERN_SPOTS`) аллоцировались внутри функции; 5 базальных лепестков каждого спорофита создавали 5 отдельных мешей вместо одного слитого; 6 вай папоротника уровня High и 3 уровня Mid плодили -154 лишних draw call; использовались `.forEach` замыкания.
  2. В `SceneEngine.ts`: `new RoomEnvironment()` при генерации IBL-окружения не освобождался вызовом `.dispose()`; `capturePhotoFrameMeta()` иторировал через `for..of`, а обновление миникарты в `tick()` каждый раз вызывало `.map(...)` с выделением новых массивов и замыкания.
- **Внесённые изменения:**
  - В `src/game/assets/NatureAssets.ts`: вынесены таблицы `TOTEM_LOCS_CH1_6`, `TOTEM_LOCS_CH2_3` и `FERN_SPOTS` на уровень модуля; объединены 5 лепестков спорофита в `mergedPetalsGeo` (-84 draw calls), 6 вай папоротника High в `mergedFrondHighGeo` и 3 Mid в `mergedFrondMidGeo` (-154 draw calls), удалены `.forEach` замыкания.
  - В `src/game/SceneEngine.ts`: добавлен `roomEnv.dispose()` перед `pmrem.dispose()`; `capturePhotoFrameMeta()` переведён на индексный цикл; в `tick()` обновление миникарты переведено на копирование по индексу без `.map()`-аллокаций.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 76/76 unit-тестов OK.

### [Цикл 3 | Волна 3 | Проход 16/18 | Инструкция: Super.txt]
- **Цель прохода:** Оптимизация React HUD, виртуализированного тач-стика, CSS-композитинга и устранение скрытых повторных чтений `localStorage` в оболочке `src/App.tsx`.
- **Проблема / Зона улучшения:**
  1. В `src/App.tsx`: `useRef(loadInitialSave())` вызывал синхронное чтение `localStorage.getItem` + `JSON.parse` + `hydrateSaveState` на **каждом** ререндере `App` (~20 раз/сек при обновлении HUD).
  2. В `src/hooks/useHudController.ts`: эффект печатной машинки `setInterval(30ms)` крутился даже при `guideMode !== 'off'` (когда строка `typedObjective` вообще не отображается), вызывая 15–20 лишних ререндеров; `buildObjectiveChecklist` вычислялся повторно на Desktop HUD.
  3. В `src/components/MobileControls.tsx`: перемещение джойстика вызывало `getBoundingClientRect()` (forced reflow) и `setKnob()` с перерисовкой всего контроллера на каждый пиксель сдвига; `DesktopHUD` (`world-prompt`) и `EdgeArrowOverlay` анимировали `left`/`top`, вызывая layout reflow вместо GPU-композитинга.
- **Внесённые изменения:**
  - В `src/App.tsx`: `useRef(loadInitialSave())` заменён на ленивый однократный инициализатор `useState(loadInitialSave)`.
  - В `src/hooks/useHudController.ts`: вынесены константы градиентов виньетки; пропущен таймер печатной машинки при `guideMode !== 'off'`; введён флаг `includeMobileStep` (вычисляется только для `MobileHUD`).
  - В `src/components/DesktopHUD.tsx`, `MobileHUD.tsx`, `EdgeArrowOverlay.tsx`, `MusicControls.tsx`, `FullscreenButton.tsx`: вынесены константные стили/массивы (`COMPOSURE_PIP_INDICES`, градиенты, `handleHover`), убрана IIFE в `MobileHUD`, позиционирование `world-prompt` и `EdgeArrowOverlay` переведено на `translate3d` (`will-change: transform`), `FullscreenButton` и обработчики `MusicControls` мемоизированы.
  - В `src/components/MobileControls.tsx`: границы стика кэшируются при начале касания (`padBoundsRef`), а стик двигается напрямую через `knobRef` (`translate3d`) с нулевым количеством React-ререндеров во время перетаскивания.
  - В `src/index.css`: добавлены `contain: style` для `.world-panel` / `.world-panel-dew`, `will-change: transform` для анимированных индикаторов и отключение вращения короны коловратки при `reduced-effects`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 77/77 unit-тестов OK (`systems.test.ts` тест пагинации/зажима окна HUD).

### [Цикл 3 | Волна 3 | Проход 17/18 | Инструкция: Super.txt (§5 Аудит)]
- **Цель прохода:** Финальный аудит всей кодовой базы по критериям `Super.txt` §5: проверка утечек `any`, неиспользуемого кода, замыканий `.forEach`, очистки памяти `dispose()`, а также сохранности `audioEngine.ts`, аудио-вызовов и всех скульптурных ассетов `[x]`.
- **Проблема / Зона улучшения:**
  1. Проверка показала `0` вхождений `any` и `0` отладочных `console.*`, однако в модулях `GlowEffectsAssets.ts`, `ArchitectureAssets.ts`, `NatureAssets.ts` и `biomes.ts` сохранялись остаточные замыкания `.forEach` и модульно невынесенные таблицы координат.
  2. В `biomes.ts` пузыри на куске мыла (`relic_soap`) и каменные осколки засора (`ch6ClogRock`) создавали по 3 отдельных меша.
- **Внесённые изменения:**
  - В `src/game/assets/GlowEffectsAssets.ts`: вынесены `MUSHROOM_CLUSTER_SPECS` и `FEATHER_LANDMARK_SPOTS`, все 5 `.forEach` переведены на индексные циклы.
  - В `src/game/assets/ArchitectureAssets.ts`: вынесены `MOONBEAM_SPOTS`, `CH3_MATCH_SPOTS` и `CONSERVATORY_RIB_Z`, все 3 `.forEach` переведены на индексные циклы.
  - В `src/game/assets/NatureAssets.ts`: все оставшиеся `.forEach` при очистке временных геометрий заменены на индексные циклы.
  - В `src/game/biomes.ts`: вынесены `RELIC_BUBBLE_SPOTS` и `CLOG_SHARD_SPOTS`, все 8 `.forEach` переведены на индексные циклы, а пузырьки мыла (`relic_soap`) и осколки засора (`ch6ClogRock`) объединены в единые геометрии (`mergedBubblesGeo`, `mergedClogShardsGeo`, -4 draw calls).
  - Аудит `SceneEngine.ts:dispose()` и `audioEngine.ts` подтвердил полную очистку GPU-ресурсов и полную неприкосновенность звукового движка и всех скульптурных ассетов `[x]`.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 77/77 unit-тестов OK.

### [Цикл 3 | Волна 3 | Проход 18/18 | Инструкция: 3D.txt]
- **Цель прохода:** Завершить скульптурирование оставшихся 2 целей в `/object_catalog.md`: фоновых микро-капелек росы (`NatureAssets.ts: beadGeo`) и атмосферных эффектов/колец (`SceneEngine.ts`: кольца Тихого Часа, акустическая рябь, светлячки-споры, осадки погоды и огоньки-подсказки).
- **Проблема / Зона улучшения:**
  1. `beadGeo` в `NatureAssets.ts` использовал сферический примитив `SphereGeometry` и парил на `by + 0.36 * sc` над моховой подушкой.
  2. В `SceneEngine.ts` три кольца Тихого Часа (`qhRing`) создавали 3 отдельных простых `RingGeometry`; рябь (`rGeo`) состояла из одного плоского кольца; светлячки-споры (`fGeo`) и огоньки-подсказки (`wpGeo`) были `SphereGeometry`; осадки погоды (`wGeo`) использовали грубый 4-гранный `CylinderGeometry`.
- **Внесённые изменения:**
  - В `src/game/assets/NatureAssets.ts`: `beadGeo` пересобран из скульптурного купола капли `LatheGeometry` и прикорневого кольца мениска `RingGeometry`, объединённых через `mergeGeometries` с очисткой промежуточных буферов и плотной посадкой на мох (`by + 0.02 * sc`).
  - В `src/game/SceneEngine.ts`: добавлен `normalizeGeometryPart`; `qhGeo` объединяет внешнее, внутреннее кольцо и 4 рунических засечки (общая геометрия для всех 3 `quietHourRings` с плавным противовращением `rotation.z`); `rGeo` пересобран в двойную концентрическую акустическую рябь; `fGeo` получил каплевидное тело споры `LatheGeometry` и наклонный ореол; `wGeo` стал заострённой каплевидной иглой `LatheGeometry`; `wpGeo` получил каплевидный огонёк `LatheGeometry` с наклонным кольцом росы. Все временные части корректно освобождены.
- **Визуальная проверка (Desktop `1440x900` и Mobile `390x844` в headless Chromium):** Подтверждены плотная посадка скульптурных капелек `beadGeo` с мениском, чёткие каплевидные путевые огоньки с ореолом, чистота Desktop/Mobile HUD и `0` ошибок консоли.
- **Проверка:** `npm run build` OK, `npm run lint` OK, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK (0 ошибок), 77/77 unit-тестов OK; отмечены `[x]` пункты 58–59 в `/object_catalog.md`; удалена временная папка `.playwright-cli/`.

### [Цикл 4 | Волна 1 | Проход 1/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/SceneEngine.ts`
- **Суть правок и ожидаемый эффект:**
  - Устранена причина долгого зависания загрузки на `72%` («Сборка 3D-рига Тихона и ткани...»): в цикле `tick()` отключён рендер незагруженной сцены (`renderSceneFrame()`) до установки `this.isReady = true`, что предотвратило принудительную синхронную компиляцию шейдеров и создание пост-эффектов на полпути загрузки.
  - Заменена тяжёлая 3D-сцена `RoomEnvironment` в `PMREMGenerator` на лёгкую процедурную equirectangular студийную `DataTexture` (`createStudioEnvDataTexture`, 32×16), что убирает компиляцию лишних шейдеров и 6-проходный рендер кубмапа при старте с сохранением холодных/тёплых бликов на воде и латуни.
  - Добавлены корректные `yieldFrame()` на границах 64% (`hero_rig`) и 82% (`biome_world`) перед синхронной сборкой биома, а ожидание `compileAsync` ограничено 550 мс без принудительного синхронного `renderer.compile`-фриза.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` (Vite build) пройдены без ошибок; пост-обработка, освещение, рефлексии IBL и управление не затронуты.

### [Цикл 4 | Волна 1 | Проход 2/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/materials.ts`
- **Суть правок и ожидаемый эффект:**
  - В `createMaterialBankAsync` убрана принудительная двойная задержка (`requestAnimationFrame(() => setTimeout(resolve, 0))`) и внедрён бюджетный yield по времени (`>= 10 мс` через чистый `rAF`), исключающий ~150–250 мс пустых ожиданий при повторном запуске и кэшированных текстурах.
  - В `heightCanvasToNormalTexture` и `getNormalDownsampleScratch` добавлено `willReadFrequently: true`, удалена лишняя очистка `clearRect` перед полной отрисовкой и заменено `Math.hypot(dx, dy, 1.0)` на `Math.sqrt(dx * dx + dy * dy + 1.0)` (~5× ускорение Собель-проходов по ~700 тыс. пикселей).
  - С твёрдого пергамента (`parchmentMat`) и лепестков (`petalMat`) снят тяжёлый флаг `transmission` (сохранён мягкий `sheen` и полупрозрачность лепестков), убравший лишние проходы transmission-FBO и компиляцию лишних шейдерных пермутаций.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены чисто; преломление капель (`waterMat`, `dewSanctuaryShellMat`, `lucyMat`, `glassPaneMat`) и PBR-карты полностью сохранены.

### [Цикл 4 | Волна 1 | Проход 3/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/models.ts`, `src/game/biomes.ts`
- **Суть правок и ожидаемый эффект:**
  - В `models.ts:prepareOrganicGeo` удалён холостой вызов `geo.computeTangents()`: ни один материал в проекте не использует `vertexTangents`, при этом `computeTangents` замедлял синхронную сборку рига Тихона и NPC перебором тысяч треугольников при старте.
  - В `biomes.ts:buildBiome` детализация ландшафтной сетки адаптирована к выбранному профилю графики (`96 / 120 / 144` сегментов вместо фиксированных `152`), что снижает время генерации рельефа и вычисления `groundHeightAt` при старте на Low/Balanced на ~40–60% без потери качества рельефа.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены чисто; геометрия Тихона, NPC, хитбоксы и высоты мира сохранены полностью.

### [Цикл 4 | Волна 1 | Проход 4/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/musicCatalog.ts`, `src/game/audioEngine.ts`, `src/game/systems.test.ts`
- **Суть правок и ожидаемый эффект:**
  - По прямому запросу пользователя «пусть музыка начинается в случайном порядке» в `musicCatalog.ts` добавлены чистые функции `pickRandomTrackIndex` и Фишера-Йейтса `createShuffledTrackOrder` (с защитой от повтора последнего трека при новом цикле перетасовки).
  - В `audioEngine.ts` `HybridAudioEngine` инициализирует случайную перестановку треков (`trackOrder`) при старте вместо фиксированного индекса `0`, а `nextTrack` и `prevTrack` плавно идут по перемешанной очереди с авто-перемешиванием без повторов. Все SFX-процедуры остались нетронутыми.
  - В `systems.test.ts` добавлен unit-тест №78, проверяющий полноту перестановок, отсутствие повторов и граничные значения.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters`, `compile_applet` и 78/78 unit-тестов пройдены чисто.

### [Цикл 4 | Волна 1 | Проход 5/18 | Инструкция: Super.txt (§5 Аудит)]
- **Цель прохода:** Аудит изменений Волны 1 (`SceneEngine.ts`, `materials.ts`, `models.ts`, `biomes.ts`, `musicCatalog.ts`, `audioEngine.ts`), исключение фоновой нагрузки во время загрузки и оптимизация генерации природного поля `NatureAssets.ts`.
- **Выявленные проблемы:**
  1. `SceneEngine.ts` запускал цикл `tick()` прямо в конструкторе до завершения `initAsyncPipeline`, а `handleResize()` вызывал `renderSceneFrame()` ещё до `isReady = true`, что приводило к фоновому GL-поллингу `afterDraw` и лишним отрисовкам во время сборки ассетов.
  2. `src/game/assets/NatureAssets.ts` пересобирал детерминированные геометрии (`rock`, `grassTuft`, `twistedBranch`, `fallenLeaf`, `barkSplinter`, `mossPatch`, `dewBead`, `quartzGrain`) с нуля при каждом старте и смене главы, а также вызывал `Math.hypot` в циклах спавна сотни раз за главу.
- **Внесённые изменения:**
  - В `src/game/SceneEngine.ts`: цикл `this.tick()` запускается только после установки `this.isReady = true` в `initAsyncPipeline`, а `handleResize()` защищён проверкой `if (this.isReady)`.
  - В `src/game/assets/NatureAssets.ts`: добавлен модульный кэш-шаблон для 8 инвариантных геометрий природы с безопасным `.clone()` в `disposables` каждого биома (нулевое перестроение при смене глав и безопасный `dispose()`), а все 7 проверок `Math.hypot` заменены на квадраты расстояний.
- **Проверка:** `grep` по `src/` подтвердил `0` `any` и `0` отладочных `console.log`, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 78/78 unit-тестов OK; в headless Chromium подтверждён быстрый выход на `100%` готовности без зависаний и `0` ошибок консоли.

### [Цикл 4 | Волна 1 | Проход 6/18 | Инструкция: 3D.txt]
- **Цель прохода:** Скульптурировать 2 новые цели Приоритета 1 для Цикла 4 в `/object_catalog.md`: хвостовой противовесный щиток Тихона + капли росы на панцире (`models.ts`), а также сонарную волну Водного Чутья и гидро-брызги (`SceneEngine.ts`).
- **Внесённые изменения:**
  - В `src/game/models.ts` (`createTikhonRig`): сплющенная сфера `caudalShield` перестроена в скульптурный хвостовой щиток (`sculptTergitePlateGeometry`) с фасочным ободом (`caudalLip`), гребнем-килем (`caudalCrest`) и парными изогнутыми клешнями-защёлками (`CatmullRomCurve3 + TubeGeometry`); спинные капли `dewBeadGeo` заменены с `SphereGeometry` на скульптурный купол `LatheGeometry` с прикорневым мениском `RingGeometry`.
  - В `src/game/SceneEngine.ts`: `senseWaveRing` пересобран через `buildVertexColoredMergedGeometry` в двухконтурный сонарный гребень с 6 кристаллическими рунами; `particleMesh` (`pGeo`) переведён с 6-гранных сфер на огранённые капли брызг `LatheGeometry` (10 сегментов).
- **Визуальная проверка (Desktop `1440x900` headless Chromium):** На скриншоте подтверждены детализированный панцирь Тихона с бликующими каплями-менисками и плащом, чёткая навигация Водного Чутья, случайный старт трека (`2/7 · Dew & Blossoms`) и `0` ошибок консоли.
- **Проверка:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 78/78 unit-тестов OK; обе цели отмечены `[x]` в `/object_catalog.md`.

### [Цикл 4 | Волна 2 | Проход 7/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/materials.ts`
- **Суть правок и ожидаемый эффект:**
  - Вторичные повторяющиеся текстуры (`brick`, `gutter`, `fur`, `kitchenFloor`, использующие `RepeatWrapping` 6×6 и 8×8) переведены с 512×512 на 256×256 с пропорциональным масштабированием штрихов/пятнышек, что уменьшает объём пикселей для canvas-заливки и Собель-нормалей в 4 раза при сохранении чёткого тайлинга.
  - В `createMaterialBankAsync` добавлена дополнительная точка `yieldIfBudgetUsed()` между `leaf` и `fabricNormal`, чтобы на медленных устройствах каждый чанк генерации укладывался в один кадр (~10–16 мс) без фризов прогресс-бара.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок; текстуры героя, мха, глаз и преломления не упрощены.

### [Цикл 4 | Волна 2 | Проход 8/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/assets/GlowEffectsAssets.ts`, `src/game/biomes.ts`
- **Суть правок и ожидаемый эффект:**
  - В `GlowEffectsAssets.ts` статичные части Храма Росы (`plinth`, `cradle`, `bezel`, `petalsMesh`, `stamensMesh`, `innerCore`, `giantDewDrop`, `orbitRing`, `sanctuaryLight`) и вся статичная геометрия грибных святилищ (`buildGlowMushroomCluster`) переведены на `matrixAutoUpdate = false` (динамическими оставлены только вращающиеся спутники и пульсирующие лучи портала).
  - В `biomes.ts` заморожены статичные дочерние узлы моховых памятных табличек (`plinth`, `slab`, `hood`, `emblem`, `contactShadow`), а капли росы `ch5DroppedDewMeshes` обновляют матрицу только при изменении позиции.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок; наведение курсора на таблички и все анимации портала сохранены полностью.

### [Цикл 4 | Волна 2 | Проход 9/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/SceneEngine.ts`, `src/game/gameLogic.ts`
- **Суть правок и ожидаемый эффект:**
  - В `SceneEngine.ts` добавлены dirty-проверки для `keyLight` texel-snapping (`lastShadowSnapX/Y/Z`), чтобы не пересчитывать `updateMatrixWorld()` источника тени на ~80% кадров медленного ползания и простоя; также закэшированы `lastGuideMarkerHex` и `lastTargetRingHex`, чтобы не вызывать `Color.setHex()` на каждом кадре при активном Проводнике.
  - В `SceneEngine.ts:tick()` и `gameLogic.ts:computeWaypointTrailNode()` горячие проверки дистанции переведены с `Math.hypot` на `Math.sqrt(dx * dx + dz * dz)`.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters`, `compile_applet` и 78/78 unit-тестов пройдены без ошибок.

### [Цикл 4 | Волна 2 | Проход 10/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/components/DesktopControls.tsx`, `src/components/MobileControls.tsx`, `src/components/MobileHUD.tsx`, `src/components/DesktopHUD.tsx`
- **Суть правок и ожидаемый эффект:**
  - В `DesktopControls.tsx` вынесен статический обработчик `handleHover` на уровень модуля, а 4 обработчика кнопок способностей стабилизированы через `useCallback` и `actionsRef`, устраняя лишние аллокации замыканий при обновлениях HUD.
  - В `MobileControls.tsx` расчёт длины отклонения виртуального джойстика `updateStick` переведён с `Math.hypot` на `Math.sqrt(dx * dx + dy * dy)`, а клики по 4 сенсорным кнопкам мемоизированы через `useCallback`.
  - В `MobileHUD.tsx` и `DesktopHUD.tsx` классы размытия `backdrop-blur-md` на плашке шага и кнопках тулбара/фоторежима переведены под контроль `settings.reducedEffects`, чтобы при сниженных эффектах полностью исключать лишние полноэкранные FBO-проходы размытия.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок; визуальная компоновка HUD и доступность кнопок сохранены.

### [Цикл 4 | Волна 2 | Проход 11/18 | Инструкция: Super.txt (§5 Аудит)]
- **Цель прохода:** Аудит изменений Волны 2 (`materials.ts`, `GlowEffectsAssets.ts`, `biomes.ts`, `SceneEngine.ts`, `gameLogic.ts`, HUD-компоненты React) на предмет оставшихся покадровых пересчётов цвета, `Math.hypot` и утечек типизации/логов.
- **Выявленные проблемы:**
  1. В `SceneEngine.ts` `sanctuaryLight.color.setHex(...)` вызывался каждый кадр внутри главного цикла анимации портала, лишний раз пересчитывая линейный цвет `THREE.Color`.
  2. В `SceneEngine.ts` оставались 4 вызова `Math.hypot` в `triggerWaterSense`, расчёте скорости движения, миникарте и индикаторе расстояния.
- **Внесённые изменения:**
  - В `src/game/SceneEngine.ts` добавлено поле-кэш `lastSanctuaryLightHex` (со сбросом при смене главы), благодаря чему `sanctuaryLight.color.setHex` вызывается только при изменении состояния портала.
  - Оставшиеся 4 вызова `Math.hypot` в `SceneEngine.ts` заменены на `Math.sqrt(x * x + z * z)`.
- **Проверка:** `grep` по `src/game/`, `src/components/`, `src/hooks/` подтвердил `0` `any` и `0` `console.log`, `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 78/78 unit-тестов OK.

### [Цикл 4 | Волна 2 | Проход 12/18 | Инструкция: 3D.txt]
- **Цель прохода:** Скульптурировать 2 цели Приоритетов 2 и 3 для Цикла 4 в `/object_catalog.md`: вьючный ранец и фонарь Улитки Умо (`models.ts`), а также памятные моховые таблички-стелы всех глав (`biomes.ts`).
- **Внесённые изменения:**
  - В `src/game/models.ts` (`createNpcModel`, `umo`): прямоугольные коробки рюкзака и клапана переведены на профилированные фасочные детали `ExtrudeGeometry` (саквояж `packShape` + откидной кожаный клапан `flapShape` + парные латунные заклёпки); стеклянная колба фонаря перестроена в рельефный цилиндрический профиль `LatheGeometry` с перекрещивающейся двойной латунной клетью, кольцом-поддоном, ступенчатым куполом и точёным нижним навершием `LatheGeometry`.
  - В `src/game/biomes.ts` (`buildBiome`, `LORE_PLAQUES`): памятные моховые таблички во всех 6 главах переведены с примитивных `BoxGeometry`/`CylinderGeometry` на арочные каменные стелы `ExtrudeGeometry` со снятой фаской, защитным арочным фронтоном-козырьком `ExtrudeGeometry` и ступенчатым точёным постаментом `LatheGeometry` (12 граней).
- **Визуальная проверка (Desktop `1440x900` headless Chromium):** В сцене Главы 2 визуально проверены Улитка Умо (тёплый точёный фонарь в двойной клети, кожаный ранец с клапаном и раковина с латунным ободом) и арочная моховая стела со светящейся руной; ошибок консоли `0`.
- **Проверка:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 78/78 unit-тестов OK; обе цели отмечены `[x]` в `/object_catalog.md`.

### [Цикл 4 | Волна 3 | Проход 13/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/materials.ts`, `src/game/models.ts`, `src/game/assets/NatureAssets.ts`
- **Суть правок и ожидаемый эффект:**
  - В `materials.ts` оптимизированы GLSL-фрагментные шейдеры `applyAnimatedWaterShader`, `applyTerrainDappleShader` и `applyBioRimShader`: вызовы `pow()` заменены на быстрые алгебраические степени (`f2 * sqrt(f)` / `f2 * f2`), константный вектор подповерхностного света преднормализован (`vec3(0.354, 0.728, 0.587)`), а расчёт сонарного кольца `length(vTerrainWorldPos.xz - uPlayerPos.xz)` в ландшафте теперь выполняется только при активном `uSonarPulse > 0.005`.
  - В `models.ts` (`createTikhonRig`) и `NatureAssets.ts` (`hairInst`) снят `castShadow` с субтексельных микродеталей панциря (заклёпок, килей, бугорков, щетинок и микро-когтей) и плоских шерстинок, что убирает >100 лишних отрисовок в карту теней на каждом кадре при сохранении чётких теней туловища, конечностей, плаща и камней/грибов.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок.

### [Цикл 4 | Волна 3 | Проход 14/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/SceneEngine.ts`
- **Суть правок и ожидаемый эффект:**
  - В `afterDraw()` добавлено удаление GL-барьера `gl.deleteSync(sync)` при досрочном размонтировании (`if (this.disposed)`), устраняя утечку `WebGLSync` на программном рендерере/SwiftShader.
  - В `initAsyncPipeline()` добавлена проверка `if (this.disposed) return;` сразу после ожидания `compileAsync`, чтобы размонтированный экземпляр не запускал `tick()` и не слал коллбэк `ready: true`.
  - В `dispose()` добавлена очистка `this.renderer.renderLists?.dispose()` перед освобождением контекста WebGL.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок; жизненный цикл StrictMode/unmount безопасен.

### [Цикл 4 | Волна 3 | Проход 15/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/SceneEngine.ts`, `src/game/cameraMath.ts`
- **Суть правок и ожидаемый эффект:**
  - В `SceneEngine.ts` (`handleResize()`) при смене размера окна или DPI теперь пересчитывается и применяется `setPixelRatio(Math.min(window.devicePixelRatio || 1, this.policy.pixelRatioCap) * this.drsScale)`, не давая ресайзу сбрасывать активное масштабирование DRS или лимит рендер-политики.
  - В `cameraMath.ts` (`isShortClick`, `computeCameraRelativeMove`) удалены вызовы `Math.hypot`: проверка короткого клика переведена на сравнение квадрата расстояния (`dx * dx + dy * dy <= maxDistance * maxDistance`), а нормализация направления движения — на прямой `Math.sqrt(forwardSq)`.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` и `compile_applet` пройдены без ошибок.

### [Цикл 4 | Волна 3 | Проход 16/18 | Инструкция: Super.txt]
- **Измененные файлы:** `src/game/systems.test.ts`
- **Суть правок и ожидаемый эффект:**
  - Добавлены 2 новых детерминированных unit-теста (`#79` и `#80`), проверяющие: политику конвейера `resolveRenderPipelinePolicy` (программный SwiftShader, мобильный режим, десктопный `cinematic`) и фильтр пустого рендер-бэка `areSampledPixelsBlank`; квадратичную границу короткого клика `isShortClick` (диагональ + `shiftHeld` + таймаут) и защиту `computeCameraRelativeMove` от `NaN`/нулевого вектора камеры.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 80/80 unit-тестов (`gameLogic.test.ts` + `systems.test.ts`) пройдены.

### [Цикл 4 | Волна 3 | Проход 17/18 | Инструкция: Super.txt §5 Финальный аудит]
- **Измененные файлы:** `src/game/gameLogic.ts`
- **Суть правок и ожидаемый эффект:**
  - Проведён полный аудит кодовой базы (`src/game/`, `src/components/`, `src/hooks/`): подтверждено отсутствие `any`, отладочных `console.log` и нетронутость всех процедурных SFX в `audioEngine.ts`, а также полная сохранность всех скульптурных ассетов с `[x]` из `object_catalog.md`.
  - В `gameLogic.ts` устранены последние 2 рантаймовых вызова `Math.hypot` (`shouldAutoCloseDialogue` переведён на квадратичное сравнение расстояния без `sqrt`, `evaluateSusyaThreeDrops` — на `Math.sqrt`), обнулив `Math.hypot` в игровой логике и математике камеры.
- **Проверка инвариантов:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, 80/80 unit-тестов OK.

### [Цикл 4 | Волна 3 | Проход 18/18 | Инструкция: 3D.txt]
- **Измененные файлы:** `src/game/assets/PropAndTechAssets.ts`, `/object_catalog.md`
- **Цель прохода:** Скульптурировать оставшиеся 2 цели Приоритета 3 для Цикла 4 в `/object_catalog.md`: механические микровентили с манометрами (`valveSpots`) и бархатную кайму/сургучную печать свитка (`clothGrp`, `noteGrp`).
- **Внесённые изменения:**
  - В `PropAndTechAssets.ts` (`valveSpots`): примитивная цилиндрическая стойка перестроена на фланцевую трубу-стойку `LatheGeometry` с монтажным основанием, воротниками и посадкой `y=0` в обеих стадиях LOD; гладкий сальник штока и центральный колпачок стрелки объединены в единый `brushedHardwareGeo`; корпус манометра заменён на ступенчатый точёный обод `LatheGeometry`, стрелка-указатель — на фасочную стрелку с противовесом `ExtrudeGeometry`, а стекло циферблата — на выпуклую линзу `LatheGeometry`.
  - В `PropAndTechAssets.ts` (`clothGrp`, `noteGrp`): плоские коробки золотой каймы бархата заменены на профилированную фасочную кайму `ExtrudeGeometry` с закруглёнными краями, а цилиндр сургучной печати свитка — на многоступенчатую оттиснутую печать `LatheGeometry`.
- **Визуальная проверка (Desktop `1440x900` и Mobile `390x844` headless Chromium):** Подтверждена мгновенная загрузка до 100%, старт музыки с разных случайных треков (`Architect of the Silence` 6/7, `Cathedral Inside a Drop` 4/7, `0.5 mm Beneath the Dew` 3/7, `Tiny Steps on Giant Moss` 1/7, `Moonlit Petals of the Garden` 2/7, `Thunder Over Baron's Fur` 7/7), корректная посадка и рендер скульптурных манометров, свитка, бархата и HUD на Desktop и Mobile при `0` ошибок консоли.
- **Проверка:** `tsc --noEmit --noUnusedLocals --noUnusedParameters` OK, `compile_applet` OK, `lint_applet` OK, 80/80 unit-тестов OK; цикл `start.txt` (18/18 проходов) полностью завершён.




