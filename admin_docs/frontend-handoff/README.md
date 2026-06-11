# Бэкенд для фронтов — статус и контракт (срез на 2026-06-11, после приёмки Wave 2)

> Кому: фронтенд-команды (mobile / admin web / superadmin web).
> Что это: что **реально готово на бэкенде сейчас** по каждой поверхности + где брать контракт.

## Где контракт (источник правды)

| Что | Где | Для чего |
| --- | --- | --- |
| **Полный задуманный контракт** (все эндпоинты, тела, ошибки, привязка к экранам) | `backend_docs/endpoints/endpoints_*.md` (`_mobile` / `_admin` / `_superadmin` / `_common`) | Проектирование UI под весь план, включая то, что ещё не построено |
| **Живой Swagger UI** (что реально вызывается сейчас) | `http://<host>:3100/docs/{mobile\|admin\|superadmin}` | Ручная проверка, актуальные схемы |
| **OpenAPI JSON** (импорт в Postman / codegen) | этот пакет: `openapi-{mobile,admin,superadmin}.json` | Генерация клиентов, типов, Postman-коллекций |
| Экраны / навигация | `backend_docs/DESIGN.md` (`M*` мобилка, `A*` админка, `S*` суперадмин) | Привязка эндпоинт ↔ экран |

Базовый префикс: `/api/v1/{surface}/...`. Общие соглашения (auth-токены, формат ошибок, **деньги — строкой в тиынах**, enum, файлы) — `endpoints_common.md`.

---

## 1. Admin Web (роли: admin / supervisor / warehouse) — `/docs/admin`

**Статус: готов к интеграции сейчас — 60 эндпоинтов живые.** Это самая полная поверхность.

| Группа | Эндпоинты | Экраны |
| --- | --- | --- |
| Auth / сессия | login, logout, refresh, me (GET/PATCH), forgot/reset-password | A1 |
| Точки (trade-points) | CRUD + activate/archive/suspend + **block/unblock/limit** (опасные, reason) | A4–A8 |
| Каталог | products CRUD, counterparties CRUD | A2–A3 |
| Склады | CRUD + **receipt / issue / correct / stock / movements** (учётные движения) | A21 |
| Ван-инвентарь ТП | list, reconcile, load, handover, correct | — |
| Касса | list, reconcile, deposit, correct | — |
| Дебиторка | recon по точке, **adjust** (корректировка + автоблок) | A17–A20 |
| Чек-листы | CRUD + версии | A9 |
| Пользователи | CRUD + activate/deactivate + reset-password + **assignments** (PUT) | A28 |
| Настройки | get / update | A-settings |

**Что НЕ здесь (Wave 3+):** выгрузки/отчёты, aging-чтение дебиторки (диапазоны/просрочка → Wave 4), запросы выдачи со склада (`issue-requests`), исполнение заказов/доставка. Эндпоинты `issue/receipt/correct` есть; тип `shipment` (отгрузка заказа) заведён, но провязка — Wave 3.

## 2. Superadmin Web (платформенный кабинет) — `/docs/superadmin`

**Статус: готов к интеграции сейчас — 17 эндпоинтов живые.**

| Группа | Эндпоинты | Экраны |
| --- | --- | --- |
| Auth / сессия | login, logout, refresh, me | S1 |
| Компании | CRUD (create/list/get/update) + **status** (suspend/activate) | S2–S4 |
| Админы компании | list, create, activate, deactivate, reset-password | S5 |
| Конфиг компании | get, **config/policy** (PUT), **config/standard** (PUT) | S6 |

Суперадмин — отдельный realm, **без доступа к рабочим данным компаний** (только платформенный контур).

## 3. Mobile App (ТП, роль sales_rep) — `/docs/mobile`

**Статус: живые только auth/сессия — 7 эндпоинтов. Полевой контур ещё НЕ построен (Wave 3).**

| Что | Статус |
| --- | --- |
| `auth/`: check-phone, first-login, login, logout, me (GET/PATCH), refresh | ✅ **живое сейчас** (M2, M3, M3a) |
| `sync/pull` (снапшот/дельта рабочих данных) | 📋 документ есть, **не построено — Wave 3** |
| `sync/batch` (единая точка записи; 16 типов документов: visit/sale/order/delivery/return/payment/cash/van…) | 📋 **Wave 3** |
| `files/presign` · `files/confirm` · `files/:id/url` (фото/подписи, MinIO) | 📋 **Wave 3** |
| `sync/geo` (геотрекинг) | 📋 **Wave 3** |
| Точечные read (`points`, `catalog`, `inventory`, `cash`, `receivables`, `day-summary`…) | 📋 **Wave 3** |
| Обучение (`training/*`) | 📋 **Wave 3** |

> **Важно для мобильной команды:** весь полевой API задокументирован в `endpoints_mobile.md` целиком (offline-first архитектура: вся запись через один идемпотентный `sync/batch`, чтение через `sync/pull`). По доке можно проектировать экраны и каркас приложения + сделать рабочий вход (auth уже живой), но **полевые вызовы вернут 404, пока не закрыта Wave 3.** Если мобилке нужен живой API раньше — это вопрос приоритезации Wave 3.

---

## Как поднять стенд для проверки

QA-stable (одобренный main, стабильный): `http://localhost:3100` — `npm run qa:up` (если не поднят).
Логин админа: `POST /api/v1/admin/auth/login` `{"email":"admin@company.kz","password":"secret"}`.
3 Swagger: `/docs/admin`, `/docs/mobile`, `/docs/superadmin`.
