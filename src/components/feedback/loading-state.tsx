import { Skeleton } from '@/components/shared/skeleton';

interface LoadingStateProps {
  count?: number;
}

function RestaurantCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <Skeleton className="h-10 w-14 rounded-lg" />
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="mt-4 space-y-1.5">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
      </div>
    </div>
  );
}

export function LoadingState({ count = 5 }: LoadingStateProps) {
  return (
    <div role="status" aria-label="Loading recommendations" aria-live="polite">
      <div className="space-y-4">
        {Array.from({ length: count }, (_, i) => (
          <RestaurantCardSkeleton key={i} />
        ))}
      </div>
      <span className="sr-only">Loading restaurant recommendations…</span>
    </div>
  );
}
