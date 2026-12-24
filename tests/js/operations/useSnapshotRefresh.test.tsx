import { act, renderHook } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';

type Handler = (event: { preventDefault: () => void; detail: unknown }) => void;
interface ReloadOptions {
  only: string[];
  onSuccess: () => void;
  onFinish: (visit: { cancelled?: boolean; interrupted?: boolean }) => void;
}

const handlers = new Map<string, Handler>();
const lastReload = () => vi.mocked(router.reload).mock.lastCall![0] as unknown as ReloadOptions;
const request = (partial: string) => ({ config: { headers: { 'X-Inertia-Partial-Data': partial } } });

describe('useSnapshotRefresh', () => {
  beforeEach(() => {
    handlers.clear();
    vi.mocked(router.reload).mockReset();
    vi.mocked(router.on).mockReset().mockImplementation(((type: string, handler: Handler) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    }) as unknown as typeof router.on);
  });

  it('asks only for the named props and clears busy on success', () => {
    const { result } = renderHook(() => useSnapshotRefresh(['roomStatus']));
    act(() => result.current.refresh());
    expect(lastReload().only).toEqual(['roomStatus']);
    expect(result.current.refreshing).toBe(true);
    act(() => { lastReload().onSuccess(); lastReload().onFinish({}); });
    expect(result.current).toMatchObject({ refreshing: false, failed: false });
    expect(handlers.size).toBe(0);
  });

  // Inertia reports neither an HTTP error nor a dropped connection to onError.
  it.each([
    ['invalid', { response: request('roomStatus') }],
    ['exception', { exception: request('roomStatus') }],
  ])('reports an %s response in the page, then recovers on retry', (type, detail) => {
    const { result } = renderHook(() => useSnapshotRefresh(['roomStatus']));
    act(() => result.current.refresh());
    const preventDefault = vi.fn();
    act(() => { handlers.get(type)!({ preventDefault, detail }); lastReload().onFinish({}); });
    expect(preventDefault).toHaveBeenCalled();
    expect(result.current).toMatchObject({ refreshing: false, failed: true });

    act(() => result.current.refresh());
    expect(result.current.failed).toBe(false);
    act(() => { lastReload().onSuccess(); lastReload().onFinish({}); });
    expect(result.current.failed).toBe(false);
  });

  it('leaves the failure of an unrelated visit to Inertia', () => {
    const { result } = renderHook(() => useSnapshotRefresh(['roomStatus']));
    act(() => result.current.refresh());
    const preventDefault = vi.fn();
    handlers.get('invalid')!({ preventDefault, detail: { response: { config: { headers: {} } } } });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('does not call a cancelled refresh a failure', () => {
    const { result } = renderHook(() => useSnapshotRefresh(['roomStatus']));
    act(() => result.current.refresh());
    act(() => lastReload().onFinish({ interrupted: true }));
    expect(result.current).toMatchObject({ refreshing: false, failed: false });
  });
});
