'use client';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface RatingSelectorProps {
  registration: UseFormRegisterReturn;
  error?: string;
}

const RATINGS = [3.0, 3.5, 4.0, 4.5, 5.0];

export function RatingSelector({ registration, error }: RatingSelectorProps) {
  return (
    <div>
      <label
        htmlFor="minRating"
        className="mb-1.5 block text-sm font-medium text-foreground"
      >
        Minimum Rating <span className="text-destructive" aria-hidden="true">*</span>
      </label>

      <div className="relative">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        >
          ⭐
        </span>
        <select
          {...registration}
          id="minRating"
          aria-invalid={!!error}
          aria-describedby={error ? 'minRating-error' : undefined}
          className={[
            'h-11 w-full appearance-none rounded-lg border bg-card pl-9 pr-9 text-sm text-foreground',
            'focus:outline-none focus:ring-2 focus:ring-ring transition-colors',
            error ? 'border-destructive focus:ring-destructive' : 'border-border',
          ].join(' ')}
        >
          <option value="">Select minimum rating</option>
          {RATINGS.map((r) => (
            <option key={r} value={r}>
              {r.toFixed(1)}+ stars
            </option>
          ))}
        </select>

        {/* Custom caret */}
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
        <p id="minRating-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
