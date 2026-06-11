# CLAUDE_SESSIONS.md — план запуска Admin Web субагентами

> Как собрать Admin Web (29 экранов A1–A29) серией **сессий-оркестраторов**: каждая сессия — оркестратор,
> который фан-аутит исполнителей по экранам. Источник правды по объёму/конвенциям — [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
>
> **QA/ручное тестирование делает пользователь.** Авто-тесты (Vitest) — по желанию, не обязательны.

---

## 1. Сколько сессий

**Рекомендация: 5 сессий — 1 фундамент (последовательно, блокирующий) + 4 фич-сессии (параллельно).**

Фундамент нельзя параллелить: всё зависит от дизайн-системы, AppShell, API-слоя, auth и общих компонентов.
Он ложится первым. После него фич-сессии почти независимы — работают в своих `features/*`.

| Сессия | Фазы плана | Экраны | API |
| --- | --- | --- | --- |
| **S1 — Фундамент** | Ф0–Ф2 | A1 + каркас, темы, AppShell+bottom-nav, общие компоненты | 🟢 auth |
| **S2 — Точки/Маршруты/Справочники/Пользователи** | Ф3+Ф4 | A26, A28, A7, A8, A9, A10 | 🟢 живое |
| **S3 — Склад/Товар/Наличные/Дебиторка-точки/Настройки/Чек-листы** | Ф5+Ф6 | A21, A22, A23, A19, A29, A27 | 🟢 живое |
| **S4 — Поле (на моках)** | Ф7 | A2, A3, A4, A5, A6, A11, A12 | 🟡 MSW |
| **S5 — Документы/Заказы/Возвраты/Контроль** | Ф8 | A13, A14, A15, A16, A24, A25 + A17/A18/A20 заглушки | 🟡 MSW |

**Рычаг масштаба:**
- Больше параллелизма → разбей S2 и S3 пополам = **7 сессий** (см. §6).
- Меньше координации → склей S4+S5 = **4 сессии**.
- Базовый выбор — **5**.

Статус API (🟢 живое / 🟡 Wave 3 / 🔵 Wave 4) — см. план §2.3 и §14. 🟢 интегрируем реально против стенда `:3100`;
🟡/🔵 — UI против контракта + MSW-моки + `ComingSoon`/пустые состояния, «загорятся» при готовности бэка.

---

## 2. Правила координации (важно: `admin_front` — НЕ git-репозиторий)

Чтобы параллельные сессии не конфликтовали на общих файлах:

1. **S1 ставит ВСЕ зависимости сразу** (вкл. `@dnd-kit`, `react-leaflet`+`leaflet`, `recharts`, `msw`).
   → фич-сессии **не трогают `package.json`**.
2. **S1 прописывает весь роутинг и всё меню** (Sidebar/BottomNav) для всех 29 экранов — пути известны из плана
   (§8.4, §8.6). → фич-сессии **не трогают `app/router.tsx` и меню**, только наполняют страницы.
3. **S1 создаёт точки расширения**, которыми владеют фичи (каждая — свой файл):
   - `features/*/routes.tsx` — lazy-роуты раздела (S1 кладёт заглушки `ComingSoon`, роутер собирает их через реестр).
   - per-domain `api/*.ts` — тонкие модули (S1 кладёт каркас).
   - `test/msw/handlers/*.ts` — per-domain хендлеры (S1 кладёт пустые + общий индекс).
4. Фич-сессия работает **только в своих** `features/*`, своих `api/*`, своих msw-хендлерах и своём `routes.tsx`.
   Если в общем чего-то не хватает — аккуратно дописать и **отметить в отчёте** (чтобы другие сессии знали).

**Порядок и изоляция:**
- **S1 до конца → потом S2–S5.**
- Если соседний агент изолирует сессии (git worktree / отдельная копия папки) — гони S2–S5 **параллельно**, потом слей.
- Если изоляции нет — гони S2–S5 **последовательно** (внутри каждой всё равно идёт фан-аут по экранам, так что быстро).

**Definition of Done каждой сессии:** `npm run typecheck` + `npm run build` + `npm run lint` — **зелёные**;
экраны рендерятся и роутятся; нет хардкода hex-цветов (только токены); адаптив учтён (на `<md` карточки/sheet, bottom-nav).

---

## 3. Общий контекст (вставлять в начало КАЖДОГО промпта)

```
КОНТЕКСТ (общий для всех сессий проекта Admin Web)
Рабочая папка: c:\Users\Doszhan\Desktop\work_projects\distributor_app\apps\admin_front

ПРОЧИТАЙ ПЕРЕД СТАРТОМ (источники правды):
- IMPLEMENTATION_PLAN.md — план, решения, конвенции, маппинг эндпоинт↔экран↔действие (§14).
- admin_docs/endpoints_admin.md — эндпоинты admin.
- admin_docs/endpoints_common.md — enum (§7), ошибки (§4), деньги (§3), auth (§2).
- admin_docs/admin_BP.md, admin_docs/admin_DESIGN.md — бизнес-логика и экраны A1–A29.
- admin_docs/frontend-handoff/README.md + openapi-admin.json — что реально живо на бэке.
ЭТАЛОН СТЕКА/ПАТТЕРНОВ (можно читать код, повторять конвенции, НЕ копировать вслепую):
  ../superadmin_front (src/ структура, axios-interceptors, статус-бейджи, money.ts, RHF+Zod, TanStack Query/Table).

СТЕК: Vite + React18 + TS(strict), Tailwind3 + shadcn/ui (new-york, base slate), Radix,
  TanStack Query v5 + Table v8, React Router v6 (data router), RHF + Zod, zustand(+persist),
  axios, date-fns(ru), lucide-react, sonner, @dnd-kit, react-leaflet+leaflet, recharts, MSW. Алиас '@'→src.

ЖЁСТКИЕ ПРАВИЛА:
- Mobile-first, ПОЛНЫЙ паритет всех экранов на телефоне: таблица→карточки на <md, Dialog→bottom-Sheet (ResponsiveDialog),
  FAB для основного действия, тач-зоны ≥44px, env(safe-area-inset-bottom), нижняя навигация (bottom-nav).
- Цвета ТОЛЬКО через токены: hsl(var(--primary)) и т.п. Дефолт-тема emerald + indigo/slate/blue + .dark. Без хардкода hex в компонентах.
- Деньги/кол-ва — строка minor units (тиыны), формат на клиенте (lib/money.ts, lib/qty.ts). Локаль ru, валюта ₸, даты ДД.ММ.ГГГГ.
- Логин-роли Admin Web: admin / supervisor / warehouse (sales_rep — это ТП, Mobile-only, НЕ логинится сюда).
  Меню и кнопки действий — по роли (lib/scope.ts); бэкенд — последняя инстанция (403/404).
- Опасные действия → ConfirmDialog + обязательное поле reason. Ошибки: 422 errors{поле→ключ}→setError RHF; доменный code→ru-текст (lib/error-messages.ts).
- Списки: {data, hasNextPage} БЕЗ total → пагинация Назад/Вперёд. limit дефолт 50.
- axios baseURL '/api/v1/admin'; dev-proxy /api → http://localhost:3100. Заголовок x-custom-lang: ru.
- 🟢 живые эндпоинты — РЕАЛЬНАЯ интеграция против :3100. 🟡/🔵 — UI против контракта + MSW-моки + ComingSoon/пустые состояния (см. §2.3 и §14 плана).

НЕ ТРОГАТЬ (только читать): admin_docs/*, IMPLEMENTATION_PLAN.md, CLAUDE_SESSIONS.md, ../superadmin_front, ../backend.
QA/ручное тестирование делает пользователь сам. Авто-тесты (Vitest) — по желанию, НЕ обязательны.
DEFINITION OF DONE сессии: npm run typecheck + npm run build + npm run lint — ЗЕЛЁНЫЕ; все твои экраны рендерятся и роутятся; нет хардкода цветов; адаптив проверен в коде (<md карточки/sheet, bottom-nav).
```

---

## 4. S1 — Фундамент (запускать первым, один оркестратор)

```
Ты — ОРКЕСТРАТОР сессии S1 «Фундамент» проекта Admin Web. [вставь ОБЩИЙ КОНТЕКСТ из §3]

ЦЕЛЬ: поднять каркас, дизайн-систему и все общие слои, на которые будут опираться фич-сессии S2–S5.
Это блокирующая сессия — после неё фич-сессии не должны трогать package.json, роутер и меню.

СДЕЛАЙ (можешь фан-аутить исполнителей по блокам ниже, затем сам интегрируй):
1. Каркас проекта: Vite+React+TS(strict), Tailwind, shadcn/ui init (new-york, base slate), ESLint+Prettier,
   alias '@', vite dev-proxy /api→:3100, .env.example (VITE_API_BASE_URL=http://localhost:3100),
   tsconfig paths. Скрипты: dev/build/preview/lint/typecheck/format/test.
2. УСТАНОВИ СРАЗУ ВСЕ зависимости всего проекта (вкл. @dnd-kit/core+sortable, react-leaflet+leaflet,
   recharts, @tanstack/react-table, msw, sonner, date-fns, zustand, axios, RHF, zod, @hookform/resolvers,
   class-variance-authority, clsx, tailwind-merge, lucide-react). Фич-сессии package.json НЕ трогают.
3. Дизайн-система (план §8.1): index.css с :root токенами (emerald дефолт) + [data-theme=indigo|slate|blue] + .dark;
   tailwind.config.ts маппинг hsl(var(--…)); lib/theme.ts (ThemeProvider+useTheme+persist) + переключатель тем
   и тёмной темы в меню профиля.
4. shadcn-примитивы (план §8.7): button(+loading), input, label, select, switch, checkbox, dialog, sheet,
   alert-dialog, dropdown-menu, tabs, badge, table, skeleton, tooltip, popover, sonner, form (RHF-обёртки), calendar/date-picker.
5. API-слой (план §6–§7): api/http.ts (interceptors: Bearer, x-custom-lang, авто-refresh по 401 с очередью, парсинг ошибок),
   api/endpoints.ts, api/types.ts (ВСЕ enum §6.1 + Paginated<T> + ApiError + auth DTO). Заготовки per-domain api-файлов
   (пустые тонкие модули) — чтобы фичи их наполняли, не создавая с нуля.
6. Auth: features/auth (zustand store+persist, useLogin/useMe/useLogout, A1 LoginPage, /reset-password),
   guard requireAuth, гидрация /auth/me, lib/scope.ts (canSee/canDo по роли). Компания в шапке из user.company.name; бренд «Distributor».
7. Адаптивный AppShell (план §8.3–§8.6): Sidebar (роле-зависимое сгруппированное меню — пропиши ВСЕ 29 пунктов/пути из §8.6),
   Topbar (бренд+компания, глоб.поиск-заглушка, индикатор соединения, профиль/тема/выход), BottomNav (4 вкладки + «Ещё» по 3 ролям, §8.4),
   MoreMenuSheet, Breadcrumbs. Safe-area.
8. Общие компоненты: data-table/{DataTable(+карточный fallback на <md), FilterBar(sticky на mobile), Pagination(hasNextPage)},
   feedback/{EmptyState, ErrorState, TableSkeleton, OfflineBanner, ComingSoon}, ConfirmDialog(reason),
   adaptive/{ResponsiveDialog(Dialog↔bottom-Sheet), Fab}, form/{ReasonField, MoneyInput(₸↔minor), QtyInput, DatePicker, MapPicker},
   status/{statusMaps.ts — ВСЕ enum→{ru,цвет-токен,иконка}, *Badge компоненты}, map/{PointsMap,MiniMap,TrackMap,GeoWarning заглушки на leaflet}.
9. lib: cn, money, qty, date, errors, error-messages (справочник кодов §10.1).
10. ТОЧКИ РАСШИРЕНИЯ для фич-сессий (чтобы не было конфликтов):
    - app/router.tsx собирает роуты из features/*/routes.tsx через массив-реестр; СОЗДАЙ пустые features/*/routes.tsx-заглушки
      для всех разделов (lazy, рендерят ComingSoon), чтобы навигация работала сразу и каждая фича владела своим файлом.
    - test/msw: server + per-domain handlers-файлы (пустые) + общий индекс, импортирующий их.
11. README.md (запуск, .env, структура, перечень отданных фичам точек расширения).

РЕЗУЛЬТАТ: npm run dev поднимает оболочку; вход на :3100 работает; меню и bottom-nav роле-зависимы и переключают пустые роуты;
темы и dark переключаются; typecheck+build+lint зелёные. Зафиксируй в README, какие точки расширения отданы фичам.
```

---

## 5. Фич-сессии S2–S5

### 5.1. Шаблон промпта (подставляй блок сессии из §5.2)

```
Ты — ОРКЕСТРАТОР фич-сессии {S#} проекта Admin Web. [вставь ОБЩИЙ КОНТЕКСТ из §3]
ПРЕДУСЛОВИЕ: сессия S1 «Фундамент» завершена — каркас, дизайн-система, API-слой, auth, общие компоненты, меню и роуты-заглушки уже есть.
Прочитай README.md (точки расширения) и существующий src/ перед стартом.

ПРАВИЛА ИНТЕГРАЦИИ: работай ТОЛЬКО в своих features/*-папках и их routes.tsx, своих api/*.ts (domain) и своих msw-хендлерах.
НЕ редактируй package.json, app/router.tsx, Sidebar/BottomNav, общие компоненты (если чего-то не хватает в общем — допиши аккуратно и отметь в отчёте).
Переиспользуй DataTable/ResponsiveDialog/ConfirmDialog/статус-бейджи/money/scope из фундамента.

ФАН-АУТ: спавни по одному исполнителю на экран/кластер ниже. Каждый исполнитель делает экран ПОЛНОСТЬЮ
(данные через TanStack Query, состояния loading/empty/error, адаптив таблица↔карточки↔sheet, действия с reason где надо,
маппинг ошибок на поля). Затем сам интегрируй и доведи typecheck+build+lint до зелёного.

ТВОИ ЭКРАНЫ:
{БЛОК СЕССИИ}

DONE: все экраны секции работают (🟢 — против :3100, 🟡 — на MSW-моках по контракту), адаптив проверен, проверки зелёные.
Краткий отчёт: что сделано, что дописал в общее, что осталось под Wave 3/4.
```

### 5.2. Блоки сессий (вставлять в `{БЛОК СЕССИИ}`)

**S2 — Точки/Маршруты/Справочники/Пользователи (всё 🟢 живое):**
```
- A26 Справочники: products CRUD (цена/кратность/архив) + counterparties CRUD. Tabs «Товары/Контрагенты».
- A28 Пользователи: GET/POST/PATCH /users, reset-password, deactivate(reason)/activate, PUT assignments.
  Создание ТП (phone/ИИН/закрепления, без пароля) и веб-роли (email). DUPLICATE_PHONE/EMAIL→подсветка поля. AssignmentsDialog (replace-set по роли).
- A7 Список точек (фильтры region/supervisorId/salesRepId/status/hasDebt).
- A8 Карточка точки + действия: activate/suspend/archive, block/unblock(reason), limit(reason) — ConfirmDialog.
- A9 Создание/редактирование точки: реквизиты, MapPicker, закрепления, чекап(из A27), activate→422 POINT_REQUIRED_FIELDS подсветка.
- A10 Маршруты: @dnd-kit reorder точек (тач + стрелки ↑↓ fallback), copy с прошлого дня.
Спец: @dnd-kit (A10), MapPicker (A9).
```

**S3 — Склад/Товар/Наличные/Дебиторка-точки/Настройки/Чек-листы (всё 🟢 живое):**
```
- A21 Склады: список(+archived)/карточка/stock-сверка/movements; POST warehouses, issue(сцепка склад−/ТП load+), receipt, correct(reason); очередь к отгрузке (documents?docType=order&warehouseId).
- A22 Товар у ТП: van-inventory list/:repId сверка; load/handover/correct(reason). Расхождение — акцент.
- A23 Наличные у ТП (admin): cash list/:repId сверка; deposit/correct(reason).
- A19 Дебиторка точки: receivables/points/:id сверка + adjust (знаковая amountMinor + reason, автоблок по лимиту, RECEIVABLE_BELOW_ZERO).
- A29 Настройки (admin): get/patch; policy readOnly (PATCH policy→403), operational + SourceBadge стандарт/переопределено, debtMinor ₸↔minor.
- A27 Чек-листы: список/карточка+версии; POST checklists, :id/version (новое содержимое=новая версия), PATCH(заголовок/архив).
  Редактор-конструктор: стек карточек-вопросов (yes_no/single_choice+options/number/comment), обязательность, типы фото, назначение, частота. @dnd-kit reorder.
Спец: @dnd-kit (A27), много Qty/Money-инпутов и сверочных таблиц.
```

**S4 — Поле, на MSW-моках по контракту (🟡 Wave 3; экраны «загорятся» позже):**
```
- A2 Дашборд дня: виджет-карточки (1 кол.→2-4), aging-бар (recharts), клик виджета→раздел. Состояния: нет данных/ошибки sync(акцент)/оффлайн.
- A3 Лента визитов (фильтры date/salesRepId/pointId/visitType/suspicious) → A4.
- A4 Карточка визита: мини-карта entry/exit (leaflet)+GeoWarning, фото-галерея, ответы чек-листа(с версией), документы; flag/unflag(reason).
- A5 Фото-лента (фильтры) → A4.
- A6 Карта точек (leaflet): точки цветом по статусу + координаты визитов + трек смены (shifts/:id/track); легенда, фильтры.
- A11 Список сотрудников (статистика, обучение, фильтры) → A12.
- A12 Карточка сотрудника: закрепления, визиты по дням, статистика, обучение по блокам, товар/наличные ТП.
Спец: react-leaflet (A4/A6), recharts (A2), MSW-хендлеры по контракту endpoints_admin.md.
```

**S5 — Документы/Заказы/Возвраты/Контроль, на MSW-моках (🟡 Wave 3, 🔵 Wave 4 заглушки):**
```
- A13 Список документов: вкладки по docType, фильтры; двойной статус (sync+бизнес) → A14.
- A14 Карточка документа: позиции/суммы, способ оплаты, подпись/«без подписи», фото, история; correct(reason)/resend.
- A15 Диалог обработки заказа (ResponsiveDialog): ship(warehouse/срок/позиции/частичная)/assign-rep/unassign-rep/reject(reason); 409 ORDER_ALREADY_SHIPPED/422 ORDER_NOT_NEW/INSUFFICIENT_WAREHOUSE_STOCK.
- A16 Денежные возвраты (admin): очередь cash-refund-requests; take/fulfill(method+reason)/reject(reason).
- A24 Монитор синхронизации: sync/monitor, sync/errors, errors/:id/close(reason), resend.
- A25 Журнал аудита (admin): фильтры actor/entityType/entityId/date/action; before/after, reason → объект.
- A17 Сводка дебиторки / A18 Должники / A20 Лимиты — ЗАГЛУШКИ (Wave 4): UI + ComingSoon/пустое, кнопки disabled+тултип «скоро».
- Выгрузки Excel/PDF везде — кнопки disabled+тултип «скоро» (Wave 3+), exports.api.ts уже в фундаменте.
Спец: MSW-хендлеры; aging-график на A17 (recharts) под мок.
```

---

## 6. Вариант на 7 сессий (больше параллелизма)

Если хочется дробнее — разбей S2 и S3 пополам:

| Сессия | Экраны |
| --- | --- |
| S1 — Фундамент | каркас (как в §4) |
| S2a — Справочники + Пользователи | A26, A28 |
| S2b — Точки + Маршруты | A7, A8, A9, A10 |
| S3a — Склад + Товар + Наличные | A21, A22, A23 |
| S3b — Дебиторка-точки + Настройки + Чек-листы | A19, A29, A27 |
| S4 — Поле (моки) | A2, A3, A4, A5, A6, A11, A12 |
| S5 — Документы/Контроль (моки) | A13, A14, A15, A16, A24, A25, A17/A18/A20 |

Промпты — тот же шаблон §5.1, блоки экранов берёшь из соответствующих строк §5.2 (просто режешь блок пополам).

---

## 7. Чеклист запуска

- [ ] **S1** до зелёного DONE (dev поднимается, вход на :3100, темы/bottom-nav работают, роуты-заглушки на месте).
- [ ] Свериться с README S1: какие точки расширения отданы фичам.
- [ ] **S2, S3** (🟢 живые) — реальная интеграция против :3100. Параллельно (если изоляция) или последовательно.
- [ ] **S4, S5** (🟡 моки) — UI + MSW. Параллельно или последовательно.
- [ ] Финальная сборка: `npm run typecheck && npm run build && npm run lint` зелёные на всём проекте.
- [ ] QA — на пользователе.
