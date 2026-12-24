import { fetchPatientJourney } from '@/features/patientFlowNavigator/journey';
import type { PatientJourney } from '@/features/patientFlowNavigator/journeySchemas';
import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  fetchPatientFlowSummary,
  fetchPatientFlowLocations,
  fetchPatientFlowBarriers,
  fetchPatientFlowProjections,
  fetchPatientFlowOccupancy,
} from '@/features/patientFlowNavigator/api';
import type {
  FlowLens,
  PatientFlowSummary,
  PatientFlowLocations,
  NavigatorBarrier,
  ProjectionItem,
  OccupancyInsight,
} from '@/features/patientFlowNavigator/types';
import { fetchRoundRuns, fetchRoundScene } from '@/features/virtualRounds/api';
import { runsResponseSchema, sceneResponseSchema } from '@/features/virtualRounds/schemas';
import { findOpenRun, type RoundStop } from '@/features/virtualRounds/roundsScene';
import type { Space } from './hospitalDirectory';
import { isToken, type TraceEvent } from './journeys';

interface Data {
  summary: PatientFlowSummary;
  locations: PatientFlowLocations;
  spaces: Space[];
  events: TraceEvent[];
  plans: ProjectionItem[] | null;
  barriers: NavigatorBarrier[] | null;
  stops: RoundStop[];
  now: number;
}
async function rounds(persona?: string) {
  const runs = runsResponseSchema.parse(await fetchRoundRuns());
  const run = findOpenRun(runs.data);
  if (!run) return [];
  return sceneResponseSchema.parse(await fetchRoundScene(run.run_uuid, persona)).data.stops;
}
export async function readHistory(signal: AbortSignal, persona?: string) {
  const events: TraceEvent[] = [];
  let cursor: string | null = null;
  do {
    const page: { events: TraceEvent[]; next: string | null } = (
      await axios.get('/api/patient-flow/events', {
        params: { persona, trace: 1, limit: 5000, cursor },
        signal,
      })
    ).data;
    if (
      !Array.isArray(page.events) ||
      page.events.some((e) => !isToken(e.patient_id)) ||
      (page.next && page.next === cursor)
    )
      throw Error('Invalid history');
    events.push(...page.events);
    cursor = page.next;
  } while (cursor);
  return events.sort(
    (a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.event_id.localeCompare(b.event_id),
  );
}
export function useHospitalData(lens: FlowLens | null) {
  const [data, setData] = useState<Data | null>(null),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  const persona = lens?.role_id,
    aggregate = lens?.patient_dots === 'none';
  const forecasts = !lens || (lens.layers.includes('projections') && lens.projection_kinds.length > 0);
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    let timer: number,
      loading = false,
      previous: Data | undefined,
      historyRead = 0;
    async function refresh() {
      if (loading || signal.aborted) return;
      loading = true;
      try {
        const summary = await fetchPatientFlowSummary(persona);
        if (!summary.source || !summary.model_url) throw Error('Missing source');
        const same =
          previous &&
          previous.summary.epoch?.epoch === summary.epoch?.epoch &&
          summary.model_url === previous.summary.model_url;
        const cached =
          lens?.patient_dots === 'full' &&
          same &&
          previous?.summary.normalized_events === summary.normalized_events &&
          previous?.summary.max_occurred_at === summary.max_occurred_at &&
          Date.now() - historyRead < 300000;
        const [spaces, locations, events, plans, barriers, stops] = await Promise.all([
          same
            ? previous!.spaces
            : import('./NavigatorScene').then((m) => m.loadDirectory(summary.model_url, signal)),
          same ? previous!.locations : fetchPatientFlowLocations(persona),
          aggregate ? [] : cached ? previous!.events : readHistory(signal, persona),
          forecasts
            ? fetchPatientFlowProjections({ persona })
                .then((r) => r.projections ?? null)
                .catch(() => null)
            : [],
          fetchPatientFlowBarriers()
            .then((r) => r.open_barriers ?? null)
            .catch(() => null),
          aggregate ? [] : rounds(persona).catch(() => []),
        ]);
        if (signal.aborted) return;
        if (!cached) historyRead = Date.now();
        previous = { summary, spaces, locations, events, plans, barriers, stops, now: Date.now() };
        setData(previous);
        setFailed(false);
      } catch (error) {
        if (signal.aborted) return;
        if (axios.isAxiosError(error) && [401, 403, 419].includes(error.response?.status ?? 0)) {
          previous = undefined;
          setData(null);
        }
        setFailed(true);
      } finally {
        loading = false;
        if (!signal.aborted)
          timer = window.setTimeout(() => {
            if (!document.hidden) void refresh();
          }, 30000);
      }
    }
    const visible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void refresh();
      }
    };
    document.addEventListener('visibilitychange', visible);
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [persona, aggregate, forecasts, retry, lens?.patient_dots]);
  return { data, failed, reload: () => setRetry((n) => n + 1) };
}
export function useCensus(at: number, lens: FlowLens | null, enabled: boolean) {
  const [result, setResult] = useState<{ at: number; rows: OccupancyInsight[] | null }>();
  useEffect(() => {
    if (!enabled || !lens) return;
    let ignore = false;
    const timer = setTimeout(() => {
      fetchPatientFlowOccupancy({ asOf: new Date(at).toISOString(), persona: lens.role_id, limit: 20000 })
        .then((r) => {
          if (!ignore) setResult({ at, rows: Date.parse(r.asOf) === at ? r.occupancy : null });
        })
        .catch(() => {
          if (!ignore) setResult({ at, rows: null });
        });
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [at, lens, enabled]);
  return enabled && result?.at === at ? result.rows : undefined;
}

// Patient-level detail is independently authorized and audited. Fail closed
// on a role, patient or epoch mismatch, including a late network response.
export function useJourneyDetail(
  ref: string | null,
  persona: string | undefined,
  epoch: string | undefined,
  refresh: number,
) {
  const [resolved, setResolved] = useState<{ ref: string; value: PatientJourney | null }>();
  useEffect(() => {
    if (!ref) {
      setResolved(undefined);
      return;
    }
    let current = true;
    void fetchPatientJourney({ patientContextRef: ref, persona }).then((result) => {
      if (!current) return;
      const j = result.kind === 'ok' ? result.journey : null;
      const authorized =
        j?.patient.detail_authorized &&
        j.patient.patient_context_ref === ref &&
        (!persona || j.lens.role_id === persona) &&
        (!epoch || epoch === j.epoch?.epoch);
      setResolved({ ref, value: authorized ? j : null });
    });
    return () => {
      current = false;
    };
  }, [ref, persona, epoch, refresh]);
  return resolved?.ref === ref ? resolved.value : undefined;
}
