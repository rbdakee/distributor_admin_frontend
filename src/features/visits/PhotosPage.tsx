import { useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { PhotosListParams } from '@/api/visits.api';
import { refLabel } from '@/lib/ref';
import { usePhotos } from './queries';
import { PhotoGrid } from './components/PhotoGrid';
import { repOptionsFrom } from './lib';

const LIMIT = 50;
const ALL = '__all__';

/** A5 — Фото-лента: грид карточек фото с фильтрами (ТП/дата) + клиентский поиск по точке. */
export function PhotosPage() {
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: PhotosListParams = useMemo(() => {
    const p: PhotosListParams = { page, limit: LIMIT };
    if (date) p.date = date;
    if (salesRepId) p.salesRepId = salesRepId;
    return p;
  }, [page, date, salesRepId]);

  const { data, isLoading, isError, error, refetch, isFetching } = usePhotos(params);

  const repOptions = useMemo(() => repOptionsFrom(data?.data), [data]);

  // Клиентский поиск по названию точки/ТП в пределах страницы.
  const photos = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (p) =>
        refLabel(p.point).toLowerCase().includes(q) ||
        refLabel(p.salesRep).toLowerCase().includes(q),
    );
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setDate('');
    setSalesRepId(undefined);
    setPage(1);
  }

  const filterControls = (
    <>
      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-date" className="md:sr-only">
          Дата
        </Label>
        <Input
          id="flt-date"
          type="date"
          value={date}
          onChange={(e) => resetPageOn(setDate)(e.target.value)}
        />
      </div>

      <div className="space-y-1.5 md:w-48">
        <Label htmlFor="flt-rep" className="md:sr-only">
          ТП
        </Label>
        <Select
          value={salesRepId ?? ALL}
          onValueChange={(v) => resetPageOn(setSalesRepId)(v === ALL ? undefined : v)}
        >
          <SelectTrigger id="flt-rep">
            <SelectValue placeholder="ТП" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все ТП</SelectItem>
            {repOptions.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Фото</h1>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по точке или ТП"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : photos.length === 0 ? (
        <EmptyState
          icon={ImageOff}
          title="Фото не найдены"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'За выбранный период фото нет.'}
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <PhotoGrid photos={photos} />
          </div>
          <Pagination
            page={page}
            limit={LIMIT}
            hasNextPage={data?.hasNextPage ?? false}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}
    </div>
  );
}
