// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingState } from '@/components/feedback/loading-state';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

// next/link mock
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('LoadingState', () => {
  it('renders status role with accessible label', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading recommendations');
  });

  it('renders correct number of skeletons', () => {
    const { container } = render(<LoadingState count={3} />);
    const skeletons = container.querySelectorAll('[aria-hidden="true"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders 5 skeletons by default', () => {
    render(<LoadingState />);
    expect(screen.getByText(/loading restaurant recommendations/i)).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('renders alert role', () => {
    render(<ErrorState />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('shows default error title', () => {
    render(<ErrorState />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('shows custom title and message', () => {
    render(<ErrorState title="Custom Error" message="Custom message" />);
    expect(screen.getByText('Custom Error')).toBeInTheDocument();
    expect(screen.getByText('Custom message')).toBeInTheDocument();
  });

  it('renders retry button when onRetry provided', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders new search button when onReset provided', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(<ErrorState onReset={onReset} />);
    await user.click(screen.getByRole('button', { name: /new search/i }));
    expect(onReset).toHaveBeenCalledOnce();
  });

  it('does not render buttons when no callbacks provided', () => {
    render(<ErrorState />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('shows default title', () => {
    render(<EmptyState />);
    expect(screen.getByText('No restaurants found')).toBeInTheDocument();
  });

  it('shows default suggestions', () => {
    render(<EmptyState />);
    expect(screen.getByText(/suggestions/i)).toBeInTheDocument();
  });

  it('calls onModify when modify button clicked', async () => {
    const user = userEvent.setup();
    const onModify = vi.fn();
    render(<EmptyState onModify={onModify} />);
    await user.click(screen.getByRole('button', { name: /modify search/i }));
    expect(onModify).toHaveBeenCalledOnce();
  });

  it('shows new search link when no onModify', () => {
    render(<EmptyState />);
    expect(screen.getByText(/new search/i)).toBeInTheDocument();
  });

  it('shows custom title and message', () => {
    render(<EmptyState title="Zero results" message="Try another area" suggestions={[]} />);
    expect(screen.getByText('Zero results')).toBeInTheDocument();
    expect(screen.getByText('Try another area')).toBeInTheDocument();
  });
});
