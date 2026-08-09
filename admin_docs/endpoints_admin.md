# endpoints_admin.md — Admin Web (офис)

> Поверхность **Admin Web** для 3 веб-ролей: `admin`, `supervisor`, `warehouse`.
> Префикс `/api/v1/admin`. Swagger `/docs/admin`. Вход — **email + пароль** (realm `company`).
> Общие соглашения — [endpoints_common.md](endpoints_common.md). Экраны `A*` — [DESIGN.md](DESIGN.md); `BP N` — [Distributor BP.md](Distributor%20BP.md).

**Доступ и скоуп (common §8, BP 13):** `admin` — суперсет (всё в компании, включая сводную аналитику/дебиторку/статистику/выгрузки); `supervisor` — только свои ТП;
`warehouse` — только свои адреса. У каждого эндпоинта столбец **Доступ**.
Нарушение скоупа → `403 SCOPE_FORBIDDEN`. Опасные действия требуют `reason` → `audit_log` (BP 16).

---

## Содержание
1. [Аутентификация](#1-аутентификация)
2. [Дашборд](#2-дашборд-a2)
3. [Визиты, фото, карта](#3-визиты-фото-карта-a3a6)
4. [Точки и маршруты](#4-точки-и-маршруты-a7a10-a15)
5. [Сотрудники и пользователи](#5-сотрудники-и-пользователи-a11-a12-a28)
6. [Документы и обработка заказов](#6-документы-и-обработка-заказов-a13a16)
7. [Дебиторка, лимиты, блокировки](#7-дебиторка-лимиты-блокировки-a17a20)
8. [Товар, склады, наличные](#8-товар-склады-наличные-a21a23)
9. [Справочники, чек-листы, настройки](#9-справочники-чек-листы-настройки-a26a29)
10. [Синхронизация и аудит](#10-синхронизация-и-аудит-a24-a25)
11. [Обучение (read)](#11-обучение-read-a12)
12. [Выгрузки Excel/PDF](#12-выгрузки-excelpdf-bp-13)

---

## 1. Аутентификация

### POST /api/v1/admin/auth/login
**A1.** Вход веб-пользователя по email.
- Доступ: публичный.
- Запрос: `{ "email": "admin@company.kz", "password": "secret123" }`
- Ответ `200`:
```json
{
  "token": "...", "refreshToken": "...", "tokenExpires": 1749458400000,
  "user": {
    "id": "018f...", "email": "admin@company.kz", "fullName": "Петров П.П.",
    "role": { "id": 2, "name": "admin" },
    "company": { "id": "018f...", "name": "ТОО Дистрибьютор", "status": "active" }
  }
}
```
- Ошибки: `401 INVALID_CREDENTIALS`; `403 USER_DEACTIVATED`; `403 COMPANY_SUSPENDED` (компания приостановлена/закрыта).

### Сброс пароля (веб-роли, BP 2)
- `POST /api/v1/admin/auth/forgot-password` — `{ "email": "..." }` → `204` (письмо со ссылкой). Не раскрывает существование email.
- `POST /api/v1/admin/auth/reset-password` — `{ "hash": "<из письма>", "password": "..." }` → `204`.

### Общие сессии
`POST /api/v1/admin/auth/refresh`, `POST /api/v1/admin/auth/logout`, `GET /api/v1/admin/auth/me`,
`PATCH /api/v1/admin/auth/me` — модель common §2.3.

---

## 2. Дашборд (A2)

### GET /api/v1/admin/dashboard
Обзор дня (BP 13). Read-side агрегат (CQRS, ARCHITECTURE §12). Скоуп виджетов сужается по роли.
- Доступ: все веб-роли (в своём скоупе).
- Query: `?date=2026-06-09` (дефолт — сегодня).
- Ответ `200`:
```json
{
  "date": "2026-06-09",
  "visits": { "planned": 120, "actual": 84, "withPhotoPct": 76, "avgDurationSec": 540, "activeReps": 11 },
  "sales": { "amountMinor": "45000000", "units": "1240" },
  "returns": { "amountMinor": "1200000", "units": "30" },
  "cashCollectedMinor": "12500000",
  "sync": { "queued": 14, "errors": 2 },
  "ordersToShip": 7,
  "receivables": { "totalMinor": "230000000", "overdueMinor": "45000000", "debtors": 38,
    "aging": { "0-7": "...", "8-14": "...", "15-30": "...", "31-60": "...", "60+": "..." } },
  "cashAtReps": { "totalMinor": "30000000", "notDepositedReps": 6 },
  "vanGoods": { "totalMinor": "80000000", "toReturnMinor": "5000000", "reconMismatches": 1 },
  "leaderOfDay": { "userId": "018f...", "fullName": "Иванов И.И.", "salesMinor": "8000000" },
  "trainingNotPassed": 3
}
```
- Каждый виджет → клик ведёт в раздел/объект (DESIGN A2). Ошибки: `401`, `403`.
- **Скоуп значений по ролям.** Виджеты вне скоупа роли приходят обнулёнными при НЕИЗМЕННОЙ форме
  ответа — ключ не исчезает и `403` не отдаётся (образец D55). Так ведут себя `cashDesk` (только
  admin) и rep-виджеты у роли `warehouse`. С Wave 16 (D64) к ним добавился **`ordersToShip`: у роли
  `warehouse` он всегда `0`** — после D61 склад заказы не исполняет, их возит ТП выгрузкой из машины.
  У `supervisor` показатель реальный, сужённый по его закреплённым ТП (D50).
  Плитку показываем нулём, а не прячем, но для `warehouse` она **не кликабельна**: ленты документов
  у этой роли нет.

---

## 3. Визиты, фото, карта (A3–A6)

| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/visits` | A3 | все (скоуп) | Лента визитов: фильтры `date`, `salesRepId`, `pointId`, `visitType`, `suspicious` |
| `GET` | `/admin/visits/:id` | A4 | все (скоуп) | Карточка визита: время, координаты, фото, ответы, документы |
| `POST` | `/admin/visits/:id/flag-suspicious` | A4 | admin/supervisor | Пометить подозрительным |
| `POST` | `/admin/visits/:id/unflag-suspicious` | A4 | admin/supervisor | Снять пометку (reason → аудит) |
| `GET` | `/admin/photos` | A5 | все (скоуп) | Фото-лента, фильтры `salesRepId`, `pointId`, `date` |
| `GET` | `/admin/map/points` | A6 | все (скоуп) | Точки на карте цветом по статусу + координаты визитов |

**`GET /admin/visits` элемент `data[]`:**
```json
{
  "id": "018f...", "startedAt": "2026-06-09T07:10:00Z", "endedAt": "2026-06-09T07:35:00Z",
  "durationSec": 1500, "salesRep": { "id": "018f...", "fullName": "Иванов И.И." },
  "point": { "id": "018f...", "name": "Магазин №1" },
  "visitType": "full", "photoCount": 3, "docCount": 2, "syncStatus": "synced",
  "suspicious": false, "geoWarning": false
}
```
**`GET /admin/visits/:id` (карточка, A4):** добавляет `entryGeo/exitGeo`, `photos[] {url, photoType, takenAt}`,
`checklist { version, answers[] }`, `documents[] {id, docType, amountMinor, status}`.
Облегчённый визит (`light`) — без фото/ответов, это легитимно (BP 5), не ошибка.

### Смены и геотрек (A2, A6, A12, BP 3)

Смена ТП и поток геотрекинга (мобильный шлёт точки через `POST /mobile/sync/geo`). Read-side для контроля.

| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/shifts` | A2/A12 | admin/supervisor (скоуп) | Смены: фильтры `date`, `salesRepId`, `status` (`active`/`closed`); кто на смене, старт/конец |
| `GET` | `/admin/shifts/:id` | A12 | admin/supervisor (скоуп) | Деталь смены: визиты, длительность, последняя гео-отметка |
| `GET` | `/admin/shifts/:id/track` | A6 | admin/supervisor (скоуп) | Геотрек смены (breadcrumb-координаты) для карты |

**`GET /admin/shifts?date=&status=active` → `200`:**
```json
{ "data": [
  { "id": "018f...", "salesRep": { "id": "018f...", "fullName": "Иванов И.И." },
    "status": "active", "startedAt": "2026-06-09T06:00:00Z", "endedAt": null,
    "visitsDone": 9, "lastGeo": { "lat": 43.238, "lng": 76.945, "at": "2026-06-09T11:20:00Z" } }
], "hasNextPage": false }
```
**`GET /admin/shifts/:id/track` → `200`:** `{ "shiftId": "018f...", "points": [ { "lat": 43.238, "lng": 76.945, "at": "...", "accuracy": 12 } ] }`.
Координаты доступны только в скоупе роли (supervisor — свои ТП); чужой ТП → `403 SCOPE_FORBIDDEN`.

---

## 4. Точки и маршруты (A7–A10, A15)

### Точки
| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/points` | A7 | все (скоуп) | Список; фильтры `region`, `supervisorId`, `salesRepId`, `status`, `hasDebt` |
| `POST` | `/admin/points` | A9 | admin | Создать точку (как `new`) |
| `GET` | `/admin/points/:id` | A8 | все (скоуп) | Карточка точки |
| `PATCH` | `/admin/points/:id` | A9 | admin | Редактировать реквизиты/координаты/закрепления/срок оплаты/чекап |
| `POST` | `/admin/points/:id/activate` | A9 | admin | `new`→`active` **и** `suspended`→`active` (требует обяз. поля + координаты) |
| `POST` | `/admin/points/:id/suspend` | A8 | admin | →`suspended` (временно не обслуживается) |
| `POST` | `/admin/points/:id/archive` | A8 | admin | →`archived` (история сохраняется) |
| `POST` | `/admin/points/:id/block` | A8/A20 | admin | Заблокировать продажи (reason) |
| `POST` | `/admin/points/:id/unblock` | A8/A20 | admin | Снять блокировку (reason → аудит) |
| `PATCH` | `/admin/points/:id/limit` | A20 | admin | Изменить кредитный лимит (reason → аудит) |

**`POST /admin/points` запрос:**
```json
{
  "name": "Магазин №2", "address": "ул. Сатпаева 5", "region": "Алматы",
  "lat": 43.240, "lng": 76.950, "contact": { "name": "Асан", "phone": "+7705..." },
  "salesRepId": "018f...", "supervisorId": "018f...", "defaultPaymentTermDays": 14,
  "checkup": { "checklistId": "018f...", "frequencyDays": 7 }
}
```
**`POST /admin/points/:id/activate`** при незаполненных полях → `422 POINT_REQUIRED_FIELDS` (`errors.lat` и т.д., BP 15).
**`POST /admin/points/:id/unblock`** без основания → `422 REASON_REQUIRED`.

### Маршруты (A10)
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/routes?date=&salesRepId=` | admin/supervisor | Маршруты на дату |
| `POST` | `/admin/routes` | admin/supervisor | Построить маршрут ТП (набор точек в порядке) |
| `PATCH` | `/admin/routes/:id` | admin/supervisor | Изменить состав/порядок (drag) |
| `POST` | `/admin/routes/:id/copy` | admin/supervisor | Копировать с прошлого дня |

**`POST /admin/routes` запрос:** `{ "salesRepId": "018f...", "date": "2026-06-10", "pointIds": ["018f...","018f..."] }`.
Порядок `pointIds` = рекомендация (BP 3). Если маршрут не построен — ТП видит доступные точки территории.

---

## 5. Сотрудники и пользователи (A11, A12, A28)

### Карточки (read)
| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/employees` | A11 | admin/supervisor (скоуп) | Список сотрудников + статистика + статус обучения |
| `GET` | `/admin/employees/:id` | A12 | admin/supervisor (скоуп) | Карточка: закрепления, визиты, статистика, обучение, товар/наличные ТП |

### Управление (A28)

**Доступ — только `admin`** (управление пользователями компании). **Все** эндпоинты tenant-скоупны
по `companyId` из JWT **вручную** (таблица `user` — identity, без RLS): пользователь другой компании
→ `404 USER_NOT_FOUND` (скрываем чужой аккаунт). `companyId` нового пользователя форсится из
tenant-контекста (не из тела). Дубликаты — единый источник `UsersService`: телефон → `422
DUPLICATE_PHONE`, email → `422 DUPLICATE_EMAIL`.

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/users` | admin | Список аккаунтов компании с ролями (пагинация `{data,hasNextPage}`); фильтр `?roleId=` |
| `POST` | `/admin/users` | admin | Создать сотрудника + роль (ТП — по `phone`, без пароля; веб-роль — по `email`, инвайт-письмо) |
| `PATCH` | `/admin/users/:id` | admin | Изменить данные/роль (404 USER_NOT_FOUND вне тенанта) |
| `POST` | `/admin/users/:id/reset-password` | admin | Сброс пароля: ТП → очистить пароль (повторный первый вход, `check-phone` снова `passwordSet:false`); веб → письмо сброса (forgot-flow). Аудит |
| `POST` | `/admin/users/:id/deactivate` | admin | Деактивировать (вход закрыт, история цела) — ОПАСНОЕ: `reason` обязателен (`422 REASON_REQUIRED`), статус → `inactive`, аудит атомарно |
| `POST` | `/admin/users/:id/activate` | admin | Активировать (статус → `active`, аудит; reason опционален) |
| `PUT` | `/admin/users/:id/assignments` | admin | Закрепления (replace-set): supervisor→ТП, warehouse→адреса. Атомарная перезапись набора |

**`POST /admin/users` (создать ТП):**
```json
{
  "role": "sales_rep", "fullName": "Иванов И.И.", "phone": "+77011234567",
  "iin": "990101300123", "supervisorId": "018f...", "pointIds": ["018f..."]
}
```
- Пароль ТП **не** задаётся здесь — он задаёт его при первом входе (BP 2). `fullName` раскладывается
  в `firstName`/`lastName` (первый токен → `firstName`, остаток → `lastName`). Статус нового — `active`.
  Опционально `supervisorId` создаёт закрепление supervisor→ТП; `pointIds` проставляет `salesRepId`
  на точках компании.
- Веб-роль (`role` ∈ admin/supervisor/warehouse): вместо `phone` — `email`; пароль здесь не задаётся —
  отправляется инвайт-письмо со ссылкой задать пароль (reuse forgot-flow/MailService). Если SMTP в dev
  недоступен — пользователь всё равно создаётся (201) и действие аудируется; письмо можно переотправить
  через `reset-password`.
- Дубликат телефона → `422 DUPLICATE_PHONE` (создание отклоняется — глобально уникален, никакого
  «прицепления к чужому пользователю», D12); дубликат email → `422 DUPLICATE_EMAIL`.

**`PUT /admin/users/:id/assignments`:**
```json
{ "supervisedRepIds": ["018f...","018f..."], "warehouseIds": [] }
```
Replace-set по РОЛИ целевого пользователя (атомарно, в одной транзакции): supervisor → пересоздаёт
его `supervisor_assignment` (по `supervisedRepIds`, каждый — sales_rep компании); warehouse → пересоздаёт
`warehouse_assignment` (по `warehouseIds`, склады компании). Ссылки вне тенанта → `404 USER_NOT_FOUND`
(целевой/reps) или `404 WAREHOUSE_NOT_FOUND` (склад). Контролирующий админ может быть указан
ответственным супервайзером/складом — не доп-роль (BP 2).

---

## 6. Документы и обработка заказов (A13–A16)

### Список и карточка
| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/documents` | A13 | все (скоуп) | Вкладки по типу: `?docType=sale\|order\|delivery\|return\|payment\|cash_handout\|cash_refund_request`; фильтры `salesRepId`, `pointId`, `dateFrom/To`, `status`. Фильтры `assigneeType`/`warehouseId` сняты вместе с очередью заказов склада (2026-08-08) |
| `GET` | `/admin/documents/:id` | A14 | все (скоуп) | Карточка: позиции, суммы, способ оплаты, подпись/«без подписи», фото, история статусов |
| `POST` | `/admin/documents/:id/correct` | A14 | admin | Корректировка (reason → движение `correction` + аудит) |
| `POST` | `/admin/documents/:id/resend` | A14/A24 | admin/warehouse | Повторить отправку проблемного объекта (идемпотентно) |

**`GET /admin/documents/:id` (продажа) → `200`:**
```json
{
  "id": "018f...", "docType": "sale", "syncStatus": "synced", "orderStatus": "shipped",
  "point": { "id": "018f...", "name": "Магазин №1" },
  "salesRep": { "id": "018f...", "fullName": "Иванов И.И." },
  "createdAt": "2026-06-09T07:20:00Z", "dueDate": "2026-06-23",
  "items": [ { "productId": "018f...", "name": "Кола 1л", "qty": "12", "priceMinor": "35000", "sumMinor": "420000" } ],
  "totalMinor": "420000", "paymentMethod": null,
  "signature": { "present": true, "url": "..." }, "photos": [],
  "statusHistory": [ { "status": "shipped", "at": "2026-06-09T08:30:00Z" } ]
}
```

### Обработка заказа на доставку (A15, BP 6) — заказ всегда возит ТП
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `POST` | `/admin/orders/:id/reject` | admin | Отклонить (нет товара) → `rejected` (reason) |

**Заказ исполняет ТП выгрузкой из машины** (`delivery`, mobile §3.12) — решение владельца 2026-08-08,
`handoffs/ADMIN-WEB-brief-01-delivery-always-by-rep.md` + `BACKEND_REQUEST_022` часть A. Развилки
«способ доставки» больше нет: пути `POST /admin/orders/:id/ship` (отгрузка складом),
`assign-rep` и `unassign-rep` (назначение исполнителя офисом) сняты вместе с ней. Офис заказ
не отгружает и исполнителя не закрепляет — только отклоняет, пока заказ `new`.

**`POST /admin/orders/:id/reject`:** `{ "reason": "Нет товара на складе" }`; без reason → `422 REASON_REQUIRED`.
На исполненный/отклонённый заказ → `409 ORDER_ALREADY_SHIPPED` / `422 ORDER_NOT_NEW`.

### Запросы на денежный возврат (A16, BP 9)
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/cash-refund-requests` | admin | Очередь запросов от ТП; фильтр `status` |
| `POST` | `/admin/cash-refund-requests/:id/take` | admin | `requested`→`in_progress` |
| `POST` | `/admin/cash-refund-requests/:id/fulfill` | admin | →`done` (баланс точки корректируется, аудит) |
| `POST` | `/admin/cash-refund-requests/:id/reject` | admin | →`rejected` (reason) |

Каждая смена статуса → аудит (BP 9). `fulfill` запрос: `{ "method": "remote", "reason": "Возврат на Kaspi" }`.

---

## 7. Дебиторка, лимиты, блокировки (A17–A20)

| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/receivables/summary` | A17 | admin (скоуп) | Сумма, просрочка, должники, к взысканию, aging — **Wave 4** |
| `GET` | `/admin/receivables/debtors` | A18 | admin/supervisor (скоуп) | Список должников; сорт по сумме/просрочке; aging-колонки — **Wave 4** |
| `GET` | `/admin/receivables/points/:pointId` | A19 | admin/supervisor/warehouse (скоуп) | Сверка дебиторки точки: продажи/поставки/возвраты/оплаты + expected/actual/mismatch |
| `POST` | `/admin/receivables/points/:pointId/adjust` | A19 | admin | Корректировка долга (reason → `receivable` `correction` + аудит; автоблок по лимиту) |
| `GET` | `/admin/limits` | A20 | admin | Лимиты и правила авто-блокировки по точкам — **Wave 4** |

Реализовано в Wave 2 Сессии 2: сверка карточки точки (`GET points/:pointId`) и корректировка долга
(`POST points/:pointId/adjust`). `GET summary`/`debtors`/`limits`, aging-диапазоны и расчёт просрочки —
**Wave 4** (read-side CQRS `ReceivablesAgingQueryService`, ARCHITECTURE §12; просрочка `сегодня > дата + срок`,
BP 8). Полевые движения дебиторки (`sale`/`delivered_order`/`return`/`payment`) приходят через
`/sync/batch` — **Wave 3** (в Сессии 2 провязан только `correction`).

**`GET /admin/receivables/points/:pointId` → `200`** (сверка; формула `sale + delivered_order − return − payment = долг`):
```json
{
  "tradePointId": "01890005-0003-7000-8000-000000000001",
  "sale": "5000000", "deliveredOrder": "0", "returned": "0", "payment": "0",
  "expected": "5000000", "actual": "5000000", "mismatch": "0", "hasMismatch": false
}
```
`expected = Σ deltaMinor` (включая `correction`), `actual = balance.debt`, `mismatch = expected − actual`;
все суммы — строкой minor units. Возвращает нули для точки без движений/баланса.

**`POST /admin/receivables/points/:pointId/adjust`** (→ `200`, тело ответа = форма сверки выше):
```json
{ "amountMinor": "-1500000", "reason": "Списание безнадёжного долга по решению администратора" }
```
Эффект (атомарно, ARCHITECTURE §7/§9): движение `correction` (знаковая `deltaMinor`) + аудит
`receivable.correct` (НЕ `receivable.adjust` — единый паттерн с `van_inventory.correct`/`cash.correct`:
«correction-движение пишет аудит `<name>.correct`»). Если новый долг `> кредитного лимита точки` —
в той же транзакции **автоблок** точки (`salesBlocked=true`, `blockReason=auto_limit`, аудит
`point.auto_block`); порог = `creditLimit` точки (отдельные пороги авто-блокировки из конфига — Wave 5).
Баланс не правится напрямую. Без reason → `422 REASON_REQUIRED`; `amountMinor`, уводящий долг < 0 →
`422 RECEIVABLE_BELOW_ZERO` (переплата/предоплата — Wave 3/4, BP 9).

---

## 8. Товар, склады, наличные (A21–A23)

### Склады и остатки (A21)

Доступ: чтение — `admin`/`warehouse` (скоуп — tenant-изоляция + per-assignment A28); мутации — только `admin`.
Ошибки: `404 WAREHOUSE_NOT_FOUND` — склад не найден/вне тенант-скоупа.

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/warehouses` | admin/warehouse (скоуп) | Список складов с пагинацией; `?archived=true` → архивные (soft-delete) |
| `GET` | `/admin/warehouses/:id` | admin/warehouse (скоуп) | Карточка склада |
| `GET` | `/admin/warehouses/:id/stock` | admin/warehouse (скоуп) | Складские остатки по позициям + **сверка** (`receipt − issue_to_rep − shipment = stock`) |
| `POST` | `/admin/warehouses` | admin | Создать склад (201 — карточка) |
| `PATCH` | `/admin/warehouses/:id` | admin | Изменить реквизиты/координаты ИЛИ архивировать (`{archived:true}`) / восстановить (`{archived:false}`) |
| `GET` | `/admin/warehouses/:id/movements` | admin/warehouse (скоуп) | Лента движений склада (`issue_to_rep`/`shipment`/`receipt`/`correction`), новые сверху (пагинация) |
| `GET` | `/admin/warehouses/:id/issue-requests` | admin/warehouse | Запросы ТП на выдачу товара — **Wave 3** |
| `POST` | `/admin/warehouses/:id/issue` | admin/warehouse | Выдать товар ТП (СЦЕПКА D16: склад `issue_to_rep−` + ТП `load+`, одна транзакция, BP 4/10) |
| `POST` | `/admin/warehouses/:id/receipt` | admin/warehouse | Приёмка на склад (`receipt+`; в т.ч. сданного ТП «к возврату»), reason при расхождении |
| `POST` | `/admin/warehouses/:id/correct` | admin | Корректировка остатка (reason → `correction` + аудит) — ОПАСНОЕ |

**`POST /admin/warehouses` запрос (создать склад):**
```json
{
  "name": "Склад №1 (центральный)",
  "address": "ул. Промышленная 10, г. Алматы",
  "region": "Алматы",
  "lat": 43.238,
  "lng": 76.888,
  "note": "Основной склад компании"
}
```
Ответ `201`: карточка склада (`id`, `companyId`, `name`, `address`, `region`, `lat`, `lng`, `note`, `archived: false`, `createdAt`, `updatedAt`).

**`GET /admin/warehouses/:id/stock` (сверка, BP10):**
```json
{
  "warehouseId": "018f...",
  "items": [
    { "productId": "018f...", "name": "Кола 1л",
      "received": "1000", "issuedToRep": "100", "shipped": "0",
      "expected": "900", "actual": "900", "mismatch": "0" }
  ],
  "hasMismatch": false
}
```
Формула: `receipt − issue_to_rep − shipment = stock` (ARCHITECTURE §7). `expected` — знаковая сумма
движений (`Σ deltaMinor`), включая корректировки, поэтому при отсутствии дрейфа `mismatch = 0`;
`actual = stock`; `mismatch = expected − actual`. Все величины — строкой minor units.
`GET /admin/warehouses/:id/movements` — лента движений склада (пагинация, новые сверху).

**`POST /admin/warehouses/:id/issue` запрос (DOCS-FIRST, Wave 2 Сессия 2):**
```json
{ "salesRepId": "018f...", "items": [ { "productId": "018f...", "qtyMinor": "48" } ] }
```
`qtyMinor` — неотрицательное целое строкой (НЕ `qty`). `requestId` (issue-requests) — Wave 3, здесь
не передаётся. Эффект (атомарно, одна транзакция): на каждую позицию `warehouse_movement issue_to_rep−`
(склад :id) + `van_inventory load+` (ТП `salesRepId`) — **одна проводка, без задвоения**. Ответ `200` —
обновлённая сверка склада (как `GET .../:id/stock`). Нехватка склада → `422 INSUFFICIENT_WAREHOUSE_STOCK`
(откатывает всю транзакцию, включая `van load+`).

**`POST /admin/warehouses/:id/receipt` запрос (DOCS-FIRST, Wave 2 Сессия 2):**
```json
{ "items": [ { "productId": "018f...", "qtyMinor": "1000" } ], "reason": "Приёмка по накладной" }
```
`reason` опционален (BP10 «при расхождении приёмки»; в Сессии 2 в движение не пишется — задел Wave 3).
Эффект: на каждую позицию `warehouse_movement receipt+`, `stock += qtyMinor`. Ответ `200` — сверка склада.

**`POST /admin/warehouses/:id/correct` запрос (DOCS-FIRST, ОПАСНОЕ):**
```json
{ "productId": "018f...", "deltaMinor": "-5", "reason": "Расхождение по результатам пересчёта" }
```
`deltaMinor` — ЗНАКОВОЕ целое строкой (двигает stock в обе стороны). Эффект: движение `correction`
(знаковая дельта) + аудит `warehouse.correct` (атомарно). Без reason → `422 REASON_REQUIRED`; результат
`stock < 0` → `422 INSUFFICIENT_WAREHOUSE_STOCK`. Баланс не правится напрямую — через движение `correction`.

> **`issue` и van `load` — ОДНА И ТА ЖЕ сцепка (D16 + D64, Wave 16).** Обе ручки делают одно:
> атомарно `warehouse_movement issue_to_rep−` (склад) **И** `van_inventory load+` (ТП). Разница
> только в том, с какого экрана заходят: `POST /admin/warehouses/:id/issue` — склад в пути (A21),
> `POST /admin/van-inventory/:repId/load` — склад в теле (`warehouseId`, A22). Самостоятельной
> «нескладской» проводки `onHand+` больше НЕТ: с Wave 16 `load` без `warehouseId` отвергается.
> Зеркально: van `handover` приходует товар на склад (`receipt+`, D53) — отдельная приёмка на A21
> для этого не нужна.
> Отгрузки заказа складом больше нет (решение владельца 2026-08-08): товар уходит клиенту только
> через машину ТП — `issue` на складе, затем `delivery` в поле. Тип движения `shipment−` остаётся
> только в истории старых заказов.

> **Архивный склад (Wave 16, D64).** Архивация — soft-delete (`PATCH {archived:true}`). На всех
> путях, ДВИГАЮЩИХ ТОВАР, архивный склад неотличим от несуществующего → `404 WAREHOUSE_NOT_FOUND`:
> `issue`, `receipt`, `correct-transfer`, van `load`, van `handover`. **Единственное исключение —
> `POST /admin/warehouses/:id/correct`: на архивном складе работает штатно** (иначе чистка остатка
> закрытого склада требовала бы разархивации). Чтения (карточка, `stock`, `movements`) не менялись.
> Ключ в карте `errors` называет поле ЭТОГО запроса: `warehouseId` — когда склад в теле (A22),
> `id` — когда в пути (`/warehouses/:id/...`); `code` и `message` одинаковые.

### Товар у ТП и сверка (A22, BP 4) — реестр Wave 2

Реестр товара ТП — учётное ядро (ARCHITECTURE §7): append-only `van_inventory_movement` + баланс-кэш
`van_inventory_balance` (`onHand`, `toReturn`). Эффекты атомарны (движение + баланс + аудит для
correction — одна транзакция). Мутации — `@Roles(admin)`; чтения — admin/supervisor.

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/van-inventory` | admin/supervisor (скоуп) | По каждому ТП: остаток (`onHandMinor`), «к возврату» (`toReturnMinor`), число позиций (пагинация) |
| `GET` | `/admin/van-inventory/:repId` | admin/supervisor (скоуп) | Движения + **сверка** |
| `POST` | `/admin/van-inventory/:repId/load` | admin | **Выдача со склада в машину** — сцепка `issue_to_rep−` (склад) + `load+` (ТП); `warehouseId` в теле ОБЯЗАТЕЛЕН |
| `POST` | `/admin/van-inventory/:repId/handover` | admin | **Сдача из машины на склад** — сцепка `receipt+` (склад) + `handover−`/`handover_return−` (ТП); `warehouseId` ОБЯЗАТЕЛЕН |
| `POST` | `/admin/van-inventory/:repId/correct` | admin | Корректировка остатка (reason → `correction` + аудит) |

> **Сцепка со складом (Wave 16, D64).** ОБЕ мутации A22 — двусторонние проводки, у каждой в теле
> обязательный `warehouseId`: `load` списывает товар с этого склада, `handover` приходует на него.
> Товар «из воздуха» и «в никуда» больше не проводится. Частичного эффекта не бывает: любой отказ
> откатывает обе стороны, локально ничего досчитывать не надо. Ответ `200` — сверка ТП (НЕ склада):
> если после операции нужен склад, перечитать `GET /admin/warehouses/:id/stock`.
> См. заметки «issue и van load» и «Архивный склад» в §8 складов.

**`GET /admin/van-inventory/:repId` (сверка, BP 4):**
```json
{
  "salesRepId": "018f...",
  "items": [
    { "productId": "018f...", "name": "Кола 1л",
      "loaded": "100", "sold": "60", "delivered": "10", "returned": "6", "handedOver": "30",
      "expected": "6", "actual": "6", "mismatch": "0", "toReturn": "6" }
  ],
  "hasMismatch": false
}
```
Формула: `load − sale − delivery + return − handover = on_hand` (ARCHITECTURE §7). `expected` —
знаковая сумма движений (`Σ deltaMinor`), включая корректировки, поэтому при отсутствии дрейфа
`mismatch = 0`; `actual = on_hand`; `mismatch = expected − actual`. Все величины — строкой minor units.

**`POST /admin/van-inventory/:repId/load` (Wave 16 — сцепка со складом):**
```json
{ "warehouseId": "018f...",
  "items": [ { "productId": "018f...", "qtyMinor": "100" }, { "productId": "018f...", "qtyMinor": "60" } ] }
```
`warehouseId` — UUID склада-ИСТОЧНИКА этого тенанта, **обязателен** (переходного периода нет).
Непустой список; `qtyMinor` — неотрицательное целое строкой. Эффект (атомарно, на каждую позицию):
`warehouse_movement issue_to_rep−` со склада → `van_inventory load+` у ТП. Ответ `200` — сверка ТП.

Ошибки: без/битый `warehouseId` → **полевая** `422` (`code: null`, ключ `errors.warehouseId` —
ветвиться по КЛЮЧУ, а не по тексту `class-validator`); `:repId` не ТП компании → `404 USER_NOT_FOUND`
(`errors.salesRepId`, гард ДО движений); нет/чужой/архивный склад → `404 WAREHOUSE_NOT_FOUND`
(`errors.warehouseId`); мало на складе → `422 INSUFFICIENT_WAREHOUSE_STOCK` (карты `errors` нет).

**`POST /admin/van-inventory/:repId/handover` (Wave 16 — сцепка со складом):**
```json
{ "warehouseId": "018f...",
  "items": [ { "productId": "018f...", "qtyMinor": "10" },
             { "productId": "018f...", "qtyMinor": "6", "counter": "toReturn" } ] }
```
`warehouseId` — склад-ПРИЁМНИК, обязателен так же. Эффект: `warehouse_movement receipt+` на склад →
списание у ТП (`handover−` или `handover_return−` по `items[].counter`). Обе категории приходуются
складу одинаково — отдельного складского типа под возвратный товар нет (D60).

Ошибки: `handover > остатка выбранного счётчика` → `422 INSUFFICIENT_VAN_STOCK`; архивный/чужой склад
→ `404 WAREHOUSE_NOT_FOUND`. ⚠ `404 USER_NOT_FOUND` здесь **не приходит** (в отличие от `load`):
несуществующий `:repId` упирается в неотрицательный гард реестра и даёт `422 INSUFFICIENT_VAN_STOCK`.

**`POST /admin/van-inventory/:repId/correct` (ОПАСНОЕ):**
```json
{ "productId": "018f...", "deltaMinor": "-5", "reason": "Расхождение по результатам пересчёта" }
```
`deltaMinor` — ЗНАКОВОЕ целое строкой (двигает onHand в обе стороны). Эффект: движение `correction`
(знаковая дельта) + аудит `van_inventory.correct` (атомарно). Без reason → `422 REASON_REQUIRED`;
результат `onHand < 0` → `422 INSUFFICIENT_VAN_STOCK`. Баланс не правится напрямую — через движение
`correction` (ARCHITECTURE §7).

### Наличные у ТП и сверка (A23, BP 7) — реестр Wave 2

Денежный счёт ТП — учётное ядро (ARCHITECTURE §7): append-only `cash_movement` + баланс-кэш
`cash_balance` (`cash`). Эффекты атомарны. Все эндпоинты — `@Roles(admin)` (наличные ТП — зона
админа/бухгалтерии, BP 7).

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/cash` | admin (скоуп) | По каждому ТП: наличность (`cashMinor`), к сдаче (`toDepositMinor`) (пагинация) |
| `GET` | `/admin/cash/:repId` | admin (скоуп) | Движения + сверка |
| `POST` | `/admin/cash/:repId/deposit` | admin | **Сдача наличных в кассу** (инкассация, `deposit`, −cash) |
| `POST` | `/admin/cash/:repId/correct` | admin | Корректировка наличных (reason → `correction` + аудит) |

**`GET /admin/cash/:repId` (сверка, BP 7) → `200`:**
```json
{
  "salesRepId": "018f...",
  "paymentIn": "700000", "refundOut": "0", "deposited": "200000",
  "expected": "500000", "actual": "500000", "mismatch": "0"
}
```
Сверка: `payment_in − refund_out − deposit = cash` (ARCHITECTURE §7). `expected = Σ deltaMinor`
(включая корректировки → `mismatch = 0` при отсутствии дрейфа); `actual = cash`.

**`POST /admin/cash/:repId/deposit` (DOCS-FIRST новый, Wave 2):**
```json
{ "amountMinor": "200000" }
```
`amountMinor` — неотрицательное целое строкой. Эффект: движение `deposit` + `cash −= amountMinor`.
Ответ `200` — сверка ТП. Если `deposit > cash` → `422 INSUFFICIENT_CASH` (счётчик неотрицателен).

**`POST /admin/cash/:repId/correct` (ОПАСНОЕ):**
```json
{ "deltaMinor": "-50000", "reason": "Корректировка по итогам сверки кассы" }
```
`deltaMinor` — ЗНАКОВОЕ целое строкой. Эффект: движение `correction` + аудит `cash.correct`
(атомарно). Без reason → `422 REASON_REQUIRED`; результат `cash < 0` → `422 INSUFFICIENT_CASH`.

---

## 9. Справочники, чек-листы, настройки (A26–A29)

### Справочники (A26)
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET`/`POST` | `/admin/products` | admin | Список / создать товар (цена, кратность); фильтр `archived` |
| `GET` | `/admin/products/:id` | admin | Карточка товара (для формы редактирования) |
| `PATCH` | `/admin/products/:id` | admin | Изменить / архивировать (`archived: true` → `deleted_at`, без удаления) |
| `GET`/`POST` | `/admin/counterparties` | admin | Список / создать контрагента |
| `GET` | `/admin/counterparties/:id` | admin | Карточка контрагента |
| `PATCH` | `/admin/counterparties/:id` | admin | Изменить / архивировать (`archived: true`, soft-delete) |

Новые товары заводятся **только** здесь — ТП вне каталога продавать не может (BP 6 → `422 PRODUCT_NOT_IN_CATALOG`).

### Конструктор чекапа (A27, BP 5)
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/checklists` | admin | Список чек-листов (пагинация `{data,hasNextPage}`); фильтр `archived`; в элементе — заголовок + текущая версия |
| `POST` | `/admin/checklists` | admin | Создать чек-лист + версию 1 (атомарно) → `201` карточка |
| `GET` | `/admin/checklists/:id` | admin | Карточка: заголовок + назначение + частота + ВСЕ версии + текущая версия |
| `POST` | `/admin/checklists/:id/version` | admin | Новая версия (редактирование содержимого использованного = новая версия) → `200` карточка |
| `PATCH` | `/admin/checklists/:id` | admin | Правка ЗАГОЛОВКА (title/назначение/частота) ИЛИ архивация (`archived:true/false`, soft-delete). Содержимое версий не меняет |

**Модель (две сущности — версионирование).** Заголовок (`checklist`: title, назначение, частота,
`currentVersionId`) отделён от содержимого. Содержимое (вопросы + типы фото) живёт в НЕИЗМЕНЯЕМЫХ
версиях (`checklist_version`: `versionNumber` 1-based, `fields[]`, `photoTypes[]`). Правка содержимого
= НОВАЯ версия (`versionNumber = max+1`), старые версии не трогаются. Ответы визита (Wave 3) ссылаются
на `checklist_version.id` — поэтому история чекапов не искажается (BP 5). Архивный/несуществующий/чужой
тенант → `404 CHECKLIST_NOT_FOUND`.

**`POST /admin/checklists` запрос (создаёт заголовок + версию 1 атомарно):**
```json
{
  "title": "Стандартный чекап",
  "fields": [
    { "type": "yes_no", "label": "Витрина чистая?", "required": true },
    { "type": "number", "label": "Остаток на полке", "required": false }
  ],
  "photoTypes": ["storefront", "shelf"],
  "assignment": { "scope": "all", "refId": null },  // scope: all | group | point | visitType; refId — uuid цели для group/point/visitType
  "frequencyDays": 7                                 // каждый визит = 0/1; раз в N дней
}
```
`fields` непуст; `type` ∈ `yes_no|select|number|comment`; для `type=select` обязателен непустой
`options[]`. Иначе → `422` с картой `errors`.

**`POST /admin/checklists/:id/version` запрос (только новое СОДЕРЖИМОЕ; заголовок не трогает):**
```json
{
  "fields": [
    { "type": "yes_no", "label": "Витрина чистая?", "required": true },
    { "type": "select", "label": "Состояние холодильника", "required": true,
      "options": ["Отличное", "Требует ремонта"] }
  ],
  "photoTypes": ["storefront", "fridge"]
}
```

**`GET /admin/checklists/:id` → `200` (карточка с версиями):**
```json
{
  "id": "018f...", "title": "Стандартный чекап",
  "assignmentScope": "all", "assignmentRefId": null, "frequencyDays": 7,
  "currentVersionId": "018f...v2", "archived": false,
  "versions": [
    { "id": "018f...v1", "versionNumber": 1, "fields": [ /* ... */ ], "photoTypes": ["storefront"] },
    { "id": "018f...v2", "versionNumber": 2, "fields": [ /* ... */ ], "photoTypes": ["storefront","fridge"] }
  ],
  "currentVersion": { "id": "018f...v2", "versionNumber": 2, "fields": [ /* ... */ ], "photoTypes": ["storefront","fridge"] }
}
```
Ответы хранятся с версией на момент визита (BP 5); правка использованного чек-листа создаёт новую
версию, старые ответы остаются привязаны к своей версии.

### Системные настройки (A29, BP 1) — операционный конфиг
| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/settings` | admin (read) | Эффективные значения + источник (`standard`/`override`) |
| `PATCH` | `/admin/settings` | admin | Переопределить операционные параметры |

**`GET /admin/settings` → `200`:**
```json
{
  "policy": { "trainingRequired": { "value": true, "source": "standard", "readOnly": true },
              "trainingMinScore": { "value": 80, "source": "standard", "readOnly": true } },
  "operational": {
    "defaultPaymentTermDays": { "value": 14, "source": "override" },
    "agingRanges": { "value": ["0-7","8-14","15-30","31-60","60+"], "source": "standard" },
    "geoTrackingIntervalSec": { "value": 120, "source": "standard" },
    "autoblockThresholds": { "value": { "debtMinor": "50000000", "overdueDays": 30 }, "source": "override" },
    "kaspiEnabled": { "value": true, "source": "override" }
  }
}
```
- Политика (`training_*`) — `readOnly: true` (меняется только в Superadmin Web, BP 1). У политики нет уровня `override`, поэтому её `source` в Admin всегда `standard`. Попытка `PATCH` политики (наличие ключей `trainingRequired`/`trainingMinScore` в теле) → `403 SCOPE_FORBIDDEN`.
- `PATCH /admin/settings` меняет только операционные ключи; источник становится `override` (BP 1).

---

## 10. Синхронизация и аудит (A24, A25)

| Метод | Путь | Экран | Доступ | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/admin/sync/monitor` | A24 | admin/warehouse | Очередь Mobile, последняя синхронизация, ошибки, проблемные документы |
| `GET` | `/admin/sync/errors` | A24 | admin/warehouse | Список `sync_error` (не исчезает без обработки) |
| `POST` | `/admin/sync/errors/:id/close` | A24 | admin | Ручное закрытие ошибки (reason) |
| `GET` | `/admin/audit` | A25 | admin | Журнал аудита; фильтры `actorId`, `entityType`, `entityId`, `dateFrom/To`, `action` |

**`GET /admin/audit` элемент:**
```json
{
  "id": "018f...", "actor": { "id": "018f...", "fullName": "Петров П.П." },
  "action": "receivable.correct", "entityType": "point", "entityId": "018f...",
  "reason": "Списание безнадёжного долга", "before": { "debtMinor": "1500000" },
  "after": { "debtMinor": "0" }, "createdAt": "2026-06-09T09:00:00Z"
}
```
Фиксируются (BP 16): снятие блокировки, изменение лимита, корректировка долга/остатков/наличных, денежный возврат, смена роли, отклонение документа, подозрительные координаты, ошибки синхронизации.

---

## 11. Обучение (read) (A12, BP 14)

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `GET` | `/admin/training/progress` | admin/supervisor (скоуп) | Кто прошёл обучение и какие блоки |
| `GET` | `/admin/training/config` | admin (read) | Политика обучения (обязательность, мин. балл) — read-only |

Управление содержанием блоков — на стороне платформы (superadmin); Admin видит прогресс/результаты.

---

## 12. Выгрузки Excel/PDF (BP 13)

Любую ключевую таблицу можно выгрузить. Большие выгрузки готовятся в фоне (BullMQ, ARCHITECTURE §17).

| Метод | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| `POST` | `/admin/exports` | по разделу | Поставить задачу выгрузки |
| `GET` | `/admin/exports/:id` | автор | Статус задачи |
| `GET` | `/admin/exports/:id/download` | автор | Скачать готовый файл (redirect на presigned URL) |

**`POST /admin/exports` запрос:**
```json
{ "report": "debtors", "format": "xlsx", "filters": { "region": "Алматы", "dateFrom": "2026-06-01" } }
```
`report` ∈ `visits` | `documents` | `debtors` | `receivables_summary` | `points` | `van_inventory` | `cash` | `warehouse_stock` | `warehouse_movements` | `limits` | `employees` | `photos` | `audit` (любая ключевая таблица, BP 13). `format` ∈ `xlsx` | `pdf`.
- Ответ `202`: `{ "id": "018f...", "status": "queued" }`.
- `GET /admin/exports/:id` → `{ "status": "ready", "downloadUrl": "<presigned>", "expiresAt": "..." }` (или `queued`/`processing`/`failed`).
- Доступ к каждому `report` — по его разделу/скоупу роли (например `audit`/`debtors`/`cash` — admin; `visits`/`van_inventory` — supervisor в своём скоупе; `warehouse_*` — warehouse по своим адресам). Вне скоупа → `403`.
- Маленькие выгрузки могут вернуться сразу `ready`. Ошибки: `403` (вне скоупа), `404`.

---

> Платформенный контур (компании, админы, конфиг политики) — [endpoints_superadmin.md](endpoints_superadmin.md).
