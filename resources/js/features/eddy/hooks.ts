import { useMutation } from '@tanstack/react-query';
import { usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import type { PageProps } from '@/types';
import { sendEddyChat } from './api';

export interface EddyContext {
  surface: string;      // one of the backend SURFACES; normalized server-side
  pageContext: string;  // the Inertia component name (machine id)
  route: string;
  roles: string[];
  /** PHI-free active screen metadata forwarded to Eddy's prompt boundary. */
  pageData: Record<string, unknown>;
}

/** Map the current route to a backend surface. Unknown → 'chat' (server re-normalizes). */
function surfaceFromUrl(url: string): string {
  const path = url.split('?')[0];
  if (path.startsWith('/rtdc')) return 'rtdc';
  if (path.startsWith('/perioperative') || path.startsWith('/periop')) return 'periop';
  if (path.startsWith('/transport')) return 'transport';
  if (path.startsWith('/evs')) return 'evs';
  if (path.startsWith('/staffing')) return 'staffing';
  if (path.startsWith('/improvement')) return 'improvement';
  if (path.startsWith('/ed')) return 'ed';
  if (path.startsWith('/dashboard') || path === '/') return 'command_center';
  return 'chat';
}

/**
 * Extract only safe, aggregate/structural screen hints from Inertia page props.
 * Never copies patient lists, free-text notes, or raw records into page_data.
 */
function extractSafePageData(url: string, component: string, props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {
    route: url.split('?')[0],
    component,
  };

  const query = url.includes('?') ? new URLSearchParams(url.split('?')[1]) : null;
  if (query) {
    for (const key of ['scope', 'unit', 'floor', 'facility', 'view', 'tab', 'range']) {
      const val = query.get(key);
      if (val) out[key] = val.slice(0, 64);
    }
  }

  // Forward explicit data-trust provenance fields if present on the page payload.
  for (const key of ['dataSource', 'source', 'observedAt', 'generatedAt', 'demoMode']) {
    const val = props[key];
    if (typeof val === 'string' || typeof val === 'boolean') {
      out[key] = val;
    }
  }
  if (Array.isArray(props.simulatedFields) && props.simulatedFields.length > 0) {
    out.simulatedFields = props.simulatedFields
      .filter((item): item is string => typeof item === 'string')
      .slice(0, 12);
  }

  return out;
}

/** Capture what the operator is currently viewing, Inertia-native. */
export function useEddyContext(): EddyContext {
  const page = usePage<PageProps>();
  return useMemo(
    () => ({
      surface: surfaceFromUrl(page.url),
      pageContext: page.component,
      route: page.url,
      roles: page.props.auth?.roles ?? page.props.auth?.user?.roles ?? [],
      pageData: extractSafePageData(page.url, page.component, page.props as unknown as Record<string, unknown>),
    }),
    [page.url, page.component, page.props],
  );
}

export function useEddyChat() {
  return useMutation({ mutationFn: sendEddyChat });
}
