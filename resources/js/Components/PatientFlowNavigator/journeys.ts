import type {
  PatientFlowEvent,
  ProjectionItem,
  PatientFlowLocations,
  PatientVisibleState,
  FlowLens,
  OccupancyInsight,
} from '@/features/patientFlowNavigator/types';
import { buildOccupancyInsights } from '@/features/patientFlowNavigator/occupancyInsights';
import type { indexHospital } from './hospitalFlow';
import type { Space } from './hospitalDirectory';

export type TraceEvent = PatientFlowEvent & {
  simulatedFields?: string[];
  cancellation_of_event_id?: string | null;
  simulated?: boolean;
};
type Index = ReturnType<typeof indexHospital>;
export const isToken = (s?: string | null): s is string => !!s && /^ptok_[A-Za-z0-9]{24}$/.test(s);
const terminal = (e: TraceEvent) => ['discharge', 'cancel_admit'].includes(e.event_type);
const planned = (e: TraceEvent) => e.event_type === 'preadmit' || e.fhir_encounter_status === 'planned';
const date = (e: TraceEvent) => Date.parse(e.occurred_at);
const linkTypes = new Set(['transport_due', 'scheduled_or_case', 'expected_discharge']);
export interface Step {
  time: number;
  title: string;
  from?: string | null;
  to?: string | null;
  note?: string;
  event?: TraceEvent;
  plan?: ProjectionItem;
}
export interface Journey {
  ref: string;
  name: string;
  steps: Step[];
  issues: string[];
  fields?: string[];
}
export function journeys(events: TraceEvent[], plans: ProjectionItem[], index: Index, now: number) {
  const histories = new Map<string, Journey>();
  const get = (ref: string, label?: string) => {
    let j = histories.get(ref);
    if (!j) {
      j = {
        ref,
        name: label && !label.startsWith('ptok_') ? label : 'Patient ' + ref.slice(-6).toUpperCase(),
        steps: [],
        issues: [],
      };
      histories.set(ref, j);
    }
    return j;
  };
  const disallowed = new Set<string>();
  for (const e of events) {
    if (!isToken(e.patient_id)) continue;
    const j = get(e.patient_id, e.patient_display_id);
    if (!e.simulatedFields?.length) disallowed.add(j.ref);
    else j.fields = e.simulatedFields;
    if (e.event_category !== 'movement' || ['update', 'merge_patient'].includes(e.event_type)) continue;
    if (!Number.isFinite(date(e))) {
      j.issues.push('Invalid timestamp');
      continue;
    }
    j.steps.push({
      time: date(e),
      event: e,
      title: e.event_type.replaceAll('_', ' '),
      from: e.from_location,
      to: terminal(e) ? null : e.to_location,
    });
  }
  for (const p of plans) {
    if (!isToken(p.patient_context_ref) || !linkTypes.has(p.kind) || !Number.isFinite(Date.parse(p.t)))
      continue;
    const j = get(p.patient_context_ref);
    j.steps.push({
      time: Date.parse(p.t),
      title: p.label || p.kind.replaceAll('_', ' '),
      plan: p,
      note: [p.confidence, p.owner_role, p.reason].filter(Boolean).join(' · '),
    });
  }
  for (const j of histories.values()) {
    if (disallowed.has(j.ref)) j.fields = undefined;
    j.steps.sort((a, b) => a.time - b.time);
    const known = new Set<string>();
    let previous: Step | undefined;
    for (const s of j.steps) {
      const e = s.event;
      if (!e) continue;
      if (e.event_type.startsWith('cancel_')) {
        if (!e.cancellation_of_event_id || !known.has(e.cancellation_of_event_id))
          s.note = 'Unlinked cancellation';
      } else if (!terminal(e) && e.event_type !== 'departing_tracking') {
        const dest = index.resolve(s.to, e.unit_code);
        if (!s.to || !dest) s.note = 'Location unconfirmed';
        else if (previous?.event && terminal(previous.event) && e.event_type === 'transfer')
          s.note = 'Transfer after discharge without readmission';
        else if (
          previous?.to &&
          s.from &&
          s.from !== previous.to &&
          index.resolve(s.from)?.anchor.code !== index.resolve(previous.to)?.anchor.code
        )
          s.note = 'Origin differs from last location';
        else if (previous?.time === s.time && previous.to !== s.to)
          s.note = 'Conflicting locations at one time';
        else if (e.event_type === 'transfer' && s.from === s.to) s.note = 'Same origin and destination';
      }
      if (s.note) j.issues.push(s.note);
      known.add(e.event_id);
      if (!planned(e) && s.time <= now) previous = s;
    }
    if (j.steps[0]?.event?.event_type === 'transfer') j.issues.push('Missing arrival');
    if (!previous) j.issues.push('No recorded location history');
    else if (j.steps.filter((s) => s.event).length < 2) j.issues.push('Only one movement recorded');
    j.issues = [...new Set(j.issues)];
  }
  // A bed is a single occupancy location. Flag competing reports instead of
  // picking an arbitrary winner or silently moving one patient.
  const occupied = new Map<string, Journey>();
  for (const j of histories.values()) {
    const room = index.resolve(locationAt(positionAt(j, now, now)))?.room;
    if (!room?.bed_code) continue;
    const other = occupied.get(room.bed_code);
    if (other) {
      const warning = 'Conflicting bed assignments';
      if (!other.issues.includes(warning)) other.issues.push(warning);
      j.issues.push(warning);
    }
    occupied.set(room.bed_code, j);
  }
  return histories;
}

// A correction affects the replay only once its own timestamp is reached.
export function positionAt(j: Journey, time: number, now: number) {
  const removed = new Set<string>();
  for (let i = j.steps.length - 1; i >= 0; i--) {
    const s = j.steps[i],
      e = s.event;
    if (!e || s.time > Math.min(time, now) || planned(e) || removed.has(e.event_id)) continue;
    if (e.event_type.startsWith('cancel_') && e.cancellation_of_event_id && !s.note) {
      removed.add(e.cancellation_of_event_id);
      continue;
    }
    return s;
  }
}
export function locationAt(s?: Step) {
  if (
    !s?.event ||
    terminal(s.event) ||
    s.event.event_type === 'departing_tracking' ||
    [
      'Conflicting locations at one time',
      'Unlinked cancellation',
      'Transfer after discharge without readmission',
    ].includes(s.note ?? '')
  )
    return null;
  return s.to ?? null;
}
export function stepLabel(s: Step, now: number) {
  if (s.event?.simulated) return s.time > now ? 'Simulated plan' : 'Simulated';
  if (s.plan) return s.plan.derived || s.plan.kind === 'expected_discharge' ? 'Estimate' : 'Scheduled';
  if (s.event && planned(s.event)) return 'Planned';
  return s.time > now ? 'Future entry' : 'Recorded';
}
export function census(
  list: Journey[],
  at: number,
  now: number,
  locations: PatientFlowLocations,
  lens: FlowLens | null,
  server: OccupancyInsight[] | null,
) {
  const states: PatientVisibleState[] = [];
  const matches = new Map(server?.filter((r) => r.patientContextRef).map((r) => [r.patientContextRef, r]));
  for (const j of list) {
    const s = positionAt(j, at, now),
      code = locationAt(s);
    if (!code || !s?.event) continue;
    const loc = locations[code];
    const xyz = loc?.position_m;
    // Position is unused by the architectural renderer; mapping is exclusively by code.
    states.push({
      patientId: j.ref,
      event: s.event,
      arrivedAt: s.event.occurred_at,
      cameFrom: s.from,
      recent: [],
      position: { x: xyz?.x ?? 0, y: xyz?.y ?? 0, z: xyz?.z ?? 0 },
    });
  }
  return buildOccupancyInsights(states, locations, [], at, lens).insights.map((row, i) => {
    const ref = states[i].patientId;
    const detail = matches.get(ref);
    return detail?.location === row.location ? detail : { ...row, patientContextRef: ref };
  });
}

// Independent rehearsal roster. Each bed has one occupant at a time, including
// earlier cohorts. The input records and the operational census stay untouched.
export function seedJourneys(list: Journey[], spaces: Space[], now: number): TraceEvent[] {
  const beds = spaces.filter(
    (s) => s.category === 'patient_room' && s.bed_code && s.unit_code?.startsWith('MS'),
  );
  const observation = spaces.filter((s) => s.ed_group === 'OBS');
  const imaging = spaces.filter((s) => s.category === 'imaging' && !s.code.includes('TRAUMA'));
  const telemetry = spaces.filter(
    (s) => s.category === 'patient_room' && s.bed_code && s.unit_code?.startsWith('TEL'),
  );
  const ed = spaces.filter((s) => s.ed_group === 'ADULT');
  const triage = spaces.filter((s) => s.ed_group === 'TRIAGE');
  if (!beds.length || !ed.length || !triage.length) return [];
  const gap = Math.max(15, Math.ceil(165 / ed.length), Math.ceil(16 / triage.length));
  const slots = Math.min(beds.length, ed.length * 6, triage.length * 48, Math.floor(2400 / gap));
  const eligible = list
    .filter((j) => j.fields?.length && j.issues.length)
    .sort((a, b) => a.ref.localeCompare(b.ref));
  return eligible
    .flatMap((j, i) => {
      const slot = i % slots,
        bed = beds[slot],
        arrival = triage[slot % triage.length],
        exam = ed[slot % ed.length];
      const duration = 300 + slot * gap;
      const start = now - (Math.floor(i / slots) * 72 * 60 + duration) * 60000;
      const shortStay = slot % 6 === 1 && Math.floor(slot / 6) < observation.length;
      const monitored = slot % 6 === 2 && Math.floor(slot / 6) < telemetry.length;
      const destination = shortStay
        ? observation[Math.floor(slot / 6)]
        : monitored
          ? telemetry[Math.floor(slot / 6)]
          : bed;
      const scan = slot % 4 === 0 && imaging.length ? imaging[Math.floor(slot / 4) % imaging.length] : null;
      const path = [
        arrival.code,
        exam.code,
        ...(scan ? [scan.code] : []),
        destination.bed_code ?? destination.code,
        null,
      ];
      const arrivalMinute = 154 + (slot % 17);
      const release = shortStay ? arrivalMinute + 360 + (slot % 10) * 24 : duration + 60 + (slot % 24) * 45;
      const offsets = [0, 7 + (slot % 8), ...(scan ? [115] : []), arrivalMinute, release];
      return path.map((code, k) => ({
        event_id: 'demo-' + i + '-' + k,
        patient_id: j.ref,
        patient_display_id: j.name,
        encounter_id: 'demo-' + i,
        event_category: 'movement',
        event_type: !code
          ? 'discharge'
          : k === 0
            ? 'register'
            : k === path.length - 2 && !shortStay
              ? 'admit'
              : 'transfer',
        occurred_at: new Date(start + offsets[k] * 60000).toISOString(),
        from_location: path[k - 1] ?? null,
        to_location: code,
        unit_code: k === path.length - 2 ? destination.unit_code : null,
        simulated: true,
        simulatedFields: j.fields,
      }));
    })
    .sort((a, b) => date(a) - date(b));
}
