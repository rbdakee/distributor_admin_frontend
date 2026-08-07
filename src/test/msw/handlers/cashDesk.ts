import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import type { CashDeskMovement, CashDeskReconciliation } from '@/api/cashDesk.api';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена A30 «Касса компании» (Wave 14, ADR D55).
 *
 * Бэкенд ручки написал, но dev-стенд `:3100` на момент правки ещё не переразвёрнут —
 * до промоута раздел живёт на моках (та же схема, что sync/audit). После промоута
 * строку `cashDeskHandlers` из `browserHandlers` убрать — и раздел уйдёт на живой бэк.
 *
 * Мок держит состояние в памяти: мутации реально двигают баланс и дописывают движения,
 * поэтому экран можно прокликать целиком. Сверка считается ЧЕСТНО (`actual` = сумма дельт),
 * так что `mismatch` здесь всегда `'0'` — тревожную ветку мок не воспроизводит.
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
    id: 'cd-5',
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

/** Сумма величин по типу движения (minor-строка). */
function sumAmount(type: CashDeskMovement['type']): string {
  return movements
    .filter((m) => m.type === type)
    .reduce((acc, m) => acc + BigInt(m.amountMinor), 0n)
    .toString();
}

/** Сверка: `expected` = сумма знаковых дельт, `actual` = баланс, `mismatch` = разница. */
function reconciliation(): CashDeskReconciliation {
  const expected = movements.reduce((acc, m) => acc + BigInt(m.deltaMinor), 0n);
  const actual = expected; // мок не эмулирует дрейф баланса
  return {
    balanceMinor: actual.toString(),
    byType: {
      collection: sumAmount('collection'),
      income: sumAmount('income'),
      expense: sumAmount('expense'),
      refundOut: sumAmount('refund_out'),
    },
    expected: expected.toString(),
    actual: actual.toString(),
    mismatch: (expected - actual).toString(),
  };
}

/** Ответ 422 в форме бэкенда (common §4). */
function unprocessable(code: string, message: string) {
  return HttpResponse.json({ status: 422, code, message }, { status: 422 });
}

/** Разбирает тело мутации, отсекая пустую причину и кривую сумму. */
function readBody(raw: unknown): { amount?: string; delta?: string; reason: string } {
  const body = (raw ?? {}) as Record<string, unknown>;
  return {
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

  // GET /cash-desk/movements — лента: фильтры type/dateFrom/dateTo + пагинация.
  http.get(`${A}/cash-desk/movements`, async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');

    let rows = movements.slice();
    if (type) rows = rows.filter((m) => m.type === type);
    // `dateTo` включает весь указанный день (D59) — сравниваем по префиксу даты.
    if (dateFrom) rows = rows.filter((m) => m.at.slice(0, 10) >= dateFrom);
    if (dateTo) rows = rows.filter((m) => m.at.slice(0, 10) <= dateTo);

    return HttpResponse.json(paginate(rows, url));
  }),

  // POST /cash-desk/income — ручное внесение.
  http.post(`${A}/cash-desk/income`, async ({ request }) => {
    await delay(300);
    const { amount, reason } = readBody(await request.json());
    if (!amount || BigInt(amount) <= 0n) return unprocessable('VALIDATION', 'Сумма должна быть больше нуля');
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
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

  // POST /cash-desk/expense — ручной расход. В минус касса не уходит.
  http.post(`${A}/cash-desk/expense`, async ({ request }) => {
    await delay(300);
    const { amount, reason } = readBody(await request.json());
    if (!amount || BigInt(amount) <= 0n) return unprocessable('VALIDATION', 'Сумма должна быть больше нуля');
    // Приоритет ошибок как на бэке: сначала нехватка денег, потом причина.
    if (BigInt(amount) > BigInt(reconciliation().balanceMinor)) {
      return unprocessable('INSUFFICIENT_CASH_DESK', 'В кассе недостаточно денег');
    }
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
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

  // POST /cash-desk/correct — знаковая дельта, НЕ ноль (D58).
  http.post(`${A}/cash-desk/correct`, async ({ request }) => {
    await delay(300);
    const { delta, reason } = readBody(await request.json());
    if (!delta || !/^[+-]?\d+$/.test(delta.trim())) {
      return unprocessable('VALIDATION', 'Некорректная дельта');
    }
    const value = BigInt(delta);
    if (value === 0n) return unprocessable('VALIDATION', 'Нулевая дельта недопустима');
    if (BigInt(reconciliation().balanceMinor) + value < 0n) {
      return unprocessable('INSUFFICIENT_CASH_DESK', 'Касса не может уйти в минус');
    }
    if (!reason.trim()) return unprocessable('REASON_REQUIRED', 'Укажите основание');
    push({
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
