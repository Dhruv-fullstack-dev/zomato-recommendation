'use client';

import { useQuery } from '@tanstack/react-query';


import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface CuisineSelectorProps {
  registration: UseFormRegisterReturn;
  error?: string;
}

export function CuisineSelector({ registration, error }: CuisineSelectorProps) {
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.cuisines.all,
    queryFn: () => apiClient.getCuisines({ pageSize: 100 }),
    staleTime: 5 * 60 * 1000,
  });

  const cuisines = data?.items ?? [];

  return (
    <div>
      <label
        htmlFor="cuisine"
        className="mb-1.5 block text-sm font-medium text-foreground"
      >
        Cuisine <span className="text-xs text-muted-foreground">(optional)</span>
      </label>

      <div className="relative">
        <select
          {...registration}
          id="cuisine"
          disabled={isLoading}
          aria-invalid={!!error}
          aria-describedby={error ? 'cuisine-error' : undefined}
          className={[
            'h-11 w-full appearance-none rounded-lg border bg-card px-3 pr-9 text-sm text-foreground',
            'focus:outline-none focus:ring-2 focus:ring-ring transition-colors',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error ? 'border-destructive focus:ring-destructive' : 'border-border',
          ].join(' ')}
        >
          <option value="">Any cuisine</option>
          {cuisines.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <svg
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {error && (
        <p id="cuisine-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
