'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';

import { Button } from '@/components/shared/button';

interface EmptyStateProps {
  title?: string;
  message?: string;
  suggestions?: string[];
  onModify?: () => void;
}

const DEFAULT_SUGGESTIONS = [
  'Try a different neighbourhood — e.g. Indiranagar or HSR Layout',
  'Lower the minimum rating to 3.5 or 4.0',
  'Remove cuisine or price filters to broaden results',
];

export function EmptyState({
  title = 'No restaurants found',
  message = 'Your search filters returned no results.',
  suggestions = DEFAULT_SUGGESTIONS,
  onModify,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center gap-6 rounded-xl border border-border bg-muted/40 px-6 py-14 text-center"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-muted-foreground"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
          <line x1="11" y1="8" x2="11" y2="14" />
          <line x1="8" y1="11" x2="14" y2="11" />
        </svg>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>

      {suggestions.length > 0 && (
        <div className="w-full max-w-sm rounded-lg border border-border bg-card p-4 text-left">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Suggestions
          </p>
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <li key={s} className="flex items-start gap-2 text-sm text-foreground">
                <span className="mt-0.5 text-primary" aria-hidden="true">→</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-3">
        {onModify ? (
          <Button variant="primary" size="sm" onClick={onModify}>
            Modify Search
          </Button>
        ) : (
          <Link
            href="/recommend"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-all hover:opacity-90"
          >
            New Search
          </Link>
        )}
      </div>
    </motion.div>
  );
}
