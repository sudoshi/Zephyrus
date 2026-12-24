import * as T from 'three';
import { OCCUPANCY_STATUS_COLORS } from '@/features/patientFlowNavigator/sceneVocabulary';
import type { HospitalOverlay } from './hospitalFlow';
import type { Visit } from './hospitalDirectory';

const shapes = {
  ring: () => new T.TorusGeometry(1, 0.17, 8, 28).rotateX(Math.PI / 2),
  dot: () => new T.SphereGeometry(1, 16, 10),
  diamond: () => new T.OctahedronGeometry(),
  bar: () => new T.BoxGeometry(),
  arrow: () => new T.ConeGeometry(0.55, 1, 8),
};
type Shape = keyof typeof shapes;
const up = new T.Vector3(0, 1, 0);

// A fixed set of draw calls, independent of census. HospitalWorld owns GPU
// disposal. Buffer growth is the only time a live layer needs replacement.
export class HospitalMarkers {
  private pools = new Map<Shape, T.InstancedMesh>();
  private targets = new Map<T.InstancedMesh, (Visit | undefined)[]>();
  private transform = new T.Object3D();
  private color = new T.Color();
  constructor(
    private scene: T.Scene,
    private visit: Visit,
  ) {}
  private place(
    shape: Shape,
    color: number,
    point: T.Vector3,
    size: number,
    visit?: Visit,
    height = size,
    depth = size,
    direction?: T.Vector3,
  ) {
    let mesh = this.pools.get(shape);
    if (!mesh || mesh.count === mesh.instanceMatrix.count) {
      const previous = mesh;
      mesh = new T.InstancedMesh(
        previous?.geometry ?? shapes[shape](),
        previous?.material ?? new T.MeshBasicMaterial(),
        previous ? previous.count * 2 : 16,
      );
      mesh.count = previous?.count ?? 0;
      mesh.frustumCulled = false;
      if (previous) {
        mesh.instanceMatrix.array.set(previous.instanceMatrix.array);
        mesh.setColorAt(0, this.color);
        mesh.instanceColor!.array.set(previous.instanceColor!.array);
        this.scene.remove(previous);
        previous.dispose();
      }
      this.targets.set(mesh, previous ? this.targets.get(previous)! : []);
      if (previous) this.targets.delete(previous);
      this.pools.set(shape, mesh);
      this.scene.add(mesh);
    }
    const t = this.transform;
    t.position.copy(point);
    t.scale.set(size, height, depth);
    t.quaternion.identity();
    if (direction) t.quaternion.setFromUnitVectors(up, direction);
    t.updateMatrix();
    mesh.setMatrixAt(mesh.count, t.matrix);
    mesh.setColorAt(mesh.count, this.color.setHex(color));
    this.targets.get(mesh)![mesh.count++] = visit;
  }
  pick(ray: T.Raycaster) {
    for (const hit of ray.intersectObjects<T.InstancedMesh>([...this.targets.keys()], false)) {
      const target = this.targets.get(hit.object)?.[hit.instanceId!];
      if (target) return target;
    }
  }
  update({ pins, moves, time }: HospitalOverlay) {
    for (const mesh of this.pools.values()) {
      mesh.count = 0;
      this.targets.get(mesh)!.length = 0;
    }
    for (const { target, kind, status, count } of pins) {
      const { anchor, level } = target;
      const color =
        kind === 'barrier'
          ? 0xce68ec
          : kind === 'round'
            ? 0x4166ef
            : kind === 'forecast'
              ? 0x5186ff
              : kind === 'patient'
                ? 0x007b94
                : kind === 'deviation'
                  ? 0xffb72b
                  : OCCUPANCY_STATUS_COLORS[status].color;
      if (!this.visit.level) {
        if (level.floor < 1) continue;
        const z = level.floor <= 3 ? 44 : 30;
        const y = (level.floor - 1) * 4.6 + 2;
        if (kind === 'census' || kind === 'forecast') {
          const width = 3 + Math.min(35, Math.sqrt(count) * 3);
          this.place('bar', color, new T.Vector3(11 + width / 2, y, z), width, target, 2.1, 1);
        } else {
          this.place(
            'diamond',
            color,
            new T.Vector3(kind === 'round' ? 5 : kind === 'deviation' ? -5 : 0, y, z + 1),
            1.65,
            target,
          );
        }
        continue;
      }
      const room = !!this.visit.room;
      const scale = room ? 0.19 : this.visit.department ? 0.81 : 1.22;
      const point = room ? new T.Vector3(0, 1.44, 0.43) : new T.Vector3(anchor.x, 2.5, anchor.z);
      if (kind === 'census' || kind === 'round') {
        this.place('ring', color, point, scale * (kind === 'round' ? 1.45 : 1), target);
      } else if (kind === 'patient') {
        this.place('dot', color, point, scale * 0.56, target);
      } else {
        point.x += scale * 1.3;
        point.y += scale * 0.6;
        this.place('diamond', color, point, scale * 0.85, target);
      }
    }
    // Directional transfer links represent recorded endpoints, not a route
    // through walls. The travelling bead uses the replay clock exclusively.
    for (const move of moves) {
      const start = new T.Vector3(move.from.x, 2.94, move.from.z);
      const end = new T.Vector3(move.to.x, 2.94, move.to.z);
      const dir = end.clone().sub(start);
      const length = dir.length();
      if (length < 2) continue;
      dir.normalize();
      this.place('bar', 0x1687a4, start.clone().lerp(end, 0.5), 0.12, undefined, length, 0.12, dir);
      this.place('arrow', 0x095873, end.clone().addScaledVector(dir, -1.6), 1.1, undefined, 1.3, 1.1, dir);
      const pct = (time - move.time) / 720000;
      if (pct >= 0 && pct < 1) this.place('dot', 0x00dced, start.lerp(end, pct), 0.4);
    }
    for (const mesh of this.pools.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  }
}
