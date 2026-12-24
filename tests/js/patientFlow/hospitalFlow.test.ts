import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hospitalFrame, indexHospital } from '@/Components/PatientFlowNavigator/hospitalFlow';
import type { Space } from '@/Components/PatientFlowNavigator/hospitalDirectory';
import type {
  NavigatorBarrier,
  OccupancyInsight,
  PatientFlowEvent,
  ProjectionItem,
} from '@/features/patientFlowNavigator/types';
import type { RoundStop } from '@/features/virtualRounds/roundsScene';
import { patientStatesAt, rebuildTracks } from '@/features/patientFlowNavigator/stateProjection';
import { buildOccupancyInsights } from '@/features/patientFlowNavigator/occupancyInsights';

const data = readFileSync('public/facility-models/zep-500/hospital_model.glb');
const { nodes } = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
const spaces: Space[] = nodes.map((n: { extras: Space }) => n.extras);
const locations = Object.fromEntries(
  spaces.map((s, i) => [
    s.code,
    {
      ...s,
      facility_space_id: i,
      location_code: s.code,
      source_location_code: s.code,
      unit_code: s.unit_code,
      position_m: { x: 1, y: 2, z: 3 },
    },
  ]),
);
const index = indexHospital(spaces, locations, [{ unit_id: 4, unit_code: 'ms4a', name: null, floor: 4 }]);
const target = index.resolve('MS4A-B001')!;
const time = Date.parse('2026-12-20T12:00:00Z');
const token = 'ptok_' + 'a'.repeat(24);
const event: PatientFlowEvent = {
  patient_id: token,
  patient_display_id: 'Test case',
  encounter_id: 'enc',
  event_type: 'transfer',
  event_category: 'movement',
  event_id: 'a',
  from_location: 'MS4A-B003',
  to_location: 'MS4A-B001',
  occurred_at: new Date(time).toISOString(),
};
function snapshot(clock: number) {
  const states = patientStatesAt(
    rebuildTracks([
      event,
      {
        ...event,
        event_type: 'discharge',
        event_id: 'b',
        occurred_at: new Date(time + 600000).toISOString(),
      },
    ]),
    locations,
    clock,
    { floor: 'all', search: '', category: 'all', serviceLine: 'all' },
  );
  const { insights } = buildOccupancyInsights(states, locations, [], clock, null);
  return { insights, ready: true, server: false };
}
const input: Parameters<typeof hospitalFrame>[0] = {
  index,
  visit: { level: target.level },
  snapshot: snapshot(time),
  dots: 'full',
  layers: {
    base: true,
    tokens: true,
    heat: true,
    trails: true,
    rounds: true,
    barriers: true,
    ghosts: true,
    pathway: true,
  },
  barriers: [],
  stops: [],
  forecast: null,
  projected: false,
  time,
  deviations: [],
  movements: [event],
};

describe('hospital 4D', () => {
  it('maps every facility bed to the modelled room and accepts only explicit aliases', () => {
    const rooms = spaces.filter((s) => s.category === 'patient_room');
    expect(rooms).toHaveLength(500);
    for (const r of rooms) expect(index.resolve(r.bed_code)?.room?.code).toBe(r.code);
    expect(index.resolve(' ms4a-b001 ')).toBe(index.resolve('MS4A-R001'));
    expect(index.resolve('unmapped')).toBeUndefined();
    expect(index.resolve('unmapped', 'MS4A')?.room).toBeUndefined();
  });
  it('updates occupancy on transfer and discharge and keeps the recorded movement', () => {
    for (const [offset, count] of [
      [-1, 0],
      [0, 1],
      [600000, 0],
    ]) {
      const clock = time + offset;
      const frame = hospitalFrame({ ...input, time: clock, snapshot: snapshot(clock) });
      expect(frame.rows).toHaveLength(count);
      expect(frame.overlay.pins.filter((p) => p.kind === 'patient')).toHaveLength(count);
      expect(frame.overlay.moves).toHaveLength(offset < 0 ? 0 : 1);
    }
    expect(hospitalFrame({ ...input, visit: target }).rows[0].ref).toBe(token);
    expect(hospitalFrame({ ...input, visit: index.resolve('MS4A-B003')! }).rows).toHaveLength(0);
    expect(hospitalFrame({ ...input, visit: index.resolve('MS4B-B001')! }).overlay.moves).toHaveLength(0);
  });
  it('groups markers by floor or room and preserves the most urgent timer', () => {
    const delayed: OccupancyInsight = {
      ...input.snapshot.insights[0],
      location: 'MS4A-R001',
      primaryStatus: 'delayed',
    };
    const snapshot = { ...input.snapshot, insights: [...input.snapshot.insights, delayed] };
    expect(hospitalFrame({ ...input, visit: {}, snapshot }).overlay.pins).toMatchObject([
      { count: 2, status: 'delayed', target: { anchor: { category: 'floor' } } },
    ]);
    const frame = hospitalFrame({ ...input, snapshot, deviations: ['MS4A-B001'] });
    expect(frame.overlay.pins.find((p) => p.kind === 'census')).toMatchObject({
      count: 2,
      status: 'delayed',
    });
    expect(frame.overlay.pins.some((p) => p.kind === 'deviation')).toBe(true);
    expect(JSON.stringify(frame.overlay)).not.toContain(token);
  });
  it('keeps aggregate data at unit level and restricts journey access', () => {
    const frame = hospitalFrame({ ...input, dots: 'none' });
    expect(frame.overlay.pins).toMatchObject([
      { kind: 'census', target: { anchor: { category: 'care_unit' } } },
    ]);
    expect(frame.transfers).toHaveLength(0);
    expect(JSON.stringify(frame)).not.toContain('MS4A-B001');
    expect(hospitalFrame({ ...input, dots: 'none', visit: target }).rows).toHaveLength(0);
    for (const dots of ['task', 'unit'] as const) {
      const row = hospitalFrame({ ...input, dots }).rows[0];
      expect(row.label).toBeNull();
      expect(row.ref).toBeFalsy();
    }
  });
  it('links delayed non-stay timers to their room only for permitted views', () => {
    const item = input.snapshot.insights[0];
    const timers = (['evs', 'stay'] as const).map((kind) => ({
      ...item.timers[0],
      kind,
      status: 'delayed' as const,
    }));
    const snapshot = { ...input.snapshot, server: true, insights: [{ ...item, timers }] };
    const frame = hospitalFrame({ ...input, snapshot });
    expect(frame.delays).toHaveLength(1);
    expect(frame.delays[0].row.target?.room?.code).toBe('MS4A-R001');
    expect(hospitalFrame({ ...input, snapshot, dots: 'none' }).delays).toHaveLength(0);
    expect(hospitalFrame({ ...input, snapshot, projected: true }).delays).toHaveLength(0);
  });
  it('distinguishes current barriers, rounds and forecasts from observed census', () => {
    const frame = hospitalFrame({
      ...input,
      projected: true,
      barriers: [{ unit_id: 4, status: 'open' } as NavigatorBarrier],
      stops: [{ bed: 'MS4A-B001', queue_position: 1, status: 'queued' } as RoundStop],
      forecast: {
        censusByUnit: new Map([[4, { value: 15 } as ProjectionItem]]),
        arrivals: null,
        censusTotal: 15,
        surge: null,
        staffingGaps: 0,
      },
    });
    expect(frame.rows).toHaveLength(0);
    expect(frame.overlay.moves).toHaveLength(0);
    expect(frame.overlay.pins.map((p) => p.kind)).toEqual(['barrier', 'round', 'forecast']);
    expect(frame.estimates[0].value).toBe(15);
    const off = Object.fromEntries(
      Object.keys(input.layers).map((k) => [k, false]),
    ) as unknown as typeof input.layers;
    expect(hospitalFrame({ ...input, layers: off }).overlay.pins).toEqual([]);
  });
});
