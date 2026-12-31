import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrandAccent } from '@/Components/Branding/BrandAccent';
import { HospitalIdentity } from '@/Components/Branding/HospitalIdentity';
import { type Branding, isHexColor, logoFor } from '@/Components/Branding/branding';

const page = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock('@inertiajs/react', () => ({ usePage: () => page }));

const brand = (over: Partial<Branding> = {}): Branding => ({
  isDefault: false,
  displayName: 'Fictional Northgate Hospital',
  brandColor: '#1f3a93',
  secondaryColor: null,
  accent: { dark: '#345ad4', light: '#1f3a93', applies: true },
  logos: { light: '/branding/1/logo-light?v=1', dark: '/branding/1/logo-dark?v=1', mark: null },
  ...over,
});

const rootStyle = (name: string) => document.documentElement.style.getPropertyValue(name);

describe('hospital branding', () => {
  beforeEach(() => {
    page.props = {};
    document.documentElement.removeAttribute('style');
  });

  it('accepts only six-digit hex colours', () => {
    expect(isHexColor('#1f3a93')).toBe(true);
    expect(isHexColor('#1F3A93')).toBe(true);
    expect(isHexColor('#fff')).toBe(false);
    expect(isHexColor('red; background: url(x)')).toBe(false);
    expect(isHexColor(null)).toBe(false);
  });

  it('falls back to the other logo, then the mark', () => {
    expect(logoFor({ light: 'l', dark: 'd', mark: 'm' }, 'dark')).toBe('d');
    expect(logoFor({ light: 'l', dark: null, mark: 'm' }, 'dark')).toBe('l');
    expect(logoFor({ light: null, dark: null, mark: 'm' }, 'light')).toBe('m');
    expect(logoFor({ light: null, dark: null, mark: null }, 'light')).toBeNull();
  });

  it('publishes the accent for both themes and nothing else', () => {
    page.props = { branding: brand() };
    render(<BrandAccent />);

    expect(rootStyle('--brand-accent-dark')).toBe('#345ad4');
    expect(rootStyle('--brand-accent-light')).toBe('#1f3a93');
    expect(document.documentElement.style.length).toBe(2);
  });

  it('publishes nothing when the accent does not apply or is not a hex colour', () => {
    page.props = { branding: brand({ accent: { dark: '#345ad4', light: '#1f3a93', applies: false } }) };
    const { unmount } = render(<BrandAccent />);
    expect(document.documentElement.style.length).toBe(0);
    unmount();

    page.props = { branding: brand({ accent: { dark: 'red;--primary:red', light: 'url(x)', applies: true } }) };
    render(<BrandAccent />);
    expect(document.documentElement.style.length).toBe(0);
  });

  it('shows the logo for the current theme in the top bar', () => {
    page.props = { branding: brand() };
    const { rerender } = render(<HospitalIdentity isDarkMode />);
    expect(screen.getByAltText('Fictional Northgate Hospital')).toHaveAttribute('src', '/branding/1/logo-dark?v=1');

    rerender(<HospitalIdentity isDarkMode={false} />);
    expect(screen.getByAltText('Fictional Northgate Hospital')).toHaveAttribute('src', '/branding/1/logo-light?v=1');
  });

  it('shows the name when there is no logo, and nothing for the default identity', () => {
    page.props = { branding: brand({ logos: { light: null, dark: null, mark: null } }) };
    const { container, rerender } = render(<HospitalIdentity isDarkMode />);
    expect(screen.getByText('Fictional Northgate Hospital')).toBeInTheDocument();

    page.props = { branding: brand({ isDefault: true }) };
    rerender(<HospitalIdentity isDarkMode />);
    expect(container).toBeEmptyDOMElement();
  });
});
