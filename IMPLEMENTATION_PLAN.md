# IMPLEMENTATION_PLAN.md — Admin Web (React)

> Офисный кабинет дистрибьютора. **Мультитенант** — одна админка для нескольких компаний-партнёров;
> сотрудник логинится в свою компанию (company realm, email+пароль). **3 офисные роли,
> логинящиеся в Admin Web: admin / supervisor / warehouse** (`sales_rep` — ТП — это Mobile-only, в Admin Web
> лишь управляемая сущность). Бренд продукта — **«Distributor»**;
> название конкретной компании приходит с бэкенда и показывается в шапке.
>
> Источники правды: `admin_docs/frontend-handoff/openapi-admin.json` (контракт API),
> `admin_docs/endpoints_admin.md` (эндпоинты), `admin_docs/endpoints_common.md` (сквозные соглашения,
> enum, ошибки, деньги, файлы), `admin_docs/admin_BP.md` (бизнес-логика),
> `admin_docs/admin_DESIGN.md` (экраны A1–A29 и навигация), `admin_docs/frontend-handoff/README.md`
> (что реально живо на бэкенде).
>
> **Эталон реализации/стека** — соседний готовый `apps/superadmin_front` (та же база: Vite+React+TS,
> Tailwind+shadcn, TanStack Query/Table, RHF+Zod, zustand, axios). Повторяем его паттерны и структуру.

---

## 0. Ключевые решения проекта (зафиксировано 2026-06-11)

| Решение | Выбор |
| --- | --- |
| **Адаптив** | **Mobile-first, ОБЯЗАТЕЛЬНЫЙ полный паритет всех 29 экранов на телефоне.** Не «десктоп-first до 1024» (правка отменяет `admin_DESIGN.md`). |
| **Мобильная навигация** | **Bottom tab bar (4 вкладки + «Ещё»)**, как в нативных приложениях; роле-зависимая. На десктопе — левый сайдбар. |
| **Цвета** | Через **HSL-токены** (CSS-переменные + Tailwind). Дефолт — **Emerald/Teal**. Ещё 3 переключаемые темы: `indigo`, `slate` (+amber), `blue` (как superadmin) + тёмная тема. Переключение — атрибут `data-theme` на `<html>`. |
| **Название** | Бренд **«Distributor»** (title, логин, fallback в шапке). Имя компании — из `user.company.name` (`/auth/login`, `/auth/me`). |
| **Локаль** | Только `ru`. Деньги `₸` из тиынов (minor units, строкой). Даты `ДД.ММ.ГГГГ`. |
| **Заглушки** | Разделы вне живого API (Wave 3/4/5) рисуем, но действия `disabled` + тултип «скоро» / дружелюбный «ещё не подключено». Каркас навигации расширяемый. |

---

## 1. Цель и принцип

Собрать **production-ready SPA** на React, покрывающее экраны **A1–A29** и весь живой контур
`/api/v1/admin/*`. Приложение **mobile-first** (фундамент — Tailwind), полностью рабочее от телефона
(360px) до десктопа (1440+). Tailwind выбран именно как mobile-first фундамент вёрстки.

**Продуктовые требования (из ТЗ / `admin_BP.md` + `admin_DESIGN.md`):**
- Плотные таблицы с фильтром/поиском/сортировкой/пагинацией; быстрый переход «проблема → деталь».
- Статусы **цветом И текстом** одновременно (доступность).
- Деталь без потери контекста: **drawer/side-panel** поверх списка (на телефоне — **bottom-sheet**) или
  отдельная страница с хлебными крошками.
- **Роль определяет меню и данные**: supervisor — свои ТП; warehouse — свои адреса; admin — всё в компании.
- **Опасные действия** (снятие блокировки, корректировка долга/остатков/наличных, денежный возврат,
  деактивация, отклонение заказа) — через диалог подтверждения с обязательным полем **«основание» (reason)**.
- По параметрам конфига видно `стандарт` / `переопределено админом`.
- Любую ключевую таблицу можно выгрузить в **Excel/PDF** (через фоновую задачу бэкенда — Wave 3+, см. §13).

---

## 2. Объём работ (scope)

### 2.1. Экраны (29: A1–A29) — по разделам

| Раздел | Экраны | Главное |
| --- | --- | --- |
| Доступ и обзор | A1 Вход · A2 Дашборд дня | вход, виджеты дня с переходом в раздел/объект |
| Визиты и карта | A3 Лента визитов · A4 Карточка визита · A5 Фото-лента · A6 Карта точек | контроль поля, фото, гео |
| Точки и маршруты | A7 Список точек · A8 Карточка точки · A9 Создание/редакт. · A10 Маршруты | жизненный цикл точки, блокировки, лимит, drag-маршрут |
| Сотрудники | A11 Список · A12 Карточка · A28 Пользователи и роли | статистика, обучение, управление аккаунтами/закреплениями |
| Документы | A13 Список · A14 Карточка · A15 Диалог отклонения заказа · A16 Денежные возвраты | отклонение заказа, корректировки, очередь возвратов |
| Дебиторка | A17 Сводка · A18 Должники · A19 Дебиторка точки · A20 Лимиты | сверка долга, корректировка, aging, блокировки |
| Товар/склад/наличные | A21 Склады и остатки · A22 Товар у ТП · A23 Наличные у ТП | сверки, выдача/приёмка/инкассация, корректировки |
| Контроль | A24 Монитор синхронизации · A25 Журнал аудита | очередь sync, ошибки, аудит |
| Справочники/настройки | A26 Справочники · A27 Конструктор чекапа · A29 Системные настройки | каталог, чек-листы+версии, операционный конфиг |

### 2.2. Роли и видимость (см. `endpoints_common.md §8`, `admin_BP.md`)

В Admin Web логинятся **3 роли** (company realm, email+пароль). `sales_rep` (id 5, ТП) — **Mobile-only**:
в Admin Web не логинится, фигурирует только как управляемая сущность (заводится в A28, данные о нём — в
A3–A6/A22/A23). Роли «руководитель» нет (убрана) — сводную аналитику/дебиторку/отчёты покрывает `admin`.

| Роль (id) | Скоуп | Меню |
| --- | --- | --- |
| **admin** (2) | всё в компании (суперсет) + сводная аналитика/дебиторка/статистика/выгрузки | все разделы |
| **supervisor** (3) | только закреплённые ТП и их данные | Обзор, Визиты/Фото/Карта, Точки/Маршруты, Сотрудники (свои ТП), Документы (свои), Дебиторка (свои), Товар у ТП (свои) |
| **warehouse** (4) | только закреплённые адреса складов | Обзор, Склады/Остатки, Товар у ТП, Монитор sync |

Нарушение скоупа → `403 SCOPE_FORBIDDEN`; чужой тенант → `404` (скрываем существование). Меню и кнопки
действий рендерятся по роли; данные дополнительно фильтрует бэкенд.

### 2.3. Статус бэкенда — что интегрируем сейчас vs позже

> Срез из `frontend-handoff/README.md` (после приёмки Wave 2). Admin — самая полная поверхность (~60 живых).

**🟢 Живое сейчас (реальная интеграция против QA-стенда `:3100`):**
- Auth/сессия (login, refresh, logout, me GET/PATCH, forgot/reset-password).
- **Точки** A7–A9: CRUD + `activate`/`suspend`/`archive` + `block`/`unblock`/`limit`.
- **Каталог** A26: `products` CRUD, `counterparties` CRUD.
- **Склады** A21: CRUD + `stock`/`movements`/`issue`/`receipt`/`correct`.
- **Товар у ТП** A22: `van-inventory` list/reconcile/`load`/`handover`/`correct`.
- **Наличные у ТП** A23: `cash` list/reconcile/`deposit`/`correct`.
- **Дебиторка точки** A19: `receivables/points/:id` recon + `adjust` (с автоблоком по лимиту).
- **Чек-листы** A27: CRUD + версии.
- **Пользователи** A28: CRUD + `activate`/`deactivate` + `reset-password` + `assignments` (PUT).
- **Настройки** A29: `settings` get/update.

**🟡 Документировано, но НЕ построено — рисуем UI + заглушки/моки, провязка позже:**
- **Полевые данные** (зависят от mobile `sync/batch` — **Wave 3**): A2 Дашборд (агрегат), A3–A6
  Визиты/Фото/Карта/Смены, A13–A14 Документы (список/карточка), A24 Монитор синхронизации,
  A11/A12 статистика и обучение, A25 Аудит полевых событий.
- **Обработка заказа** A15: `orders/:id/reject` — единственное действие офиса (заказ возит ТП, 2026-08-08).
- **Денежные возвраты** A16: `cash-refund-requests/*` — **Wave 3**.
- **Дебиторка-сводка/aging** A17/A18/A20: `receivables/summary|debtors`, `limits` — **Wave 4**.
- **Запросы выдачи** A21: `warehouses/:id/issue-requests` — **Wave 3**.
- **Выгрузки** Excel/PDF: `exports/*` — **Wave 3+** (кнопки-заглушки).

> Принцип: для 🟡-экранов пишем полноценный UI против документированного контракта, держим **MSW-моки**
> и аккуратные пустые/«скоро»-состояния. Когда Wave 3/4 включит эндпоинт — экран «загорается» без переписывания.

### 2.4. Строго вне зоны Admin (НЕ проектировать)
План продаж/контроль плана (только статистика); отдельный «центр отчётов» (выгрузка кнопками из таблиц);
realtime/WebSocket/SSE/push; данные других компаний (мультитенантность изолирована бэкендом).

---

## 3. Технологический стек

| Слой | Выбор | Зачем |
| --- | --- | --- |
| Сборка | **Vite 5** + React 18 + **TypeScript (strict)** | как superadmin; быстрый HMR |
| Стиль/адаптив | **Tailwind CSS 3** (mobile-first) | utility + брейкпоинты — фундамент «работает с телефона» |
| Токены/темы | **CSS-переменные (HSL)** + `data-theme` + `darkMode:['class']` | 4 палитры + dark, переключаются одним атрибутом |
| UI-компоненты | **shadcn/ui** (Radix, копируются в репо) | доступные примитивы, полный контроль |
| Роутинг | **React Router v6** (data router) | вложенные layout-роуты, guard, хлебные крошки |
| Server-state | **TanStack Query v5** | кэш/инвалидация/loading-error-empty, пагинация |
| HTTP | **axios** + interceptors | Bearer, авто-refresh по 401, единый парсинг ошибок, `x-custom-lang: ru` |
| Формы | **React Hook Form** + **Zod** | типобезопасная валидация, маппинг серверных `errors` на поля |
| Таблицы | **TanStack Table v8** (headless) | плотные таблицы; на `<md` — карточки |
| **Drag-and-drop** | **@dnd-kit** | тач-перетаскивание: маршруты (A10) и конструктор чек-листов (A27) — **новое относительно superadmin** |
| **Карты** | **react-leaflet + Leaflet** (OSM-тайлы) | A6 карта точек, A4 мини-карта визита, трек смены (A6). KZ-тайлы (2GIS/Yandex) — опция позже |
| **Графики** | **recharts** (лёгкий) | aging-бар (A17), мини-тренды дашборда. Где хватает — CSS-бары без либы |
| Иконки | **lucide-react** | единый набор |
| Даты | **date-fns** (`ru` locale) | `ДД.ММ.ГГГГ`, `ДД.ММ.ГГГГ ЧЧ:мм` |
| Тосты | **sonner** | успех/ошибка |
| Auth/UI-state | **zustand** (+persist) | токены/user вне React-дерева (для interceptor) + стор темы |
| Тесты | **Vitest** + **@testing-library/react** + **MSW** | unit/компонентные + мок API |
| Линт/формат | **ESLint** (typescript-eslint) + **Prettier** | единый стиль |

Менеджер пакетов — **npm** (как superadmin; lock-файл фиксируем). Алиас `@` → `src`.

---

## 4. Структура каталогов

```
admin_front/
├─ index.html                       # <html lang="ru" data-theme="emerald">
├─ package.json
├─ vite.config.ts                   # alias '@', dev-proxy /api → :3100
├─ tsconfig*.json                   # strict, paths
├─ tailwind.config.ts               # токены цветов/радиусов/брейкпоинтов
├─ postcss.config.js
├─ components.json                  # shadcn/ui
├─ .env.example                     # VITE_API_BASE_URL=http://localhost:3100
└─ src/
   ├─ main.tsx                      # ReactDOM + RouterProvider + ThemeProvider
   ├─ index.css                     # @tailwind + :root токены + [data-theme] + .dark
   ├─ app/
   │  ├─ router.tsx                 # createBrowserRouter: guard, AppShell, lazy-роуты (29 экранов)
   │  ├─ providers.tsx              # QueryClientProvider, Toaster, ErrorBoundary, ThemeProvider
   │  └─ query-client.ts            # retry/staleTime
   ├─ api/
   │  ├─ http.ts                    # axios instance + interceptors (auth, refresh, lang, errors)
   │  ├─ endpoints.ts               # константы путей /admin/*
   │  ├─ types.ts                   # DTO/enum из openapi-admin.json + common §7
   │  ├─ auth.api.ts  points.api.ts  catalog.api.ts  warehouses.api.ts
   │  ├─ vanInventory.api.ts  cash.api.ts  receivables.api.ts  documents.api.ts
   │  ├─ orders.api.ts  cashRefunds.api.ts  visits.api.ts  routes.api.ts
   │  ├─ employees.api.ts  users.api.ts  checklists.api.ts  settings.api.ts
   │  ├─ dashboard.api.ts  sync.api.ts  audit.api.ts  training.api.ts  exports.api.ts
   ├─ features/                     # по разделам — page + queries + dialogs/forms
   │  ├─ auth/        (store.ts, useLogin/useMe/useLogout, LoginPage A1, ResetPasswordPage)
   │  ├─ dashboard/   (DashboardPage A2, widgets/*)
   │  ├─ visits/      (VisitsPage A3, VisitDetail A4, PhotosPage A5, MapPage A6)
   │  ├─ points/      (PointsPage A7, PointDetail A8, PointForm A9, RoutesPage A10, *Dialogs)
   │  ├─ employees/   (EmployeesPage A11, EmployeeDetail A12, training section)
   │  ├─ users/       (UsersPage A28, CreateUserDialog, AssignmentsDialog, ResetPwd, Confirm)
   │  ├─ documents/   (DocumentsPage A13, DocumentDetail A14, RejectOrderDialog A15, CashRefundsPage A16)
   │  ├─ receivables/ (SummaryPage A17, DebtorsPage A18, PointReceivablesPage A19, LimitsPage A20, AdjustDialog)
   │  ├─ warehouses/  (WarehousesPage A21, WarehouseDetail, IssueDialog, ReceiptDialog, CorrectDialog)
   │  ├─ inventory/   (VanInventoryPage A22, VanInventoryDetail, Load/Handover/Correct)
   │  ├─ cash/        (CashPage A23, CashDetail, Deposit/Correct)
   │  ├─ control/     (SyncMonitorPage A24, AuditPage A25)
   │  └─ settings/    (CatalogPage A26, ChecklistsPage A27 + ChecklistEditor, SettingsPage A29)
   ├─ components/
   │  ├─ ui/                         # shadcn-примитивы (button, dialog, sheet, input, select, switch,
   │  │                              #   checkbox, tabs, badge, table, skeleton, tooltip, dropdown-menu, form…)
   │  ├─ layout/
   │  │  ├─ AppShell.tsx             # ≥lg сайдбар+topbar; <lg topbar + BottomNav + Sheet-меню «Ещё»
   │  │  ├─ Sidebar.tsx              # роле-зависимое сгруппированное меню (desktop)
   │  │  ├─ BottomNav.tsx            # 4 вкладки + «Ещё» (mobile), safe-area, роле-зависим
   │  │  ├─ MoreMenuSheet.tsx        # полное меню листом снизу
   │  │  ├─ Topbar.tsx               # бренд/компания, профиль, тема, индикатор соединения, глоб. поиск
   │  │  └─ Breadcrumbs.tsx
   │  ├─ data-table/
   │  │  ├─ DataTable.tsx            # TanStack Table; на <md → DataTableCards
   │  │  ├─ DataTableCards.tsx       # карточный fallback (телефон)
   │  │  ├─ FilterBar.tsx            # фильтры/поиск/сортировка (sticky на mobile)
   │  │  └─ Pagination.tsx           # page/limit + hasNextPage (без total)
   │  ├─ feedback/
   │  │  ├─ EmptyState.tsx  ErrorState.tsx  TableSkeleton.tsx
   │  │  ├─ ConfirmDialog.tsx        # универсальный, опц. поле reason (опасные действия)
   │  │  ├─ OfflineBanner.tsx        # баннер при потере API + дата последнего обновления
   │  │  └─ ComingSoon.tsx           # заглушка для Wave 3/4 разделов
   │  ├─ form/                       # ReasonField, MoneyInput (₸↔minor), QtyInput, DatePicker, MapPicker
   │  ├─ adaptive/
   │  │  ├─ ResponsiveDialog.tsx     # Dialog на ≥md / Sheet(bottom) на <md
   │  │  └─ Fab.tsx                  # плавающая кнопка основного действия (mobile)
   │  ├─ map/                        # PointsMap, MiniMap, TrackMap (leaflet) + GeoWarning
   │  └─ status/
   │     ├─ statusMaps.ts            # ВСЕ enum → {ru, цвет-токен, иконка}
   │     └─ *Badge.tsx               # Order/Sync/Point/CashRefund/Visit/User/Training… badges
   ├─ lib/
   │  ├─ cn.ts                       # clsx + tailwind-merge
   │  ├─ money.ts                    # minor(string) ↔ ₸ (целочисленная строковая арифметика)
   │  ├─ qty.ts                      # кратность/мин. единицы товара
   │  ├─ date.ts                     # формат ru
   │  ├─ errors.ts                   # axios → ApiError {status,code,errors,message}
   │  ├─ error-messages.ts           # доменный code → ru-текст (справочник §10.1)
   │  ├─ theme.ts                    # ThemeProvider/useTheme + список тем + persist
   │  └─ scope.ts                    # хелперы видимости по роли (canSee/canDo)
   ├─ hooks/  (useMediaQuery, useDebouncedValue, useScopedNav)
   └─ test/   (setup.ts, msw/handlers.ts — моки эндпоинтов)
```

---

## 5. Конфигурация окружения

`.env.example`:
```
VITE_API_BASE_URL=http://localhost:3100      # QA-стенд (README §«Как поднять стенд»)
```
`vite.config.ts` dev-proxy (CORS-free в разработке):
```ts
server: { proxy: { '/api': { target: process.env.VITE_API_BASE_URL ?? 'http://localhost:3100', changeOrigin: true } } }
```
axios `baseURL = '/api/v1/admin'` (dev — через proxy; prod — относительный путь за reverse-proxy или абсолютный из env).
Логин для проверки: `POST /api/v1/admin/auth/login {"email":"admin@company.kz","password":"secret"}`. Swagger: `/docs/admin`.

---

## 6. Слой API и типы

### 6.1. Enum (источник правды — `endpoints_common.md §7`)
```ts
export type Role = 'admin'|'supervisor'|'warehouse'|'sales_rep'|'superadmin';   // roles.id 1..5
export type SyncStatus = 'offline'|'sending'|'synced'|'error';
export type OrderStatus = 'new'|'shipped'|'rejected';
export type CashRefundStatus = 'requested'|'in_progress'|'done'|'rejected';
export type PointStatus = 'new'|'active'|'suspended'|'archived';
export type BlockReason = 'auto_debt'|'auto_overdue'|'auto_limit'|'manual';
export type UserStatus = 'active'|'inactive';
export type VisitType = 'full'|'light'|'repeat'|'unplanned';
export type DocType = 'sale'|'order'|'delivery'|'return'|'payment'|'cash_handout'|'cash_refund_request';
export type PaymentMethod = 'cash'|'kaspi';
export type ReturnReason = 'defect'|'expired'|'regrade'|'unsold';
export type ChecklistFieldType = 'yes_no'|'single_choice'|'number'|'comment';
export type AgingBucket = '0-7'|'8-14'|'15-30'|'31-60'|'60+';
export type TrainingStatus = 'not_started'|'in_progress'|'passed';
export type ConfigSource = 'standard'|'override';
export type WarehouseMovement = 'issue_to_rep'|'shipment'|'receipt'|'correction';
export type VanMovement = 'load'|'sale'|'delivery'|'return'|'handover'|'correction';
export type CashMovementType = 'payment_in'|'refund_out'|'deposit'|'correction';
export type ReceivableMovement = 'sale'|'delivered_order'|'return'|'payment'|'correction';
```

### 6.2. Конвенции (common §3–§4)
- Одиночный объект — без обёртки. Списки — `{ data: T[], hasNextPage: boolean }` (**без `total`** → пагинация
  «Назад/Вперёд», `limit` дефолт 50, макс 100). Фильтры/сортировка — query (`?sort=createdAt&order=desc`).
- **Деньги/количества — строка minor units** (поля с суффиксом `Minor`, `qtyMinor`). Форматируем на клиенте.
- Время — ISO 8601 UTC; формат на выходе клиента.
- Ошибка: `{ status, code?, errors?, message }`. `errors` (`поле→ключ`) → `setError` в RHF; `code` → ru-текст.

API-модули — тонкие функции над axios (как в superadmin), напр.:
```ts
export const pointsApi = {
  list:   (p) => http.get<Paginated<PointListItem>>('/points', { params: p }).then(r => r.data),
  get:    (id) => http.get<PointDetail>(`/points/${id}`).then(r => r.data),
  create: (dto) => http.post<PointDetail>('/points', dto).then(r => r.data),
  update: (id, dto) => http.patch<PointDetail>(`/points/${id}`, dto).then(r => r.data),
  activate:(id) => http.post<PointDetail>(`/points/${id}/activate`).then(r => r.data),
  block:  (id, dto) => http.post(`/points/${id}/block`, dto).then(r => r.data),    // {reason}
  unblock:(id, dto) => http.post(`/points/${id}/unblock`, dto).then(r => r.data),  // {reason}
  limit:  (id, dto) => http.patch(`/points/${id}/limit`, dto).then(r => r.data),   // {creditLimitMinor, reason}
};
```
> Типы переносим из `openapi-admin.json` (можно `openapi-typescript` для генерации `types.ts`,
> затем вручную причесать доменные части). Полный маппинг «эндпоинт↔экран↔действие» — **§14**.

---

## 7. Аутентификация, роли, скоуп

**Хранение:** `auth/store.ts` (zustand + persist в `localStorage`): `token`, `refreshToken`, `tokenExpires`,
`user` (`{id,email,fullName,role,company{id,name,status}}`). Стор доступен interceptor'у вне React-дерева.
> Безопасность: `localStorage` уязвим к XSS — приемлемо для внутреннего инструмента; путь усиления —
> httpOnly-cookie + CSRF (нужна поддержка бэка).

**Request-interceptor:** `Authorization: Bearer <token>` + `x-custom-lang: ru` ко всем, кроме `auth/login`/`auth/refresh`.

**Response-interceptor (авто-refresh):** на `401` (`INVALID_TOKEN`/`SESSION_EXPIRED`), если запрос не повторялся →
`POST /auth/refresh {refreshToken}` → обновить пару → повторить исходный. Конкурентные 401 — в очередь за одним
refresh (флаг+промис). Refresh упал → `logout()` → `/login`.

**Guard (`requireAuth`):** нет валидного токена → `redirect('/login')`; `/login` при сессии → `redirect('/dashboard')`.
На старте `GET /auth/me` гидрирует `user` (401 → чистим сессию). `403 COMPANY_SUSPENDED` на входе → экран
«компания приостановлена».

**Роль и скоуп в UI (`lib/scope.ts`):** меню, пункты и кнопки действий фильтруются по `user.role`
(`canSee(section)`, `canDo(action)`). Бэкенд — последняя инстанция (403/404); UI прячет заранее, чтобы не
показывать недоступное. См. матрицу ролей §2.2.

**Роуты (data router, lazy):**
```
/login                          A1 (public)        /reset-password         (public, hash из письма)
/                               → /dashboard
/dashboard                      A2
/visits  /visits/:id            A3 A4
/photos                         A5
/map                            A6
/points  /points/new  /points/:id  /points/:id/edit   A7 A9 A8 A9
/routes                         A10
/employees  /employees/:id      A11 A12
/users                          A28 (admin)
/documents  /documents/:id      A13 A14 (+ RejectOrderDialog A15 внутри A14)
/cash-refund-requests           A16 (admin)
/receivables  /receivables/debtors  /receivables/points/:id  /limits   A17 A18 A19 A20
/warehouses  /warehouses/:id    A21
/van-inventory  /van-inventory/:repId   A22
/cash  /cash/:repId             A23 (admin)
/sync                           A24        /audit       A25 (admin)
/catalog                        A26 (tabs: товары/контрагенты)
/checklists  /checklists/:id    A27 (список + редактор-конструктор)
/settings                       A29 (admin)
*                               NotFound
```

---

## 8. Дизайн-система и адаптивность (mobile-first)

### 8.1. Цветовые токены и темы (ключевое требование)
HSL CSS-переменные в `index.css`, маппинг в `tailwind.config.ts` (как superadmin: `hsl(var(--primary))`).
**Брендовые токены** (`primary`, `accent`, `ring`) меняются по теме через `[data-theme]`; **статусные**
(`success`/`warning`/`destructive`/`info`) и нейтральные — общие для всех тем (фиксированная семантика).

```css
:root {                         /* база (light) */
  --background:0 0% 100%; --foreground:222 47% 11%;
  --card:0 0% 100%; --card-foreground:222 47% 11%;
  --popover:0 0% 100%; --popover-foreground:222 47% 11%;
  --secondary:210 40% 96%; --secondary-foreground:222 47% 11%;
  --muted:210 40% 96%; --muted-foreground:215 16% 47%;
  --border:214 32% 91%; --input:214 32% 91%;
  /* статусы — общие */
  --success:142 71% 38%; --success-foreground:210 40% 98%;
  --warning:38 92% 50%;  --warning-foreground:222 47% 11%;
  --destructive:0 72% 51%; --destructive-foreground:210 40% 98%;
  --info:199 89% 48%;    --info-foreground:210 40% 98%;
  --radius:0.625rem;
  /* бренд по умолчанию = emerald */
  --primary:160 84% 39%; --primary-foreground:210 40% 98%;
  --accent:174 80% 32%;  --accent-foreground:210 40% 98%;
  --ring:160 84% 39%;
}
[data-theme="indigo"]{ --primary:243 75% 59%; --accent:262 83% 58%; --ring:243 75% 59%; }
[data-theme="slate"] { --primary:215 25% 27%; --accent:38 92% 50%;  --ring:215 25% 27%; --accent-foreground:222 47% 11%; }
[data-theme="blue"]  { --primary:217 91% 60%; --accent:262 83% 58%; --ring:217 91% 60%; }   /* = superadmin */
.dark{ --background:222 47% 11%; --foreground:210 40% 98%; --card:222 47% 13%; --border:217 33% 22%; --muted-foreground:215 20% 65%; /* …+осветлённые primary/accent в .dark[data-theme] при необходимости */ }
```
- **`lib/theme.ts`**: `ThemeProvider` выставляет `document.documentElement.dataset.theme` и класс `dark`,
  значения из zustand+persist. `useTheme()` → `{theme, setTheme, dark, toggleDark, themes}`.
- **Переключатель** — в меню профиля (Topbar): список 4 тем + тумблер тёмной темы. Клиент сравнивает вживую.
- Добавить новую палитру = один блок `[data-theme="x"]` + пункт в списке. **Менять цвет легко** (требование).

### 8.2. Брейкпоинты и сетка
`sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536`. Контент `max-w-screen-2xl` (≈1440), spacing 4/8.
**Десктоп-таблицы — от `md`; ниже — карточки.** Сайдбар — от `lg`; ниже — bottom-nav.

### 8.3. Адаптивный каркас (AppShell)
- **Desktop (≥lg):** левый **Sidebar** (роле-зависимое сгруппированное меню, см. §8.6) + **Topbar**
  (бренд «Distributor» + название компании, глобальный поиск, индикатор соединения, профиль/тема/выход).
  Контент с хлебными крошками.
- **Mobile (<lg):** компактный Topbar + **BottomNav** (4 вкладки + «Ещё»). «Ещё» → `MoreMenuSheet`
  (полное роле-зависимое меню листом снизу). Учитываем `env(safe-area-inset-bottom)` (iPhone).

### 8.4. Нижняя навигация по ролям (4 + «Ещё»)
```
admin:       Обзор · Документы · Дебиторка · Склад · ☰ Ещё
supervisor:  Обзор · Визиты · Точки · Сотрудники · ☰ Ещё
warehouse:   Обзор · Остатки · Товар у ТП · Монитор · ☰ Ещё
```
«Активная» вкладка подсвечивается `primary`. Бейджи-счётчики на вкладках (ошибки sync) —
из дашборд-агрегата.

### 8.5. Таблицы → карточки (паттерн под телефон) и деталь
`DataTable` (TanStack): **≥md** — плотная таблица (фикс-шапка, сортировка, hover, клик→деталь);
**<md** — список **карточек** (`DataTableCards`): заголовок строки, статус-бейдж, 2–3 ключевых поля, вся
карточка кликабельна. Фильтр-бар на mobile — sticky сверху, сворачивается в «Фильтры»-лист.
Деталь/диалоги: `ResponsiveDialog` = `Dialog` на ≥md и **bottom-`Sheet`** на <md. Формы на mobile — одна
колонка, кнопки крупные (тач ≥44px). Основное действие списка на mobile — **FAB**.

### 8.6. Меню (desktop sidebar, роле-зависимое)
```
Обзор          → Дашборд (A2)
Поле           → Визиты (A3) · Фото-лента (A5) · Карта (A6)
Точки          → Список точек (A7) · Маршруты (A10)
Команда        → Сотрудники (A11) · Пользователи (A28, admin)
Документы      → Документы (A13) · Денежные возвраты (A16, admin)
Финансы        → Сводка дебиторки (A17) · Должники (A18) · Лимиты (A20)
Склад и ТП     → Склады и остатки (A21) · Товар у ТП (A22) · Наличные у ТП (A23, admin)
Контроль       → Монитор синхронизации (A24) · Журнал аудита (A25, admin)
Настройки      → Справочники (A26) · Чек-листы (A27) · Системные настройки (A29, admin)
```

### 8.7. Базовые компоненты shadcn/ui
`button` (default/secondary/destructive/outline/ghost + loading), `input`, `label`, `select`, `switch`,
`checkbox`, `dialog`, `sheet`, `alert-dialog`, `dropdown-menu`, `tabs`, `badge`, `table`, `skeleton`,
`tooltip`, `sonner`, `form` (RHF-обёртки), `popover`, `calendar`/date-picker.

---

## 9. Экраны — детально (A1–A29)

> Для каждого: данные (эндпоинт) · действия · состояния · мобильная адаптация. Бизнес-логику см. `admin_BP.md`,
> переходы — `admin_DESIGN.md`. 🟢 живое / 🟡 Wave 3+ (UI+мок).

### Доступ и обзор
- **A1 Вход** 🟢 — `POST /auth/login` (email+пароль, Zod). Ошибки: `INVALID_CREDENTIALS`→«Неверный email или
  пароль» (без сброса email), `USER_DEACTIVATED`→«Аккаунт деактивирован», `COMPANY_SUSPENDED`→«Компания
  приостановлена/закрыта». Центрированная карточка, адаптив до телефона. + `/reset-password` (hash из письма).
- **A2 Дашборд дня** 🟡 — `GET /admin/dashboard?date=`. Сетка виджет-карточек (1 кол. mobile → 2–4 desktop):
  визиты план/факт, % фото, ср.длительность, активные ТП; продажи/возвраты (₸+шт); собрано наличных; sync
  очередь/ошибки (акцент при ошибках); **заказы, ждущие выгрузки ТП**; дебиторка/просрочка/должники + **aging** (recharts-бар);
  наличные у ТП к сдаче; товар у ТП и «к возврату»; расхождения сверки; лидер дня; не прошедшие обучение.
  Каждый виджет → клик в раздел/объект. Состояния: нет данных за день, есть ошибки sync (акцент), оффлайн.

### Визиты и карта (🟡 — поле, Wave 3)
- **A3 Лента визитов** — `GET /admin/visits` (фильтры `date/salesRepId/pointId/visitType/suspicious`).
  Таблица→карточки: время, ТП, точка, длительность, фото, документы, статус; пометки `подозрительный`/`light`.
  Строка→A4. `Excel/PDF` (заглушка). Пусто.
- **A4 Карточка визита** — `GET /admin/visits/:id`: вход/выход, **мини-карта** (entry/exit geo) с GeoWarning,
  длительность, фото-галерея (presigned `url`, рефреш по истечении), ответы чек-листа (с версией),
  связанные документы (→A14). Действие `Отметить/снять подозрительным` (`flag/unflag`, unflag — reason).
  Состояния: гео-предупреждение, фото грузится, облегчённый визит (без фото/ответов — легитимно).
- **A5 Фото-лента** — `GET /admin/photos` (фильтры ТП/точка/дата), галерея-грид, фото→A4. Пусто.
- **A6 Карта точек** — `GET /admin/map/points` (leaflet): точки цветом по статусу (без долга/долг/просрочка/
  заблокирована/ошибка визита) + координаты визитов + трек смены (`/shifts/:id/track`). Фильтры дата/ТП/регион/
  статус, легенда. Пусто/оффлайн.

### Точки и маршруты
- **A7 Список точек** 🟢 — `GET /admin/points` (фильтры `region/supervisorId/salesRepId/status/hasDebt`).
  Таблица→карточки (название, статус жизненного цикла, флаг «продажи заблокированы», ТП/супервайзер, долг).
  `Создать точку`→A9 (admin). Строка→A8. `Excel/PDF` (заглушка). Пусто.
- **A8 Карточка точки** 🟢 — `GET /admin/points/:id`. Реквизиты, координаты (мини-карта), закрепления, срок
  оплаты, статус, флаг блокировки + причина. Вкладки: визиты🟡/фото🟡/документы🟡/дебиторка(→A19).
  > **Зафиксировано (S2):** живой контур карточки (реквизиты + действия жизненного цикла) сделан в S2;
  > вкладки **визиты/фото/документы — ComingSoon-заглушки** (поле, Wave 3). Они «загораются» в **Ф7/Ф8**
  > (S4/S5) вместе с A3–A6/A13–A14. Вкладка «дебиторка» ведёт на A19 (живой, наполняется в S3/Ф6).
  Действия (admin, через `ConfirmDialog`+reason где надо): `activate`/`suspend`/`archive`,
  `block`/`unblock` (reason), `limit` (PATCH, reason), редактировать (→A9). Состояния = `pointStatus` + блокировка.
- **A9 Создание/редактирование точки** 🟢 — `POST /points` (как `new`) / `PATCH /points/:id`. Реквизиты,
  координаты (**MapPicker**), закрепления, регион, срок оплаты, назначенный чекап (чек-лист из A27 + частота).
  Сохранить как `Новая` или `activate`→`Активна` (требует обяз. поля+координаты, иначе `422 POINT_REQUIRED_FIELDS`
  с подсветкой). На mobile — одна колонка, карта-пикер на весь экран.
- **A10 Маршруты** 🟢 — `GET/POST/PATCH /admin/routes`, `:id/copy`. Выбор ТП+дата, набор точек в порядке
  (**@dnd-kit reorder**, тач-перетаскивание). Копировать с прошлого дня. На mobile — reorderable список
  карточек (drag long-press + стрелки ↑↓ как fallback). Маршрут не построен → ТП видит доступные точки.

### Сотрудники и пользователи
- **A11 Список сотрудников** 🟡(статистика) — `GET /admin/employees`. ТП + закрепления, активность,
  ключевая статистика, статус обучения; фильтры. Строка→A12. Деактивированные приглушены. Пусто.
- **A12 Карточка сотрудника** 🟡 — `GET /admin/employees/:id` (+`/shifts`, `/training/progress`,
  `/van-inventory/:repId`, `/cash/:repId`). Закрепления, визиты по дням, документы, статистика
  (визиты, %фото, длительность, продажи, собранные деньги, просрочка), обучение по блокам, текущий товар/наличные.
- **A28 Пользователи и роли** 🟢 (admin) — `GET/POST/PATCH /admin/users`, `reset-password`,
  `deactivate`(reason)/`activate`, `PUT assignments`. Создание ТП (phone+ФИО+ИИН+закрепления, без пароля) /
  веб-роли (email, инвайт-письмо). `DUPLICATE_PHONE`/`DUPLICATE_EMAIL`→подсветка поля. Деактивация —
  `ConfirmDialog`+reason. `AssignmentsDialog` (replace-set по роли: supervisor→ТП / warehouse→склады).

### Документы и заказы
- **A13 Список документов** 🟡 — `GET /admin/documents?docType=…` (вкладки: продажи/заказы/выгрузки/возвраты/
  оплаты/выдачи наличных/денежные возвраты). Фильтры `salesRepId/pointId/dateFrom-To/status`. Таблица→карточки; двойной статус (sync технический + бизнес). Строка→A14. `Excel/PDF` (заглушка).
- **A14 Карточка документа** 🟡 — `GET /admin/documents/:id`: позиции/суммы, способ оплаты, подпись/«без подписи»
  (presigned), фото, история статусов. Действия по типу: заказ→`Отклонить` (→A15), плашка «ждёт выгрузки ТП»;
  всем→`Скорректировать` (reason), `Повторить отправку` (`resend`).
- **A15 Диалог отклонения заказа** 🟢 — `POST /admin/orders/:id/reject` (`ResponsiveDialog`): reason
  обязателен, показываются позиции и итог. Отгрузка складом и назначение ТП сняты (решение владельца
  2026-08-08, `handoffs/ADMIN-WEB-brief-01`). Защита: `409 ORDER_ALREADY_SHIPPED`/`422 ORDER_NOT_NEW`.
- **A16 Денежные возвраты** 🟡 (admin) — `GET /admin/cash-refund-requests`, `:id/take|fulfill|reject`.
  Очередь (сумма/точка/основание/статус). `take`→in_progress, `fulfill`(method+reason)→done, `reject`(reason).

### Дебиторка, лимиты, блокировки
- **A17 Сводка дебиторки** 🟡(Wave 4) — `GET /admin/receivables/summary`. Сумма, просрочка, должники,
  к взысканию + aging-график (recharts). Блок→A18. Заглушка до Wave 4.
- **A18 Список должников** 🟡(Wave 4) — `GET /admin/receivables/debtors` (сорт сумма/просрочка, aging-колонки).
  Строка→A19. `Excel/PDF`. Заглушка до Wave 4.
- **A19 Дебиторка точки** 🟢 — `GET /admin/receivables/points/:pointId` (сверка `sale+delivered_order−return−
  payment=долг`: expected/actual/mismatch). `POST …/adjust` (`amountMinor` знаковая + reason → `correction`+аудит;
  автоблок при `>лимита`; `RECEIVABLE_BELOW_ZERO` если <0). `AdjustDialog`+reason.
- **A20 Лимиты и блокировки** 🟡(Wave 4) — `GET /admin/limits` (по точке: лимит/остаток/правило). Действия —
  через A8 (`block`/`unblock`/`limit` уже живые). Список/правила — заглушка до Wave 4.

### Товар, склады, наличные
- **A21 Склады и остатки** 🟢 — `GET /admin/warehouses` (+`?archived`), `:id`, `:id/stock` (сверка
  `receipt−issue_to_rep−shipment=stock`), `:id/movements`. `POST /warehouses`, `PATCH` (правка/архив),
  `:id/issue` (СЦЕПКА: склад− + ТП load+), `:id/receipt`, `:id/correct` (reason, опасное).
  `:id/correct-transfer` (сцепка склад↔ТП, D54). Очереди заказов к отгрузке НЕТ. `issue-requests` 🟡.
  Состояния: низкие остатки, расхождение сверки (акцент), склад в архиве. Диалоги выдачи/приёмки/
  корректировки (Qty-инпуты). **Архивный склад (D64):** проводки (`issue`/`receipt`/`correct-transfer`)
  скрыты — бэкенд отвечает `404 WAREHOUSE_NOT_FOUND`; корректировка остатка остаётся доступной.
- **A22 Товар у ТП** 🟢 — `GET /admin/van-inventory`, `:repId` (сверка `load−sale−delivery+return−handover=
  on_hand`). `:repId/load`, `:repId/handover`, `:repId/correct` (reason). Расхождение сверки — акцент.
  **Сцепка со складом (D64):** у `load`/`handover` в теле обязателен `warehouseId` (селектор склада
  в диалоге, кнопка неактивна без выбора); проводка двусторонняя, после неё инвалидируется и склад.
- **A23 Наличные у ТП** 🟢 (admin) — `GET /admin/cash`, `:repId` (сверка `payment_in−refund_out−deposit=cash`).
  `:repId/deposit` (инкассация), `:repId/correct` (reason). К сдаче/расхождение — акцент.

### Контроль
- **A24 Монитор синхронизации** 🟡 — `GET /admin/sync/monitor`, `/sync/errors`, `:id/close` (reason).
  Очередь Mobile, последняя синхронизация, ошибки (не исчезают без обработки), `resend` проблемного объекта.
- **A25 Журнал аудита** 🟡 — `GET /admin/audit` (фильтры `actorId/entityType/entityId/dateFrom-To/action`).
  Лента: актор, действие (`receivable.correct`, `point.unblock`…), before/after, reason, время. Строка→объект.

### Справочники, чек-листы, настройки
- **A26 Справочники** 🟢 — `products` CRUD (цена/кратность/архив), `counterparties` CRUD. Tabs «Товары/
  Контрагенты», список+форма. Валидация, архив (soft-delete).
- **A27 Конструктор чекапа** 🟢 — `GET/POST /admin/checklists`, `:id` (карточка+версии), `:id/version`
  (новое содержимое = новая версия), `PATCH :id` (заголовок/назначение/частота/архив). **Редактор**:
  вертикальный стек карточек-вопросов (`yes_no/single_choice/number/comment`, для select — `options[]`),
  обязательность, типы фото, назначение (`all/group/point/visitType`+refId), частота (каждый визит/раз в N).
  **@dnd-kit reorder** вопросов (тач). Использованный чек-лист → правка создаёт новую версию (показываем версии).
- **A29 Системные настройки** 🟢 (admin) — `GET/PATCH /admin/settings`. Политика (`training_*`, **readOnly**,
  меняется в Superadmin) + операционный стандарт (срок оплаты, aging-диапазоны, интервал гео,
  `autoblockThresholds.debtMinor` (₸↔minor)/`overdueDays`, `kaspiEnabled`). Рядом — **SourceBadge**
  `стандарт`/`переопределено`. `PATCH` политики → `403 SCOPE_FORBIDDEN`.
- **Обучение (read)** 🟡 — `GET /admin/training/progress`, `/training/config` (read-only) — внутри A12/A29.

---

## 10. Сквозные паттерны

### 10.1. Ошибки (`lib/errors.ts` + `error-messages.ts`)
axios→`ApiError{status,code,errors,message}`. `errors` (`поле→ключ`) → `setError` RHF. Доменный `code`→ru-текст:
`INVALID_CREDENTIALS, USER_DEACTIVATED, COMPANY_SUSPENDED, DUPLICATE_PHONE, DUPLICATE_EMAIL, POINT_BLOCKED,
POINT_NOT_ACTIVE, POINT_REQUIRED_FIELDS, REASON_REQUIRED, RECEIVABLE_BELOW_ZERO, OVER_CREDIT_LIMIT,
INSUFFICIENT_WAREHOUSE_STOCK, INSUFFICIENT_VAN_STOCK, INSUFFICIENT_CASH, ORDER_ALREADY_SHIPPED, ORDER_NOT_NEW,
SCOPE_FORBIDDEN, *_NOT_FOUND`, сеть/`500`→общий «Что-то пошло не так». Не-полевые → тост; 401 — interceptor.

### 10.2. Подтверждения (`ConfirmDialog`) — опасные действия
Заголовок, описание последствий, **опц. поле reason** (обязательно где бэк требует), `Отмена`/`Подтвердить`
(destructive). Используют: снятие блокировки, изменение лимита, корректировки (долг/склад/ван/касса),
денежный возврат, деактивация, отклонение заказа, закрытие sync-ошибки, снятие пометки «подозрительный».

### 10.3. Деньги/количества (`lib/money.ts`, `lib/qty.ts`)
Целочисленная строковая арифметика (без float): `formatMinor('50000000')→"500 000 ₸"`,
`parseTenge('500000')→"50000000"`. Количества — `qtyMinor` с кратностью товара. Разделитель — пробел, локаль ru.

### 10.4. Бейджи статусов (`status/statusMaps.ts`) — цвет + текст + иконка
Все enum из §6.1 → `{ru, цвет-токен, иконка}`. Цвета: success(active/synced/done/shipped), warning(suspended/
sending/in_progress/overdue), destructive(rejected/error/blocked), info(new/requested), muted(archived/inactive).
Каждый бейдж — **цвет И текст** (доступность). Карта точки на A6 — отдельная ось по дебиторке.

### 10.5. Даты (`lib/date.ts`)
`format(parseISO(iso),'dd.MM.yyyy',{locale:ru})`; со временем — `dd.MM.yyyy HH:mm`.

### 10.6. Загрузка/пусто/ошибка/оффлайн
TanStack Query: `isPending`→Skeleton, `isError`→`ErrorState`(Повторить), пусто→`EmptyState`(подсказка).
`OfflineBanner` при потере API + дата последнего обновления. 🟡-разделы без живого эндпоинта → `ComingSoon`.

### 10.7. Выгрузки Excel/PDF (заглушка, Wave 3+)
`POST /admin/exports`→`202{id,status}`; поллинг `GET /admin/exports/:id`→`ready{downloadUrl}`. Пока нет —
кнопки `disabled` + тултип «скоро». Каркас `exports.api.ts` + хук готовим заранее.

### 10.8. Файлы (фото/подписи, common §6)
Чтение — presigned GET (`url` в ответах с TTL); по истечении — `GET /admin/files/:id/url`. Загрузка (если
понадобится) — двухфазная presign→PUT→confirm. Лимиты: фото ≤10МБ, подпись ≤1МБ.

---

## 11. Тестирование (Vitest + RTL + MSW)
- **MSW-handlers** мокируют живые эндпоинты + ключевые ошибки (`401`→refresh, `422 DUPLICATE_PHONE`,
  `REASON_REQUIRED`, `POINT_REQUIRED_FIELDS`, `INSUFFICIENT_*`, `ORDER_ALREADY_SHIPPED`).
- **Unit:** `money.ts`/`qty.ts` (edge-cases), `errors.ts` (маппинг 422→поля), `statusMaps`, `scope.ts`, `theme.ts`.
- **Компонентные:** A1 (ошибка/успех→редирект), A7/A9 (создание точки, activate→`POINT_REQUIRED_FIELDS`),
  A8 (block/unblock с reason), A19 (adjust+reason, `RECEIVABLE_BELOW_ZERO`), A21 (issue→сцепка/нехватка склада),
  A28 (DUPLICATE_PHONE, assignments), A27 (новая версия чек-листа, dnd-reorder), A29 (source-бейджи, ₸↔minor,
  policy readOnly). **Адаптив:** таблица↔карточки на брейкпоинте, bottom-nav по роли, ResponsiveDialog↔Sheet.
- **Auth-interceptor:** «401→refresh→повтор» и «refresh упал→logout».
Цель — критичные пути (auth, мутации, деньги, скоуп, адаптив), не 100%.

---

## 12. Фазовый план

> Каждая фаза — рабочее проверяемое состояние. 🟢 фазы интегрируются против `:3100`, 🟡 — UI+MSW до Wave 3/4.

- [ ] **Ф0 — Каркас + дизайн-система (1–1.5 дн).** Vite+React+TS, Tailwind, shadcn init, ESLint/Prettier, alias,
  dev-proxy, `.env`. **Токены + 4 темы + dark + переключатель.** Адаптивный `AppShell` (Sidebar/Topbar +
  **BottomNav** + MoreMenuSheet), пустые lazy-роуты 29 экранов. **Веха:** оболочка поднимается, темы и bottom-nav
  переключаются, меню роле-зависимое (заглушки).
- [ ] **Ф1 — API-слой + auth (1–1.5 дн).** `http.ts` (interceptors+refresh), `types.ts`/enums, `auth.api.ts`,
  zustand, guard, scope-хелперы, **A1** + reset-password, гидрация `me`, компания в шапке. **Веха:** реальный вход,
  защищённые роуты, роль управляет меню.
- [ ] **Ф2 — Каркас списков/деталей (1 дн).** `DataTable`+card-fallback, `FilterBar`, `Pagination`,
  `ResponsiveDialog`, `ConfirmDialog`(reason), `statusMaps`/бейджи, `money`/`date`, feedback-состояния. **Веха:**
  переиспользуемый табличный слой на телефоне и десктопе.
- [ ] **Ф3 — Справочники + Пользователи 🟢 (1.5 дн).** **A26** (products/counterparties), **A28** (users CRUD,
  reset-pwd, deactivate/activate, assignments). **Веха:** полный цикл справочников и аккаунтов против стенда.
- [ ] **Ф4 — Точки + Маршруты 🟢 (2 дн).** **A7/A8/A9** (CRUD, жизненный цикл, block/unblock/limit, MapPicker),
  **A10** (@dnd-kit маршрут, copy). **Веха:** управление точками и маршрутами, drag на телефоне.
- [ ] **Ф5 — Склад/Товар/Наличные 🟢 (2 дн).** **A21** (склады, stock-сверка, issue/receipt/correct), **A22** (van-inventory сверка, load/handover/correct), **A23** (cash, deposit/correct). **Веха:**
  учётные сверки и движения с корректировками (reason+аудит).
- [ ] **Ф6 — Дебиторка точки + Настройки + Чек-листы 🟢 (2 дн).** **A19** (recon+adjust+автоблок), **A29**
  (settings, source-бейджи, policy readOnly, ₸↔minor), **A27** (конструктор+версии, dnd-reorder). **Веха:**
  дебиторка/конфиг/чекап против стенда.
- [ ] **Ф7 — Поле (UI+MSW) 🟡 (2.5 дн).** **A2** дашборд (виджеты+aging-график), **A3/A4/A5/A6** визиты/фото/карта
  (leaflet), **A11/A12** сотрудники+обучение. **+ наполнить вкладки визиты/фото/документы в карточке точки A8**
  (оставлены ComingSoon-заглушками в S2 — см. §9 A8). **Веха:** экраны поля готовы на моках, «загорятся» в Wave 3.
- [ ] **Ф8 — Документы/заказы/возвраты + Контроль (UI+MSW) 🟡 (2 дн).** **A13/A14/A15** документы и обработка
  заказа, **A16** денежные возвраты, **A24** монитор sync, **A25** аудит. + **A17/A18/A20** дебиторка-сводка/
  должники/лимиты (заглушки Wave 4). **Веха:** полный навигационный контур, заглушки помечены.
- [ ] **Ф9 — Полировка + QA (1.5 дн).** Сквозные тосты/ошибки/скелетоны, адаптив-прогон (360 / 768 / 1024 / 1440),
  доступность бейджей, safe-area, выгрузки-заглушки, тесты §11, README запуска. **Веха:** релиз-кандидат MVP.

**Итог:** ≈17–18 дней на одного разработчика до полнофункционального MVP (живой контур реальный, поле — на моках
до Wave 3/4). Реальная интеграция расставлена раньше (Ф3–Ф6), поле — позже (Ф7–Ф8), чтобы максимум работать с
живыми данными как можно раньше.

---

## 13. Риски и открытые вопросы

| # | Вопрос | Решение в плане |
| --- | --- | --- |
| 1 | ~~Роль «руководитель»~~ — **решено: убрана.** Логинятся только admin/supervisor/warehouse; sales_rep (ТП) — Mobile-only | Сводную аналитику/дебиторку/отчёты покрывает `admin`. Отдельной read-only роли не делаем |
| 2 | Поле названия компании в `/auth/me` | `/auth/login` отдаёт `user.company{id,name,status}` — берём оттуда; проверить, что `/auth/me` отдаёт то же при гидрации |
| 3 | Полевые данные (визиты/документы/дашборд/sync/аудит) — Wave 3 | UI против контракта + MSW-моки + аккуратные пустые/«скоро»; включаем по готовности эндпоинта |
| 4 | Дебиторка-сводка/aging/limits — Wave 4 | A17/A18/A20 — заглушки; A19 (recon+adjust) уже живой; aging-график на дашборде по `dashboard.aging` |
| 5 | Выгрузки Excel/PDF — нет живого `exports/*` | Кнопки `disabled`+тултип «скоро»; `exports.api.ts` готов заранее |
| 6 | Серверные поиск/сортировка/общий счётчик (нет `total`) | Пагинация «Назад/Вперёд» по `hasNextPage`; поиск/сортировка — query где поддержано, иначе клиентский фильтр загруженной страницы (помечаем ограничение) |
| 7 | Карта: тайл-провайдер | OSM/Leaflet для MVP; KZ-провайдер (2GIS/Yandex) — при наличии ключа |
| 8 | Токены в `localStorage` (XSS) | Приемлемо для внутреннего инструмента; путь усиления — httpOnly-cookie+CSRF (нужна поддержка бэка) |
| 9 | Тёмная тема × 4 палитры | Бренд-токены меняются по `[data-theme]`, статусные — общие; `.dark` осветляет primary/accent при необходимости |

---

## 14. Приложение — маппинг «эндпоинт ↔ экран ↔ действие»

> Все пути относительно `/api/v1/admin`. 🟢 живое / 🟡 Wave 3 / 🔵 Wave 4 / ⚪ Wave 3+ (exports). Тела/ответы — `endpoints_admin.md`.

| Экран | Действие | Метод/путь | Статус |
| --- | --- | --- | --- |
| A1 | Вход | POST `/auth/login` | 🟢 |
| — | Refresh / Logout / Me / Профиль | POST `/auth/refresh`·`/auth/logout` · GET·PATCH `/auth/me` | 🟢 |
| A1 | Забыл/сброс пароля | POST `/auth/forgot-password`·`/auth/reset-password` | 🟢 |
| A2 | Дашборд дня | GET `/dashboard?date=` | 🟡 |
| A3 | Лента визитов | GET `/visits` | 🟡 |
| A4 | Карточка визита | GET `/visits/:id` · POST `/visits/:id/flag-suspicious`·`/unflag-suspicious` | 🟡 |
| A5 | Фото-лента | GET `/photos` | 🟡 |
| A6 | Карта / трек | GET `/map/points` · GET `/shifts`·`/shifts/:id`·`/shifts/:id/track` | 🟡 |
| A7 | Список точек | GET `/points` | 🟢 |
| A8 | Карточка точки + действия | GET `/points/:id` · POST `…/activate`·`/suspend`·`/archive`·`/block`·`/unblock` · PATCH `…/limit` | 🟢 |
| A9 | Создать/редактировать | POST `/points` · PATCH `/points/:id` | 🟢 |
| A10 | Маршруты | GET·POST `/routes` · PATCH `/routes/:id` · POST `/routes/:id/copy` | 🟢 |
| A11 | Список сотрудников | GET `/employees` | 🟡 |
| A12 | Карточка сотрудника | GET `/employees/:id` (+`/shifts`, `/training/progress`, `/van-inventory/:repId`, `/cash/:repId`) | 🟡/🟢 |
| A28 | Пользователи | GET·POST `/users` · PATCH `/users/:id` · POST `…/reset-password`·`/deactivate`·`/activate` · PUT `…/assignments` | 🟢 |
| A13 | Документы | GET `/documents?docType=…` | 🟡 |
| A14 | Карточка документа | GET `/documents/:id` · POST `…/correct`·`/resend` | 🟡 |
| A15 | Отклонение заказа | POST `/orders/:id/reject` | 🟢 |
| A16 | Денежные возвраты | GET `/cash-refund-requests` · POST `…/take`·`/fulfill`·`/reject` | 🟡 |
| A17 | Сводка дебиторки | GET `/receivables/summary` | 🔵 |
| A18 | Должники | GET `/receivables/debtors` | 🔵 |
| A19 | Дебиторка точки | GET `/receivables/points/:pointId` · POST `…/adjust` | 🟢 |
| A20 | Лимиты | GET `/limits` (действия — через A8: block/unblock/limit) | 🔵/🟢 |
| A21 | Склады/остатки | GET `/warehouses`·`/:id`·`/:id/stock`·`/:id/movements` · POST `/warehouses`·`/:id/issue`·`/:id/receipt`·`/:id/correct` · PATCH `/:id` · GET `/:id/issue-requests`🟡 | 🟢 |
| A22 | Товар у ТП | GET `/van-inventory`·`/:repId` · POST `…/load`·`/handover`·`/correct` | 🟢 |
| A23 | Наличные у ТП | GET `/cash`·`/:repId` · POST `…/deposit`·`/correct` | 🟢 |
| A24 | Монитор sync | GET `/sync/monitor`·`/sync/errors` · POST `/sync/errors/:id/close` | 🟡 |
| A25 | Аудит | GET `/audit` | 🟡 |
| A26 | Справочники | GET·POST `/products`·`/counterparties` · GET·PATCH `/products/:id`·`/counterparties/:id` | 🟢 |
| A27 | Чек-листы | GET·POST `/checklists` · GET·PATCH `/checklists/:id` · POST `/checklists/:id/version` | 🟢 |
| A29 | Настройки | GET·PATCH `/settings` | 🟢 |
| — | Обучение (read) | GET `/training/progress`·`/training/config` | 🟡 |
| — | Выгрузки | POST `/exports` · GET `/exports/:id`·`/exports/:id/download` | ⚪ |

---

### Готовность к старту
План самодостаточен для старта **Ф0**. Перед кодом подтвердить: адрес QA-бэкенда (`VITE_API_BASE_URL`,
дефолт `http://localhost:3100`), роль «руководитель» (риск №1), дефолтную тему (**emerald** — зафиксировано).
Дальше — по фазам §12: сначала живой контур (Ф3–Ф6), затем поле на моках (Ф7–Ф8).
