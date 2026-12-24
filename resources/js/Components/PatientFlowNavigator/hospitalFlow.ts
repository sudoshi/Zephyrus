import type {
  FlowPatientDots,
  FlowUnitSummary,
  NavigatorBarrier,
  OccupancyInsight,
  OccupancyTimerStatus,
  PatientFlowLocations,
  PatientLayerState,
  PatientFlowEvent,
} from '@/features/patientFlowNavigator/types';
import type { ForecastAggregates } from '@/features/patientFlowNavigator/projections';
import type { RoundStop } from '@/features/virtualRounds/roundsScene';
import { directory, departmentOf, type Space, type Visit } from './hospitalDirectory';

const key = (code?: string | null) => code?.trim().toUpperCase() || '';
const rank = { delayed: 2, watch: 1, ok: 0 };
export type Destination = Visit & { level: Space; anchor: Space };

// Use explicit identifiers, never nearest-neighbour matching. Bed and room
// observations share one destination but remain distinct census records.
export function indexHospital(spaces: Space[], locations: PatientFlowLocations, units: FlowUnitSummary[]) {
  const byCode = new Map<string, Destination>();
  const byUnit = new Map<string, Destination>();
  const { levels } = directory(spaces, {});
  for (const level of levels) {
    const { floor, destinations } = directory(spaces, { level });
    byCode.set(key(level.code), { level, anchor: level });
    for (const unit of floor.filter((s) => s.category === 'care_unit')) {
      const target = { level, department: unit.name, anchor: unit };
      byUnit.set(key(unit.unit_code || unit.code), target);
      byCode.set(key(unit.code), target);
    }
    for (const room of destinations) {
      const target = { level, department: departmentOf(room, floor), room, anchor: room };
      byCode.set(key(room.code), target);
      if (room.bed_code) byCode.set(key(room.bed_code), target);
    }
  }
  const unitIds = new Map(units.map((u) => [u.unit_id, byUnit.get(key(u.unit_code))]));
  const resolve = (code?: string | null, unit?: string | null) => {
    const loc = code ? locations[code] : null;
    return (
      byCode.get(key(code)) ??
      byCode.get(key(loc?.source_location_code)) ??
      byCode.get(key(loc?.location_code)) ??
      byUnit.get(key(unit || loc?.unit_code))
    );
  };
  return { levels, resolve, unitIds, byUnit };
}

export interface HospitalSnapshot {
  insights: OccupancyInsight[];
  ready: boolean;
  server: boolean;
}
export interface HospitalPin {
  target: Destination;
  kind: 'census' | 'patient' | 'barrier' | 'round' | 'forecast' | 'deviation';
  status: OccupancyTimerStatus;
  count: number;
}
export interface HospitalOverlay {
  pins: HospitalPin[];
  moves: { from: Space; to: Space; time: number }[];
  time: number;
}
interface FrameInput {
  index: ReturnType<typeof indexHospital>;
  visit: Visit;
  snapshot: HospitalSnapshot;
  dots: FlowPatientDots | null;
  layers: PatientLayerState;
  barriers: NavigatorBarrier[];
  stops: RoundStop[];
  forecast: ForecastAggregates | null;
  projected: boolean;
  time: number;
  deviations: string[];
  movements: PatientFlowEvent[];
}
export function hospitalFrame({
  index,
  visit,
  snapshot,
  dots,
  layers,
  barriers,
  stops,
  forecast,
  projected,
  time,
  deviations,
  movements,
}: FrameInput) {
  const aggregate = dots === 'none';
  const full = dots === null || dots === 'full';
  const matches = (t?: Destination) =>
    !visit.level ||
    (visit.level.floor === t?.level.floor &&
      (!visit.department || visit.department === t.department) &&
      (!visit.room || visit.room.code === t.room?.code));
  const pinMap = new Map<string, HospitalPin>();
  const pin = (
    t: Destination | undefined,
    kind: HospitalPin['kind'],
    status: OccupancyTimerStatus = 'ok',
    count = 1,
  ) => {
    if (!t || !matches(t)) return;
    const target = visit.level ? t : { level: t.level, anchor: t.level };
    const id = kind + '=' + target.anchor.code;
    const previous = pinMap.get(id);
    if (!previous) pinMap.set(id, { target, kind, status, count });
    else {
      previous.count += count;
      if (rank[status] > rank[previous.status]) previous.status = status;
    }
  };
  const rows = (!projected && snapshot.ready ? snapshot.insights : [])
    .flatMap((item) => {
      const target = index.resolve(item.location, item.unitCode);
      if (!matches(target) || (aggregate && visit.room)) return [];
      const unit = index.byUnit.get(key(target?.anchor.unit_code ?? item.unitCode));
      if (layers.heat) pin(aggregate ? unit : target, 'census', item.primaryStatus);
      if (layers.pathway && !aggregate && deviations.includes(item.location)) pin(target, 'deviation');
      return [
        {
          target: aggregate ? undefined : target,
          status: item.primaryStatus,
          location: aggregate ? null : item.location,
          label: full && !item.patientDisplayId?.startsWith('ptok_') ? item.patientDisplayId : null,
          ref: aggregate
            ? null
            : [item.patientContextRef, full ? item.patientId : null].find(
                (v) => v && /^ptok_[A-Za-z0-9]{24}$/.test(v),
              ),
          stay: aggregate ? null : item.stayMinutes,
          from: aggregate ? null : item.cameFrom,
          next: aggregate ? null : item.nextMove,
          timers: aggregate ? [] : item.timers,
          flagged: !aggregate && layers.pathway && deviations.includes(item.location),
        },
      ];
    })
    .sort((a, b) => rank[b.status] - rank[a.status] || (b.stay ?? 0) - (a.stay ?? 0));
  const transfers: { from: string; to: string; time: number; target?: Destination }[] = [];
  const moves: HospitalOverlay['moves'] = [];
  if (!aggregate && !projected) {
    // The matched server census and event replay may have different coverage.
    // Derive dots from the same records as the panel and status rings.
    if (layers.tokens && visit.level) {
      for (const row of rows) pin(row.target, 'patient');
    }
    // The timeline is sorted ascending. Include departures even when the
    // patient has left this floor or has since been discharged.
    if (layers.trails)
      for (let i = movements.length - 1; i >= 0; i--) {
        const event = movements[i];
        const at = Date.parse(event.occurred_at);
        if (at < time - 7200000) break;
        if (!Number.isFinite(at) || at > time || !event.from_location || !event.to_location) continue;
        const from = index.resolve(event.from_location),
          to = index.resolve(event.to_location);
        if (from?.room && from.room === to?.room) continue;
        if (matches(from) || matches(to))
          transfers.push({ from: event.from_location, to: event.to_location, time: at, target: to });
        // Limit the trail overlay at high census. Keep the full list in the panel.
        if (
          moves.length < 24 &&
          visit.level &&
          !visit.room &&
          from?.room &&
          to?.room &&
          matches(from) &&
          matches(to)
        ) {
          moves.push({ from: from.room, to: to.room, time: at });
        }
      }
  }
  const sameUnit = (target?: Destination) =>
    visit.room &&
    target &&
    target.level.floor === visit.level?.floor &&
    target.department === visit.department;
  const open = layers.barriers
    ? barriers.flatMap((b) => {
        const target = b.unit_id === null ? undefined : index.unitIds.get(b.unit_id);
        if (b.status !== 'open' || (!matches(target) && !sameUnit(target))) return [];
        pin(target, 'barrier');
        return [{ target, category: b.category, unit: b.unit_label, owner: b.owner, reason: b.reason_code }];
      })
    : [];
  const rounds =
    layers.rounds && !aggregate
      ? stops
          .flatMap((stop) => {
            const target =
              index.resolve(stop.bed) ??
              (stop.unit_id === null ? undefined : index.unitIds.get(stop.unit_id));
            if (!matches(target)) return [];
            pin(target, 'round');
            return [{ target, status: stop.status, order: stop.queue_position }];
          })
          .sort((a, b) => a.order - b.order)
      : [];
  const estimates =
    projected && layers.ghosts && forecast
      ? [...forecast.censusByUnit].flatMap(([id, item]) => {
          const target = index.unitIds.get(id);
          if (!target || (!matches(target) && !sameUnit(target)) || item.value === null) return [];
          pin(target, 'forecast', 'ok', item.value);
          return [{ target, value: item.value }];
        })
      : [];
  const delays = rows.flatMap((row) =>
    row.timers
      .filter((timer) => timer.kind !== 'stay' && timer.status === 'delayed')
      .map((timer) => ({ row, timer })),
  );
  return {
    rows,
    delays,
    open,
    rounds,
    estimates,
    transfers,
    aggregate,
    projected,
    ready: snapshot.ready,
    server: snapshot.server,
    overlay: { pins: [...pinMap.values()], moves, time },
  };
}
export type HospitalFrame = ReturnType<typeof hospitalFrame>;
