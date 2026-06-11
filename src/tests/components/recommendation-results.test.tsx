// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RecommendationResults } from '@/components/recommendation/recommendation-results';
import type { RecommendationResponse } from '@/services/recommendation/types';
import { makeRestaurantRow } from '@/tests/fixtures/restaurants.fixture';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/shared/drawer', () => ({
  Drawer: ({
    open,
    title,
    children,
    onClose,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    ) : null,
}));

const makeResponse = (overrides: Partial<RecommendationResponse> = {}): RecommendationResponse => ({
  recommendations: [
    {
      rank: 1,
      restaurant: makeRestaurantRow({ id: 'r-1', name: 'Spice Garden', rating: 4.5 }),
      cuisines: ['North Indian'],
      score: 0.9,
      explanation: 'Great place for spicy food.',
    },
    {
      rank: 2,
      restaurant: makeRestaurantRow({ id: 'r-2', name: 'Green Leaf', rating: 4.2 }),
      cuisines: ['South Indian'],
      score: 0.8,
      explanation: 'Fresh vegetarian options.',
    },
  ],
  totalMatches: 10,
  generatedAt: new Date().toISOString(),
  aiGenerated: true,
  ...overrides,
});

describe('RecommendationResults', () => {
  it('renders all recommendation cards', () => {
    render(<RecommendationResults data={makeResponse()} />);
    expect(screen.getByText('Spice Garden')).toBeInTheDocument();
    expect(screen.getByText('Green Leaf')).toBeInTheDocument();
  });

  it('shows result count', () => {
    render(<RecommendationResults data={makeResponse()} />);
    expect(screen.getByText(/2 recommendations/i)).toBeInTheDocument();
  });

  it('shows AI badge when aiGenerated true', () => {
    render(<RecommendationResults data={makeResponse({ aiGenerated: true })} />);
    expect(screen.getByText(/ai-ranked/i)).toBeInTheDocument();
  });

  it('shows deterministic badge when aiGenerated false', () => {
    render(<RecommendationResults data={makeResponse({ aiGenerated: false })} />);
    expect(screen.getByText(/deterministic/i)).toBeInTheDocument();
  });

  it('shows total matches when greater than results', () => {
    render(<RecommendationResults data={makeResponse({ totalMatches: 10 })} />);
    expect(screen.getByText(/from 10 matches/i)).toBeInTheDocument();
  });

  it('opens drawer when card is clicked', async () => {
    const user = userEvent.setup();
    render(<RecommendationResults data={makeResponse()} />);
    await user.click(screen.getAllByRole('article')[0]);
    expect(screen.getByRole('dialog', { name: 'Spice Garden' })).toBeInTheDocument();
  });

  it('closes drawer when close button clicked', async () => {
    const user = userEvent.setup();
    render(<RecommendationResults data={makeResponse()} />);
    await user.click(screen.getAllByRole('article')[0]);
    await user.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders section with accessible label', () => {
    render(<RecommendationResults data={makeResponse()} />);
    expect(screen.getByRole('region', { name: /recommendation results/i })).toBeInTheDocument();
  });
});
