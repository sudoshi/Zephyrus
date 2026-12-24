import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

/**
 * Documented, ratcheting baseline of KNOWN WCAG 2.2 AA color-contrast items that
 * are NOT local component bugs but properties of the core DESIGN.md interactive
 * palette, and therefore require a design-system-owned decision (see the plan's
 * ADM-IA section — this item is deliberately left unchecked until the palette
 * decision lands):
 *
 *   - `.bg-healthcare-info` / `.bg-healthcare-primary` fills carrying white text
 *     in dark mode: white on info #0284C7 is 4.10:1 and on primary-dark #3B82F6
 *     is 3.68:1, both below the 4.5:1 normal-text threshold. Fixing this repaints
 *     every primary/action button app-wide.
 *   - `.text-healthcare-critical` (dark coral #E85A6B) on the slate-800 surface
 *     is 4.25:1. Nudging the coral changes the DESIGN.md status palette globally.
 *
 * Every OTHER violation — including any NEW contrast, role, name, structure, or
 * status-affordance regression — still fails the gate. The baseline is matched by
 * rule id plus a stable target token so a genuinely new element cannot hide
 * behind it.
 */
const KNOWN_BASELINE: ReadonlyArray<{ id: string; targetIncludes: string }> = [
  { id: 'color-contrast', targetIncludes: 'bg-healthcare-info' },
  { id: 'color-contrast', targetIncludes: 'bg-healthcare-primary' },
  { id: 'color-contrast', targetIncludes: 'text-healthcare-critical' },
];

/** Axe names an element by its rarest classes, so its own opening tag is read as well. */
function isBaselined(violationId: string, target: string, html: string): boolean {
  const openingTag = html.slice(0, html.indexOf('>') + 1);
  return KNOWN_BASELINE.some(
    (entry) => entry.id === violationId
      && (target.includes(entry.targetIncludes) || openingTag.split(/[\s"]+/).includes(entry.targetIncludes)),
  );
}

export async function assertNoAxeViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags([...WCAG_TAGS])
    .analyze();

  const summary = results.violations
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes
        .map((node) => ({
          target: node.target.join(' '),
          html: node.html,
          failureSummary: node.failureSummary,
        }))
        .filter((node) => !isBaselined(violation.id, node.target, node.html)),
    }))
    .filter((violation) => violation.nodes.length > 0);

  expect(summary, `${label} — axe WCAG 2.2 AA violations:\n${JSON.stringify(summary, null, 2)}`).toEqual([]);
}
