import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { directory, type Space } from '@/Components/PatientFlowNavigator/hospitalDirectory';

it('reaches every modeled patient room exactly once without treating beds as separate rooms', () => {
  // The GLB's first chunk is its JSON scene graph (12 byte header + 8 byte chunk header).
  const glb = readFileSync('public/facility-models/zep-500/hospital_model.glb');
  const { nodes } = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  const spaces: Space[] = nodes.map((node: { extras: Space }) => node.extras);
  const { levels } = directory(spaces, {});
  expect(levels).toHaveLength(16);
  const reachable = levels.flatMap(level => {
    const { departments } = directory(spaces, { level });
    return departments.flatMap(department => directory(spaces, { level, department }).rooms);
  });
  expect(reachable.some(s => s.category === 'bed')).toBe(false);
  const rooms = reachable.filter(s => s.category === 'patient_room');
  expect(rooms).toHaveLength(500);
  expect(new Set(rooms.map(s => s.code)).size).toBe(500);
  const beds = new Set(spaces.filter(s => s.category === 'bed').map(s => s.code));
  expect(rooms.every(s => s.bed_code && beds.has(s.bed_code))).toBe(true);
});
