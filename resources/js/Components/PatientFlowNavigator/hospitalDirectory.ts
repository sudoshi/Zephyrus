// Only architectural metadata from the facility GLB belongs in the tour.
export interface Space {
  code: string;
  name: string;
  category: string;
  floor: number;
  unit_code?: string;
  ed_group?: string;
  platform_type?: string;
  bed_code?: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}
export interface Visit {
  level?: Space;
  department?: string;
  room?: Space;
  bedside?: boolean;
}
export function departmentOf(space: Space, spaces: Space[]) {
  const unit =
    space.unit_code && spaces.find((s) => s.category === 'care_unit' && s.unit_code === space.unit_code);
  if (unit) return unit.name;
  if (space.ed_group) return 'ED · ' + space.name.replace(/\s+\d+$/, '');
  return (space.platform_type || space.category)
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
export function directory(spaces: Space[], visit: Visit) {
  const levels = spaces.filter((s) => s.category === 'floor').sort((a, b) => a.floor - b.floor);
  const floor = spaces.filter((s) => s.floor === visit.level?.floor);
  const destinations = floor.filter(
    (s) => !['elevator', 'floor', 'corridor', 'bed', 'care_unit'].includes(s.category),
  );
  const departments = [...new Set(destinations.map((s) => departmentOf(s, floor)))].sort();
  const rooms = destinations.filter((s) => departmentOf(s, floor) === visit.department);
  return { levels, floor, destinations, departments, rooms };
}
