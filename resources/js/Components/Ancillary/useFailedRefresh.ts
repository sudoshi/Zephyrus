import { useCallback, useContext, useSyncExternalStore } from 'react';
import { notifyManager, QueryClientContext, type QueryClient } from '@tanstack/react-query';

/** When the oldest figures on screen were loaded, if a query showing them failed to refresh. */
function failedSince(client: QueryClient | undefined): number | null {
  const loadedAt = (client?.getQueryCache().findAll({ type: 'active' }) ?? [])
    .filter(({ state }) => state.status === 'error' && state.data !== undefined)
    .map(({ state }) => state.dataUpdatedAt);

  return loadedAt.length > 0 ? Math.min(...loadedAt) : null;
}

/** Polled pages keep their last figures when a refresh fails, so the page has to say so. */
export function useFailedRefresh(): number | null {
  const client = useContext(QueryClientContext);
  const subscribe = useCallback(
    (notify: () => void) => client?.getQueryCache().subscribe(notifyManager.batchCalls(notify)) ?? (() => undefined),
    [client],
  );

  return useSyncExternalStore(subscribe, () => failedSince(client), () => null);
}
