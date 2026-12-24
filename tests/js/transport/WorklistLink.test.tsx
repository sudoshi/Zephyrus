import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Discharge from '@/Pages/Transport/Discharge';
import * as hooks from '@/features/transport/hooks';

vi.mock('@inertiajs/react', () => ({ Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('@/Pages/Transport/TransportLayout', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/features/transport/hooks');

describe('transport worklist opened from a discharge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.values(hooks).forEach((hook) => vi.mocked(hook as () => unknown).mockReturnValue({ data: undefined, mutate: vi.fn() }));
    vi.mocked(hooks.useTransportRequests).mockReturnValue({ data: { pages: [{ items: [] }] }, isLoading: false, isError: false } as never);
  });

  it('asks for that encounter and says when it has no open request here', () => {
    window.history.replaceState({}, '', '/transport/discharge?encounterId=42');
    render(<Discharge />);
    expect(hooks.useTransportRequests).toHaveBeenCalledWith('discharge', 'active', 42);
    expect(screen.getByRole('status')).toHaveTextContent('Encounter 42 is not on this transport worklist.');
    expect(screen.getByRole('link', { name: 'Show all encounters' })).toHaveAttribute('href', '/transport/discharge');
  });

  it('ignores a malformed encounter', () => {
    window.history.replaceState({}, '', '/transport/discharge?encounterId=abc');
    render(<Discharge />);
    expect(hooks.useTransportRequests).toHaveBeenCalledWith('discharge', 'active', null);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
