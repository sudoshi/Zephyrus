import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { parseViewState, type ParsedViewState } from '@/features/patientFlowNavigator/viewState';
import type { FlowLens, FlowUnitSummary, PatientLayerState } from '@/features/patientFlowNavigator/types';
import { aggregatesAt } from '@/features/patientFlowNavigator/projections';
import { type Visit } from './hospitalDirectory';
import { hospitalFrame, indexHospital } from './hospitalFlow';
import { useHospitalData, useCensus, useJourneyDetail } from './useHospitalData';
import { journeys, seedJourneys, positionAt, locationAt, census, type Step } from './journeys';
import HospitalGuide from './HospitalGuide';
import { HospitalPanel, HospitalClock } from './HospitalPanel';
import type { NavigatorScene } from './NavigatorScene';
import './PatientFlowNavigator.css';
interface PatientFlowNavigatorProps {
  initialFloor?: string;
  initialCategory?: string;
  initialServiceLine?: string;
  /** Resolved persona lens (Inertia prop); null → full house view. */
  lens?: FlowLens | null;
  /** unit_id ↔ unit_code ↔ floor bridge for the projection ghost layer. */
  units?: FlowUnitSummary[];
}
export interface HandoffParams extends ParsedViewState {
  floor: string | null;
  unitRef: string | null;
  t: number | null;
  /** Rounds board → 4D deep link: fly to this round stop once placed (R-1). */
  focusStop: string | null;
  /** Cross-surface patient pivot (plan B4, PJ-3): select this patient and
   * open their journey once events load. Opaque ptok only — a raw ref in
   * the URL is dropped here, exactly like the /events filter contract. */
  patient: string | null;
}

/**
 * Mobile→web A3 handoff + E5 view-state params:
 * ?persona=&scope=&t=&focus_stop=&patient=&cam=&layers=&census=&win=&sel=&wall=
 * (persona is resolved server-side). Exported for tests.
 */
export function parseHandoff(): HandoffParams {
  const empty: HandoffParams = {
    floor: null,
    unitRef: null,
    t: null,
    focusStop: null,
    patient: null,
    camera: null,
    layers: null,
    censusScope: null,
    windowPreset: null,
    selection: null,
    wall: false,
  };
  if (typeof window === 'undefined') return empty;
  const params = new URLSearchParams(window.location.search);

  const scope = params.get('scope');
  let floor: string | null = null;
  let unitRef: string | null = null;
  if (scope) {
    const [type, arg] = scope.split(':', 2);
    if (type === 'floor' && arg && /^\d+$/.test(arg)) floor = arg;
    if (type === 'unit' && arg) unitRef = arg;
  }

  let t: number | null = null;
  const rawT = params.get('t');
  if (rawT) {
    const parsed = Date.parse(rawT);
    if (Number.isFinite(parsed)) t = parsed;
  }

  const rawPatient = params.get('patient');
  const patient = rawPatient && /^ptok_[A-Za-z0-9]{24}$/.test(rawPatient) ? rawPatient : null;

  return {
    floor,
    unitRef,
    t,
    focusStop: params.get('focus_stop'),
    patient,
    ...parseViewState(window.location.search),
  };
}

const noUnits: FlowUnitSummary[] = [];
type Data = NonNullable<ReturnType<typeof useHospitalData>['data']>;
export default function PatientFlowNavigator(props: PatientFlowNavigatorProps) {
  return <Source key={JSON.stringify(props.lens)} {...props} />;
}
function Source(props: PatientFlowNavigatorProps) {
  const { data, failed, reload } = useHospitalData(props.lens ?? null);
  if (!data)
    return failed ? (
      <OperationalDataError title="Hospital flow unavailable" onRetry={reload} />
    ) : (
      <div role="status">Loading hospital and movement history…</div>
    );
  return (
    <Hospital
      key={data.summary.epoch?.epoch ?? data.summary.model_url}
      {...props}
      data={data}
      failed={failed}
      reload={reload}
    />
  );
}
function Hospital({
  data,
  failed,
  reload,
  lens = null,
  units = noUnits,
  initialFloor,
}: PatientFlowNavigatorProps & { data: Data; failed: boolean; reload: () => void }) {
  const { spaces, locations, summary, events, plans, now } = data;
  const aggregate = lens?.patient_dots === 'none';
  const link = useMemo(parseHandoff, []);
  const index = useMemo(() => indexHospital(spaces, locations, units), [spaces, locations, units]);
  const [visit, setVisit] = useState<Visit>(() => {
    const stop = data.stops.find((s) => s.round_patient_uuid === link.focusStop);
    const selection = link.selection;
    const unit =
      selection?.kind === 'barrier'
        ? data.barriers?.find((b) => String(b.barrier_id) === selection.id)?.unit_id
        : stop?.unit_id;
    return (
      index.resolve(stop?.bed ?? (selection?.kind === 'occupancy' ? selection.id : null), link.unitRef) ??
      index.unitIds.get(unit ?? Number(link.unitRef)) ?? {
        level: index.levels.find((l) => String(l.floor) === (link.floor ?? initialFloor)),
      }
    );
  });
  const [demoAt, setDemo] = useState<number | null>(null);
  const recorded = useMemo(
    () => journeys(events, aggregate ? [] : (plans ?? []), index, now),
    [events, plans, index, now, aggregate],
  );
  const eligible = useMemo(
    () => [...recorded.values()].filter((j) => j.fields?.length && j.issues.length),
    [recorded],
  );
  const demo = demoAt !== null && eligible.length > 0;
  const clockNow = demo ? demoAt : now;
  const seeded = useMemo(
    () => (demo ? seedJourneys(eligible, spaces, clockNow) : []),
    [demo, eligible, spaces, clockNow],
  );
  const traces = useMemo(
    () => (demo ? journeys(seeded, [], index, clockNow) : recorded),
    [recorded, demo, seeded, index, clockNow],
  );
  const list = useMemo(() => [...traces.values()], [traces]);
  const [selected, select] = useState(aggregate ? null : link.patient);
  const request = selected && !demo && !aggregate ? selected : null;
  const verified = useJourneyDetail(request, lens?.role_id, summary.epoch?.epoch, now);
  const patient = selected && (demo || verified) ? traces.get(selected) : undefined;
  const issues = useMemo(
    () => new Set(list.filter((j) => j.issues.includes('Conflicting bed assignments')).map((j) => j.ref)),
    [list],
  );
  const [follow, setFollow] = useState(!!link.patient);
  const [cursor, seek] = useState<number | null>(link.t);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(15);
  const [expanded, expand] = useState(!!link.patient);
  const [links, setLinks] = useState(false);
  const [priority, setPriority] = useState(link.censusScope === 'delayed');
  const [start, end] = useMemo(() => {
    let min = clockNow - 86400000,
      max = clockNow + 86400000;
    for (const j of list)
      for (const s of j.steps) {
        min = Math.min(min, s.time);
        max = Math.max(max, s.time);
      }
    return [min, max];
  }, [list, clockNow]);
  const at = cursor === null ? clockNow : Math.min(end, Math.max(start, cursor));
  const projected = at > clockNow;
  const server = useCensus(at, lens, !demo && !projected && !playing);
  const insights = useMemo(
    () => (aggregate ? (server ?? []) : census(list, at, clockNow, locations, lens, server ?? null)),
    [aggregate, server, list, at, clockNow, locations, lens],
  );
  const movements = useMemo(
    () =>
      !(links || patient)
        ? []
        : (patient
            ? patient.steps.flatMap((s) => (s.event ? [s.event] : []))
            : demo
              ? seeded
              : events
          ).filter(
            (e) =>
              e.event_category === 'movement' &&
              e.event_type === 'transfer' &&
              e.from_location !== e.to_location,
          ),
    [links, patient, demo, seeded, events],
  );
  const frame = useMemo(() => {
    const layers: PatientLayerState = {
      base: true,
      tokens: !aggregate,
      heat: true,
      barriers: !demo && cursor === null,
      rounds: !demo && cursor === null,
      ghosts: !demo,
      trails: links || !!patient,
      pathway: false,
    };
    return hospitalFrame({
      index,
      visit,
      snapshot: {
        insights,
        ready: aggregate ? !!server : demo || summary.source.freshness !== 'missing',
        server: !!server,
      },
      dots: lens?.patient_dots ?? null,
      layers,
      barriers: data.barriers ?? [],
      stops: data.stops,
      forecast: projected && plans ? aggregatesAt(plans, now, at) : null,
      projected,
      time: at,
      deviations: [],
      movements,
    });
  }, [
    aggregate,
    demo,
    cursor,
    links,
    patient,
    movements,
    index,
    visit,
    insights,
    server,
    summary,
    lens,
    data,
    projected,
    plans,
    now,
    at,
  ]);
  const move = useCallback((v: Visit) => {
    setFollow(false);
    setVisit(v);
    expand(false);
  }, []);
  const jump = (s: Step) => {
    play(false);
    seek(s.time);
    setFollow(false);
    const target =
      index.resolve(s.to ?? s.from, s.event?.unit_code) ??
      (s.plan?.unit_id != null ? index.unitIds.get(s.plan.unit_id) : undefined);
    if (target) setVisit(target);
  };
  const choose = (ref: string | null) => {
    select(ref);
    setFollow(!!ref);
    play(false);
    if (ref) expand(true);
  };
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.target instanceof HTMLInputElement) return;
      if (patient) {
        select(null);
        setFollow(false);
      } else if (expanded) expand(false);
      else if (visit.level)
        move(
          visit.room
            ? { level: visit.level, department: visit.department }
            : visit.department
              ? { level: visit.level }
              : {},
        );
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [expanded, patient, visit, move]);
  useEffect(() => {
    if (!patient || !follow) return;
    const s = positionAt(patient, at, clockNow);
    const future = at > clockNow ? patient.steps.find((step) => step.time === at && step.to) : undefined;
    const target = future
      ? index.resolve(future.to)
      : locationAt(s)
        ? index.resolve(locationAt(s), s?.event?.unit_code)
        : undefined;
    if (target)
      setVisit((prev) =>
        prev.room === target.room && prev.department === target.department && prev.level === target.level
          ? prev
          : target,
      );
  }, [patient, follow, index, at, clockNow]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => seek((t) => Math.min(end, (t ?? clockNow) + speed * 12000)), 200);
    return () => clearInterval(id);
  }, [playing, speed, end, clockNow]);
  useEffect(() => {
    if (at >= end) play(false);
  }, [at, end]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<NavigatorScene>();
  const [lost, pause] = useState(false),
    [broken, setBroken] = useState(false);
  useEffect(() => {
    let active = true,
      instance: NavigatorScene | undefined;
    import('./NavigatorScene')
      .then(({ NavigatorScene }) => {
        if (!active || !canvas.current) return;
        instance = new NavigatorScene(canvas.current, spaces, pause);
        setScene(instance);
      })
      .catch(() => {
        if (active) setBroken(true);
      });
    return () => {
      active = false;
      instance?.dispose();
    };
  }, [spaces]);
  useEffect(() => {
    scene?.visit(visit, move);
  }, [scene, visit, move]);
  useEffect(() => {
    scene?.update(frame.overlay, summary.epoch?.epoch);
  }, [scene, frame, summary.epoch?.epoch]);
  const scrub = (time: number | null) => {
    play(false);
    seek(time);
  };
  const toggleDemo = () => {
    setDemo(demo ? null : now);
    choose(null);
    scrub(null);
    setVisit({});
    setPriority(false);
  };
  const status = demo
    ? 'Simulation'
    : failed
      ? 'Refresh failed'
      : summary.source.mode + ' · ' + summary.source.freshness;
  return (
    <section
      className={'patient-flow-shell' + (demo ? ' rehearsal' : '')}
      aria-label="Patient Flow 4D Navigator"
    >
      <div className="flow-stage">
        <canvas ref={canvas} className="patient-flow-canvas" aria-label="Interactive 3D hospital" />
        <HospitalGuide spaces={spaces} visit={visit} change={move} />
        {(lost || broken) && (
          <div className="flow-alert" role="alert">
            {lost ? 'Graphics paused' : '3D unavailable · Use the patient list'}
          </div>
        )}
        <button className="hospital-open" aria-expanded={expanded} onClick={() => expand(true)}>
          {patient?.name ?? 'Patient flow'} · {status}
        </button>
        {projected && (
          <div className="flow-outlook">
            {demo ? 'Simulated plan' : 'Forecast'} · Bed occupancy unconfirmed
          </div>
        )}
        {!projected && (
          <div className="flow-key">
            <span>● On track</span>
            <span>● Watch</span>
            <span>● Delayed</span>
            {demo && <b>Simulation only</b>}
          </div>
        )}
      </div>
      <HospitalClock
        {...{ start, end, at, playing, play, speed, setSpeed, scrub }}
        now={clockNow}
        latest={cursor === null}
        demo={demo}
        steps={patient?.steps}
      />
      <HospitalPanel
        {...{
          frame,
          issues,
          expanded,
          expand,
          patient,
          choose,
          visit,
          move,
          list,
          priority,
          setPriority,
          at,
          jump,
          follow,
          setFollow,
          links,
          setLinks,
          projected,
          failed,
          reload,
          status,
          demo,
          toggleDemo,
          index,
        }}
        now={clockNow}
        demoCount={eligible.length}
        fields={eligible[0]?.fields}
        latest={cursor === null}
        planError={!demo && plans === null}
        barrierError={data.barriers === null}
        last={summary.source.last_event_at}
        verified={verified}
        loading={!!request && verified === undefined}
        missing={!!selected && !patient && verified !== undefined}
      />
    </section>
  );
}
