import {
  journeys,
  locationAt,
  positionAt,
  stepLabel,
  seedJourneys,
} from '@/Components/PatientFlowNavigator/journeys';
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

describe('Movement history', () => {
  const admit = { ...event, event_type: 'admit', from_location: null };
  const move = {
    ...event,
    event_id: 'move',
    occurred_at: new Date(time + 1000).toISOString(),
    from_location: event.to_location,
    to_location: 'MS4B-B001',
  };
  const cancel = {
    ...event,
    event_id: 'cancel',
    event_type: 'cancel_transfer',
    cancellation_of_event_id: 'move',
    occurred_at: new Date(time + 2000).toISOString(),
  };
  it('replays corrections at the recorded time and keeps future moves out of census', () => {
    const track = journeys([move, cancel, admit], [], index, time + 3000).get(token)!;
    expect(locationAt(positionAt(track, time + 1500, time + 3000))).toBe(move.to_location);
    expect(locationAt(positionAt(track, time + 2500, time + 3000))).toBe(admit.to_location);
    expect(locationAt(positionAt(track, time + 1500, time))).toBe(admit.to_location);
  });
  it('keeps discharged patients searchable and avoids assigning a bed for conflicted locations', () => {
    const track = journeys([admit, { ...move, occurred_at: admit.occurred_at }], [], index, time).get(token)!;
    expect(locationAt(positionAt(track, time, time))).toBeNull();
    const ended = journeys([admit, { ...move, event_type: 'discharge' }], [], index, time + 1000).get(token)!;
    expect(ended.steps).toHaveLength(2);
    expect(locationAt(positionAt(ended, time + 1000, time + 1000))).toBeNull();
  });
  it('matches projections by opaque reference only and preserves uncertainty', () => {
    const p = {
      patient_context_ref: token,
      kind: 'expected_discharge',
      label: 'Discharge',
      t: new Date(time + 1000).toISOString(),
      confidence: 'possible',
    } as ProjectionItem;
    const tracks = journeys(
      [admit, { ...event, patient_id: 'raw' }],
      [p, { ...p, patient_context_ref: null }],
      index,
      time,
    );
    expect(tracks.size).toBe(1);
    expect(tracks.get(token)?.steps).toHaveLength(2);
    expect(stepLabel(tracks.get(token)!.steps[1], time)).toBe('Estimate');
  });
  it('seeds all eligible incomplete synthetic journeys without collisions, changing records or filling live gaps', () => {
    const input = Array.from({ length: 500 }, (_, i) => ({
      ...admit,
      event_category: 'order',
      patient_id: 'ptok_' + String(i).padStart(24, '0'),
      simulatedFields: ['Movement times'],
    }));
    const before = JSON.stringify(input);
    const list = [...journeys([...input, admit], [], index, time).values()];
    const simulated = seedJourneys(list, spaces, time);
    expect(simulated.length).toBeGreaterThan(2000);
    expect(simulated.every((e) => e.patient_id !== token && e.simulated)).toBe(true);
    const intervals = new Map<string, number>();
    const tracks = journeys(simulated, [], index, time);
    expect(tracks.size).toBe(500);
    for (const j of tracks.values()) {
      expect(j.steps[0].title).toBe('register');
      expect(j.steps.at(-1)?.title).toBe('discharge');
      expect(j.issues).toEqual([]);
    }
    for (const e of simulated.sort((a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at))) {
      if (e.from_location) intervals.delete(e.from_location);
      if (e.to_location) {
        expect(index.resolve(e.to_location)?.room).toBeTruthy();
        expect(intervals.has(e.to_location)).toBe(false);
        intervals.set(e.to_location, 1);
      }
    }
    expect(JSON.stringify(input)).toEqual(before);
  });
});
