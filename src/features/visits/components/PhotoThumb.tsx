import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PhotoThumbProps {
  url: string;
  /** Тип фото — в alt и подписи. null → пустая строка (плейсхолдер). */
  photoType: string | null;
  /** Классы контейнера (по умолчанию квадрат). */
  className?: string;
}

/**
 * Превью фото визита с нейтральным плейсхолдером при ошибке загрузки.
 * Внешние картинки (picsum) могут не грузиться — тогда показываем плашку, а не битый img.
 */
export function PhotoThumb({ url, photoType, className }: PhotoThumbProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        'relative aspect-square w-full overflow-hidden rounded-md border bg-muted',
        className,
      )}
    >
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
          <ImageOff className="size-6" aria-hidden="true" />
          <span className="px-2 text-center text-xs">{photoType}</span>
        </div>
      ) : (
        <img
          src={url}
          alt={photoType ?? ''}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}
