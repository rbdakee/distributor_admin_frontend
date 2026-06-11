import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMinorToTenge } from '@/lib/money';
import type { DashboardReceivables } from '@/api/dashboard.api';
import type { AgingBucket } from '@/api/types';

/** Порядок aging-бакетов на оси (от свежих к просроченным). */
const BUCKET_ORDER: AgingBucket[] = ['0-7', '8-14', '15-30', '31-60', '60+'];

/** Подписи бакетов под осью (дни). */
const BUCKET_LABELS: Record<AgingBucket, string> = {
  '0-7': '0–7',
  '8-14': '8–14',
  '15-30': '15–30',
  '31-60': '31–60',
  '60+': '60+',
};

interface AgingDatum {
  bucket: string;
  /** Значение в ТЕНГЕ (число) — только для отрисовки/оси. */
  tenge: number;
  /** Исходная minor-строка — для подписи тултипа точными деньгами. */
  minor: string;
}

/** Кратко форматирует число тенге для оси Y (тыс/млн), без копеек. */
function formatAxisTenge(tenge: number): string {
  if (tenge >= 1_000_000) return `${(tenge / 1_000_000).toFixed(1).replace(/\.0$/, '')} млн`;
  if (tenge >= 1_000) return `${Math.round(tenge / 1_000)} тыс`;
  return String(tenge);
}

/** Кастомный тултип: точная сумма в ₸ через formatMinorToTenge. */
function AgingTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: AgingDatum }[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
      <div className="font-medium text-popover-foreground">{d.bucket} дн.</div>
      <div className="tabular-nums text-muted-foreground">{formatMinorToTenge(d.minor)}</div>
    </div>
  );
}

/**
 * Aging-распределение дебиторки по бакетам (recharts BarChart).
 * Значения — minor-строки → конвертируем в число тенге для оси; точные суммы
 * показываем в тултипе. Цвет столбцов — токен темы `hsl(var(--warning))`.
 */
export function AgingChart({ aging }: { aging: DashboardReceivables['aging'] }) {
  const data: AgingDatum[] = BUCKET_ORDER.map((b) => {
    const minor = aging[b] ?? '0';
    // Number(BigInt(minor)/100n) — безопасно для отображения (суммы не превышают 2^53).
    let tenge = 0;
    try {
      tenge = Number(BigInt(minor) / 100n);
    } catch {
      tenge = 0;
    }
    return { bucket: BUCKET_LABELS[b], tenge, minor };
  });

  const empty = data.every((d) => d.tenge === 0);

  return (
    <div className="rounded-lg border bg-card p-4">
      <h2 className="mb-3 text-sm font-medium text-muted-foreground">
        Дебиторка по срокам (aging)
      </h2>
      {empty ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Нет дебиторки за день.</p>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="bucket"
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={false}
                axisLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis
                width={56}
                tickFormatter={formatAxisTenge}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
                content={<AgingTooltip />}
              />
              <Bar dataKey="tenge" fill="hsl(var(--warning))" radius={[4, 4, 0, 0]} maxBarSize={64} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
