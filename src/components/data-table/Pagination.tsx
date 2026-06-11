import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PaginationProps {
  page: number;
  limit: number;
  hasNextPage: boolean;
  onPrev: () => void;
  onNext: () => void;
}

/**
 * Пагинация для бесконечного контракта (без total → без номеров страниц).
 * «Назад» disabled на первой странице; «Вперёд» — когда нет следующей.
 */
export function Pagination({ page, limit, hasNextPage, onPrev, onNext }: PaginationProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">
        Страница {page} · по {limit}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onPrev} disabled={page <= 1}>
          <ChevronLeft />
          Назад
        </Button>
        <Button variant="outline" size="sm" onClick={onNext} disabled={!hasNextPage}>
          Вперёд
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
