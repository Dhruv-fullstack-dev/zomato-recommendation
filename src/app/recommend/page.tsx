'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect } from 'react';

import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingState } from '@/components/feedback/loading-state';
import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';
import { RecommendationResults } from '@/components/recommendation/recommendation-results';
import { RecommendationSearchForm, type SearchFormValues } from '@/components/search/recommendation-search-form';
import { useRecommendations } from '@/hooks/use-recommendations';
import type { RecommendationRequestInput } from '@/validators/recommendation.validator';

function RecommendContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, isPending, isError, error, submit, reset } = useRecommendations();

  const defaultValues = parseSearchParams(searchParams);

  // Auto-submit if URL already has search params (deep-link / back-nav)
  useEffect(() => {
    if (defaultValues.location && defaultValues.minRating) {
      submit(buildRequest(defaultValues));
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = useCallback(
    (values: SearchFormValues) => {
      const req = buildRequest(values);
      // Persist to URL so the search is shareable / bookmarkable
      const params = new URLSearchParams();
      params.set('location', values.location);
      params.set('minRating', String(values.minRating));
      if (values.cuisine) params.set('cuisine', values.cuisine);
      if (values.priceMin) params.set('priceMin', String(values.priceMin));
      if (values.priceMax) params.set('priceMax', String(values.priceMax));
      router.replace(`/recommend?${params.toString()}`);
      reset();
      submit(req);
    },
    [router, submit, reset],
  );

  const hasResults = data && data.recommendations.length > 0;
  const isEmpty = data && data.recommendations.length === 0;

  return (
    <div className="mx-auto max-w-3xl w-full px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          Find Restaurants
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill in your preferences and let AI find the best matches.
        </p>
      </div>

      {/* Search form */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <RecommendationSearchForm
          defaultValues={defaultValues}
          onSubmit={handleSubmit}
          loading={isPending}
        />
      </div>

      {/* Results area */}
      <div className="mt-8">
        {isPending && <LoadingState count={5} />}

        {isError && !isPending && (
          <ErrorState
            message={error?.message ?? 'Unable to fetch recommendations.'}
            onRetry={() => {
              if (defaultValues.location && defaultValues.minRating) {
                submit(buildRequest(defaultValues));
              }
            }}
            onReset={reset}
          />
        )}

        {isEmpty && !isPending && (
          <EmptyState onModify={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
        )}

        {hasResults && !isPending && (
          <RecommendationResults data={data} />
        )}
      </div>
    </div>
  );
}

export default function RecommendPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 justify-center">
        <Suspense fallback={<LoadingState count={3} />}>
          <RecommendContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

function parseSearchParams(
  params: ReturnType<typeof useSearchParams>,
): Partial<SearchFormValues> {
  const location = params.get('location') ?? '';
  const minRatingStr = params.get('minRating');
  const cuisine = params.get('cuisine') ?? undefined;
  const priceMinStr = params.get('priceMin');
  const priceMaxStr = params.get('priceMax');

  return {
    location,
    minRating: minRatingStr ? Number(minRatingStr) : undefined,
    cuisine,
    priceMin: priceMinStr ? Number(priceMinStr) : undefined,
    priceMax: priceMaxStr ? Number(priceMaxStr) : undefined,
  };
}

function buildRequest(values: Partial<SearchFormValues>): RecommendationRequestInput {
  return {
    location: values.location ?? '',
    minRating: values.minRating ?? 4.0,
    cuisine: values.cuisine || undefined,
    priceMin: values.priceMin,
    priceMax: values.priceMax,
    limit: 10,
  };
}
