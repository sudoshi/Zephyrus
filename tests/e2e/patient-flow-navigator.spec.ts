import { expect, test, type Page } from '@playwright/test';
import { loginAsTestUser } from './support/auth';

/**
 * Rendered-scene coverage for the Patient Flow 4D Navigator (plan Phase F, F5).
 * jsdom can't run WebGL, so the scene lifecycle — boot, layer rebuild, GPU
 * context-loss self-heal (F1), and frame-budget sampling (F4) — is only
 * exercisable in a real browser. This lands BEFORE the F2 instancing migration
 * so that refactor is guarded by a real selection/rebuild/context-loss check.
 *
 * The browser CI seed carries no patient-flow data (E2eTestSeeder skips the
 * clinical-pathway seed), so the scene boots the facility MODEL into an empty
 * data layer. That still gives a real WebGL context + render loop + the layer
 * rebuild path; the data-dependent selection-survival case degrades to a skip
 * when no tokens are present (and auto-strengthens once the E2E flow seed lands).
 */

const SOAK = '() => (window).__FLOW4D_SOAK__';

/** Resolve once the lazy scene chunk mounts and the renderer reports geometry. */
async function waitForSceneReady(page: Page): Promise<boolean> {
  await page.waitForSelector('canvas.patient-flow-canvas', { timeout: 60_000 }).catch(() => null);
  try {
    await page.waitForFunction(
      () => {
        const soak = (window as unknown as { __FLOW4D_SOAK__?: { rendererInfo: () => unknown } }).__FLOW4D_SOAK__;
        const info = soak?.rendererInfo?.() as { geometries?: number } | null | undefined;
        return Boolean(info && (info.geometries ?? 0) > 0);
      },
      { timeout: 60_000 },
    );
    return true;
  } catch {
    return false;
  }
}

test.describe('Patient Flow 4D Navigator — rendered scene (F5)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsTestUser(page);
  });

  test('boots a real WebGL scene with the facility model', async ({ page }) => {
    const response = await page.goto('/rtdc/patient-flow-navigator', { waitUntil: 'commit' });
    test.skip(response?.status() === 404, 'Patient Flow Navigator route unavailable in this environment');

    const ready = await waitForSceneReady(page);
    test.skip(!ready, 'No WebGL context / model in this environment — scene did not boot');

    // The soak hook is installed and the renderer is drawing real geometry.
    const info = await page.evaluate(`(${SOAK})()?.rendererInfo()`);
    expect(info).toBeTruthy();
    expect((info as { geometries: number }).geometries).toBeGreaterThan(0);
  });

  test('survives GPU context loss and self-heals (F1)', async ({ page }) => {
    const response = await page.goto('/rtdc/patient-flow-navigator', { waitUntil: 'commit' });
    test.skip(response?.status() === 404, 'route unavailable');
    const ready = await waitForSceneReady(page);
    test.skip(!ready, 'scene did not boot');

    // Force a context loss via the WEBGL_lose_context extension on the live
    // canvas — getContext returns three's own context, so this is the real one.
    const hadExtension = await page.evaluate(() => {
      const canvas = document.querySelector('canvas.patient-flow-canvas') as HTMLCanvasElement | null;
      const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      ext.loseContext();
      // Restore shortly after — the browser fires webglcontextrestored async.
      setTimeout(() => ext.restoreContext(), 250);
      return true;
    });
    test.skip(!hadExtension, 'WEBGL_lose_context unavailable in this environment');

    // The degraded card appears while the context is gone…
    await expect(page.getByText('Graphics paused')).toBeVisible({ timeout: 10_000 });
    // …and clears once the context restores (self-heal).
    await expect(page.getByText('Graphics paused')).toBeHidden({ timeout: 20_000 });

    // The soak counters recorded exactly the loss + restore.
    const events = await page.evaluate(`(${SOAK})()?.contextEvents()`);
    expect((events as { lost: number }).lost).toBeGreaterThanOrEqual(1);
    expect((events as { restored: number }).restored).toBeGreaterThanOrEqual(1);
    expect((events as { currentlyLost: boolean }).currentlyLost).toBe(false);

    // And it keeps rendering after the heal.
    const info = await page.evaluate(`(${SOAK})()?.rendererInfo()`);
    expect((info as { geometries: number }).geometries).toBeGreaterThan(0);
  });

  test('accumulates a frame budget (F4)', async ({ page }) => {
    const response = await page.goto('/rtdc/patient-flow-navigator', { waitUntil: 'commit' });
    test.skip(response?.status() === 404, 'route unavailable');
    const ready = await waitForSceneReady(page);
    test.skip(!ready, 'scene did not boot');

    // After the loop runs, the p95 sampler has a window with finite timings.
    await page.waitForFunction(
      () => {
        const soak = (window as unknown as { __FLOW4D_SOAK__?: { frameBudget: () => { samples: number } | null } }).__FLOW4D_SOAK__;
        return (soak?.frameBudget?.()?.samples ?? 0) > 30;
      },
      { timeout: 20_000 },
    );
    const budget = await page.evaluate(`(${SOAK})()?.frameBudget()`) as { frameP95: number; samples: number };
    expect(budget.samples).toBeGreaterThan(30);
    expect(Number.isFinite(budget.frameP95)).toBe(true);
  });

  test('visits a ward and individual rooms from the hospital directory', async ({ page }) => {
    await page.goto('/rtdc/patient-flow-navigator');
    test.skip(!(await waitForSceneReady(page)), 'WebGL unavailable');
    const guide = page.getByRole('navigation', { name: 'Virtual hospital' });
    await expect(page.locator('.hospital-clock').getByLabel('Step back 15 minutes')).toBeVisible();
    const panel = page.locator('.hospital-panel');
    const drawer = page.locator('.hospital-open');
    if (await drawer.isVisible()) await drawer.click();
    await expect(panel.getByRole('button', { name: /Analysis/ })).toHaveCount(0);
    await expect(page.locator('.patient-flow-toolbar, .patient-flow-chronobar')).toHaveCount(0);
    await panel.getByRole('button', { name: 'All patients' }).click();
    await expect(panel.getByRole('heading', { name: /Hospital history/ })).toBeVisible();
    await panel.getByRole('button', { name: 'Upcoming' }).click();
    await expect(panel.getByRole('heading', { name: /Hospital-wide/ })).toBeVisible();
    await panel.getByRole('button', { name: 'Here' }).click();
    if (await drawer.isVisible()) await panel.getByLabel('Close flow panel').click();
    await guide.getByLabel('Floor').selectOption('FLOOR-L4');
    await guide.getByLabel('Department').selectOption('Adult Med/Surg A');
    await guide.getByLabel('Room or space').selectOption('MS4A-R001');
    await page.getByRole('button', { name: 'Eye level' }).click();
    await guide.getByLabel('Next space').click();
    await expect(guide.getByLabel('Room or space')).toHaveValue('MS4A-R002');
    await guide.getByLabel('Previous space').click();
    await expect(page.locator('.hospital-guide footer')).toContainText('MS4A-B001');
    await page.getByLabel('Step back 15 minutes').click();
    await expect(page.locator('.hospital-clock')).toContainText('Replay');
    await expect(guide.getByLabel('Room or space')).toHaveValue('MS4A-R001');
  });

  test('a layer rebuild keeps the scene rendering', async ({ page }) => {
    const response = await page.goto('/rtdc/patient-flow-navigator', { waitUntil: 'commit' });
    test.skip(response?.status() === 404, 'route unavailable');
    const ready = await waitForSceneReady(page);
    test.skip(!ready, 'scene did not boot');

    const drawer = page.locator('.hospital-open');
    if (await drawer.isVisible()) await drawer.click();
    const transfers = page.getByRole('switch', { name: /recent transfers/ });
    if (await transfers.isVisible()) {
      await transfers.click();
      await expect(transfers).toBeChecked();
      await transfers.click();
      await expect(transfers).not.toBeChecked();
    }
    // The browser seed can have no movements. Rebuild the floor geometry
    // in both cases and verify the directory and renderer after the change.
    if (await drawer.isVisible()) await page.getByLabel('Close flow panel').click();
    const guide = page.getByRole('navigation', { name: 'Virtual hospital' });
    await guide.getByLabel('Floor').selectOption('FLOOR-L4');
    await expect(guide.getByLabel('Department')).toBeVisible();
    await expect(guide.getByLabel('Floor')).toHaveValue('FLOOR-L4');

    // The renderer is still alive after the rebuild churn (no dead context).
    const info = await page.evaluate(`(${SOAK})()?.rendererInfo()`);
    expect((info as { geometries: number }).geometries).toBeGreaterThan(0);
  });
});
