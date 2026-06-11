# endpoints_common.md — Общие контракты API

> Базовый документ для всех трёх поверхностей. Здесь — сквозные соглашения, формат запросов/ответов,
> аутентификация, ошибки, пагинация, файлы, идемпотентность и **единый справочник перечислений (enum)**.
> Эндпоинты конкретных приложений — в [endpoints_mobile.md](endpoints_mobile.md),
> [endpoints_admin.md](endpoints_admin.md), [endpoints_superadmin.md](endpoints_superadmin.md).
>
> Источник правды по логике — [Distributor BP.md](Distributor%20BP.md) и [DESIGN.md](DESIGN.md);
> по реализации — [ARCHITECTURE.md](ARCHITECTURE.md). Ссылки `BP N` / `M*` / `A*` / `S*` — туда.

---

## 0. Решения по структуре API (зафиксировано)

| Решение | Выбор |
| --- | --- |
| Базовый префикс | `/api/v1` (из `API_PREFIX=api` + версия) |
| Разделение поверхностей | По префиксу: `/api/v1/mobile/*`, `/api/v1/admin/*`, `/api/v1/superadmin/*` |
| Swagger | Три документа: `/docs/mobile`, `/docs/admin`, `/docs/superadmin` |
| Транспорт | REST/JSON, UTF-8; без WebSocket/SSE/push (MVP) |
| Запись с мобильного | Только через `POST /mobile/sync/batch` (offline-first, идемпотентность). Отдельных POST на документ нет |
| Чтение мобильного | `GET /mobile/sync/pull?since=<cursor>` (снапшот/дельта) + точечные read-эндпоинты для свежести экрана |
| Веб (admin/superadmin) | Обычный online REST: CRUD + действия |
| Деньги и количества | Целые **minor units** (тиыны / мин. ед. товара), **строкой** в JSON |
| Время | ISO 8601 UTC (`2026-06-09T08:30:00Z`); формат на выходе клиента |
| ID | UUID v7 (тенант/домен/пользователи), `int` (справочники-перечисления: `roles`, `statuses`) |

---

## 1. Базовый URL и версионирование

```
https://<host>/api/v1/<surface>/<resource>
```

- `<surface>` ∈ `mobile` | `admin` | `superadmin`.
- Версия в пути (`v1`). Несовместимые изменения — `v2`, старое поддерживается до миграции клиентов.
- Healthcheck вне версии: `GET /api/health` (liveness), `GET /api/health/ready` (readiness: БД, Redis, MinIO).

### 1.1. Композиция Swagger (три отдельных документа)

Три **независимых** Swagger-документа по поверхностям — чтобы каждое приложение читалось отдельно:

| Документ | URL | Что входит |
| --- | --- | --- |
| Mobile | `/docs/mobile` | эндпоинты `/api/v1/mobile/*` + общие (§ ниже) |
| Admin | `/docs/admin` | эндпоинты `/api/v1/admin/*` + общие |
| Superadmin | `/docs/superadmin` | эндпоинты `/api/v1/superadmin/*` + общие |

- **Отдельного «common»-документа нет.** Общие эндпоинты (сессии `auth/refresh`·`auth/logout`·`auth/me`,
  файлы `files/presign`·`files/confirm`, health) физически существуют под префиксом каждой поверхности
  (`/api/v1/<surface>/auth/refresh` и т.д.) и поэтому **появляются в каждом** из трёх документов — в группе
  `Common` своего приложения. Так каждый Swagger самодостаточен: открыл `/docs/mobile` — видишь и мобильные,
  и общие операции, не прыгая между документами.
- Реализация: `SwaggerModule.createDocument` с фильтром `include`/тегами по поверхности; контроллеры общих
  операций монтируются в каждый surface-модуль (ARCHITECTURE §16). Этот файл (`endpoints_common.md`) — единый
  текстовый источник правды по общим контрактам, чтобы не дублировать их в трёх клиентских файлах.

---

## 2. Аутентификация и сессии

JWT (access) + refresh-сессия (модуль `session` шаблона). Два независимых realm'а (ARCHITECTURE §5).

| Realm | Кто | Вход | Префикс auth |
| --- | --- | --- | --- |
| **Company** | admin / supervisor / warehouse | email + пароль | `/api/v1/admin/auth/*` |
| **Company** | торговый представитель (ТП) | **телефон** + пароль | `/api/v1/mobile/auth/*` |
| **Platform** | суперадмин | email + пароль (свой secret/issuer) | `/api/v1/superadmin/auth/*` |

### 2.1. Заголовки запроса

| Заголовок | Когда | Пример |
| --- | --- | --- |
| `Authorization` | все защищённые | `Bearer <accessToken>` |
| `Content-Type` | при теле | `application/json` |
| `x-custom-lang` | опц. локаль | `ru` |
| `Idempotency-Key` | необязателен для REST-действий веба (см. §6); на мобильном ключ идёт в теле batch | UUID |

### 2.2. Состав JWT (claims)

```jsonc
// company realm (admin/mobile)
{ "sub": "<userId uuid>", "companyId": "<uuid>", "role": "sales_rep", "type": "access", "iat": ..., "exp": ... }
// platform realm (superadmin)
{ "sub": "<superadminId uuid>", "realm": "platform", "type": "access", "iat": ..., "exp": ... }
```

- `companyId` заполняет `TenantContext` (ARCHITECTURE §4); запросы без него к тенант-данным невозможны.
- В платформенном realm `companyId` отсутствует — доступ только к `companies` / админам / `company-config`.

### 2.3. Токены и refresh (общая модель для всех realm'ов)

- **Access** — короткий (`AUTH_JWT_TOKEN_EXPIRES_IN`, дефолт `15m`).
- **Refresh** — длинный (`AUTH_REFRESH_TOKEN_EXPIRES_IN`), привязан к записи `session` (можно отозвать).
- Ответ логина/refresh всегда одной формы:

```json
{
  "token": "<access jwt>",
  "refreshToken": "<refresh jwt>",
  "tokenExpires": 1749458400000,
  "user": { "id": "...", "role": { "id": 5, "name": "sales_rep" } }
}
```

Общие эндпоинты сессии (присутствуют в каждой поверхности под своим префиксом):

| Метод | Путь (шаблон) | Назначение |
| --- | --- | --- |
| `POST` | `/<surface>/auth/refresh` | Обновить пару токенов по refresh |
| `POST` | `/<surface>/auth/logout` | Завершить текущую сессию (отзыв refresh) |
| `GET` | `/<surface>/auth/me` | Профиль текущего пользователя |
| `PATCH`| `/<surface>/auth/me` | Обновить свой профиль (где разрешено) |

`POST /<surface>/auth/refresh` тело: `{ "refreshToken": "<jwt>" }` → ответ как выше. Ошибки: `401 INVALID_TOKEN`, `401 SESSION_EXPIRED`.

---

## 3. Формат ответов

### 3.1. Одиночный объект
Возвращается объект ресурса напрямую (без обёртки `data`), деньги/количества — строками:

```json
{
  "id": "018f9c2e-7e6a-7c11-9b3e-2f1a4d5c6b7a",
  "createdAt": "2026-06-09T08:30:00Z",
  "updatedAt": "2026-06-09T08:30:00Z"
}
```

### 3.2. Списки — пагинация (`infinity-pagination` шаблона)

Query-параметры: `?page=1&limit=50` (limit по умолчанию 50, максимум 100). Ответ:

```json
{
  "data": [ { "id": "..." } ],
  "hasNextPage": true
}
```

- Без `total` (бесконечная прокрутка веба/ленты). Где нужен счётчик (дашборд) — отдаётся отдельным агрегатом.
- Фильтры — query-параметрами, имена — camelCase: `?salesRepId=...&pointId=...&dateFrom=2026-06-01&dateTo=2026-06-09&status=shipped`.
- Сортировка: `?sort=createdAt&order=desc` (или массив `sort[0][field]=...&sort[0][order]=...` как в шаблоне — см. Swagger).

### 3.3. Деньги и количества

- В учёте — `bigint` minor units; **в JSON всегда строка** десятичного целого: `"amountMinor": "1500000"` (= 15 000,00 ₸).
- Количество товара — целое в минимальных единицах с учётом кратности: `"qty": "24"`.
- Поля-суммы именуются с суффиксом `Minor` (`debtMinor`, `cashMinor`, `priceMinor`, `totalMinor`).
- Форматирование в ₸ и дробление по кратности — на клиенте; сервер целые не округляет.

---

## 4. Формат ошибок

Базируется на поведении шаблона brocoders + наш доменный `code`.

### 4.1. Ошибки валидации DTO и бизнес-правил — `422`

```json
{
  "status": 422,
  "code": "POINT_BLOCKED",
  "errors": { "pointId": "pointBlockedForSales" },
  "message": "Точка заблокирована для продаж: превышен лимит"
}
```

- `status` — дублирует HTTP-код.
- `errors` — карта `поле → ключ-причина` (нативно для шаблона; ключи переводимы через i18n).
- `code` — машиночитаемый доменный код (см. §4.3); для чисто полевой валидации может отсутствовать.
- `message` — человекочитаемое сообщение (локаль по `x-custom-lang`).

### 4.2. HTTP-коды

| Код | Когда |
| --- | --- |
| `400` | Синтаксис запроса/параметров неверен (битый JSON, плохой query) |
| `401` | Нет/просрочен/неверен токен (`INVALID_TOKEN`, `SESSION_EXPIRED`, `INVALID_CREDENTIALS`) |
| `403` | Аутентифицирован, но нет прав/скоупа (роль, чужой тенант, чужой ТП/склад) |
| `404` | Ресурс не найден или вне тенант-скоупа (намеренно не отличаем от 403 для скрытия чужих данных) |
| `409` | Конфликт состояния (`ORDER_ALREADY_SHIPPED`, гонка статусов) |
| `413` | Тело/файл превышает лимит |
| `422` | Валидация DTO или нарушение бизнес-правила (основной доменный код ошибок) |
| `429` | Превышен rate limit |
| `500` | Внутренняя ошибка |
| `503` | Зависимость недоступна (БД/Redis/MinIO) — на health/ready |

### 4.3. Доменные коды ошибок (`code`) — единый справочник

| `code` | HTTP | Где | Смысл |
| --- | --- | --- | --- |
| `INVALID_CREDENTIALS` | 401 | auth | Неверный логин/пароль |
| `USER_DEACTIVATED` | 403 | auth | Аккаунт деактивирован |
| `COMPANY_SUSPENDED` | 403 | auth | Компания приостановлена/закрыта |
| `PHONE_NOT_INVITED` | 404 | mobile auth | Телефона нет в Admin Web — вход ТП запрещён (BP 2) |
| `PASSWORD_ALREADY_SET` | 422 | mobile first-login | Пароль уже задан, нужен обычный вход |
| `PASSWORD_NOT_SET` | 422 | mobile login | Пароль ещё не задан — направить на first-login (BP 2) |
| `TRAINING_REQUIRED` | 403 | mobile | Обязательное обучение не пройдено (BP 14) |
| `POINT_NOT_FOUND` | 404 | точки (admin §4) | Точка не найдена или вне тенант-скоупа (скрываем существование, §4.2) |
| `POINT_BLOCKED` | 422 | продажа/заказ/выгрузка | «Продажи заблокированы» — действие недоступно (BP 8) |
| `POINT_NOT_ACTIVE` | 422 | визит/документы | Точка не `Активна` (черновик/архив/пауза) |
| `INSUFFICIENT_VAN_STOCK` | 422 | продажа/выгрузка | Нельзя продать/выгрузить больше остатка ТП (BP 6) |
| `INSUFFICIENT_WAREHOUSE_STOCK` | 422 | выдача/отгрузка | Не хватает складского остатка (BP 10) |
| `INSUFFICIENT_CASH` | 422 | выдача наличных | Не хватает наличных у ТП (BP 9) |
| `RECEIVABLE_BELOW_ZERO` | 422 | корректировка долга | Корректировка увела бы долг точки ниже нуля (переплата — Wave 3/4, BP 9) |
| `OVER_CREDIT_LIMIT` | 422 | продажа/заказ | Превышен лимит — требуется ручное разрешение (BP 8) |
| `CHECKUP_REQUIRED` | 422 | действия визита | Чекап `required` не выполнен — коммерческие действия залочены (BP 5) |
| `CHECKLIST_NOT_FOUND` | 404 | конструктор чекапа (admin §9) | Чек-лист не найден или вне тенант-скоупа (A27) |
| `SIGNATURE_REQUIRED` | 422 | выдача наличных | Подпись обязательна, `Без подписи` недоступна (BP 6/9) |
| `PRODUCT_NOT_FOUND` | 404 | каталог (admin §9) | Товар не найден или вне тенант-скоупа (A26) |
| `COUNTERPARTY_NOT_FOUND` | 404 | каталог (admin §9) | Контрагент не найден или вне тенант-скоупа (A26) |
| `WAREHOUSE_NOT_FOUND` | 404 | склады (admin §8) | Склад не найден или вне тенант-скоупа (A21) |
| `PRODUCT_NOT_IN_CATALOG` | 422 | продажа/заказ | Товар вне каталога (BP 6) |
| `RETURN_SOURCE_NOT_FOUND` | 422 | возврат | Не найден исходный документ для позиции возврата (BP 6) |
| `RETURN_REASON_REQUIRED` | 422 | возврат | У позиции нет причины (Брак/Срок/Пересорт/Не продан) |
| `ORDER_ALREADY_SHIPPED` | 409 | обработка заказа | Заказ уже `Отгружен`/исполнен — защита от двойной доставки (BP 6) |
| `ORDER_NOT_NEW` | 422 | обработка заказа | Заказ не в статусе `Новый заказ` |
| `REASON_REQUIRED` | 422 | опасные действия | Не указано обязательное основание (BP 16) |
| `IDEMPOTENT_REPLAY` | 200 | sync | Не ошибка: повтор по `idempotencyKey` — вернулся существующий результат |
| `ATTACHMENT_NOT_CONFIRMED` | 422 | sync | Объект ждёт догрузки вложений, ещё `Отправляется` |
| `CURSOR_INVALID` | 409 | sync pull | Курсор устарел/битый → клиент делает полный pull без `since` |
| `FILE_TOO_LARGE` | 413 | files | Файл превышает лимит (§6) |
| `UNSUPPORTED_CONTENT_TYPE` | 422 | files | Неподдерживаемый тип файла (§6) |
| `KEY_NOT_FOUND` | 404 | files | `confirm`/`url` по несуществующему ключу |
| `DUPLICATE_PHONE` | 422 | admin users | Телефон уже занят — создание/правка отклоняется (глобально уникален, D12; никакого «прицепления к чужому пользователю», BP 2) |
| `DUPLICATE_EMAIL` | 422 | admin/superadmin | Email уже занят |
| `USER_NOT_FOUND` | 404 | admin users (A28) | Пользователь не найден или вне тенант-скоупа компании (скрываем чужой аккаунт; `user` — identity-таблица без RLS, скоуп по `companyId` вручную) |
| `POINT_REQUIRED_FIELDS` | 422 | точка → `Активна` | Не заполнены обязательные поля/координаты (BP 15) |
| `SCOPE_FORBIDDEN` | 403 | веб | Объект вне scope роли (чужой ТП/склад) (BP 13) |

> Полевая валидация (`required`, диапазоны, форматы) всегда даёт `422` с картой `errors`; доменный `code` присутствует, когда нарушено учётное/бизнес-правило.

---

## 5. Идемпотентность и синхронизация (общая механика, BP 11)

- Каждый объект с мобильного несёт `idempotencyKey` (UUID, генерит устройство) и `localId`.
- Серверное ограничение `UNIQUE (company_id, idempotency_key)` → повторная отправка **не создаёт дубль**, а возвращает **существующий** результат (`code: IDEMPOTENT_REPLAY`, тот же `serverId`/статус).
- Детальный контракт `/mobile/sync/batch`, `/mobile/sync/pull`, presigned-вложений — в [endpoints_mobile.md](endpoints_mobile.md).
- Веб-действия (admin/superadmin) идемпотентны по состоянию (например, повторное «Отгрузить» уже отгруженного заказа → `409 ORDER_ALREADY_SHIPPED`), отдельный ключ не требуется.

---

## 6. Файлы и вложения (MinIO / S3-presigned, ARCHITECTURE §11)

Двухфазная загрузка (текст → тяжёлые вложения). Общая для мобильного (фото/подписи) и веба (импорт/аватары, если нужно).

| Шаг | Метод | Путь | Назначение |
| --- | --- | --- | --- |
| 1 | `POST` | `/<surface>/files/presign` | Получить presigned PUT URL и `key` для прямой загрузки в MinIO |
| 2 | `PUT` | `<presigned url>` (MinIO) | Клиент кладёт байты напрямую в хранилище |
| 3 | `POST` | `/<surface>/files/confirm` | Подтвердить загрузку → запись `attachment` становится валидной |
| R | `GET` | `/<surface>/files/:id/url` | Presigned **GET**-ссылка для просмотра приватного объекта (с TTL) |

**Чтение приватных файлов.** Бакет MinIO приватный — прямого публичного URL нет. Поля `url` в read-ответах
(`photos[].url`, `signature.url` в карточках визита/документа) — это **presigned GET** со сроком жизни
(`expiresAt`); клиент при истечении запрашивает свежую ссылку через `GET /<surface>/files/:id/url`.

**Шаг 1 — запрос:**
```json
{ "fileName": "shelf.jpg", "contentType": "image/jpeg", "sizeBytes": 482311, "kind": "visit_photo" }
```
**Шаг 1 — ответ:**
```json
{
  "key": "company/<id>/visits/<visitId>/018f...-shelf.jpg",
  "uploadUrl": "https://minio.../...&X-Amz-Signature=...",
  "expiresAt": "2026-06-09T08:45:00Z",
  "maxSizeBytes": 10485760
}
```
**Шаг 3 — запрос:** `{ "key": "company/.../shelf.jpg" }` → `200 { "id": "<attachmentId>", "status": "confirmed" }`.

- Ограничения: фото ≤ 10 МБ (`image/jpeg|png|webp`), подпись ≤ 1 МБ (`image/png`).
- Привязка вложения к документу/визиту — через метаданные объекта в `/mobile/sync/batch` (поле `attachments: [{ key, kind }]`).
- Объект-владелец остаётся `Отправляется`, пока не подтверждены все его вложения; затем → `Синхронизировано` (BP 11).
- Ошибки: `413 FILE_TOO_LARGE`, `422 UNSUPPORTED_CONTENT_TYPE`, `404 KEY_NOT_FOUND` (confirm без presign).

---

## 7. Единый справочник перечислений (enum) — источник правды

Все коды стабильны (snake_case), для UI сопровождаются цветом/иконкой/текстом из дизайн-системы (DESIGN §9).

### 7.1. Роли (`roles`, `int`)
| id | code | Поверхность |
| --- | --- | --- |
| 1 | `superadmin` | Superadmin Web |
| 2 | `admin` | Admin Web (суперсет; включает сводную аналитику/дебиторку/статистику/выгрузки) |
| 3 | `supervisor` | Admin Web |
| 4 | `warehouse` | Admin Web |
| 5 | `sales_rep` | Mobile (ТП) |

### 7.2. Технический статус синхронизации (BP 11) — `syncStatus`
`offline` · `sending` · `synced` · `error`. Применяется к каждому объекту с мобильного (визит, продажа, заказ, возврат, оплата, выдача наличных, фото, гео).

### 7.3. Бизнес-статус доставки заказа (BP 12) — `orderStatus`
`new` (Новый заказ) · `shipped` (Отгружен) · `rejected` (Отклонён). Продажа с машины — сразу `shipped`.

### 7.4. Статус запроса на денежный возврат (BP 9) — `cashRefundStatus`
`requested` · `in_progress` · `done` · `rejected`.

### 7.5. Жизненный цикл точки (BP 15) — `pointStatus`
`new` (черновик) · `active` · `suspended` (Временно не обслуживается) · `archived`.
Отдельная ось — флаг `salesBlocked: boolean` + `blockReason` (см. 7.6).

### 7.6. Причина блокировки продаж (BP 8) — `blockReason`
`auto_debt` · `auto_overdue` · `auto_limit` · `manual`. Виден ТП.

### 7.7. Статус компании (BP 1) — `companyStatus`
`active` · `suspended` · `closed`.

### 7.8. Статус сотрудника (BP 2) — `userStatus`
`active` · `inactive`.

### 7.9. Тип/прогресс визита (BP 5) — `visitType`, флаги
`full` (чекап выполнен) · `light` (чекап не требовался) · `repeat` (чекап повторно) · `unplanned` (вне маршрута). Доп. флаг `suspicious: boolean` (гео-предупреждение/пометка супервайзера).

### 7.10. Тип документа — `docType`
`sale` · `order` · `delivery` (выгрузка заказа) · `return` · `payment` · `cash_handout` (выдача наличных) · `cash_refund_request`.

### 7.11. Способ оплаты (BP 6) — `paymentMethod`
`cash` (влияет на наличные ТП) · `kaspi` (Kaspi QR / удалённо — на наличные ТП не влияет).

### 7.12. Причина возврата (BP 6) — `returnReason`
`defect` (Брак) · `expired` (Срок истёк) · `regrade` (Пересорт) · `unsold` (Не продан).

### 7.13. Типы движений ledger (ARCHITECTURE §7) — `movementType`
- Товар ТП (`van_inventory_movement`): `load` · `sale` · `delivery` · `return` · `handover` · `correction`.
- Наличные ТП (`cash_movement`): `payment_in` · `refund_out` · `deposit` · `correction`.
- Дебиторка (`receivable_entry`): `sale` · `delivered_order` · `return` · `payment` · `correction`.
- Склад (`warehouse_movement`): `issue_to_rep` · `shipment` · `receipt` · `correction`.

### 7.14. Тип фото чекапа (BP 5) — `photoType`
`storefront` (витрина) · `shelf` (полка) · `product` (товар) · `other`. Набор задаётся в конструкторе чекапа (A27).

### 7.15. Тип вопроса чек-листа (A27) — `checklistFieldType`
`yes_no` · `single_choice` · `number` · `comment`.

### 7.16. Aging-диапазоны дебиторки (BP 8) — `agingBucket`
`0-7` · `8-14` · `15-30` · `31-60` · `60+` (границы настраиваются в конфиге; коды стабильны).

### 7.17. Статус обучения по блоку (BP 14) — `trainingStatus`
`not_started` · `in_progress` · `passed`.

### 7.18. Источник значения конфига (BP 1) — `configSource`
`standard` (дефолт суперадмина) · `override` (переопределено админом). Политики (`training_*`) — только суперадмин, в Admin read-only.

---

## 8. Скоупинг и доступ (общие правила, BP 13 / ARCHITECTURE §6)

- `admin` — суперсет внутри компании: проходит везде, где проходят `warehouse`/`supervisor`; сводная аналитика, дебиторка, статистика и выгрузки — тоже `admin`.
- `supervisor` → только закреплённые ТП (`supervisor_assignment`) и их данные.
- `warehouse` → только закреплённые адреса склада (`warehouse_assignment`).
- Нарушение скоупа → `403 SCOPE_FORBIDDEN`; чужой тенант → `404` (скрываем существование).
- Контролирующий админ может быть указан «ответственным супервайзером/складом» — это не доп-роль (BP 2).

---

## 9. Rate limiting, размеры, прочее

- Rate limit (ориентир): auth — 10 req/min на IP; обычные — 120 req/min на пользователя; `429` при превышении (`Retry-After`).
- Максимум тела JSON: 1 МБ (кроме presigned PUT в MinIO — лимит §6).
- Все коллекции — пагинируемы (§3.2); неуказанный `limit` = 50.
- Локаль ответа/сообщений — `x-custom-lang` (дефолт `ru`).

---

> Дальше: [endpoints_mobile.md](endpoints_mobile.md) (ТП), [endpoints_admin.md](endpoints_admin.md) (офис, 4 роли),
> [endpoints_superadmin.md](endpoints_superadmin.md) (платформа).
