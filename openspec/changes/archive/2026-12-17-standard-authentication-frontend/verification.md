# SAF-TASK-04 · Standard Authentication Frontend

**Актуальный вердикт — BLOCKED. 20 PASS, 0 FAIL, 1 BLOCKED.** AF-FE-AC-004 переведён в PASS после независимой перепроверки. AF-FE-AC-020 остаётся BLOCKED из-за отсутствия доступного утверждённого визуального экспорта.

## Повторная проверка · d92fb93

Точная реализация — `d92fb933635818c7010d962948005d1aac74f113`. Сравнение — с `babc53048afb0994643da7a0dab939ce157e92ed`. Diff ограничен `apps/web/src/features/auth/auth-dialog.tsx`, `apps/web/e2e/authentication.spec.ts` и `apps/web/e2e/standard-build.spec.ts`. План, требования, backend и общие пакеты совпадают с исходным SHA. Новый SHA собран из отдельного снимка `git archive`. Исходная обычная сборка сохранена для контрпроверки. Проектная процедура и утверждённая матрица из первичной проверки применены повторно.

| Проверка на новом SHA | Результат |
| --- | --- |
| `openspec validate standard-authentication-frontend --strict` | PASS. |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | 5/5, 0 попаданий в кэш, Vitest 222/222 в 21 файле. Обычный `vite build` без auth- и Mapbox-настроек. |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | 8/8, включая обе новые AC-004 проверки. |
| `VITE_MAPBOX_ACCESS_TOKEN=pk.fixture E2E_CAPTURE_DIR=<temp> pnpm --filter @atmos/web e2e --reporter=list` | 64 passed, 5 optional analytics captures skipped, 0 failed. Все 15 auth-сценариев и три Mapbox-сценария прошли с локальным стилем. |
| Два новых AC-004 теста против production `babc530` | 0/2. Оба упали на `standard-build.spec.ts:223`, где проверяется, что после Tab фокус находится внутри диалога. |
| Отдельный браузерный пробник на обеих обычных сборках | 8 комбинаций SHA, размера и формы. На старом SHA фокус попадал на `BODY` в обе стороны. На новом SHA 0 выходов. |
| Инспекция production chunks | Три исполняемых JS. Поиск `__atmosAuthFixture`, `__atmosHistoryFixture` и `VITE_AUTH_MOCK_ENABLED` дал 0 совпадений. Hook найден в `fixture-driver-3PQAR_p3.js` в E2E output. SHA-256 главного production chunk `index-yNO1MxIe.js` — `6432036341a28ec63d921075736c874ebac68222099998269ccc2a70956e91c3`. |

На новом SHA повторно пройдены браузерные сценарии и unit-проверки для неизменённых критериев. Для source-level и сетевых выводов матрица также опирается на первичную проверку и сверку diff. Профиль без Mapbox-токена в этом раунде покрывает standard smoke. Сравнение трёх fixture-сбоев без токена с main сохранено из первичной проверки. Новый запрос Figma к `5:742` снова получил лимит Starter. Утверждённый экспорт по-прежнему недоступен.

## Первичная проверка · объект и процедура

| Роль | Ревизия |
| --- | --- |
| Проверяемая реализация | `babc53048afb0994643da7a0dab939ce157e92ed` |
| Утверждённые требования и план | `23ec7910b14e9c88d10d958cd8e89af97a4af0c6` |
| База main | `c8ae2e9737dcf822fc03c41a933f2e373458499c` |

Область — только Frontend. Прочитаны `AGENTS.md`, продуктовый, архитектурный и визуальный контекст, `docs/development-workflow.md`, план, дизайн и требования утверждённого пакета. Для матрицы применён delta к канонической спецификации из базы. Между планом и реализацией в пакете OpenSpec изменены только отметки SAF-TASK-01–03. В OpenSpec 1.14.3 отсутствуют команда Verify и проектный навык Verify. Выполнена независимая проверка по проектной процедуре и матрице SAF-TASK-04. `openspec validate standard-authentication-frontend --strict` прошёл.

Обе ревизии распакованы через `git archive` в отдельные временные каталоги. Среда — macOS arm64, Node 24.15.0, pnpm 12.14.0, Playwright 1.58.1, Chromium headless. Для временной установки восстановлена нативная зависимость Rolldown из локальной установки той же lockfile-версии и явно привязан Node 24 в исполняемых каталогах зависимостей. Изолированные сборки использовали отдельные preview-порты. Все запросы погоды подменены Playwright. Рабочее дерево чистое. Код, коммиты, публикация, PR, merge и архивирование были вне объёма проверки.

## Первичная проверка · quality gates и профили

| Проверка | Результат |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web` | 5/5 задач, 21 файл Vitest, 222 теста. Обычная production-сборка выполнена без флагов и токена Mapbox. |
| Повтор quality gates с `--force` | 5/5, 0 попаданий в кэш, 222/222 Vitest. |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | 6/6. Синтетическая история, email, регистрация, Google с обеих форм, seeded и записанный маркеры, выход, варианты оболочки, изоляция обоих fixture hooks. |
| Полный E2E без токена и auth-флага | 60 passed, 6 optional captures skipped, 3 failed. Все 14 основных auth-тестов прошли. Все три отказа совпали с базовыми Mapbox-сценариями. |
| Полный E2E с `VITE_MAPBOX_ACCESS_TOKEN=pk.fixture` и auth captures | 64 passed, 5 optional analytics captures skipped, 0 failed. Прошли все 15 auth-тестов, включая захваты экрана, и все три Mapbox-сценария. |
| База, три Mapbox-сценария | Без токена 0/3. С `pk.fixture` и локальным стилем 3/3. |

Итоговые полные E2E-прогоны выполнены через `pnpm --filter @atmos/web e2e --reporter=list` на штатном `localhost:4174`. Для configured fixture добавлены `VITE_MAPBOX_ACCESS_TOKEN=pk.fixture` и `E2E_CAPTURE_DIR`. Базовый `pnpm run build:e2e` включает исходную настройку активации auth из `c8ae2e9`. В `babc530` ни обычный build, ни fixture mode её не используют.

Дополнительный запуск через `E2E_BASE_URL` на выделенном порту прошёл все проверки Google до конечной проверки сети. `auth-helpers.ts:84` жёстко задаёт `localhost:4174` как origin приложения. При 4189/4190 оба Google-теста классифицировали document, JS/CSS и Weather на собственном origin как внешние запросы. Для итогового замера использован штатный порт и неизменённый тест.

## AF-FE-AC-001–021

Если явно не указана новая ревизия, номера строк и отдельные пробники относятся к первичной проверке `babc530`. Матрица отражает актуальный вердикт `d92fb93`. `standard` — `apps/web/e2e/standard-build.spec.ts`, `auth` — `apps/web/e2e/authentication.spec.ts`.

| AC | Статус | Доказательства |
| --- | --- | --- |
| 001 | PASS | `standard:10,92` открыл обе публичные страницы в состоянии guest. `auth:42,91,153` проверил доступ к погоде во время проверки и при ошибке сессии. Поиск и выбор города покрыты `overview:112,229`, `analytics:245,287`. Общий `AppShell` рендерит `Outlet` независимо от состояния аккаунта. |
| 002 | PASS | `auth:106,192,232` проверил сохранённый город и sidebar, выбранный день, маршрут и Last 90 days после действий и ошибок. `standard:92,130` подтвердил смену статуса на месте. AccountProvider обновляет только локальное состояние и scoped session query. Расширенные настройки единиц отложены решением AF-DEC-004. |
| 003 | PASS | `standard:176` проверил переключение и Escape в трёх layouts без auth-маршрута. `auth:192,383` проверил доступ к обеим формам и согласованные исключения для recovery, Remember me, legal и sync/favorites. |
| 004 | PASS | VER-001 закрыт на `d92fb93`. На desktop и narrow обе формы удерживают фокус при Tab и Shift+Tab, возвращают его после Close и Escape. Подтверждены начальный фокус, видимый outline, доступность полей и отсутствие горизонтального overflow. |
| 005 | PASS | `auth:232` проверил обязательность, malformed email, `aria-invalid` и `aria-describedby`, маску и переключатель, pending и ровно один вызов при повторном submit и конкурирующем Google. |
| 006 | PASS | `standard:92` подтвердил успешный sign-in. `auth:232` подтвердил универсальную ошибку credentials, сохранение email, отличимую ошибку сервиса, retry и тот же маршрут. |
| 007 | PASS | `auth:192,288` проверил обязательность, email, 7/8 символов и форму без confirmation. Отдельный fixture-пробник удержал signUp, повторил click и Enter, нажал Google и зарегистрировал только `getSession:1`, `signUp:1`. Маска, переключатель и успешное завершение подтверждены. |
| 008 | PASS | `standard:130` и `auth:288` подтвердили немедленный вход без шага верификации. В fixture проверены duplicate, service error и успешный retry. |
| 009 | PASS | `auth:232,314` проверил чистый пароль после закрытия, смены и нового открытия после успеха. Отменённая попытка не записала identity. Unit-тест адаптера отдельно проверил пустое хранилище после abort. |
| 010 | PASS | `standard:130`, `auth:351` подтвердили Google Demo из обеих форм, ноль provider traffic и всплывающих окон в fixture. Код использует отдельную константу `demo-google` и общий локальный адаптер. |
| 011 | PASS | `auth:351` для обеих форм проверил pending, cancel, service error, сохранение формы и гостевого контекста с успешным повтором. |
| 012 | PASS | `auth:42,68` проверил локальный checking, guest, имя, инициалы и Sign Out в общей оболочке. `standard:92,161` подтвердил метку демонстрации и состояние на обеих страницах. |
| 013 | PASS | `standard:92,161` восстановил существующий и только что записанный маркер. `auth:42,68` подтвердил expiry, удаление маркера и один lookup при idle, focus, online, смене видимости и навигации. |
| 014 | PASS | `auth:91,153` подтвердил локальный alert и явный Retry, включая видимость и доступность в collapsed rail. Погода оставалась доступной. |
| 015 | PASS | `standard:92`, `auth:106` показали гостевое состояние на обеих страницах и после перезагрузки, удаление маркера и сохранение `atmos.activeLocation` и `atmos.sidebar`. |
| 016 | PASS | `auth:106,170` подтвердил сохранение маркера и identity при ошибке, видимый alert и работающий retry в collapsed rail. |
| 017 | PASS | Проверены пять операций `AuthSource`, типизированная подстановка, Vite compile-time guard, отсутствие hook в трёх production JS и наличие fixture hook в E2E-чанке. `standard:92,130,161,198` подтвердил успешные операции и 0 вызовов hostile callback. Fixture-пробник получил только имя операции и номер вызова. |
| 018 | PASS | `auth:399` и отдельный production-пробник проверили отсутствие sentinels в хранилище и console. Пробник подтвердил маркер, его восстановление, удаление и только запросы Weather. Consumer-поиск ограничил влияние identity UI аккаунта. |
| 019 | PASS | 8/8 standard smoke на `d92fb93`. Полный configured fixture покрыл controlled failure, cancellation, expiry, retry и регрессии погоды и истории. Независимая проверка клавиатурной границы описана в VER-001. |
| 020 | **BLOCKED** | VER-002. Снимки приложения получены. Figma ограничила доступ к рендерам утверждённых кадров, доступный утверждённый экспорт не обнаружен. |
| 021 | PASS | Поиск active src, env types, package scripts, README и тестов обнаружил единственное упоминание `VITE_AUTH_MOCK_ENABLED` в отрицательном утверждении `standard:212`. В runtime отсутствует старый или заменяющий auth opt-in. Guard `MODE === "e2e"` выбирает только сценарный драйвер. Оба профиля собраны без auth-флага. |

## VER-001 · AF-FE-AC-004 · Закрыт на d92fb93

Независимый пробник открыл Sign In и Sign Up через Enter при 1440×1000 и 320×700. Начальный фокус на Email или Name соответственно. В каждом сочетании отдельно проверены крайние шаги и по 20 нажатий в каждом направлении.

| SHA | Tab на последней кнопке | Shift+Tab на Close | Выходы из диалога за 20 Tab / 20 Shift+Tab на форму и размер |
| --- | --- | --- | --- |
| `babc530` | `BODY` | `BODY` | 2 / 3 |
| `d92fb93` | Close | Последняя кнопка переключения формы | 0 / 0 |

На новом SHA Close с Enter и Escape вернули фокус на исходную кнопку во всех четырёх сочетаниях. Начальный визуальный outline 2px и доступная ширина подтверждены. В `auth-dialog.tsx:250` обработчик Tab перенаправляет фокус между границами, а fixture-проверка `authentication.spec.ts:213` требует активный элемент внутри `dialog`. Встроенные production regression-тесты прошли на новом SHA и упали на старом. Отдельный пробник принудительно выполнил обе границы даже при отклонении старого кода.

### Исходное воспроизведение на babc530

В обычной сборке открыть Sign In клавишей Enter. После перехода на последнюю кнопку Sign up нажать Tab. `document.activeElement.tagName` возвращает `BODY`, `document.activeElement.closest("dialog")` возвращает `null`. Следующий Tab фокусирует Close. На Close нажать Shift+Tab. Первый шаг снова даёт `BODY`, второй возвращает фокус на Sign up. Escape возвращает фокус на исходную кнопку входа после кадра рендера.

Результат одинаков на 1440×1000 и 320×700, также воспроизведён на `c8ae2e9` через его исходный fixture-профиль. `auth-dialog.tsx:247` полагается на нативный `showModal()`. Проверка в `authentication.spec.ts:206` исключает попадание в `nav` или `main`, поэтому пропускает `BODY`. Утверждённый AC требует удержания фокуса внутри. Это унаследованное несоответствие, которое стало доступно и в обычной сборке.

## VER-002 · AF-FE-AC-020 · Эталоны

Утверждённые кадры из AF-DEC-001 включают Sign In `5:741/5:742`, Sign Up `5:807`, ошибки `6:911/6:988` и визуальные элементы аккаунта из `8:1986`. Новый read-only запрос скриншота `5:742` получил лимит Figma MCP Starter. В репозитории и связанных материалах atmos-14/15 доступного утверждённого экспорта не найдено. Метаданные и договорённости позволили проверить состав форм, видимую метку симуляции, Google на обеих формах, отсутствие отложенных действий и минимальную панель аккаунта. Сопоставление с утверждёнными рендерами остаётся непроверенным. [Figma · утверждённый кадр Sign In](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=5-742)

Снимки приложения из повторного configured fixture на `d92fb93` — [desktop Sign In](captures/desktop-1440x1000-sign-in.png), [desktop ошибка входа](captures/desktop-1440x1000-sign-in-error.png), [mobile Sign Up](captures/390x844-sign-up.png), [collapsed ошибка сессии](captures/desktop-1440x1000-collapsed-account-session-error.png).

## Mapbox · контроль базы в первичной проверке

| Сценарий | Без токена, база / реализация | `pk.fixture` + локальный стиль, база / реализация |
| --- | --- | --- |
| `analytics.spec.ts:953` · marker и возврат с Analytics | FAIL / FAIL. Нет кнопки Lviv marker. | PASS / PASS |
| `overview.spec.ts:112` · Kyiv, поиск, выбор, reload, refresh | FAIL / FAIL. 0 marker buttons при ожидаемой 1. | PASS / PASS |
| `overview.spec.ts:229` · локальный сбой Mapbox | FAIL / FAIL. Отсутствует `The map couldn't load`. | PASS / PASS |

При отсутствии токена `map-panel.tsx:185` показывает `Map unavailable` и `The map isn't configured` до инициализации карты. Тесты со стилем перехватывают URL `dark-v11` и отдают пустой Mapbox style v8 с background layer. Сценарий локального сбоя отдельно прерывает Mapbox-запросы. Mapbox-код и три теста совпадают на обоих SHA. Сравнение проверяет окружение со стилем fixture. Живой Mapbox в область прогона не входил.

## Первичная проверка · артефакты сборки и browser evidence

- В обычном `dist/assets` три исполняемых JS. Поиск `__atmosAuthFixture`, `__atmosHistoryFixture`, `VITE_AUTH_MOCK_ENABLED` дал 0 совпадений. В fixture появился `fixture-driver-3PQAR_p3.js` с `__atmosAuthFixture`. Основной production chunk `index-CH8Aj4K5.js` имеет SHA-256 `0f1860a0f623ba998e6503f6106b35a3d277beb9b28c4bc6a6385443fade9383`.
- Единственный auth-ключ `atmos.authMock.identity`. Схема записи `{"v":1,"identityId":"demo-email"}` или `demo-google`. `identities.ts` задаёт закрытый набор демо-идентичностей. Данные из формы игнорирует `mock-source.ts:112`. Read/restore использует только версию и allowlisted ID, а signOut удаляет свой ключ.
- В отдельном production-пробнике на ширине 320 px после регистрации и reload присутствовали только ключи `atmos.activeLocation` и `atmos.authMock.identity`. После выхода остался `atmos.activeLocation`. На всех этапах sessionStorage был пуст, `document.cookie` пуст, sentinels в browser storage и console отсутствовали. Зафиксированы два `GET /api/weather/weather` и 0 внешних или auth-запросов, hostile callback вызван 0 раз.
- `AccountProvider` размещён в общем shell. Прочитаны места использования `useAccount` и marker key. Состояние применяется в auth UI. Публичные маршруты и погодный HTTP клиент его не используют. Запись marker не создаёт cookie, токен, browser credential или доступ к защищённым ресурсам.
