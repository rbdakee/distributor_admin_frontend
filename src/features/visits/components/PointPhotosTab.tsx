import { ImageOff } from 'lucide-react';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { usePhotos } from '../queries';
import { PhotoGrid } from './PhotoGrid';

/** Вкладка «Фото» карточки точки (A8): грид фото точки со ссылкой на визит. */
export function PointPhotosTab({ pointId }: { pointId: string }) {
  const { data, isLoading, isError, error, refetch } = usePhotos({ pointId, limit: 50 });
  const photos = data?.data ?? [];

  if (isLoading) return <TableSkeleton rows={4} cols={4} />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (photos.length === 0) {
    return (
      <EmptyState
        icon={ImageOff}
        title="Фото нет"
        hint="По этой точке ещё не загружено фото."
      />
    );
  }

  // Точка известна — скрываем её в карточках, показываем ТП.
  return <PhotoGrid photos={photos} showPoint={false} showRep />;
}
