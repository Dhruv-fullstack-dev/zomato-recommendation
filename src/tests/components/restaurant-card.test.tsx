// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RestaurantCard } from '@/components/restaurant/restaurant-card';
import type { Recommendation } from '@/services/recommendation/types';
import { makeRestaurantRow } from '@/tests/fixtures/restaurants.fixture';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const mockRec: Recommendation = {
  rank: 1,
  restaurant: makeRestaurantRow({ id: 'r-1', name: 'Spice Garden', rating: 4.5, votes: 1200 }),
  cuisines: ['North Indian', 'Mughlai'],
  score: 0.92,
  explanation: 'Excellent ratings with consistent positive reviews.',
};

describe('RestaurantCard', () => {
  it('renders restaurant name', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText('Spice Garden')).toBeInTheDocument();
  });

  it('shows rank badge', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('shows rating', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText('4.5')).toBeInTheDocument();
  });

  it('shows cuisines as badges', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText('North Indian')).toBeInTheDocument();
    expect(screen.getByText('Mughlai')).toBeInTheDocument();
  });

  it('shows explanation snippet', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText(/excellent ratings/i)).toBeInTheDocument();
  });

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={onClick} />);
    await user.click(screen.getByRole('article'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('shows cost for two badge', () => {
    const rec: Recommendation = {
      ...mockRec,
      restaurant: makeRestaurantRow({ cost_for_two: 500 }),
    };
    render(<RestaurantCard recommendation={rec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText(/₹500 for 2/)).toBeInTheDocument();
  });

  it('shows votes badge', () => {
    render(<RestaurantCard recommendation={mockRec} rank={1} onClick={vi.fn()} />);
    expect(screen.getByText(/votes/i)).toBeInTheDocument();
  });
});
