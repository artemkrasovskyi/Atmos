# Независимая проверка SFA-TASK-04 · sidebar-figma-alignment

## Раунд 1 · 18 декабря 2026 EET

**Вердикт: BLOCKED по визуальному сравнению. VER-001 закрыт, AC-004 PASS.** Пять AC прошли, три требуют данных Figma Inspect.

- Утверждённый план — `5fd336417c303930c13d64bbdc2aaeab2584bb56`. Прежний handoff — `d6063a7e26d58637b6b15db5b235e02fcd775b5c`. Исправление — `7f151aad4273f4d0c67cbc2cce8219856563fbfe`. Проверенный handoff — `94262b94af3b7b136e792d2a78cf0d299c763f00`.
- Исправление меняет только `apps/web/src/features/auth/account-area.tsx` и `apps/web/e2e/authentication.spec.ts`. Последний коммит меняет десять файлов, все внутри `openspec/changes/sidebar-figma-alignment/evidence/`. Diff за пределами evidence пуст, `git diff --check` прошёл. Проверка ограничена FF и проведена на изолированных сборках.
- SHA-256 архивных PNG 3:272 и 3:1385 совпали с приведёнными ниже. Независимый запрос метаданных обоих узлов через новую read-only сессию MCP снова вернул лимит Starter. Строгая валидация OpenSpec прошла. Для Verify применена ранее установленная процедура проекта.

### VER-001 · Повторная проверка

Один и тот же Playwright-тест из `94262b9` запускался с `-g 'collapsed pending sign-out is visually distinct'` и `E2E_BASE_URL` для каждой сборки. На прежнем handoff ожидаемый **FAIL**, тест остановился на поиске видимой кнопки «Signing out…». На новом handoff **PASS**, 1/1. Этот же тест прошёл в полном configured fixture.

Отдельный браузерный сценарий сравнил старую и новую сборки в Chromium 145.0.7632.6 и Playwright 1.58.1, 1440×1000 CSS px, DPR 1. Снимки idle и pending сделаны после загрузки шрифтов, без hover и focus, с остановкой анимации на кадре. В прежней версии 0 изменившихся пикселей. В новой — 187, область x=31…48 и y=933…950 внутри кнопки. Кнопка сохранила размер 36×36 и центр x=40. Pending показывает LoaderCircle с computed animation `spin`, цвет `#AED5EF` вместо `#A6BDCF`, курсор `not-allowed`, имя «Signing out…», `aria-busy="true"` и `aria-disabled="true"`. Tooltip подтверждён при фокусе и повторном наведении. Первое наведение после клика в этом сценарии его не открыло.

При удержании ответа повторный клик по координатам и Enter оставили число вызовов `signOut` равным одному. После освобождения успешного ответа отобразился guest и маркер сессии исчез. При ошибке осталась идентичность, появилась видимая строка «Sign out failed», spinner и busy исчезли, `aria-disabled` вернулся в `false`. Retry завершил выход, суммарно три вызова за успех, ошибку и retry. Expanded сохраняет прежний текст pending и прежнее поведение.

[Сравнение idle и pending до и после](evidence/round-01/idle-pending-before-after.png) · [Замеры обеих ревизий](evidence/round-01/reverify.json) · [Tooltip при фокусе](evidence/round-01/after-pending-focus-tooltip.png) · [Ошибка](evidence/round-01/after-failure.png) · [Guest после выхода](evidence/round-01/after-guest.png).

### Актуальный статус восьми AC

| AC | Статус | Основание |
| --- | --- | --- |
| SFA-FE-AC-001 | **BLOCKED** | Замеры expanded и цветовые образцы подтверждены ранее. Данные Inspect для полного сравнения палитры и brand по-прежнему недоступны. |
| SFA-FE-AC-002 | **PASS** | Сохранились rail 80 px, ось x=40, границы hit areas. Pending занимает те же 36×36. |
| SFA-FE-AC-003 | **BLOCKED** | Растровые наблюдения сохраняются. Точные параметры шрифтов, размеров, stroke и радиусов по-прежнему недоступны. |
| SFA-FE-AC-004 | **PASS** | VER-001 закрыт. Pending различим, доступное имя, busy/disabled и блокировка повторной активации подтверждены. Регрессии current, hover и focus ссылок не обнаружены. |
| SFA-FE-AC-005 | **PASS** | Оба маршрута, SPA-контекст, collapse/reload и responsive прошли в повторном fixture и smoke. |
| SFA-FE-AC-006 | **PASS** | Проверены успех, видимая ошибка и retry после исправления. Общие smoke и fixture аккаунта прошли. |
| SFA-FE-AC-007 | **BLOCKED** | Идентичность двух эталонов подтверждена. Полное сравнение зависит от Inspect или утверждённой таблицы параметров. |
| SFA-FE-AC-008 | **PASS** | Ранее собранные свидетельства обоих маршрутов, режимов и responsive дополнены A/B-снимками и результатами нового прогона. |

### Повторные проверки на 94262b9

| Команда | Результат |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | **PASS**, 5/5 задач, 21 файл и 222 web-теста |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | **PASS**, 8/8 |
| `VITE_MAPBOX_ACCESS_TOKEN=pk.evidence-placeholder pnpm --filter @atmos/web e2e --reporter=list` | **PASS**, 66 прошли, 6 opt-in захватов пропущены, 0 упали |
| `openspec validate sidebar-figma-alignment --strict` | **PASS** |

Configured fixture использует публичный placeholder и перехват Mapbox style локально. В этом раунде проверена именно configured fixture; вывод о трёх bare Mapbox-сбоях относится к первому раунду. Live Mapbox вне области проверки. Рабочая копия чистая. Коммитов, push, PR, merge и архивации не выполнялось.

---

## История · первоначальная проверка d6063a7


**Вердикт: FAIL.** В свёрнутом сайдбаре кнопка выхода визуально не меняется во время выполнения запроса (VER-001, AC-004). Полное визуальное сравнение для AC-001, AC-003 и AC-007 **BLOCKED** отсутствием обязательных данных Figma Inspect. Совпадения и наблюдаемые различия по PNG приведены ниже.

## Ревизии и метод

- Утверждённый план — `5fd336417c303930c13d64bbdc2aaeab2584bb56`.
- Реализация — `f87091fa0d7b804e7751ca3c5fb03e4f630ea864`.
- Проверенный handoff — `d6063a7e26d58637b6b15db5b235e02fcd775b5c`. Цепочка — план → реализация → handoff. Между реализацией и handoff добавлены 37 файлов, все под `openspec/changes/sidebar-figma-alignment/evidence/`. Проверка diff за пределами evidence вернула 0. Proposal, design, requirements review и spec delta совпадают с планом. От плана реализация меняет только три файла представления web, один файл E2E и отметки выполнения OpenSpec. Изменения логики аккаунта, роутинга, схемы хранения, API и зависимостей в diff отсутствуют.
- Прочитаны AGENTS.md, product, architecture, decisions, development workflow, design reference и утверждённые артефакты OpenSpec. `openspec validate sidebar-figma-alignment --strict` прошёл на 1.14.3. В CLI нет команды Verify, а схема `spec-driven` вернула «Artifact 'verify' not found». Использована процедура независимой проверки из workflow проекта и матрица SFA-TASK-04. `git diff --check` от плана до handoff прошёл.
- Handoff распакован через `git archive` во временный каталог. Проверка ограничена FF. Зафиксированные модули для macOS arm64 восстановлены в изолированном `node_modules` из локальной установки. После первоначальных ошибок запуска с Node 20 и отсутствующим binding использован Node 24.15.0, pnpm 12.14.0.
- Независимые замеры и снимки выполнены 17 декабря 2026 EET в Chromium 145.0.7632.6, Playwright 1.58.1. Desktop 1440×1000 CSS px, DPR 1, `document.fonts.ready`, переходы завершены. Дата данных фиксирована на 11 декабря 2026, 12:30 EET. Использована отдельная сборка `vite build --mode e2e`, локальные Kyiv Weather/City fixtures и перехват Mapbox style. Патчи к исходникам для проверки не требовались.

## Эталон и измерения

Оба исходных PNG из `openspec/changes/archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/` — RGBA 1440×1000. Источник — сохранённые экспорты Light Map Focus variant 2, закреплённые SFA-DEC-001. Архивная запись указывает на получение снимков и структуры через Figma MCP, live version ID отсутствует. SHA-256 пересчитаны независимо. Кропы из handoff попиксельно совпали с заново извлечёнными областями x=0…223 и x=0…79.

| Figma | Архивный файл | SHA-256 |
| --- | --- | --- |
| [3:272 expanded](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-272) | `figma-expanded.png` | `de769c6178b32aec7f345151dfc2567b69bd7417a1656589a4424778ad2cdb99` |
| [3:1385 collapsed](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1385) | `figma-collapsed.png` | `7ca42a40795e76ab61d117bbd14b79db8cf36980e969c5a97cf794f5cde1cfd9` |

Read-only MCP создал сессию. Отдельный `get_metadata` для каждого узла вернул Starter plan tool-call limit. `whoami` подтвердил Starter. Утверждённой таблицы параметров к экспорту в handoff нет. Открыты сравнения точных font family/size/weight/line height и letter spacing, исходных значений переменных цветов, геометрии и stroke иконок, токенов радиуса и разделителя. Цвета сплошных пикселей и размеры на растре проверены независимо.

| Свойство | PNG 1× | Повторный замер приложения | Результат |
| --- | --- | --- | --- |
| Поверхность | край x=224 / 80, `#151D29` в обоих | 224 / 80, h=1000, `#151D29` | Совпадение |
| Overview expanded | x=16, y=138, 192×42 | x=16, y=96, 192×42 | Размер и отступы совпадают. Δy −42 в компактном потоке |
| Overview collapsed | x=16, y=138, 48×42, ось x=40 | x=16, y=132, 48×42, ось x=40 | Размер и ось совпадают. Δy −6 при добавленном toggle |
| Ритм строк | 42 px + 8 px. Сопоставимый Analytics находится через один ряд после Overview | 42 px + 8 px. Historical Analytics y=146 / 182 | Сохранён шаг 50 px, применён утверждённый компактный поток |
| Цвета | активная заливка `#273547`, активный текст `#AED5EF`, muted `#96A5B6`, иконки `#A6BDCF`, wordmark `#EDF3F8` | Те же solid samples и computed RGB. Радиус строки 10 px | Цвета совпали. Точный радиус и токены требуют Inspect |
| Wordmark | яркие пиксели x=70…156, y=32…51 | x=69…153, y=35…55. Box x=68, y=28, 87.47×32. System UI, 32/32 px, 600, tracking −0.64 px | Схожий масштаб, более плотный и ниже на растре. Точные параметры Figma заблокированы |
| Текст и иконки маршрутов | активный текст начинается около x=63, grid и trend | текстовый box x=62, 14/20 px, 500. SVG 20×20, x=30, stroke=2. Gap 12 px | Горизонтальный ритм близок. Grid, trend и Wind сопоставимы по мотиву, видимые линии плотнее. Точные размеры глифов и stroke в Figma заблокированы |
| Разделитель аккаунта | x=24…199, y=895, `#324052`; в rail отсутствует | x=24…199, y=867 для гостя, 176×1, `#324052`; в rail отсутствует | Горизонталь и цвет совпали. Вертикаль зависит от реального содержимого |
| Вмещаемость rail | ось x=40 | ряды x=16…64, иконки по оси, toggle и guest buttons x=22…58 | Hit areas внутри 80 px. Проверены по геометрии и кликам |

Утверждённые адаптации SFA-DEC-002 воспроизведены. В shell остаются Overview, Historical Analytics, рабочий toggle и доступные действия аккаунта. В макете остаются WORKSPACE, Weather map, Weather alerts, favorites и settings. Их промежутки и разделители учтены при сравнении компактного потока. Существующая надпись Historical Analytics сохранена. Динамический блок аккаунта объясняет сдвиг его разделителя. Активный Analytics, pointer hover, keyboard focus, toggle, pending/error и responsive оценены как продуктовые состояния и доступность.

Сравнение 1× — [панели рядом](evidence/comparison.png), [expanded viewport](evidence/1440x1000-expanded-overview.png), [collapsed viewport](evidence/1440x1000-collapsed-overview.png). [Замеры браузера](evidence/browser.json) и [замеры аккаунта](evidence/account.json).

## Покрытие восьми AC

| AC | Статус | Независимое свидетельство |
| --- | --- | --- |
| SFA-FE-AC-001 | **BLOCKED** | Ширина, поверхность, размеры строк, отступ, ритм, цвета solid pixels и разделитель подтверждены. Видимое различие wordmark отмечено. Полное сравнение brand и палитры требует данных Figma. |
| SFA-FE-AC-002 | **PASS** | 80 px, оба ряда 48×42, ось и центры x=40. Кликабельные toggle, гостевые и аутентифицированные действия, retry и видимые ошибки помещаются. |
| SFA-FE-AC-003 | **BLOCKED** | Проверены сопоставимые силуэты, отступы, разделитель и вмещаемость. Различия отрисовки текста и глифов наблюдаются на 1×. Точные типографические и иконографические параметры требуют Inspect. |
| SFA-FE-AC-004 | **FAIL** | На обоих маршрутах и в обоих режимах текущая ссылка имеет `aria-current=page` и сохраняет `#273547` при hover и focus. У неактивной hover меняет подложку и текст, а Tab/Shift+Tab даёт видимый 2 px solid `#6AA5FF` outline с 2 px offset. Обе ссылки имеют имена и tooltips. Исключение — VER-001. |
| SFA-FE-AC-005 | **PASS** | Pointer и клавиатурный Enter ведут между публичными маршрутами в SPA. Тесты Analytics подтвердили сохранение города и периода, Overview — выбор прогноза, smoke аккаунта — контекст при входе. Toggle работает в обе стороны, reload восстанавливает collapsed и текущий маршрут. 820×1180 — панели 224/80 px, document width 820. 390×844 — обе настройки дают компактный shell без toggle и document width 390. Обе ссылки и аккаунт доступны. В 1440×420 проверена доступность гостевых контролов. |
| SFA-FE-AC-006 | **PASS** | В обоих desktop режимах проверены checking, guest, demo label, authenticated, lookup error и sign-out failure, retry и последующий выход. В обоих режимах Sign up открывает форму и Escape возвращает фокус. Выполнены email sign-in, успешная регистрация, sign-out и восстановление сессии в E2E. Ограничение визуального оформления pending отражено в AC-004. |
| SFA-FE-AC-007 | **BLOCKED** | Два PNG и SHA-256 подтверждены, viewport и кропы сняты заново, измерения и различия приведены. Неполны обязательные значения из Inspect или утверждённой таблицы. |
| SFA-FE-AC-008 | **PASS** | Записаны оба маршрута и режима, responsive, текущая ссылка, hover, клавиатурный фокус, applicable disabled, toggle/reload и аккаунт. Это проверка наличия регрессионных свидетельств, включая отрицательный результат VER-001. |

Дополнительные кадры — [Analytics expanded](evidence/1440x1000-expanded-analytics.png), [Analytics collapsed](evidence/1440x1000-collapsed-analytics.png), [tablet Overview](evidence/820x1180-expanded-overview.png), [tablet Analytics collapsed](evidence/820x1180-collapsed-analytics.png), [mobile Overview](evidence/390x844-expanded-overview.png), [mobile Analytics](evidence/390x844-collapsed-analytics.png), [focus current](evidence/1440x1000-collapsed-overview-focus-0.png), [focus inactive](evidence/1440x1000-collapsed-overview-focus-1.png).

### VER-001 · В collapsed rail pending sign-out визуально неотличим от idle

В 1440×1000 / DPR 1 войти в demo-аккаунт, свернуть сайдбар и удержать fixture-ответ `signOut`. У кнопки появляется `aria-disabled="true"`, повторное действие блокируется обработчиком. При этом имя и tooltip остаются «Sign out», кнопка сохраняет цвет, opacity и иконку, отдельного видимого индикатора нет. Контрольные снимки с убранными hover и focus показывают одинаковый sidebar. В expanded подпись меняется на «Signing out…». Ошибка видима и повторный выход работает в обоих режимах.

Поведение прослеживается до базового `AccountArea`: collapsed icon получает `aria-disabled`, а общий Button применяет стиль только по нативному `:disabled`. Это существующий разрыв с AC-004, а не подтверждённая новая регрессия от styling diff. Состояние отсутствует в Figma и проверено по тексту AC. [Collapsed idle](evidence/account-collapsed-authenticated.png) · [collapsed pending](evidence/account-collapsed-pending.png) · [expanded pending](evidence/account-expanded-pending.png).

## Автоматические проверки и Mapbox

| Команда | Итог |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | **PASS**, 5/5 задач, кеш отключён, 21/21 файл web, 222/222 теста |
| `pnpm --filter @atmos/web e2e --reporter=list` | 62 PASS, 6 SKIP, 3 FAIL среды Mapbox |
| `VITE_MAPBOX_ACCESS_TOKEN=pk.evidence-placeholder pnpm --filter @atmos/web e2e --reporter=list` | **PASS**, 65 PASS, 6 SKIP, 0 FAIL, свежий сервер fixture |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | **PASS**, 8/8, обычная production-сборка |

В bare fixture без `VITE_MAPBOX_ACCESS_TOKEN` карта переходит в «Map unavailable». Три сбоя связаны с ожиданием маркера при возврате из Analytics, маркера в первом сценарии Overview и локализованного сбоя загрузки стиля. Configured fixture передаёт публичный placeholder `pk.evidence-placeholder` и перехватывает Mapbox style локально. Это проверка карты в fixture-среде. Live tiles, токен и Backend вне этой проверки. Шесть opt-in сценариев захвата в обоих fixture прогонах по умолчанию пропущены. Независимые захваты сделаны отдельным прогоном.

Рабочая ветка и исходники остались без изменений. Коммитов, push, PR, merge и архивации не выполнялось.
