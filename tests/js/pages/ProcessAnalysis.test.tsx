import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Process from '@/Pages/Improvement/Process';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/Components/Process/ProcessFlowDiagram', () => ({ default: () => <div>process diagram</div> }));
vi.mock('@/Components/Process/VariantsViewPanel', () => ({ default: () => <div>variant panel</div> }));
vi.mock('@/Contexts/DarkModeContext', () => ({ useDarkMode: () => ({ isDarkMode: true }) }));

const fetchMock = vi.fn();

describe('Process analysis', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/improvement/process');
    fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ nodes: [], edges: [] }) });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows no evidence, and requests none, when sample maps are not enabled', () => {
    render(<Process sampleEvidence={false} savedLayout={null} />);
    expect(screen.getByText(/No process evidence is connected/)).toBeVisible();
    expect(screen.queryByText('process diagram')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats an absent flag as not enabled', () => {
    render(<Process savedLayout={null} />);
    expect(screen.getByText(/No process evidence is connected/)).toBeVisible();
  });

  it('labels sample maps on every tab and withdraws the unfinished ones', async () => {
    render(<Process sampleEvidence savedLayout={null} />);
    expect(screen.getByText(/Sample data · Illustrative process maps/)).toBeVisible();
    await waitFor(() => expect(screen.getByText('process diagram')).toBeVisible());
    expect(screen.queryByRole('button', { name: /Statistics|Optimization/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Process Variants' }));
    expect(screen.getByText('variant panel')).toBeVisible();
    expect(screen.getByText(/Sample data · Illustrative process maps/)).toBeVisible();
  });

  it.each(['statistics', 'optimization'])('sends an old ?tab=%s bookmark to the process map', async (tab) => {
    window.history.replaceState({}, '', `/improvement/process?tab=${tab}`);
    render(<Process sampleEvidence savedLayout={null} />);
    await waitFor(() => expect(screen.getByText('process diagram')).toBeVisible());
    expect(new URL(window.location.href).searchParams.get('tab')).toBe('process-map');
  });

  it('offers one retry and no diagram when the map cannot be loaded', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    render(<Process sampleEvidence savedLayout={null} />);
    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
    expect(screen.queryByText('process diagram')).toBeNull();
  });
});
