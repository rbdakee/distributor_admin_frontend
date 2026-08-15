import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** A31 — список курсов компании (admin-only). */
const CoursesPage = lazy(() => import('./CoursesPage').then((m) => ({ default: m.CoursesPage })));

/** A31 — карточка курса с уроками. */
const CourseDetailPage = lazy(() =>
  import('./CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })),
);

/** A32 — редактор урока (текст, видео, тест). */
const LessonEditorPage = lazy(() =>
  import('./LessonEditorPage').then((m) => ({ default: m.LessonEditorPage })),
);

/** Фолбэк ленивой загрузки страницы раздела. */
function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

/** Роуты раздела «Обучение» (A31/A32, Wave 21). */
export const trainingRoutes: RouteObject[] = [
  {
    path: 'training',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CoursesPage />
      </Suspense>
    ),
  },
  {
    path: 'training/courses/:id',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CourseDetailPage />
      </Suspense>
    ),
  },
  {
    path: 'training/lessons/:id',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <LessonEditorPage />
      </Suspense>
    ),
  },
];
