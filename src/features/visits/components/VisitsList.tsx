import { useNavigate } from 'react-router-dom';
import { Camera, ClipboardX, FileText, MapPinOff, ShieldAlert } from 'lucide-react';
import type { VisitListItem } from '@/api/visits.api';
import { VisitTypeBadge, SyncStatusBadge } from '@/components/status/badges';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/cn';
import { refLabel } from '@/lib/ref';
import { CHECKUP_BYPASSED_HINT, formatDuration } from '../lib';

interface VisitsListProps {
  visits: VisitListItem[];
  /** Показывать ТП (на вкладке точки ТП можно скрыть — он известен из карточки). */
  showRep?: boolean;
  /** Показывать точку (на ленте — да; на вкладке точки — нет). */
  showPoint?: boolean;
  className?: string;
}

/**
 * Компактный список визитов карточками (вкладка «Визиты» точки A8 и любые
 * встраиваемые ленты). Клик → карточка визита.
 */
export function VisitsList({
  visits,
  showRep = true,
  showPoint = true,
  className,
}: VisitsListProps) {
  const navigate = useNavigate();

  return (
    <ul className={cn('space-y-2', className)}>
      {visits.map((v) => (
        <li key={v.id}>
          <button
            type="button"
            onClick={() => navigate(`/visits/${v.id}`)}
            className={cn(
              'block w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent/5',
              v.suspicious && 'border-destructive/40',
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{formatDateTime(v.startedAt)}</span>
              {v.visitType && <VisitTypeBadge value={v.visitType} />}
              {v.suspicious && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                  Подозрительный
                </span>
              )}
              {v.checkupBypassed && (
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium text-warning"
                  title={CHECKUP_BYPASSED_HINT}
                >
                  <ClipboardX className="size-3.5" aria-hidden="true" />
                  Без чек-листа
                </span>
              )}
              {v.geoWarning && (
                <MapPinOff className="size-3.5 text-warning" aria-label="Гео-предупреждение" />
              )}
            </div>

            {(showPoint || showRep) && (
              <div className="mt-1 min-w-0 text-sm">
                {showPoint && <span className="truncate font-medium">{refLabel(v.point)}</span>}
                {showPoint && showRep && <span className="text-muted-foreground"> · </span>}
                {showRep && <span className="text-muted-foreground">{refLabel(v.salesRep)}</span>}
              </div>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>{formatDuration(v.durationSec)}</span>
              <span className="inline-flex items-center gap-1">
                <Camera className="size-3.5" aria-hidden="true" />
                {v.photoCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText className="size-3.5" aria-hidden="true" />
                {v.docCount}
              </span>
              <SyncStatusBadge status={v.syncStatus} className="ml-auto" />
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
