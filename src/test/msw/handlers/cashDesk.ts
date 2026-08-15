import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import type {
  CashDeskKind,
  CashDeskKindReconciliation,
  CashDeskMovement,
  CashDeskReconciliation,
} from '@/api/cashDesk.api';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена A30 «Касса компании» (Wave 14, ADR D55 + Wave 19, ADR D68).
 *
 * ⚠ В браузерном (dev) наборе НЕ используются: раздел работает с живого бэка с 2026-08-07.
 * Фикстуры оставлены в общем наборе `handlers` для node-окружения (vitest/jsdom) —
 * как у прочих доменов, снятых с моков в live-wiring.
 *
 * Мок держит состояние в памяти: мутации реально двигают баланс и дописывают движения.
 * Сверка считается ЧЕСТНО (`actual` = сумма дельт), поэтому `mismatch` здесь всегда `'0'` —
 * тревожную ветку мок не воспроизводит.
 *
 * ⚠ Wave 19: у кассы два кармана (`kind`). Баланс, сверка и запрет минуса — по карману;
 * `kind` в теле мутаций обязателен (без него `422 VALIDATION`, как на бэке).
 */

const A = '/api/v1/admin';

const ADMIN = { id: 'u-admin-1', fullName: 'Пётр Админов' };
const REP_IVANOV = { id: 'u-rep-1', fullName: 'Иван Иванов' };
const REP_PETROV = { id: 'u-rep-2', fullName: 'Пётр Петров' };

let seq = 100;
const nextId = () => `cd-${seq++}`;

/** Лента движений, новые сверху (порядок поддерживается вставкой в начало). */
const movements: CashDeskMovement[] = [
  {
    id: 'cd-6',
    kind: 'noncash',
    type: 'payment_in',
    at: '2026-08-06T17:20:00.000Z',
    amountMinor: '900000',
    deltaMinor: '900000',
    reason: null,
    actor: null,
    salesRep: null,
    docType: 'payment',
    docId: 'doc-pay-31',
  },
  {
    id: 'cd-5',
    kind: 'cash',
    type: 'correction',
    at: '2026-08-06T16:40:00.000Z',
    amountMinor: '50000',
    deltaMinor: '-50000',
    reason: 'Пересчёт кассы по итогам дня',
    actor: ADMIN,
    salesRep: null,
    docType: null,
    docId: null,
  },
  {
    id: 'cd-4',
    kind: 'cash',
    type: 'refund_out',
    at: '2026-08-06T15:10:00.000Z',
    amountMinor: '350000',
    deltaMinor: '-350000',
    reason: null,
    actor: ADMIN,
    salesRep: null,
    docType: 'cash_refund_request',
    docId: 'crr-77',
  },
  {
    id: 'cd-3',
    kind: 'cash',
    type: 'expense',
    at: '2026-08-06T13:25:00.000Z',
    amountMinor: '2000000',
    deltaMinor: '-2000000',
    reason: 'Аренда склада за август',
    actor: ADMIN,
    salesRep: null,
    docType: null,
    docId: null,
  },
  {
    id: 'cd-2',
    kind: 'cash',
    type: 'income',
    at: '2026-08-06T11:05:00.000Z',
    amountMinor: '5000000',
    deltaMinor: '5000000',
    reason: 'Внесение учредителя',
    actor: ADMIN,
    salesRep: null,
    docType: null,
    docId: null,
  },
  {
    id: 'cd-1',
    kind: 'cash',
    type: 'collection',
    at: '2026-08-06T10:00:00.000Z',
    amountMinor: '1000000',
    deltaMinor: '1000000',
    reason: null,
    actor: ADMIN,
    salesRep: REP_IVANOV,
    docType: null,
    docId: null,
  },
  {
    id: 'cd-0',
    kind: 'cash',
    type: 'collection',
    at: '2026-08-05T18:30:00.000Z',
    amountMinor: '740000',
    deltaMinor: '740000',
    reason: null,
    actor: ADMIN,
    salesRep: REP_PETROV,
    docType: null,
    docId: null,
  },
];

/** Движения одного кармана (движения без `kind` считаем наличными — данные до Wave 19). */
function ofKind(kind: CashDeskKind): CashDeskMovement[] {
  return movements.filter((m) => (m.kind ?? 'cash') === kind);
}

/** Сумма величин по типу движения внутри кармана (minor-строка). */
function sumAmount(rows: CashDeskMovement[], type: CashDeskMovement['type']): string {
  return rows
    .filter((m) => m.type === type)
    .reduce((acc, m) => acc + BigInt(m.amountMinor), 0n)
    .toString();
}

/** Сверка кармана: `expected` = сумма знаковых дельт, `actual` = баланс. */
function kindReconciliation(kind: CashDeskKind): CashDeskKindReconciliation {
  const rows = ofKind(kind);
  const expected = rows.reduce((acc, m) => acc + BigInt(m.deltaMinor), 0n);
  const actual = expected; // мок не эмулирует дрейф баланса
  return {
    balanceMinor: actual.toString(),
    byType: {
      collection: sumAmount(rows, 'collection'),
      income: sumAmount(rows, 'income'),
      expense: sumAmount(rows, 'expense'),
      refundOut: sumAmount(rows, 'refund_out'),
      paymentIn: sumAmount(rows, 'payment_in'),
    },
    expected: expected.toString(),
    actual: actual.toString(),
    mismatch: (expected - actual).toString(),
  };
}

/** Ответ ручек: верхний уровень = наличный карман, плюс разрез `byKind`. */
function reconciliation(): CashDeskReconciliation {
  const cash = kindReconciliation('cash');
  return {
    ...cash,
    byKind: { cash, noncash: kindReconciliation('noncash') },
  };
}

/** Ответ 422 в форме бэкенда (common §4). */
function unprocessable(code: string, message: string) {
  return HttpResponse.json({ status: 422, code, message }, { status: 422 });
}

/** Разбирает тело мутации: `kind` обязателен, причина и сумма — как раньше. */
function readBody(raw: unknown): {
  kind?: CashDeskKind;
  amount?: string;
  delta?: string;
  reason: string;
} {
  const body = (raw ?? {}) as Record<string, unknown>;
  const kind = body.kind === 'cash' || body.kind === 'noncash' ? body.kind : undefined;
  return {
    kind,
    amount: typeof body.amountMinor === 'string' ? body.amountMinor : undefined,
    delta: typeof body.deltaMinor === 'string' ? body.deltaMinor : undefined,
    reason: typeof body.reason === 'string' ? body.reason : '',
  };
}

/**
 * Поля нового движения. Явный тип, а не `Omit<CashDeskMovement, …>`: у `CashDeskMovement`
 * есть индексная сигнатура, из-за которой `Omit` схлопывает известные ключи.
 */
interface NewMovement {
  kind: CashDeskKind;
  type: CashDeskMovement['type'];
  amountMinor: string;
  deltaMinor: string;
  reason: string | null;
  actor: CashDeskMovement['actor'];
  salesRep: CashDeskMovement['salesRep'];
  docType: CashDeskMovement['docType'];
  docId: string | null;
}

/** Добавляет движение в вершину ленты. */
function push(m: NewMovement): void {
  movements.unshift({ ...m, id: nextId(), at: new Date().toISOString() });
}

export const cashDeskHandlers: RequestHandler[] = [
  // GET /cash-desk — сверка. Пустая касса отдаёт нули и 200 (не 404).
  http.get(`${A}/cash-desk`, async () => {
    await delay(250);
    return HttpResponse.json(reconciliation());
  }),

  // GET /cash-desk/movements — лента: фильтры kind/type/dateFrom/dateTo + пагинация.
  // Без `kind` лента идёт поперёк обоих карманов.
  http.get(`${A}/cash-desk/movements`, async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const kind = url.searchParams.get('kind');
    const type = url.searchParams.get('type');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');

    let rows = movements.slice();
    if (kind) rows = rows.filter((m) => (m.kind ?? 'cash') === kind);
    if (type) rows = rows.filter((m) => m.type === type);
    // `dateTo` включает весь указанный день (D59) — сравниваем по префиксу даты.
    if (dateFrom) rows = rows.filter((m) => m.at.slice(0, 10) >= dateFrom);
    if (dateTo) rows = rows.filter((m) => m.at.slice(0, 10) <= dateTo);

    return HttpResponse.json(paginate(rows, url));
  }),

  // POST /cash-desk/income — ручное внесение в выбранный карман.
  http.post(`${A}/cash-desk/income`, async ({ request }) => {
    await delay(300);
    const { kind, amount, reason } = readBody(await request.json());
    if (!kind) return unprocessable('VALIDATION', 'Укажите вид денег');
    if (!amount || BigInt(amount) <= 0n) return unprocessable('VALIDATION', 'Сумма должна быть больше нуля');
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
      kind,
      type: 'income',
      amountMinor: amount,
      deltaMinor: amount,
      reason: reason.trim(),
      actor: ADMIN,
      salesRep: null,
      docType: null,
      docId: null,
    });
    return HttpResponse.json(reconciliation());
  }),

  // POST /cash-desk/expense — ручной расход. В минус не уходит НИ ОДИН карман,
  // и остаток соседнего кармана нехватку не покрывает.
  http.post(`${A}/cash-desk/expense`, async ({ request }) => {
    await delay(300);
    const { kind, amount, reason } = readBody(await request.json());
    if (!kind) return unprocessable('VALIDATION', 'Укажите вид денег');
    if (!amount || BigInt(amount) <= 0n) return unprocessable('VALIDATION', 'Сумма должна быть больше нуля');
    // Приоритет ошибок как на бэке: сначала нехватка денег, потом причина.
    if (BigInt(amount) > BigInt(kindReconciliation(kind).balanceMinor)) {
      return unprocessable('INSUFFICIENT_CASH_DESK', 'В кассе недостаточно денег');
    }
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
      kind,
      type: 'expense',
      amountMinor: amount,
      deltaMinor: `-${amount}`,
      reason: reason.trim(),
      actor: ADMIN,
      salesRep: null,
      docType: null,
      docId: null,
    });
    return HttpResponse.json(reconciliation());
  }),

  // POST /cash-desk/correct — знаковая дельта, НЕ ноль (D58), в выбранном кармане.
  http.post(`${A}/cash-desk/correct`, async ({ request }) => {
    await delay(300);
    const { kind, delta, reason } = readBody(await request.json());
    if (!kind) return unprocessable('VALIDATION', 'Укажите вид денег');
    if (!delta || !/^[+-]?\d+$/.test(delta.trim())) {
      return unprocessable('VALIDATION', 'Некорректная дельта');
    }
    const value = BigInt(delta);
    if (value === 0n) return unprocessable('VALIDATION', 'Нулевая дельта недопустима');
    if (BigInt(kindReconciliation(kind).balanceMinor) + value < 0n) {
      return unprocessable('INSUFFICIENT_CASH_DESK', 'Касса не может уйти в минус');
    }
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
      kind,
      type: 'correction',
      amountMinor: (value < 0n ? -value : value).toString(),
      deltaMinor: value.toString(),
      reason: reason.trim(),
      actor: ADMIN,
      salesRep: null,
      docType: null,
      docId: null,
    });
    return HttpResponse.json(reconciliation());
  }),
];
