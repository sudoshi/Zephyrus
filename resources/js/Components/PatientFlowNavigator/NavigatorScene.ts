import { installSoakHook } from '@/features/patientFlowNavigator/soakHook';
import { WebGLRenderer } from 'three';
import { HospitalWorld } from './HospitalWorld';
import type { Visit, Space } from './hospitalDirectory';
import type { HospitalOverlay } from './hospitalFlow';
export type { ViewCamera as CameraView } from '@/features/patientFlowNavigator/viewState';

// Read just the catalogue in the GLB. The old flat scene is never constructed.
export async function loadDirectory(url: string, signal: AbortSignal): Promise<Space[]> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw Error('Facility unavailable');
  const bytes = await res.arrayBuffer(),
    view = new DataView(bytes);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a)
    throw Error('Invalid facility');
  const { nodes } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))));
  const spaces: Space[] = [];
  for (const { extras: e, translation = [0, 0, 0], scale = [1, 1, 1] } of nodes) {
    if (e?.code && e.category && Number.isFinite(e.floor))
      spaces.push({
        ...e,
        name: e.name || e.code,
        x: translation[0],
        z: translation[2],
        width: scale[0],
        depth: scale[2],
      });
  }
  if (!spaces.some((s) => s.category === 'floor')) throw Error('Missing directory');
  return spaces;
}

export class NavigatorScene {
  private renderer: WebGLRenderer;
  private world?: HospitalWorld;
  private observer: ResizeObserver;
  private lost = false;
  private events = { lost: 0, restored: 0 };
  private uninstall: () => void;
  private frames: number[] = [];
  private draws: number[] = [];
  private timestamp: number | null = null;
  private epoch: string | null = null;
  private previous = 0;
  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.events.lost++;
    this.pause(true);
  };
  private onRestore = () => {
    this.lost = false;
    this.events.restored++;
    this.pause(false);
  };
  constructor(
    private canvas: HTMLCanvasElement,
    private spaces: Space[],
    private pause: (v: boolean) => void,
  ) {
    const renderer = (this.renderer = new WebGLRenderer({ canvas, antialias: true }));
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    const resize = () => renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.observer = new ResizeObserver(resize);
    this.observer.observe(canvas);
    resize();
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestore);
    renderer.setAnimationLoop((time) => {
      if (!this.world || this.lost || document.hidden) return;
      const t = performance.now();
      this.world.render(renderer);
      this.draws.push(performance.now() - t);
      if (this.draws.length > 180) this.draws.shift();
      if (this.previous) {
        this.frames.push(time - this.previous);
        if (this.frames.length > 180) this.frames.shift();
      }
      this.previous = time;
    });
    const p95 = (samples: number[]) =>
      [...samples].sort((a, b) => a - b)[Math.floor(samples.length * 0.95)] ?? 0;
    this.uninstall = installSoakHook({
      nowDeltaMs: () => (this.timestamp === null ? null : Date.now() - this.timestamp),
      epoch: () => this.epoch,
      roundsRun: () => null,
      pathwayGlyphs: () => null,
      rendererInfo: () => ({
        ...renderer.info.memory,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }),
      contextEvents: () => ({ ...this.events, currentlyLost: this.lost }),
      frameBudget: () => ({
        samples: this.frames.length,
        frameP95: p95(this.frames),
        renderP95: p95(this.draws),
        labelsP95: 0,
        controlsP95: 0,
      }),
    });
  }
  visit(place: Visit, change: (v: Visit) => void) {
    this.world?.dispose();
    this.world = new HospitalWorld(this.canvas, this.spaces, place, change);
  }
  update(frame: HospitalOverlay, epoch?: string) {
    this.timestamp = frame.time;
    this.epoch = epoch ?? null;
    this.world?.markers.update(frame);
  }
  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestore);
    this.world?.dispose();
    this.renderer.dispose();
    this.uninstall();
  }
}
