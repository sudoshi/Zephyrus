import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AttentionList } from '@/Components/cockpit/AttentionList';
import type { CockpitAttentionItem } from '@/types/cockpit';

const acknowledge = vi.hoisted(() => vi.fn());
vi.mock('@/features/cockpit/api', () => ({ acknowledgeCockpitAlert: acknowledge }));

const item = (over: Partial<CockpitAttentionItem>): CockpitAttentionItem => ({
  key: 'ed.nedocs',
  label: 'NEDOCS',
  status: 'crit',
  display: '150',
  detail: 'Severe crowding',
  target: '100',
  owner: 'Emergency operations',
  domain: 'ed',
  paged: true,
  ...over,
});

describe('AttentionList', () => {
  beforeEach(() => { acknowledge.mockReset(); });

  it('says what, why, who owns it and the next step for each item', () => {
    const onDrill = vi.fn();
    render(<AttentionList items={[item({})]} onDrill={onDrill} />);

    const row = screen.getByRole('listitem');
    expect(within(row).getByText('Critical')).toBeInTheDocument();
    expect(within(row).getByText('NEDOCS')).toBeInTheDocument();
    expect(within(row).getByText('150')).toBeInTheDocument();
    expect(within(row).getByText('Target 100 · Severe crowding')).toBeInTheDocument();
    expect(within(row).getByText('Emergency operations')).toBeInTheDocument();

    fireEvent.click(within(row).getByRole('button', { name: 'Open emergency detail for NEDOCS' }));
    expect(onDrill).toHaveBeenCalledWith('ed');
    expect(screen.getByText('1 critical · most serious first')).toBeInTheDocument();
  });

  it('says an owner or target is not recorded instead of inventing one', () => {
    render(<AttentionList items={[item({ owner: null, target: null, detail: null, status: 'warn' })]} />);

    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    expect(screen.getByText('No target recorded')).toBeInTheDocument();
    expect(screen.getByText('Warning')).toBeInTheDocument();
  });

  it('lets a person take ownership of an open alert', async () => {
    acknowledge.mockResolvedValue({ id: 9, acknowledgedAt: 'now', acknowledgedBy: 'R. Vale' });
    render(<AttentionList items={[item({ alertId: 9 })]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge and take ownership: NEDOCS' }));
    expect(acknowledge).toHaveBeenCalledWith(9);
    await waitFor(() => expect(screen.getByText('R. Vale')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Acknowledge/ })).toBeNull();
  });

  it('puts the failed acknowledgement back and says so', async () => {
    acknowledge.mockRejectedValue(new Error('offline'));
    render(<AttentionList items={[item({ alertId: 9 })]} />);

    fireEvent.click(screen.getByRole('button', { name: /Acknowledge/ }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Not acknowledged. Try again.'));
    expect(screen.getByRole('button', { name: /Acknowledge/ })).toBeInTheDocument();
  });

  it('shows the first five and expands on request', () => {
    const items = Array.from({ length: 8 }, (_, i) => item({ key: `k${i}`, label: `Measure ${i}`, status: i < 2 ? 'crit' : 'warn' }));
    render(<AttentionList items={items} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText('2 critical · 6 warning · most serious first')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
  });

  it('has no controls on the wall display', () => {
    render(<AttentionList items={[item({ alertId: 9, actionLabel: 'Surge plan' })]} wall onDrill={() => {}} onDraft={() => {}} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('NEDOCS')).toBeInTheDocument();
  });

  it('does not claim that nothing needs action beyond what it can judge', () => {
    render(<AttentionList items={[]} />);

    expect(screen.getByText('Nothing outside its band')).toBeInTheDocument();
    expect(screen.getByText(/Measures without a band are not judged here/)).toBeInTheDocument();
  });
});
