# AF-TASK-06 · Независимая проверка authentication-frontend · раунд 1

**Вердикт: BLOCKED · 19 PASS, 0 FAIL, 1 BLOCKED.** VER-001 и VER-002 закрыты. AC-020 остаётся открытым до сравнения с утверждёнными кадрами Figma.

- Проверенный SHA `760461d7a752629072d828b7e7f39efa07f6ad1f`. Fast-forward с `02db37b49381a5f2b4ca4001bf2cbb4b485348d0`, исходное рабочее дерево чистое.
- Утверждённый OpenSpec `122b3b7fbfdd30fdc112f4e4a2f973530ca15eef`, база исходной проверки `95611e19d70753c844a21c8eae7915fb7aec7ad6`.
- Раунд изменяет `apps/web/src/features/auth/account-area.tsx` и добавляет два сценария в `apps/web/e2e/authentication.spec.ts`. Спеки, сессионный контроллер, формы, persistence и Mapbox остаются на прежней реализации. Номера строк в перенесённых доказательствах ниже относятся к первому SHA.
- Процедура OpenSpec Verify по-прежнему недоступна. Повторён `openspec validate authentication-frontend --strict` и применён проектный workflow AF-TASK-06.

## Доказательства исправления VER-001 и VER-002

В отдельном headless Chromium прогоне на обеих ревизиях при 1440×1000, 820×1000 и 768×1000 свернул sidebar, симулировал сбой lookup и сбой sign-out, выполнил retry, проверил фактическую геометрию текста, счётчики, погоду и localStorage. Локаторы используют `role=alert` и текст, общая проверка не зависит от новых `data-testid`.

| Проверка | `02db37b` | `760461d` |
| --- | --- | --- |
| VER-001 · AC-014 | Текст 1×1 CSS px, скрыт clipping на всех трёх ширинах. | `Session check failed` виден на всех трёх ширинах. Блок 55×41 CSS px, текст шириной ~41 px целиком внутри rail шириной 80 px. [Рендер и кнопка Retry](round-1/desktop-1440x1000-collapsed-account-session-error.png). |
| VER-002 · AC-016 | Текст 1×1 CSS px, скрыт clipping на всех трёх ширинах. | `Sign out failed` виден на всех трёх ширинах. Текст ~43×27 CSS px целиком внутри rail. [Рендер ошибки рядом с DU и действием выхода](round-1/desktop-1440x1000-collapsed-account-signout-error.png). |

- При сбое lookup синтетическое имя отсутствует, погода Kyiv доступна, маркер отсутствует. Через 30 секунд имитированного времени счётчик остаётся 1. Явный Retry даёт второй lookup и убирает ошибку.
- При сбое sign-out инициалы и точное значение `{"v":1,"identityId":"demo-email"}` сохраняются. Повтор через Enter на кнопке даёт второй sign-out, удаляет ошибку и маркер, возвращает guest после reload. Значения `atmos.activeLocation` и `atmos.sidebar` совпадают с исходными.
- Новые сценарии Playwright в строках 153 и 170 прогнаны из одной версии тестов против обоих бандлов. На старой ревизии 2/2 падают на `toBeVisible` из-за отсутствия новых `data-testid`. На новой 2/2 проходят с текстом, геометрией и переходами состояния. Старый red сам по себе доказывает несовместимость тестового селектора, а проверка через общий alert и просмотр снимков подтверждают визуальный дефект и его исправление.

## Quality gates раунда 1

| Проверка | Результат |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | 5/5, ноль cache hits. 21 Vitest-файл, 220 тестов прошли. |
| Полный Playwright fixture, `VITE_AUTH_MOCK_ENABLED=1 VITE_MAPBOX_ACCESS_TOKEN=pk.fixture vite build --mode e2e`, локальный стиль и включённые auth captures | 64 passed, 5 необязательных analytics captures skipped, 0 failed. Все 15 auth-сценариев, включая 2 новых и capture, прошли. Все три прежних Mapbox-сценария прошли. |
| Production `vite build` без флага и с `VITE_AUTH_MOCK_ENABLED=1`, разные preview сборок по очереди | 2/2 и 2/2 через `E2E_STANDARD=1`. Маркер инертен. Содержимое двух production output dirs идентично по `diff -qr`. |
| Read-only `get_screenshot` для Figma `5:741` | Снова лимит Starter. Подтверждённого экспорта нет. |
| `git diff --check 02db37b..760461d` | PASS. Worktree чист, исходники не редактировались. |

Свежие Chromium-рендеры: [Sign In](round-1/desktop-1440x1000-sign-in.png), [Sign Up](round-1/desktop-1440x1000-sign-up.png), [неверный email](round-1/desktop-1440x1000-sign-in-invalid-email.png), [ошибка входа](round-1/desktop-1440x1000-sign-in-error.png), [rail гостя](round-1/desktop-1440x1000-shell-guest-collapsed.png), [раскрытый аккаунт](round-1/desktop-1440x1000-shell-authenticated.png), [820×1100](round-1/820x1100-sign-in.png), [390×844](round-1/390x844-sign-up.png). Видимость двух исправленных ошибок подтверждена отдельно. Проверка соответствия эталону Figma остаётся BLOCKED.

## Acceptance criteria

Во всех строках префикс идентификатора — `AF-FE-`. Если не указан раунд 1, ссылки на строки относятся к первому SHA. Доказательства переиспользованы для неизменённого поведения и сопоставлены с полным повторным прогоном на новом SHA. Browser evidence — независимый запуск существующих Playwright-сценариев и дополнительные действия в отдельном Chromium-процессе.

| AC | Статус | Доказательство |
| --- | --- | --- |
| AC-001 | PASS | `authentication.spec.ts:42,68,91` — Overview и Analytics работают при проверке сессии, в гостевом и авторизованном состояниях, Overview показывает погоду при ошибке lookup. Отдельный Chromium-прогон подтверждает доступ при свёрнутом sidebar и ошибке. Регрессионные Overview/Analytics проверки покрывают поиск. `app-shell.tsx` рендерит погодный outlet независимо от состояния аккаунта. Доступные настройки периода, дня и sidebar сохраняют прежние точки управления. |
| AC-002 | PASS | `authentication.spec.ts:106,135,175` — диалоги и смена режима сохраняют URL и выбранный день, ошибка и успешный вход сохраняют /analytics и Last 90 days, выход сохраняет город и sidebar. `account-context.tsx` меняет auth query и локальное состояние, без переходов и сбросов weather/history stores. Реализация этого этапа не содержит переключателя единиц. |
| AC-003 | PASS | `authentication.spec.ts:135,326,366` плюс рендеры — обе формы доступны через оболочку, меняют режим и закрываются на текущем маршруте. Проверены expanded, collapsed и narrow. Применены AF-DEC-001/002, включая отсутствие Remember me, восстановления, правовых ссылок, sync/favorites и подтверждения пароля. |
| AC-004 | PASS | `authentication.spec.ts:135,175,326` — фокус на Email, затем Name после переключения, Tab/Shift+Tab не переходят к фоновым элементам, Escape возвращает фокус на Sign in. Связи label/field и поля с ошибками через aria-describedby проверены, сервисная ошибка в role=alert. На 390×420 Google достижим прокруткой без горизонтального переполнения. На рендерах видимо кольцо фокуса поля. |
| AC-005 | PASS | `authentication.spec.ts:175` — пустые поля и неверный email дают полевые ошибки при 0 вызовов. Маскирование и toggle работают. При удержанном запросе повторный click, Enter и Google не создают второй запрос. |
| AC-006 | PASS | `authentication.spec.ts:175` — общий текст об email и password, отдельный service error, сохранение email, успешный retry закрывает форму и показывает Demo User на /analytics с прежним периодом. |
| AC-007 | PASS | `authentication.spec.ts:231` и отдельный Chromium-прогон — required, email и семь символов отклонены, восемь приняты. Удержанный Sign Up показывает Creating account…, принудительные повторный click и Google оставляют один вызов Sign Up. |
| AC-008 | PASS | `authentication.spec.ts:231` — воспроизведены duplicate и service-error с дальнейшим действием. Повтор закрывает форму, отображает идентичность и не добавляет проверку/активацию. |
| AC-009 | PASS | `authentication.spec.ts:175,257` — после успеха и повторного открытия пароль пуст, смена режима и закрытие очищают поле. Escape при удержанном Sign Up оставляет guest и пустой маркер даже после release и reload. Дополнительный прогон переключил удержанный Sign Up на Sign In, проверил пустое поле типа password и отсутствие записи после release. |
| AC-010 | PASS | `authentication.spec.ts:294`, оба режима — Google Demo / GD, отдельный маркер demo-google, ноль popup и внешних auth/provider-запросов. `mock-source.ts` выбирает предопределённую идентичность без связывания по email. |
| AC-011 | PASS | Те же два сценария — cancel и provider-failed оставляют исходную форму и email, retry успешен. При удержанном Google другие auth-операции не вызваны. |
| AC-012 | PASS | `authentication.spec.ts:42,68,106` — локальный loading, обе гостевые кнопки, Demo User и DU, доступный Sign Out в общей оболочке, без полного Account & Preferences. На desktop имя визуально сокращается, полное значение остаётся в доступном тексте и подсказке у инициалов. |
| AC-013 | PASS | `authentication.spec.ts:42,68` — reload и переход на Analytics восстанавливают demo-email. Принудительный expired очищает маркер и возвращает guest с открытой Analytics. Счётчик lookup остаётся 1 после навигации, focus/online/visibilitychange и 60 секунд имитированного времени. |
| AC-014 | PASS | Раунд 1: при failed lookup в collapsed rail виден текст и есть Retry. Погода доступна, identity отсутствует, до Retry нет автоматического запроса. Новый сценарий и сравнение геометрии закрывают VER-001. |
| AC-015 | PASS | `authentication.spec.ts:106` — после выхода маркер удалён, guest на Overview и Analytics и после reload. `atmos.activeLocation` и `atmos.sidebar` сохранены. Переключателя единиц в проверенном UI нет. |
| AC-016 | PASS | Раунд 1: видимое Sign out failed, идентичность и маркер сохраняются. Повтор, проверенный в том числе клавишей Enter, завершает выход и переводит shell в guest после reload. Новый сценарий и сравнение геометрии закрывают VER-002. |
| AC-017 | PASS | `types.ts/source.ts/config.ts` и 13 тестов mock-source — пять типизированных операций, воспроизводимые исходы, интерфейс для подмены. Browser traffic на формах и lifecycle без auth/provider. Production smoke 2/2 с флагом и 2/2 без флага, заранее установленный маркер инертен, драйвер не вызван. Сборки идентичны побайтно по diff, ключ маркера и драйвер отсутствуют в JS. Строка Demo mode присутствует как недостижимый UI-код. |
| AC-018 | PASS | `authentication.spec.ts:342` проверяет local/sessionStorage и console на синтетические маркеры введённых данных. `account-context.tsx` хранит в query только session и synthetic identity, не использует mutation cache для формы. `mock-source.ts` игнорирует ввод и пишет только `{v:1,identityId}` в `atmos.authMock.identity`. Diff без API, backend и shared contracts. Отсутствуют сетевые обращения к защищённым ресурсам. |
| AC-019 | PASS | Полный configured fixture 64 passed, включая новые regression cases и capture. Обе production smoke прошли. Новые проверки на старой ревизии red по селекторам, фактический визуальный дефект отдельно подтверждён через общий alert. |
| AC-020 | BLOCKED | Самостоятельный рендер отсмотрен. Попытка read-only `get_screenshot` получила лимит Figma Starter. Утверждённого экспорта не обнаружено. Сравнение с пикселями эталона и контрольная сумма эталона недоступны. |

## История раунда 0 · SHA 02db37b

Вердикт первого прогона: 17 PASS, 2 FAIL, 1 BLOCKED. Ниже сохранены исходные воспроизведения закрытых замечаний и сравнение Mapbox с базой.

### VER-001 · AC-014 · В свёрнутом sidebar отсутствует видимое сообщение ошибки сессии

- Воспроизведение — fixture, Chromium 1440×1000, свернуть sidebar, задать `getSession: service-error`, перезагрузиться. Weather остаётся видимым. Стрелка ↻ запускает Retry и возвращает гостевое состояние.
- В [снимке](captures/collapsed-session-error.png) у ошибки нет видимого текста или отдельной индикации. Проверка computed layout дала абсолютный блок 1×1 px для `Couldn't check your session.`. Причина — класс `md:sr-only`, применённый в `account-area.tsx:12,38–49`. Ошибка присутствует в accessibility tree.

### VER-002 · AC-016 · В свёрнутом sidebar сбой выхода визуально не отличается от обычного состояния

- Воспроизведение — войти, свернуть sidebar, задать `signOut: service-error`, нажать Sign out. Идентичность и маркер сохраняются, повторный click завершает выход.
- В [снимке](captures/collapsed-signout-error.png) остаётся обычная иконка выхода. Текст `Couldn't sign you out. Please try again.` имеет визуальный блок 1×1 px. У кнопки сохраняется имя `Sign out`. Ветка expanded/narrow меняет подпись на `Retry sign out`, а collapsed использует фиксированную подпись. См. `account-area.tsx:104–134`.

### Прогоны раунда 0

Среда — Darwin arm64, Node v24.15.0, pnpm 12.14.0, Playwright 1.58.1, headless Chromium. Браузерные сценарии используют мокированные ответы погоды, фиксированное время и отдельные браузерные контексты.

| Проверка | Независимый результат |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | 5/5 задач, ноль cache hits. 21 Vitest-файл, 220 тестов прошли. |
| Fixture по умолчанию, без Mapbox token | 58 passed / 6 skipped / 3 failed. 12/12 основных auth-сценариев прошли. Пять optional analytics captures и один auth capture пропущены по флагам. |
| Fixture, отдельный полный прогон с `VITE_MAPBOX_ACCESS_TOKEN=pk.fixture` при сборке и `E2E_CAPTURE_DIR` | 62 passed, 5 optional analytics captures skipped, 0 failed. Все 13 auth tests, включая capture, прошли. |
| Production `vite build`, без флага | `E2E_STANDARD=1` против соответствующего preview, 2/2. |
| Production `VITE_AUTH_MOCK_ENABLED=1 vite build` | `E2E_STANDARD=1` против соответствующего preview, 2/2. |
| Отдельный Chromium-сценарий проверки pending/switch/release и ошибок в collapsed | Проверки гонки и повторов прошли. Подтверждены VER-001 и VER-002. |
| Отдельный capture run `authentication.spec.ts -g 'capture desktop'` | 1/1, 13 PNG с синтетическими данными. |

### Mapbox · точное сравнение с базой

Базовый SHA распакован через `git archive` в temp, собран и обслужен отдельно. Сначала обе ревизии проверены без токена. Затем обе пересобраны с одинаковым синтетическим `pk.fixture`, встроенный перехват Playwright вернул локальный стиль. В обеих сериях сравнивались те же сценарии.

| Сценарий | Без токена на обоих SHA | С локальным стилем на обоих SHA |
| --- | --- | --- |
| Analytics — Overview map marker is the confirmed city and recentres after returning from analytics | Кнопка Lviv marker отсутствует, timeout 5 с. | PASS / PASS |
| Overview — default Kyiv, search, select, reload, one shared refresh | Число marker buttons 0 при ожидаемом 1, timeout 5 с. | PASS / PASS |
| Overview — Mapbox failure stays local: weather and search keep working | Сообщение `The map couldn't load` отсутствует, timeout 5 с. | PASS / PASS |

Все шесть трасс без токена содержат `Map unavailable` и `The map isn't configured`. В этом окружении причина воспроизведения установлена как отсутствие настройки карты: MapPanel выходит до создания карты при отсутствии токена. При локальном стиле ошибки исчезли на обоих SHA. Проверка не включает живой Mapbox.

### Фактический рендер и эталон раунда 0

- 1440×1000, fixture Chromium. У desktop-формы ширина 440 CSS px. Свежие снимки: [Sign In](captures/desktop-1440x1000-sign-in.png), [Sign Up](captures/desktop-1440x1000-sign-up.png), [invalid email](captures/desktop-1440x1000-sign-in-invalid-email.png), [sign-in error](captures/desktop-1440x1000-sign-in-error.png). Центрированный navy modal, разборчивая иерархия заголовка и полей, светло-синий primary action, нейтральный Google, сообщение валидации под Email, общий credential error перед submit. AF-DEC-001/002 видимы на рендере.
- Оболочка: [expanded](captures/desktop-1440x1000-shell-guest-expanded.png), [collapsed](captures/desktop-1440x1000-shell-guest-collapsed.png), [authenticated](captures/desktop-1440x1000-shell-authenticated.png). Аккаунт расположен внизу sidebar, в narrow включён в существующую компактную навигацию.
- Узкие размеры: [820×1100 Sign In](captures/820x1100-sign-in.png), [820×1100 Sign Up](captures/820x1100-sign-up.png), [820×1100 account](captures/820x1100-shell-authenticated.png), [390×844 Sign In](captures/390x844-sign-in.png), [390×844 Sign Up](captures/390x844-sign-up.png), [390×844 account](captures/390x844-shell-authenticated.png). Кнопки и подписи помещаются. Узкие размеры, Google, pending и retry проверяются по продуктовым правилам для состояний вне кадров Figma.
- Файл Figma `i0FXJtXZgBgX5KnSEUbeR4`. Утверждённые ориентиры `5:741/5:742` (Sign In), `5:807` (Sign Up), `6:911/6:988` (credential/invalid email), `8:1986` (identity/Sign Out). Независимо запрошен read-only screenshot `5:741`, Figma вернула общий лимит MCP-вызовов Starter. Имеющиеся ссылки и метаданные устанавливают узлы и примерную геометрию. Снимки браузера из handoff показывают реализацию. Утверждённый визуальный экспорт отсутствует, поэтому типографика, интервалы и цвета относительно Figma остаются непроверенными.

Исходники, тесты и спеки в tracked tree проверены без правок. Коммиты, публикация и архивация не выполнялись.
