# Verification at archive

Archived on 2026-12-11 at the project owner's request with verification incomplete.

## Passed

- Strict OpenSpec validation passed for the change.
- Web passed 169 tests and the production build. The build emitted a chunk size warning.
- API TypeScript checking passed after adding the direct Jest dependency.
- All 11 focused HTTP tests for city details and all 4 city-details contract tests passed. Coverage includes the flat response, coordinates, optional region, invalid input, mismatched IDs, invalid coordinates, and no forecast request from city details.
- The local `GET /api/weather/city?id=703448` returned HTTP 200 with valid coordinates and region `Kyiv City`.

## Open at archive

- **1.2** City details are implemented. Valid lookup, malformed IDs, ID mismatch, and invalid coordinates were verified. A controlled response for an unknown city was not confirmed.
- **1.3** The focused HTTP suite passes. It does not directly exercise a provider lookup rejection.
- **3.1** The full Backend suite has 6 failures in existing test setup and configuration. The full contracts suite has 4 failures in the existing weather and location fixtures. The combined Overview acceptance flow was not confirmed end to end.
- **3.2** Real Mapbox verification was not performed because browser access was unavailable. Desktop and narrow layouts, gestures, attribution, and the full interaction flow remain unverified in a real browser.

## VERIFY · Design Compliance · 2026-12-11

Последующая независимая проверка после архивации. Общий результат **FAIL**. Подтверждены два существенных отклонения на desktop. Запись о проверке при архивации выше фиксирует состояние на тот момент.

### Эталон и воспроизведение

- Проверялся Weather Overview в составе архивированного `interactive-map` с реализованными Frontend Foundation, поиском и выбором города, текущей погодой и прогнозами. Рабочая копия проверялась на базе `d61ab81` с локальными изменениями.
- Эталон — утверждённое направление *Atmos · Light Map Focus*, кадры [Desktop Overview / Expanded](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-272) и [Desktop Overview / Collapsed](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1385), оба 1440 × 1000. Figma MCP предоставил структуру, размеры и снимки текущих кадров. Отдельный идентификатор версии не установлен. Для повторной проверки использовать сохранённые снимки [expanded](evidence/design-verify-2026-12-11/figma-expanded.png) и [collapsed](evidence/design-verify-2026-12-11/figma-collapsed.png).
- Playwright 1.61.0 и Chromium, `http://localhost:5173/`. Viewport 1440 × 1000 использован для сравнения с Figma. 820 × 1180 и 390 × 844 использованы для проверки целостности по продуктовым требованиям. В целевой подборке Figma утверждённых кадров для этих размеров нет.
- Время зафиксировано на `2026-12-11T10:30:00Z`, город — Киев. Обычные ответы Weather и City Details воспроизводились из [снимка погоды](evidence/design-verify-2026-12-11/weather-fixture.json) и [снимка деталей города](evidence/design-verify-2026-12-11/city-fixture.json). Для отсутствующих измерений температура и вероятность осадков одного часа и минимум одного дня заменены на `null`. Задержка и HTTP 503 моделировались перехватом запросов. Тайлы Mapbox загружались в браузере. Точное совпадение тайлов и погодных значений с Figma не оценивалось.

### Подтверждённые отклонения

#### DESIGN-001 — Композиция карты и правой панели · MAJOR

- **Компонент и viewport** — рабочая область Weather Overview, 1440 × 1000, навигация в обоих состояниях.
- **Ожидается** — карта и правая панель начинаются на одной горизонтали ниже шапки. В развёрнутом кадре верх обоих блоков на Y=80, а карта имеет размер 824 × 552. [Карта](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-366) · [Правая панель](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-919)
- **Фактически** — верх карты на Y=182, правая панель начинается с Y=0, первая карточка с Y=16. Карта занимает 848 × 802 в развёрнутом состоянии и 1024 × 802 в свёрнутом. Верхняя граница и высота карты заметно меняют баланс страницы. [Desktop expanded](evidence/design-verify-2026-12-11/desktop-ready.png) · [Desktop collapsed](evidence/design-verify-2026-12-11/desktop-collapsed.png) · [Замеры DOM](evidence/design-verify-2026-12-11/geometry.json)
- **Место исправления** — блок `main` и `aside` в [AppShell](../../../../apps/web/src/components/layout/app-shell.tsx#L80), вертикальная компоновка [OverviewPage](../../../../apps/web/src/components/layout/route-states.tsx#L10) и контейнер [MapPanel](../../../../apps/web/src/features/map/map-panel.tsx#L217).
- **Требуемая правка** — восстановить общую верхнюю линию карты и виджетов и пропорции карты на эталонном desktop. Положение поиска и Daily Forecast требует отдельного решения по конфликтам ниже.

#### DESIGN-002 — Визуальная иерархия Current Weather · MAJOR

- **Компонент и viewport** — основная карточка Current Weather, 1440 × 1000.
- **Ожидается** — основной визуальный блок содержит крупную температуру и заметную погодную иллюстрацию на противоположной стороне карточки. [Current Weather в Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1309)
- **Фактически** — размер текста температуры по computed style составляет 36 px. Слева от него стоит небольшая контурная иконка. В карточке сопоставимой ширины основное показание занимает существенно меньшую область, а отдельный визуальный акцент справа отсутствует. [Снимок реализации](evidence/design-verify-2026-12-11/desktop-ready.png) · [Computed styles](evidence/design-verify-2026-12-11/state-checks.json)
- **Место и требуемая правка** — основной блок температуры и состояния в [WeatherCard](../../../../apps/web/src/features/weather/current-weather-panel.tsx#L65). Восстановить масштаб, композицию и характер погодной иллюстрации по утверждённой карточке, сохранив согласованные поля текущей погоды.

### Конфликты источников

- Figma располагает семидневный прогноз горизонтально под картой. Архивированный Forecast Widgets требует порядок Current → Hourly → Daily в правой панели, который реализован. Требуется согласовать итоговое размещение. [Кадр прогноза](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-825) · [FW-FE-REQ-001](../../../specs/weather-frontend/spec.md#requirement-fw-fe-req-001--place-forecast-widgets-in-overview)
- В Figma поиск находится справа в шапке. Interactive Map задаёт доступ к поиску и результатам над картой. В реализации поле находится в центральной колонке перед картой, а раскрытая панель поиска перекрывает карту там, где доходит до её области. Конкретное итоговое положение поля требует согласования. [Поиск в Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1025)
- В правой панели Figma присутствуют Wind & Air и Sun & UV, но отдельного утверждённого кадра Hourly Forecast в целевой подборке нет. Эти блоки, избранное, профиль, погодные слои и прочие будущие элементы не включены в список обязательных правок этой проверки.

### Остальные наблюдения и пределы проверки

- Карта загрузилась с маркером и атрибуцией на всех трёх viewport. Проверены сворачивание sidebar, открытие маркера с клавиатуры, закрытие по Escape и касания кнопок масштаба, возврата и маркера на мобильном viewport. На планшете прокрутка до прогноза работает. Ширина документа совпадает с шириной viewport на всех проверенных размерах. [Планшет](evidence/design-verify-2026-12-11/tablet-ready.png) · [Телефон](evidence/design-verify-2026-12-11/mobile-ready.png) · [Маркер на телефоне](evidence/design-verify-2026-12-11/mobile-marker.png)
- Проверены состояния поиска [results](evidence/design-verify-2026-12-11/desktop-search-results.png), [empty](evidence/design-verify-2026-12-11/desktop-search-empty.png) и [error](evidence/design-verify-2026-12-11/desktop-search-error.png), видимый фокус поля, hover кнопки карты и отключённая кнопка более ранних часов. Зафиксированы [загрузка погоды](evidence/design-verify-2026-12-11/desktop-weather-loading.png), [ошибка погоды](evidence/design-verify-2026-12-11/desktop-weather-error.png), [отсутствующие почасовые](evidence/design-verify-2026-12-11/desktop-hourly-missing.png) и [дневные измерения](evidence/design-verify-2026-12-11/desktop-daily-missing.png), а также [отказ Mapbox при сохранении погодного блока](evidence/design-verify-2026-12-11/desktop-map-error.png). Состояния без эталонного кадра оценены по продуктовым требованиям.
- Мультитач pinch, отдельный жест перетаскивания и смена на другой реальный город в этой визуальной сессии не проверены. Запись дополняет историю проверки, но не закрывает задачу 3.2 целиком.

## REVERIFY · Overview Scroll and Collapsed Sidebar · 2026-12-11

**Итог — FAIL.** Повторная проверка в Playwright 1.61.0 с теми же кадрами Figma, данными Киева, временем и локальным Overview. Desktop 1440 × 1000 сопоставлен с Figma. 1280 × 720, 820 × 1180 и 390 × 844 использованы для проверки поведения. [Замеры DOM](evidence/design-reverify-scroll-sidebar/measurements.json) · [Трасса прокрутки](evidence/design-reverify-scroll-sidebar/wheel-proof.json)

- **DESIGN-001 — закрыто в проверенной области.** Карта и виджеты начинаются на одной линии Y=84. Развёрнутая карта 832 × 550 против 824 × 552 в кадре Figma. Проверка ширины свёрнутого сайдбара и его элементов вынесена в DESIGN-004. [Desktop после исправления](evidence/design-reverify-scroll-sidebar/desktop-ready.png)
- **DESIGN-002 — существенная часть исправлена.** Температура выросла с 36 до 52 px и доминирует в карточке. Крупная иконка находится справа. Контурная графика по-прежнему отличается от иллюстрации Figma. Выделенного блокирующего дефекта в иерархии больше не обнаружено. [Desktop после исправления](evidence/design-reverify-scroll-sidebar/desktop-ready.png)

### DESIGN-003 — Прокрутка виджетов уходит на весь desktop · MAJOR

- **Ожидается** — длинный прогноз прокручивается внутри правой панели, а навигация и рабочая область остаются на месте. Короткие экранные размеры ниже desktop используют обычную прокрутку страницы.
- **Фактически** — на 1440 × 1000 первый прокрут над виджетами довёл панель до её нижней границы, `aside.scrollTop=736`, при `document.scrollTop=0`. Следующий прокрут с курсором в той же панели сдвинул уже документ на 630 px. Навигация и почти вся карта ушли за верх экрана, снизу осталась пустая область. На 1280 × 720 воспроизведено то же поведение со сдвигом документа на 800 px. Колесо непосредственно над картой при исходном положении страницу не прокрутило. На планшете колесо над виджетами прокрутило документ, а на телефоне обычная прокрутка также дошла до прогноза. [Desktop после второго прокрута](evidence/design-reverify-scroll-sidebar/desktop-scroll-escape.png) · [Прокрутка планшета](evidence/design-reverify-scroll-sidebar/tablet-wheel-on-widgets.png)
- **Место и требуемая правка** — границы desktop-контейнеров в [AppShell](../../../../apps/web/src/components/layout/app-shell.tsx#L74) и правая панель в [OverviewPage](../../../../apps/web/src/components/layout/route-states.tsx#L26). Убрать лишний диапазон прокрутки документа на desktop и удерживать прокрутку внутри панели на её границах. Сохранить обычную прокрутку страницы ниже desktop.

### DESIGN-004 — Иконки и кнопка разворачивания смещены в свёрнутом сайдбаре · MAJOR

- **Ожидается** — видимые иконки расположены на общей вертикальной оси. Кнопка разворачивания и фон активной ссылки помещаются в отведённую им область. В утверждённом кадре основные иконки идут по центру панели шириной 80 px, на X=40. [Свёрнутый кадр Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1385)
- **Фактически** — на обоих проверенных desktop-размерах ширина панели 64 px. Центры логотипа и иконок навигации находятся на X=26 и X=48 соответственно. Иконка разворачивания центрирована на X=62, а сама кнопка занимает X=44–80 и выступает на 16 px. Фон активного Overview также выходит за правую границу. Кнопка срабатывает по Enter. [Свёрнутый sidebar](evidence/design-reverify-scroll-sidebar/desktop-collapsed-focus.png) · [Координаты](evidence/design-reverify-scroll-sidebar/measurements.json)
- **Место и требуемая правка** — шапка [Sidebar](../../../../apps/web/src/components/layout/app-shell.tsx#L18) и классы навигационных пунктов [itemClass](../../../../apps/web/src/components/layout/app-shell.tsx#L8). Для свёрнутого режима задать общую ось и ограничить ширину кнопок и активной подложки, сохранив доступную кнопку разворачивания.

Конфликт размещения Daily Forecast между Figma и OpenSpec остаётся открытым. Код и эталонные кадры в ходе повторной проверки не редактировались.

## REVERIFY · Scroll and Sidebar Fixes · 2026-12-11

**Результат целевой проверки — PASS.** DESIGN-003 и DESIGN-004 закрыты. Повторно использованы Chromium через Playwright 1.61.0, сохранённые данные Киева, фиксированное время и те же viewport. [Замеры DOM](evidence/design-reverify-scroll-sidebar-02/measurements.json) · [Трасса прокрутки](evidence/design-reverify-scroll-sidebar-02/wheel-proof.json)

- **DESIGN-003 — исправлено.** На 1440 × 1000 и 1280 × 720 правая панель прокручивается до нижней границы (736 и 1016 px). Дополнительный прокрут над виджетами оставляет `document.scrollTop=0`, навигация и карта остаются на месте. Документ на 1440 × 1000 имеет высоту 1000 px вместо прежних 1630 px. На планшете колесо над виджетами прокручивает документ, а на мобильном виджеты также доступны через обычную прокрутку страницы. [Конец прогноза на desktop](evidence/design-reverify-scroll-sidebar-02/desktop-widgets-wheel.png) · [Прокрутка планшета](evidence/design-reverify-scroll-sidebar-02/tablet-wheel-on-widgets.png)
- **DESIGN-004 — исправлено.** На обоих desktop-размерах панель имеет ширину 80 px. Центры всех четырёх видимых иконок находятся на X=39,5. Кнопка разворачивания целиком помещается в панели, X=21,5–57,5. Фон активного Overview также визуально остаётся внутри панели. Enter разворачивает сайдбар. [Свёрнутый sidebar](evidence/design-reverify-scroll-sidebar-02/desktop-collapsed-focus.png)

Статус отражает повторный прогон двух исправлений. Конфликт размещения Daily Forecast между Figma и OpenSpec остаётся открытым.

## REVERIFY · Map controls and layers · 2026-12-13

**Результат визуального сравнения: FAIL для органов управления.** Погодные слои оцениваются отдельно как конфликт макета и объёма текущего этапа.

Эталон — [Weather map, Figma 3:366](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-366). Проверены сохранённый кадр Light Map Focus и метаданные узла из Figma MCP. Фактическое состояние снято через Playwright в Chromium на локальном Overview с данными Киева и рабочими тайлами Mapbox. Viewport 1440 × 1000 сопоставлен с макетом. На 390 × 844 проверены размещение и доступность кнопок по продуктовым требованиям. [Эталон](evidence/design-verify-2026-12-11/figma-expanded.png) · [Desktop](evidence/map-controls-design-verify-2026-12-13/desktop-map.png) · [Mobile](evidence/map-controls-design-verify-2026-12-13/mobile-map.png) · [Замеры](evidence/map-controls-design-verify-2026-12-13/measurements.json)

### DESIGN-005 · MAJOR · Позиция и группировка кнопок карты

- **Ожидается** — слева внизу карты расположена пара кнопок масштаба с разделителем. Кнопка возврата к городу находится ниже в отдельном блоке. В Figma группа масштаба начинается на X=20, Y≈393 внутри карты 824 × 552. [Узел Zoom в Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1088)
- **Фактически** — все три кнопки объединены в одну колонку справа вверху. На desktop первая кнопка начинается на X=778, Y=18 внутри карты 832 × 550. Кнопка возврата обозначена прицелом вместо стрелки. На mobile элементы остаются в пределах карты. На desktop обработчики доступны с клавиатуры, на mobile кнопки принимают касания.
- **Требуемая правка** — перенести пару кнопок масштаба в левую нижнюю часть карты, добавить разделитель и вынести возврат в отдельную кнопку по макету. Сохранить место для логотипа и атрибуции Mapbox и проверить наложение на панель деталей маркера. [Блок управления в MapPanel](../../../../apps/web/src/features/map/map-panel.tsx#L224)

### Базовая карта и погодные слои

- Базовая карта — тёмный стиль Mapbox `dark-v11`. Тайлы и атрибуция отображаются. Визуально подложка ближе к графитовой, чем сине-зелёная иллюстрация Figma. Иллюстрация совмещает географию и погодные наложения, а дизайн-референс разрешает заменить её живыми тайлами. Буквальное совпадение географии и пикселей подложки не является дефектом. Если требуется конкретная палитра живой карты, нужен эталон или согласованный стиль именно для базовой подложки. [Подложка в MapPanel](../../../../apps/web/src/features/map/map-panel.tsx#L13) · [Дизайн-референс](../../../../docs/design-reference.md#overview-layout)
- В Figma видны Temp, Precipitation, Clouds, Wind, кнопки Live и Layers и цветные погодные наложения. В приложении этих элементов нет. Погодные слои явно исключены из Interactive Map. Поскольку для них нет реализации и утверждённых сценариев переключения в этом change, их состояния нельзя проверить. Если цель включает эти элементы макета, нужен отдельный OpenSpec change с источником погодных данных и эталонами состояний. [Объём Interactive Map](proposal.md#what-changes)

## REVERIFY · Overview header and widgets · 2026-12-13

**Результат: FAIL по двум визуальным расхождениям desktop.** Сравнение выполнено в Chromium через Playwright при 1440 × 1000 в обоих состояниях сайдбара, с сохранёнными данными Киева и фиксированным временем `2026-12-11T10:30:00Z`. Для 390 × 844 проверено отображение приложения по продуктовым требованиям. Подтверждённого мобильного кадра в целевой подборке нет. [Эталон Figma](evidence/design-verify-2026-12-11/figma-expanded.png) · [Desktop](evidence/header-widgets-verify-2026-12-13/desktop.png) · [Collapsed](evidence/header-widgets-verify-2026-12-13/desktop-collapsed.png) · [Mobile](evidence/header-widgets-verify-2026-12-13/mobile.png) · [Замеры](evidence/header-widgets-verify-2026-12-13/measurements.json)

### DESIGN-006 · MAJOR · Шапка ограничена центральной колонкой

- **Ожидается:** в расширенном desktop-кадре шапка занимает всю рабочую область справа от навигации. Слева находится заголовок с поясняющей строкой. Поле поиска размером 368 × 40 расположено у правой части шапки, на X=954 для страницы целиком. [Шапка Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-348)
- **Фактически:** ширина шапки ограничена центральной колонкой (832 px). Поиск начинается на X=768, имеет размер 320 × 36, а область над виджетами остаётся пустой. Вместо поясняющей строки выводится статус активного города с числовым ID. Поиск открывает результаты над картой. [Результаты поиска](evidence/header-widgets-verify-2026-12-13/desktop-search.png)
- **Требуемая правка:** распространить desktop-шапку на рабочую область и выровнять положение и размер поиска с референсом. Согласовать размещение статуса активного города в общей композиции, сохранив его доступность. [OverviewPage](../../../../apps/web/src/components/layout/route-states.tsx#L19)

### DESIGN-007 · MAJOR · Внутренняя композиция Current Weather

- **Ожидается:** карточка начинается с заголовка CURRENT WEATHER и строки локации. Ниже температура набрана крупно, единица вынесена отдельно, справа находится объёмная погодная иллюстрация. Вторичные показатели отделены от основного блока. Размер карточки в Figma 316 × 324. [Current Weather в Figma](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1309)
- **Фактически:** размер карточки 320 × 366. Верхнюю строку занимают город, ID и Refresh. Температура и единица отображаются одним блоком 52 px. Справа контурная иконка с подсветкой. Вторичные показатели разложены в три строки; разделителя и заголовка секции нет. По отношению к ранней проверке температура уже выделена и сама иконка справа. Оставшееся расхождение касается структуры карточки и её визуального языка.
- **Требуемая правка:** восстановить иерархию заголовка, локации, температуры, единицы и иллюстрации, а затем встроить согласованные показатели, время наблюдения и Refresh в эту композицию. Высоту оценивать с учётом обязательных данных. [WeatherCard](../../../../apps/web/src/features/weather/current-weather-panel.tsx#L35)

### Соответствие текущему объёму и проверенные сценарии

- Правая панель сопоставима с макетом по ширине (320 против 316 px). Карта и панель выровнены по верхнему краю. После достижения конца панели дополнительное колесо оставило `document.scrollTop=0`. На телефоне ширина документа равна viewport, панель доступна в общем потоке.
- В утверждённой спецификации справа находятся Current Weather и Hourly Forecast. В Figma на месте нижних виджетов изображены Wind & Air и Sun & UV. Отдельного эталона для Hourly Forecast в целевом кадре нет. Отсутствие этих двух карточек, метрики Visibility и переключателя темы зафиксировано как расхождение состава, которое требует отдельного согласования перед включением в обязательные правки.
