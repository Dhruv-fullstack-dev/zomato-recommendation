// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RecommendationSearchForm } from '@/components/search/recommendation-search-form';

import type * as TanstackQuery from '@tanstack/react-query';

vi.mock('framer-motion', () => ({
  motion: {
    form: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
      <form {...props}>{children}</form>
    ),
    div: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof TanstackQuery>();
  return {
    ...actual,
    useQuery: vi.fn().mockReturnValue({ data: undefined, isLoading: false }),
  };
});

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('RecommendationSearchForm', () => {
  const onSubmit = vi.fn();

  beforeEach(() => {
    onSubmit.mockReset();
  });

  it('renders all required fields', () => {
    render(<RecommendationSearchForm onSubmit={onSubmit} />, { wrapper });
    expect(screen.getByLabelText(/location/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/minimum rating/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/cuisine/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /get ai recommendations/i })).toBeInTheDocument();
  });

  it('shows validation errors when submitted empty', async () => {
    const user = userEvent.setup();
    render(<RecommendationSearchForm onSubmit={onSubmit} />, { wrapper });
    await user.click(screen.getByRole('button', { name: /get ai recommendations/i }));
    await waitFor(() => {
      expect(screen.getByText(/please enter a location/i)).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('calls onSubmit with correct location and rating when form is valid', async () => {
    const user = userEvent.setup();
    render(<RecommendationSearchForm onSubmit={onSubmit} />, { wrapper });

    await user.type(screen.getByLabelText(/location/i), 'Koramangala');
    await user.selectOptions(screen.getByLabelText(/minimum rating/i), '4');
    await user.click(screen.getByRole('button', { name: /get ai recommendations/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const [submitted] = onSubmit.mock.calls[0] as [{ location: string; minRating: number }];
    expect(submitted.location).toBe('Koramangala');
    expect(submitted.minRating).toBe(4);
  });

  it('shows loading state on submit button', () => {
    render(<RecommendationSearchForm onSubmit={onSubmit} loading={true} />, { wrapper });
    const btn = screen.getByRole('button', { name: /finding restaurants/i });
    expect(btn).toBeDisabled();
  });

  it('renders price range buttons', () => {
    render(<RecommendationSearchForm onSubmit={onSubmit} />, { wrapper });
    expect(screen.getByRole('button', { name: /any/i })).toBeInTheDocument();
    expect(screen.getByText(/₹300–₹600/)).toBeInTheDocument();
  });

  it('marks price button as pressed when selected', async () => {
    const user = userEvent.setup();
    render(<RecommendationSearchForm onSubmit={onSubmit} />, { wrapper });
    const btn = screen.getByRole('button', { name: /₹300–₹600/ });
    await user.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies default values when provided', () => {
    render(
      <RecommendationSearchForm
        onSubmit={onSubmit}
        defaultValues={{ location: 'Indiranagar', minRating: 4 }}
      />,
      { wrapper },
    );
    expect(screen.getByLabelText(/location/i)).toHaveValue('Indiranagar');
  });
});
