/**
 * Гео-предупреждение (план §9 A4): плашка-индикатор, что гео-метка визита вне
 * допустимой зоны. НЕ карта — обычный UI-элемент рядом с мини-картой визита.
 *
 * Цвета — токены (warning), как у бейджей: цвет + иконка + текст одновременно
 * (доступность не полагается только на цвет).
 */
import { MapPinOff } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface GeoWarningProps {
  /** Текст предупреждения. По умолчанию — «Гео-метка вне допустимой зоны». */
  message?: string;
  /** Доп. классы контейнера. */
  className?: string;
}

/** Плашка гео-предупреждения (warning-тон). */
export function GeoWarning({
  message = 'Гео-метка вне допустимой зоны',
  className,
}: GeoWarningProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-2 rounded-md border border-warning/30 bg-warning/15 px-3 py-2 text-sm text-warning',
        className,
      )}
    >
      <MapPinOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
