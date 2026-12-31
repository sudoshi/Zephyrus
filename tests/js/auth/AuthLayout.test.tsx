import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AuthLayout from '@/Layouts/AuthLayout';

const page = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock('@inertiajs/react', () => ({ usePage: () => page }));

describe('AuthLayout', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.style.removeProperty('--brand-accent-dark');
    page.props = {};
  });

  it('shows no hospital identity for the default Zephyrus identity', () => {
    const { container } = render(<AuthLayout><div>child</div></AuthLayout>);
    expect(container.querySelector('.za-hospital')).toBeNull();
  });

  it('shows the hospital logo and sets only the brand accent', () => {
    page.props = {
      branding: {
        isDefault: false,
        displayName: 'Fictional Northgate Hospital',
        brandColor: '#1f3a93',
        secondaryColor: null,
        accent: { dark: '#345ad4', light: '#1f3a93', applies: true },
        logos: { light: '/branding/1/logo-light?v=2', dark: '/branding/1/logo-dark?v=2', mark: null },
      },
    };
    render(<AuthLayout><div>child</div></AuthLayout>);

    expect(screen.getByAltText('Fictional Northgate Hospital')).toHaveAttribute('src', '/branding/1/logo-dark?v=2');
    expect(document.documentElement.style.getPropertyValue('--brand-accent-dark')).toBe('#345ad4');
  });

  it('forces dark mode on the document root', () => {
    render(<AuthLayout><div>child</div></AuthLayout>);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('renders children and the brand hero', () => {
    const { container } = render(<AuthLayout><div>my form</div></AuthLayout>);

    expect(screen.getByText('my form')).toBeInTheDocument();
    // The brand lockup is the "Zephyrus" wordmark (one in each panel — sidebar + form header).
    // The earlier icon <img class="za-lockup-icon"> was retired in the split-elegant auth redesign.
    expect(screen.getAllByText('Zephyrus')).toHaveLength(2);
    expect(container.querySelectorAll('.za-wordmark')).toHaveLength(2);
    expect(screen.queryByAltText('Zephyrus application icon')).not.toBeInTheDocument();
    expect(screen.getByText('Operations Command Center')).toBeInTheDocument();
    expect(screen.getByText('Emergency Department')).toBeInTheDocument();
    // RTDC / Perioperative appear in both the domain map and the secondary tag list, so assert presence (>=1).
    expect(screen.getAllByText('RTDC').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Perioperative').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Process Improvement')).toBeInTheDocument();
  });
});
