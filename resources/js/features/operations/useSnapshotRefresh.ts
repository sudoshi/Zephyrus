import { useState } from 'react';
import { router } from '@inertiajs/react';

interface PartialRequest {
  config?: { headers?: Record<string, unknown> };
}

export interface SnapshotRefresh {
  refreshing: boolean;
  /** The last refresh did not complete, so the page still shows the older snapshot. */
  failed: boolean;
  refresh: () => void;
}

/**
 * Reload part of an Inertia page and report failure in place.
 *
 * Inertia's `onError` covers validation errors only. An HTTP error raises
 * `invalid` (and opens an HTML overlay) and a dropped connection raises
 * `exception`; without these listeners the button would reset over old data as
 * if the refresh had worked.
 */
export function useSnapshotRefresh(only: string[]): SnapshotRefresh {
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = () => {
    let succeeded = false;
    setRefreshing(true);
    setFailed(false);

    const isOurs = (request: unknown) =>
      (request as PartialRequest | undefined)?.config?.headers?.['X-Inertia-Partial-Data'] === only.join(',');
    const unsubscribe = [
      router.on('invalid', (event) => { if (isOurs(event.detail.response)) event.preventDefault(); }),
      router.on('exception', (event) => { if (isOurs(event.detail.exception)) event.preventDefault(); }),
    ];

    router.reload({
      only,
      onSuccess: () => { succeeded = true; },
      onFinish: (visit) => {
        unsubscribe.forEach((stop) => stop());
        setRefreshing(false);
        if (!succeeded && !visit.cancelled && !visit.interrupted) setFailed(true);
      },
    });
  };

  return { refreshing, failed, refresh };
}
