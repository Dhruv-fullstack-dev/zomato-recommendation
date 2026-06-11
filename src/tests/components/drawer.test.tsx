// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Drawer } from '@/components/shared/drawer';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      onClick,
      ...rest
    }: {
      children: ReactNode;
      onClick?: () => void;
      [key: string]: unknown;
    }) => (
      <div onClick={onClick} {...rest}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe('Drawer', () => {
  it('does not render when closed', () => {
    render(<Drawer open={false} onClose={vi.fn()} title="Test"><p>content</p></Drawer>);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders dialog when open', () => {
    render(<Drawer open={true} onClose={vi.fn()} title="Test Drawer"><p>content</p></Drawer>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Test Drawer')).toBeInTheDocument();
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('calls onClose when close button clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Drawer open={true} onClose={onClose} title="Test"><p>content</p></Drawer>);
    await user.click(screen.getByRole('button', { name: /close drawer/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('renders backdrop element with aria-hidden', () => {
    const { container } = render(
      <Drawer open={true} onClose={vi.fn()} title="Test"><p>content</p></Drawer>,
    );
    const backdrop = container.querySelector('[aria-hidden="true"]');
    expect(backdrop).not.toBeNull();
  });

  it('has aria-modal attribute', () => {
    render(<Drawer open={true} onClose={vi.fn()} title="Accessible"><p>x</p></Drawer>);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });
});
