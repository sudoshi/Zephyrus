import { describe, expect, it } from 'vitest';
import { NAVIGATION, TOP_LEVEL_DASHBOARD, type NavDomain, type NavLeaf } from '@/config/navigationConfig';

const gates = (domain: NavDomain | null, item: Partial<NavLeaf>) => ({
  features: [...new Set([domain?.requiredFeature, item.requiredFeature].filter(Boolean))],
  capabilities: [...new Set([domain?.requiredCapability, item.requiredCapability].filter(Boolean))],
});

// The PHP suite cannot import navigationConfig, so this file hands it every
// destination with its gates. NavigationRouteParityTest then opens each one as
// fixture accounts. Run `npx vitest run tests/js/config/navigationDestinations.test.ts -u`
// after changing the navigation.
describe('navigation destinations fixture', () => {
  it('matches navigationConfig', async () => {
    const destinations = [
      { href: TOP_LEVEL_DASHBOARD.href, domain: 'cockpit', ...gates(null, {}) },
      ...NAVIGATION.flatMap((domain) => domain.groups.flatMap((group) => group.items.map((item) => (
        { href: item.href, domain: domain.key, ...gates(domain, item) }
      )))),
    ];
    expect(new Set(destinations.map(({ href, domain }) => `${domain} ${href}`)).size).toBe(destinations.length);

    await expect(`${JSON.stringify(destinations, null, 2)}\n`)
      .toMatchFileSnapshot('../../Fixtures/json/navigation-destinations.json');
  });

  it('lists the role names that ranking relies on', async () => {
    const roles = [...new Set(NAVIGATION.flatMap((domain) => domain.groups.flatMap((group) => (
      group.items.flatMap((item) => item.priorityFor ?? [])
    ))))].sort();

    await expect(`${JSON.stringify(roles, null, 2)}\n`)
      .toMatchFileSnapshot('../../Fixtures/json/navigation-priority-roles.json');
  });
});
