import { useNavigate } from 'react-router-dom';
import type { PhotoFeedItem } from '@/api/visits.api';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/cn';
import { PhotoThumb } from './PhotoThumb';

interface PhotoGridProps {
  photos: PhotoFeedItem[];
  /** Скрыть строку с ТП (например, во вкладке фото точки контекст ТП избыточен — нет). */
  showRep?: boolean;
  /** Скрыть строку с точкой (на вкладке точки она и так известна). */
  showPoint?: boolean;
  className?: string;
}

/**
 * Грид-галерея фото-ленты (A5 и вкладка «Фото» точки A8).
 * Клик по карточке → переход в карточку визита.
 */
export function PhotoGrid({
  photos,
  showRep = true,
  showPoint = true,
  className,
}: PhotoGridProps) {
  const navigate = useNavigate();

  return (
    <ul
      className={cn(
        'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        className,
      )}
    >
      {photos.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => navigate(`/visits/${p.visitId}`)}
            className="group block w-full rounded-lg border bg-card p-2 text-left transition-colors hover:bg-accent/5"
          >
            <PhotoThumb url={p.url} photoType={p.photoType} />
            <div className="mt-2 space-y-0.5">
              {showPoint && <div className="truncate text-sm font-medium">{p.point.name}</div>}
              {showRep && (
                <div className="truncate text-xs text-muted-foreground">{p.salesRep.fullName}</div>
              )}
              <div className="text-xs text-muted-foreground">{formatDateTime(p.takenAt)}</div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
