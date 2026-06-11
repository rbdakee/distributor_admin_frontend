# Admin Web (Distributor) — фронтенд офисного кабинета дистрибьютора

Production-ready SPA на **Vite + React 18 + TypeScript (strict)**, покрывающая экраны **A1–A29**
и живой контур `/api/v1/admin/*`. **Mobile-first**, полный паритет всех экранов на телефоне (360px → 1440+).
Бренд продукта — **«Distributor»**; имя компании приходит с бэкенда (`user.company.name`). Локаль `ru`, валюта `₸`.

> Это результат **сессии S1 «Фундамент»** (см. [CLAUDE_SESSIONS.md](CLAUDE_SESSIONS.md), [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)).
> Каркас, дизайн-система, API-слой, auth, общие компоненты, меню и роуты-заглушки готовы.
> Фич-сессии **S2–S5** наполняют экраны, не трогая общий фундамент (см. «Точки расширения» ниже).

---

## Как запустить

```bash
npm install                # один раз (зависимости всего проекта уже зафиксированы)
cp .env.example .env       # при необходимости поправить VITE_API_BASE_URL
npm run dev                # http://localhost:5173 (dev-proxy /api → :3100)
```

QA-стенд бэкенда: `http://localhost:3100`. Логин админа: `POST /api/v1/admin/auth/login`
`{"email":"admin@company.kz","password":"secret"}`. Swagger: `/docs/admin`.

### Скрипты

| Скрипт | Что делает |
| --- | --- |
| `npm run dev` | dev-сервер Vite (HMR), порт 5173 |
| `npm run build` | `tsc -b && vite build` — продакшн-сборка в `dist/` |
| `npm run preview` | предпросмотр собранного `dist/` |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run lint` | ESLint по `.ts/.tsx` |
| `npm run format` | Prettier |
| `npm run test` / `test:watch` | Vitest (опционально; QA — на пользователе) |

### Окружение

`.env.example` → `VITE_API_BASE_URL=http://localhost:3100`.
В dev `vite.config.ts` проксирует `/api` на этот адрес (без CORS). axios `baseURL = '/api/v1/admin'`,
заголовок `x-custom-lang: ru`, авто-refresh по `401` с очередью.

---

## Стек

Vite 5 · React 18 · TS strict · Tailwind 3 + **shadcn/ui** (new-york, base slate) · Radix ·
TanStack **Query v5** + **Table v8** · React Router v6 (data router) · **RHF + Zod** ·
**zustand**(+persist) · axios · date-fns(ru) · lucide-react · **sonner** · **@dnd-kit** ·
**react-leaflet + leaflet** · **recharts** · **MSW**. Алиас `@` → `src`.

> Эталон паттернов — соседний `../superadmin_front` (та же база). Повторяем его конвенции.

---

## Дизайн-система и адаптив

- **Цвета — только HSL-токены** `hsl(var(--…))` / tailwind-классы (`bg-primary`, `text-muted-foreground`,
  `bg-success/15` …). **Без хардкода hex** (единственное исключение — SVG-маркеры Leaflet, см. `components/map/`).
- **4 темы** (`emerald` дефолт, `indigo`, `slate`, `blue`) + тёмная — переключаются атрибутом `data-theme`
  на `<html>` и классом `dark`. Управление — `@/lib/theme` (`ThemeProvider`, `useTheme`), переключатель — в меню профиля (Topbar).
- **Брейкпоинты:** `sm 640 · md 768 · lg 1024 · xl 1280`. Таблицы — от `md` (ниже — карточки); сайдбар — от `lg` (ниже — bottom-nav).
- **Mobile-first паритет:** таблица→карточки (`DataTable`), `Dialog`→bottom-`Sheet` (`ResponsiveDialog`),
  `Fab` для основного действия, тач ≥44px, `env(safe-area-inset-bottom)`, нижняя навигация.

---

## Структура `src/`

```
api/            http.ts (interceptors+refresh), endpoints.ts, types.ts (enum+DTO), <domain>.api.ts (каркасы)
app/            router.tsx (реестр feature-routes), providers.tsx, query-client.ts, guards.tsx
features/       по разделам — каждый владеет своим routes.tsx (см. ниже)
  auth/         store.ts, useLogin/useMe/useLogout, LoginPage (A1), ResetPasswordPage, user-display
components/
  ui/           shadcn-примитивы (button, input, dialog, sheet, select, form, calendar, …)
  layout/       AppShell, Sidebar, BottomNav, MoreMenuSheet, Topbar, Breadcrumbs
  data-table/   DataTable (+card-fallback), DataTableCards, FilterBar, Pagination
  feedback/     EmptyState, ErrorState, TableSkeleton, OfflineBanner, ComingSoon, ConfirmDialog, NotFound
  adaptive/     ResponsiveDialog (Dialog↔bottom-Sheet), Fab
  form/         ReasonField, MoneyInput (₸↔minor), QtyInput, DatePicker, MapPicker
  status/       statusMaps.ts (все enum→{label,tone,icon}) + *Badge
  map/          PointsMap, MiniMap, TrackMap, GeoWarning, leaflet-setup
lib/            cn, money (₸↔minor BigInt), qty, date (ru), errors, error-messages, theme, scope, nav
hooks/          useMediaQuery, useDebouncedValue, useScopedNav
test/           setup.ts, msw/{server, handlers/*}
```

---

## Сквозные соглашения (используйте, не переизобретайте)

- **Деньги/количества** — строка **minor units** (тиыны). Формат: `formatMinorToTenge` / `parseTengeToMinor` (`lib/money`),
  кол-ва — `lib/qty`. В формах — `MoneyInput` / `QtyInput`.
- **Ошибки** — `lib/errors`: `parseApiError` → `ApiError{status,code,errors,message}`; `applyFieldErrors(setError)`
  мапит `errors{поле→ключ}` на RHF; `toastApiError` для не-полевых. Доменный `code`→ru-текст в `lib/error-messages`.
- **Опасные действия** — `ConfirmDialog` (опц. обязательное поле `reason`).
- **Списки** — контракт `{data, hasNextPage}` без `total` → `Pagination` (Назад/Вперёд), `limit` дефолт 50.
- **Статусы** — `components/status` (цвет **И** текст **И** иконка, доступность).
- **Состояния** — `TableSkeleton` (loading), `EmptyState`, `ErrorState`, `OfflineBanner`; 🟡-разделы без живого API → `ComingSoon`.
- **Видимость по роли** — `lib/scope` (`canSee`/`canDo`) + `lib/nav` + `useScopedNav`. Бэкенд — последняя инстанция (403/404).

### Статус бэкенда (что интегрируем реально vs на моках)
🟢 **живое сейчас** (реальная интеграция против `:3100`): auth, точки A7–A9, каталог A26, склады A21,
товар у ТП A22, наличные A23, дебиторка точки A19, чек-листы A27, пользователи A28, настройки A29.
🟡 **Wave 3 / 🔵 Wave 4** (UI против контракта + MSW-моки + `ComingSoon`): поле A2–A6/A11/A12,
документы/заказы/возвраты A13–A16, контроль A24/A25, дебиторка-сводка A17/A18/A20, выгрузки.

---

## Точки расширения — что отдано фич-сессиям S2–S5

Координация (важно: `admin_front` собран как **один** проект): фич-сессии работают **только в своих** файлах.
**НЕ трогать** (только читать/переиспользовать): `package.json`, конфиги, `src/index.css`, `tailwind.config.ts`,
`app/router.tsx`, `lib/nav.ts` (меню Sidebar/BottomNav), все общие компоненты (`components/ui|layout|data-table|feedback|adaptive|form|status|map`),
ядро `api/{http,endpoints,types}.ts`, `lib/*`, `features/auth/*`.

Каждая фич-сессия владеет своими файлами:

| Точка расширения | Файлы | Что делать |
| --- | --- | --- |
| **Роуты раздела** | `features/<dir>/routes.tsx` (экспорт `<name>Routes: RouteObject[]`) | Заменить заглушки `ComingSoon` на реальные страницы (желательно `React.lazy` — это же уберёт предупреждение о размере бандла). `app/router.tsx` уже собирает их через реестр — править его НЕ нужно. |
| **API раздела** | `api/<domain>.api.ts` (экспорт `<domain>Api`) | Дополнить тонкие методы-каркасы реальными DTO/типами (из `openapi-admin.json`), используя константы `api/endpoints.ts`. |
| **MSW-хендлеры** | `test/msw/handlers/<domain>.ts` (+ зарегистрировать в `handlers/index.ts`) | Для 🟡-экранов — моки по контракту `endpoints_admin.md`. |

Разделы и их роуты-заглушки (готовы, навигация работает):

| `features/` dir | Экраны (роуты) |
| --- | --- |
| `dashboard` | A2 `/dashboard` |
| `visits` | A3 `/visits`, A4 `/visits/:id`, A5 `/photos`, A6 `/map` |
| `points` | A7 `/points`, A9 `/points/new`, A8 `/points/:id`, A9 `/points/:id/edit`, A10 `/routes` |
| `employees` | A11 `/employees`, A12 `/employees/:id` |
| `users` | A28 `/users` |
| `documents` | A13 `/documents`, A14 `/documents/:id`, A16 `/cash-refund-requests` |
| `receivables` | A17 `/receivables`, A18 `/receivables/debtors`, A19 `/receivables/points/:id`, A20 `/limits` |
| `warehouses` | A21 `/warehouses`, `/warehouses/:id` |
| `inventory` | A22 `/van-inventory`, `/van-inventory/:repId` |
| `cash` | A23 `/cash`, `/cash/:repId` |
| `control` | A24 `/sync`, A25 `/audit` |
| `settings` | A26 `/catalog`, A27 `/checklists`, `/checklists/:id`, A29 `/settings` |

`/login` (A1) и `/reset-password` — публичные; остальное под `RequireAuth` + `AppShell`.

### Если в общем чего-то не хватает
Аккуратно допишите в общий компонент/lib и **отметьте в отчёте сессии**, чтобы другие сессии знали.
Не дублируйте: переиспользуйте `DataTable` / `ResponsiveDialog` / `ConfirmDialog` / статус-бейджи / `money` / `scope`.

---

## Definition of Done (любой сессии)

`npm run typecheck` + `npm run build` + `npm run lint` — **зелёные**; экраны рендерятся и роутятся;
нет хардкода hex-цветов (только токены); адаптив учтён (`<md` карточки/sheet, bottom-nav). **QA — на пользователе.**
