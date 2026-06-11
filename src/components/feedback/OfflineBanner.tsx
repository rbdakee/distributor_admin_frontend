import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/cn';

interface OfflineBannerProps {
  /** Время последнего успешного обновления данных — показывается «Данные на …». */
  lastUpdatedAt?: string | Date;
  className?: string;
}

/** Приводит значение к ISO-строке для formatDateTime. */
function toIso(value: string | Date | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

/**
 * Баннер потери соединения с сервером.
 * Сам следит за `navigator.onLine` (+ слушатели online/offline).
 * Онлайн → ничего не рисует (null). Офлайн → предупреждающая полоса.
 */
export function OfflineBanner({ lastUpdatedAt, className }: OfflineBannerProps) {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    // Синхронизируем актуальное значение при монтировании.
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  const iso = toIso(lastUpdatedAt);

  return (
    <div
      role="status"
      className={cn(
        'flex items-center gap-2 rounded-lg bg-warning/15 px-4 py-2.5 text-sm text-warning',
        className,
      )}
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      <span className="font-medium">Нет соединения с сервером</span>
      {iso && (
        <span className="text-warning/80">· Данные на {formatDateTime(iso)}</span>
      )}
    </div>
  );
}
