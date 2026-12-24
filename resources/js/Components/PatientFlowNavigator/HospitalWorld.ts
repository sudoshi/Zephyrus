import { HospitalMarkers } from './HospitalMarkers';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { directory, departmentOf, type Space, type Visit } from './hospitalDirectory';

const white = 0xf5f6ef,
  steel = 0x577180,
  teal = 0x128688,
  navy = 0x163649,
  wood = 0xc89665,
  blue = 0x81c9da;
const accents = [teal, 0x426eaf, 0xb35c46, 0x7662ac, 0x38835c];
type Shape = 'box' | 'round' | 'ball' | 'drum';
type Part = { matrix: T.Matrix4; color: number; visit?: Visit };

// Batch by primitive. Only the current scale of the building occupies GPU memory.
export class HospitalWorld {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(46, 1, 0.025, 1500);
  controls: OrbitControls;
  readonly markers: HospitalMarkers;
  private batches = new Map<Shape, Part[]>();
  private picks = new Map<T.InstancedMesh, Part[]>();
  private start?: T.Vector2;
  private distance = 1;
  private direction = new T.Vector3();
  private aspect = 0;
  private origin = new T.Vector3();
  private signs = new Map<T.Mesh, Visit>();
  constructor(
    private canvas: HTMLCanvasElement,
    spaces: Space[],
    visit: Visit,
    private navigate: (v: Visit) => void,
  ) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.enablePan = !visit.room;
    this.controls.enableDamping = true;
    this.scene.background = new T.Color(visit.room ? 0xbad4de : 0xdbe9ef);
    this.scene.add(new T.HemisphereLight(0xfffaff, 0xb9c9d0, 1.85));
    const sun = new T.DirectionalLight(0xffefd8, 2.05);
    this.scene.add(sun);
    if (visit.room) this.interior(visit.room, !!visit.bedside);
    else if (visit.level) this.plan(spaces, visit);
    else this.exterior(directory(spaces, visit).levels);
    const reach = visit.room ? 24 : 142;
    sun.position.set(-reach, reach * 1.7, reach * 1.1);
    sun.castShadow = true;
    const span = visit.room ? Math.max(6, visit.room.width, visit.room.depth) : 114;
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = visit.room ? 0.012 : 0.12;
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
    this.finish();
    this.markers = new HospitalMarkers(this.scene, visit);
    this.resize();
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointerup', this.up);
  }
  private down = (e: PointerEvent) => {
    this.start = e.isPrimary ? new T.Vector2(e.clientX, e.clientY) : undefined;
  };
  private up = (e: PointerEvent) => {
    if (!this.start || this.start.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 6) return;
    const b = this.canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
      this.camera,
    );
    const target = this.markers.pick(ray);
    if (target) {
      this.navigate(target);
      return;
    }
    for (const hit of ray.intersectObjects<T.Mesh>([...this.picks.keys(), ...this.signs.keys()], false)) {
      const v =
        this.signs.get(hit.object) ??
        this.picks.get(hit.object as T.InstancedMesh)?.[hit.instanceId!]?.visit;
      if (v) {
        this.navigate(v);
        return;
      }
    }
  };
  private frame(x: number, y: number, z: number, d: number, dx: number, dy: number, dz: number) {
    this.controls.target.set(x, y, z);
    this.distance = d;
    this.direction.set(dx, dy, dz).normalize();
  }
  private resize() {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    if (!aspect || aspect === this.aspect) return;
    this.aspect = this.camera.aspect = aspect;
    const sidebar = this.canvas.clientWidth > 960 ? 306 / this.canvas.clientWidth : 0;
    const d = this.distance * Math.max(1.14, 1.32 / (aspect * (1 - sidebar)));
    if (this.scene.fog instanceof T.Fog) {
      this.scene.fog.near = d + 90;
      this.scene.fog.far = d + 310;
    }
    // Keep the centre of the model clear of the upper directory controls.
    this.camera.setViewOffset(1, 1, sidebar / 2, 0.025, 1, 1);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.controls.target).addScaledVector(this.direction, d);
    this.controls.minDistance = this.distance < 10 ? 1 : 4;
    this.controls.maxDistance = d * 2;
    this.controls.update();
  }
  render(renderer: T.WebGLRenderer) {
    this.resize();
    this.controls.update();
    const previous = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = true;
    renderer.render(this.scene, this.camera);
    renderer.shadowMap.enabled = previous;
  }
  dispose() {
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointerup', this.up);
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (o instanceof T.DirectionalLight) o.dispose();
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
  }
  private destination?: Visit;
  private part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    shape: Shape = 'box',
    tilt = 0,
  ) {
    const parts = this.batches.get(shape) ?? [];
    const transform = new T.Matrix4()
      .makeTranslation(x, y, z)
      .multiply(new T.Matrix4().makeRotationX(tilt))
      .scale(new T.Vector3(w, h, d));
    transform.setPosition(new T.Vector3().setFromMatrixPosition(transform).add(this.origin));
    parts.push({ matrix: transform, color, visit: this.destination });
    this.batches.set(shape, parts);
  }
  private finish() {
    for (const [shape, parts] of this.batches) {
      const geo =
        shape === 'box'
          ? new T.BoxGeometry()
          : shape === 'round'
            ? new RoundedBoxGeometry(1, 1, 1, 2, 0.1)
            : shape === 'ball'
              ? new T.SphereGeometry(0.5, 12, 8)
              : new T.CylinderGeometry(0.5, 0.5, 1, 20);
      const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.68 }), parts.length);
      mesh.castShadow = mesh.receiveShadow = true;
      parts.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      this.scene.add(mesh);
      this.picks.set(mesh, parts);
    }
  }
  private sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color = navy,
    flat = false,
  ) {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = Math.round((768 * h) / w);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'white';
    ctx.font = 'bold ' + Math.floor(c.height * 0.6) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 384, c.height * 0.52, 710);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
    mesh.position.set(x, y, z);
    if (flat && this.destination) this.signs.set(mesh, this.destination);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);
  }
  private exterior(levels: Space[]) {
    const p = this.part.bind(this);
    this.frame(0, 31, 0, 213, 0.54, 0.43, 1);
    this.scene.fog = new T.Fog(0xdbe9ef, 230, 520);
    p(0, -1, 0, 800, 1, 800, 0x94b79d);
    p(0, -0.4, 0, 171, 0.65, 122, 0xc3cfcf);
    p(0, -0.05, 64, 370, 0.1, 12, steel);
    for (let i = -28; i <= 28; i++) p(i * 6, 0.02, 64, 3, 0.03, 0.22, white);
    for (let i = -5; i <= 5; i++) p(i * 0.95, 0.04, 64, 0.48, 0.04, 11, white);
    for (let i = 0; i < 44; i++) {
      const x = i < 24 ? ((i % 12) - 5.5) * 13 : i % 2 ? 90 : -90,
        z = i < 24 ? (i < 12 ? 54 : -51) : (Math.floor((i - 24) / 2) - 5) * 10;
      if (Math.abs(x) < 15) continue;
      p(x, -0.04, z, 8, 0.14, 7, 0x82aa82, 'drum');
      p(x, 2, z, 0.55, 5, 0.55, wood, 'drum');
      p(x, 5, z, 5, 6 + (i % 4), 5, i % 2 ? 0x408667 : 0x569975, 'ball');
    }
    levels
      .filter((l) => l.floor > 0)
      .forEach((level, i) => {
        this.destination = { level };
        const y = i * 4.6,
          w = i < 3 ? 132 : 108,
          d = i < 3 ? 82 : 55;
        p(0, y + 2.3, 0, w, 4.6, d, 0x40657b);
        p(0, y + 4.3, 0, w + 1.6, 0.65, d + 1.6, white);
        p(0, y + 0.64, 0, w + 0.4, 1.2, d + 0.4, 0xa8bcc3);
        for (const side of [-1, 1]) {
          for (let j = 0; j < w / 3; j++)
            p(
              j * 3 - w / 2 + 1.5,
              y + 2.6,
              side * (d / 2 + 0.14),
              2.76,
              2.43,
              0.24,
              (i * 13 + j * 7) % 17 < 2 ? 0xf3d5a2 : 0x6998af,
            );
          for (let j = 0; j < d / 3 - 1; j++)
            p(side * (w / 2 + 0.14), y + 2.6, j * 3 - d / 2 + 2, 0.25, 2.43, 2.7, 0x76a7ba);
          for (let j = 5; j < w / 2; j += 12) p(side * j, y + 2.3, d / 2 + 0.5, 0.65, 4.6, 1.25, white);
        }
        p(0, y + 2.3, d / 2 + 1, 18, 4.6, 2.6, navy);
        for (let j = -8; j <= 8; j += 2) p(j, y + 2.3, d / 2 + 2.4, 0.16, 4.6, 0.25, wood);
      });
    const roof = levels.filter((l) => l.floor > 0).length * 4.6;
    p(-25, roof + 0.3, 0, 29, 0.6, 29, steel, 'drum');
    for (const x of [-29, -21]) p(x, roof + 0.65, 0, 2, 0.1, 14, white);
    p(-25, roof + 0.66, 0, 10, 0.1, 2, white);
    for (let i = 0; i < 5; i++) p(12 + i * 7, roof + 1.5, 0, 5, 3, 8, 0xb0bec4);
    this.destination = { level: levels.find((l) => l.floor === 1) };
    p(0, 5, 48, 31, 0.8, 14, teal);
    for (const x of [-13, 13]) p(x, 2.5, 53, 0.6, 5, 0.6, white, 'drum');
    this.sign('MAIN ENTRANCE', 0, 5, 55.1, 18, 2.1, teal);
    this.sign('EMERGENCY', -42, 5, 42.1, 23, 3.6, 0xc03e41);
    this.sign('SUMMIT REGIONAL', -26, roof - 5, 29, 34, 4.5);
    p(0, roof - 6, 30, 9, 2.6, 0.65, white);
    p(0, roof - 6, 30, 2.6, 9, 0.65, white);
  }
  private plan(spaces: Space[], v: Visit) {
    const { floor, departments, rooms, destinations } = directory(spaces, v);
    const p = this.part.bind(this),
      targets = v.department ? rooms : destinations;
    const bounds = new T.Box3();
    for (const s of v.department ? targets : floor.filter((s) => s.category !== 'floor'))
      for (const side of [-1, 1])
        bounds.expandByPoint(new T.Vector3(s.x + (side * s.width) / 2, 0, s.z + (side * s.depth) / 2));
    const center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const w = v.department
      ? size.x + 5
      : Math.max(v.level!.width, targets.length ? 2 * Math.max(Math.abs(bounds.min.x), bounds.max.x) : 0);
    const d = v.department
      ? size.z + 5
      : Math.max(v.level!.depth, 2 * Math.max(-bounds.min.z, bounds.max.z));
    const x = v.department ? center.x : 0,
      z = v.department ? center.z : 0;
    this.frame(x, 0, z, Math.max(w * 1.1, d * 1.84, 16), 0.09, 1.6, 0.74);
    p(x, -0.5, z, w, 1, d, white);
    p(x, 0.03, z, w - 0.3, 0.06, d - 0.3, 0xc2d1d5);
    for (const side of [-1, 1]) {
      p(x, 1, z + (side * d) / 2, w, 2, 0.22, steel);
      p(x + (side * w) / 2, 1, z, 0.22, 2, d, steel);
      for (let i = 2; i < w; i += 4) p(x - w / 2 + i, 1.25, z + (side * d) / 2, 3.7, 1.6, 0.26, blue);
    }
    if (!v.department)
      for (const s of floor.filter((s) => s.category === 'corridor')) {
        p(s.x, 0.076, s.z, s.width, 0.03, s.depth, white);
        p(
          s.x,
          0.095,
          s.z,
          s.width > s.depth ? s.width : 0.26,
          0.02,
          s.width > s.depth ? 0.26 : s.depth,
          teal,
        );
      }
    // Central lift lobby and waiting areas where the CAD wings leave an open core.
    if (
      !v.department &&
      floor.some((s) => s.category === 'care_unit') &&
      targets.every((s) => Math.abs(s.x) - s.width / 2 > 3.5)
    ) {
      for (const side of [-1, 1]) {
        p(0, 0.16, side * 7, 6, 0.14, 9, white);
        for (let i = -1; i <= 1; i++) {
          p(i * 1.85, 1.42, side * 7, 1.78, 2.46, 2.6, steel);
          p(i * 1.85, 2.7, side * 7, 1.73, 0.11, 2.51, navy);
        }
        this.sign('LIFTS', 0, 2.8, side * 7, 5.4, 1.8, navy, true);
        for (let i = -3; i <= 3; i++) {
          p(i * 1.25, 0.57, side * 18, 1.16, 0.98, 1.1, teal);
          p(i * 1.25, 1.22, side * 18.5, 1.16, 0.5, 0.15, teal);
        }
      }
    }
    // Add charge desks on the visitor side of inpatient wings. Leave the
    // original room footprints and cross-corridors clear.
    if (!v.department) {
      for (const unit of floor.filter((s) => s.category === 'care_unit')) {
        const deskZ = unit.z + unit.depth / 2 + 3;
        if (
          deskZ + 2 > d / 2 ||
          targets.some(
            (s) => Math.abs(s.x - unit.x) < s.width / 2 + 6 && Math.abs(s.z - deskZ) < s.depth / 2 + 2,
          )
        )
          continue;
        this.destination = { level: v.level, department: unit.name };
        const accent = accents[departments.indexOf(unit.name) % accents.length] ?? teal;
        p(unit.x, 0.13, deskZ, 14, 0.06, 4, white);
        p(unit.x, 0.72, deskZ, 10, 1.16, 1.2, wood);
        p(unit.x, 1.32, deskZ, 10.4, 0.14, 1.4, accent);
        for (const offset of [-4, 0, 4]) {
          p(unit.x + offset, 1.72, deskZ, 1.28, 0.72, 0.15, navy);
          p(unit.x + offset, 0.55, deskZ - 1.25, 0.85, 0.8, 0.7, steel);
        }
        this.destination = undefined;
      }
    }
    if (!targets.length) {
      this.sign(v.level!.name, x, 0.12, z, 80, 6, navy, true);
      for (let i = -3; i <= 3; i++)
        for (const side of [-1, 1]) {
          p(i * 13, 1, side * 16, 10, 2, 13, steel);
          p(i * 13, 2, side * 16, 9, 0.3, 12, white);
        }
    }
    for (const s of targets) {
      const dept = departmentOf(s, floor),
        color = accents[departments.indexOf(dept) % accents.length];
      this.destination = v.department ? { ...v, room: s } : { level: v.level, department: dept };
      this.origin.set(s.x, 0.12, s.z);
      const a = s.width / 2,
        b = s.depth / 2;
      if (s.category === 'helipad') {
        p(0, 0.18, 0, s.width, 0.34, s.depth, steel, 'drum');
        this.sign('H', s.x, 0.5, s.z, a, b, steel, true);
        this.origin.set(0, 0, 0);
        continue;
      }
      p(0, 0.03, 0, s.width, 0.06, s.depth, 0xf7f2e7);
      p(0, 0.84, -b, s.width, 1.68, 0.14, white);
      p(0, 1.65, -b, s.width, 0.14, 0.18, color);
      for (const side of [-1, 1]) {
        p(side * a, 0.8, 0, 0.14, 1.6, s.depth, white);
        p(side * a, 1.6, 0, 0.16, 0.12, s.depth, color);
        p((side * (a + 0.65)) / 2, 0.65, b, a - 0.65, 1.3, 0.13, steel);
      }
      if (['patient_room', 'emergency_department', 'procedure_room'].includes(s.category)) {
        p(-0.42, 0.48, -0.4, 1.15, 0.86, 2.18, steel);
        p(-0.42, 0.97, -0.4, 1.18, 0.2, 2.2, white);
        p(-0.42, 1.09, -0.08, 1.2, 0.08, 1.44, blue);
        p(-0.42, 1.17, -1.1, 0.88, 0.18, 0.51, white);
        p(0.86, 0.55, -1, 0.7, 1, 0.7, wood);
        p(0.86, 1.46, -1, 0.65, 0.58, 0.14, navy);
      } else p(0, 0.7, 0, a, 1.4, b, steel);
      this.origin.set(0, 0, 0);
      if (v.department)
        this.sign(s.code, s.x, 0.23, s.z + b - 0.44, Math.min(s.width - 0.28, 4), 0.76, color, true);
    }
    if (!v.department)
      for (const [i, dept] of departments.entries()) {
        this.destination = { level: v.level, department: dept };
        const group = targets.filter((s) => departmentOf(s, floor) === dept);
        const anchor = group[Math.floor(group.length / 2)];
        const unit = floor.find((s) => s.category === 'care_unit' && s.name === dept);
        this.sign(
          unit?.unit_code || dept,
          unit?.x ?? anchor.x,
          2.05,
          unit?.z ?? anchor.z,
          unit ? 10 : 8,
          unit ? 3 : 1.64,
          accents[i % accents.length],
          true,
        );
      }
  }
  private interior(s: Space, bedside: boolean) {
    const p = this.part.bind(this),
      a = Math.max(2.14, s.width / 2),
      b = Math.max(2.85, s.depth / 2);
    const clinical = [
      'patient_room',
      'emergency_department',
      'procedure_room',
      'imaging',
      'procedure_support',
    ].includes(s.category);
    this.frame(
      0,
      1.16,
      -0.53,
      bedside ? 3.82 : Math.max(a * 2, b * 2.48, 7.6),
      bedside ? 0.31 : 0.58,
      bedside ? 0.12 : 0.68,
      1,
    );
    if (s.category === 'helipad') {
      p(0, 0.16, 0, a * 2, 0.3, b * 2, steel, 'drum');
      for (const side of [-1, 1]) p(side * a * 0.26, 0.33, 0, a * 0.14, 0.04, b, white);
      p(0, 0.34, 0, a * 0.55, 0.04, b * 0.14, white);
      return;
    }
    const back = -b;
    p(0, -0.12, 0, a * 2 + 0.2, 0.24, b * 2 + 0.2, steel);
    for (let i = 0; i < 12; i++)
      p(-a + ((i + 0.5) * a) / 6, 0.005, 0, a / 6 - 0.006, 0.02, b * 2, i % 3 ? 0xe3c9a9 : 0xdbc09f);
    p(0, 1.57, back, a * 2, 3.14, 0.12, white);
    p(-a, 1.57, 0, 0.11, 3.14, b * 2, 0xd9e5e4);
    p(-a + 0.06, 0.16, 0, 0.05, 0.28, b * 2, steel);
    p(0, 1.6, back + 0.08, a * 1.34, 3.05, 0.08, 0x89b9b8);
    this.sign(s.code, 0, 2.68, back + 0.15, 1.7, 0.38, navy);
    // Recessed window and louvres along the outside wall.
    p(-a + 0.07, 1.87, -0.34, 0.07, 1.94, 2.95, navy);
    p(-a + 0.12, 1.87, -0.34, 0.04, 1.78, 2.8, blue);
    for (let j = 0; j < 10; j++) p(-a + 0.18, 2.7 - j * 0.084, -0.34, 0.13, 0.033, 2.86, white);
    p(-a + 0.14, 1.9, -0.34, 0.08, 1.8, 0.055, white);
    p(-a + 0.18, 0.94, -0.34, 0.34, 0.09, 3, white);
    // Visitor chair, cabinet and built-in storage.
    const chair = -a + 0.54;
    for (const side of [-1, 1]) {
      p(chair + side * 0.34, 0.33, 1.45, 0.09, 0.66, 0.68, wood, 'round');
      p(chair + side * 0.34, 0.68, 1.45, 0.13, 0.09, 0.78, wood, 'round');
    }
    p(chair, 0.43, 1.45, 0.67, 0.21, 0.7, teal, 'round');
    p(chair, 0.8, 1.77, 0.68, 0.93, 0.2, teal, 'round', 0.13);
    p(chair, 0.43, -1.91, 0.72, 0.86, 0.65, wood, 'round');
    for (let j = 0; j < 3; j++) {
      p(chair, 0.17 + j * 0.26, -1.572, 0.66, 0.23, 0.04, white);
      p(chair, 0.2 + j * 0.26, -1.53, 0.23, 0.035, 0.045, steel);
    }
    p(chair, 0.89, -1.91, 0.78, 0.06, 0.72, white);
    p(chair, 1.02, -1.9, 0.16, 0.22, 0.16, blue, 'drum');
    if (!clinical) {
      for (let i = -1; i <= 1; i++) {
        p(i * 0.91, 1, back + 0.44, 0.87, 2, 0.7, steel);
        for (let j = 0; j < 5; j++) p(i * 0.91, 0.25 + j * 0.36, back + 0.8, 0.8, 0.29, 0.05, white);
      }
      return;
    }
    // Headwall service rail and outlets
    p(0, 1.64, back + 0.18, 2.78, 0.45, 0.12, white);
    for (let i = 0; i < 7; i++)
      p(-1.08 + i * 0.34, 1.62, back + 0.26, 0.14, 0.16, 0.06, [teal, steel, 0xd09b40][i % 3], 'round');
    p(0, 2.14, back + 0.24, 2.53, 0.12, 0.19, steel);
    p(0, 2.12, back + 0.34, 2.45, 0.07, 0.03, 0xfff4c2);
    // Bed chassis, casters, rails and layered linens
    this.origin.z = -0.64;
    p(0, 0.026, 0, 1.47, 0.012, 2.49, 0xc6b297, 'round');
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) p(0.47 * side, 0.14, 0.88 * end, 0.15, 0.23, 0.23, navy, 'ball');
      p(0.46 * side, 0.29, 0, 0.12, 0.12, 1.91, steel, 'round');
      for (const end of [-1, 1]) {
        p(0.59 * side, 1, 0.51 * end, 0.072, 0.12, 0.8, white, 'round');
        for (const k of [-1, 1]) p(0.59 * side, 0.84, 0.51 * end + k * 0.32, 0.047, 0.32, 0.048, steel);
      }
    }
    p(0, 0.43, 0, 0.64, 0.37, 0.93, steel, 'round');
    p(0, 0.63, 0, 1.24, 0.16, 2.24, white, 'round');
    p(0, 0.79, 0, 1.12, 0.22, 2.12, white, 'round');
    p(0, 0.91, 0.32, 1.14, 0.17, 1.48, 0x65afc7, 'round');
    p(0, 1, -0.32, 1.14, 0.066, 0.24, 0xd4eef0, 'round');
    p(0, 1.03, -0.77, 0.95, 0.27, 0.53, white, 'round', 0.22);
    for (const end of [-1, 1]) {
      p(0, 0.94, end * 1.1, 1.21, 0.59, 0.087, white, 'round');
      p(0, 0.98, end * 1.1 + 0.05, 0.98, 0.28, 0.032, teal, 'round');
    }
    // Monitor, articulated stand and infusion pole.
    p(1.18, 0.93, -1.22, 0.073, 1.85, 0.073, steel, 'drum');
    p(1.18, 0.08, -1.22, 0.57, 0.12, 0.57, steel, 'drum');
    p(1.18, 1.67, -1.22, 0.77, 0.6, 0.13, white, 'round');
    p(1.18, 1.68, -1.14, 0.68, 0.48, 0.04, navy);
    // Leave the screen blank. The flow feed contains no bedside waveforms.
    p(-0.92, 1.12, -0.63, 0.036, 2.2, 0.036, steel, 'drum');
    p(-0.92, 0.07, -0.63, 0.44, 0.09, 0.44, steel, 'drum');
    p(-0.92, 2.2, -0.63, 0.4, 0.034, 0.035, steel);
    p(-0.8, 2, -0.63, 0.185, 0.34, 0.093, white, 'round');
    p(-0.8, 1.96, -0.575, 0.15, 0.13, 0.012, blue);
    if (s.category === 'procedure_room') {
      p(0, 2.88, 0.31, 0.075, 0.65, 0.075, steel, 'drum');
      p(0, 2.53, 0.31, 0.85, 0.14, 0.85, steel, 'drum');
      for (let i = -1; i <= 1; i++) p(i * 0.23, 2.44, 0.31, 0.2, 0.06, 0.2, white, 'drum');
    }
    if (s.category === 'imaging') {
      for (let i = 0; i < 32; i++)
        p(
          Math.sin((i * Math.PI) / 16) * 1.04,
          1.23 + Math.cos((i * Math.PI) / 16) * 1.04,
          -0.64,
          0.39,
          0.39,
          0.68,
          white,
          'round',
        );
    }
  }
}
