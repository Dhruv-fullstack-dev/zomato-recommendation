'use client';

import { motion } from 'framer-motion';

import { Button } from '@/components/shared/button';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  onReset?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'We had trouble finding restaurants. Please try again.',
  onRetry,
  onReset,
}: ErrorStateProps) {
  return (
    <motion.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center gap-5 rounded-xl border border-destructive/20 bg-destructive/5 px-6 py-12 text-center"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-destructive"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>

      <div className="flex gap-3">
        {onRetry && (
          <Button variant="primary" size="sm" onClick={onRetry}>
            Try Again
          </Button>
        )}
        {onReset && (
          <Button variant="outline" size="sm" onClick={onReset}>
            New Search
          </Button>
        )}
      </div>
    </motion.div>
  );
}
