import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDarkMode } from '@/hooks/useDarkMode';

const Reader = ({ name }: { name: string }) => <output aria-label={name}>{useDarkMode()[0] ? 'dark' : 'light'}</output>;
const Toggle = () => {
  const [, setDark] = useDarkMode();
  return <button type="button" onClick={() => setDark((dark) => !dark)}>Toggle</button>;
};

describe('useDarkMode', () => {
  const stored = new Map<string, string>();

  beforeEach(() => {
    stored.clear();
    vi.mocked(localStorage.getItem).mockImplementation((key) => stored.get(key) ?? null);
    vi.mocked(localStorage.setItem).mockImplementation((key, value) => { stored.set(key, value); });
  });
  afterEach(() => { cleanup(); document.documentElement.classList.remove('dark'); });

  it('defaults to dark when nothing is stored', () => {
    render(<Reader name="chart" />);
    expect(screen.getByLabelText('chart')).toHaveTextContent('dark');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('updates every mounted reader when one of them toggles', () => {
    render(<><Reader name="chart" /><Reader name="surface" /><Toggle /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));

    expect(screen.getByLabelText('chart')).toHaveTextContent('light');
    expect(screen.getByLabelText('surface')).toHaveTextContent('light');
    expect(document.documentElement).not.toHaveClass('dark');
    expect(stored.get('darkMode')).toBe('false');
  });

  it('reads the preference again after another layout changed it', () => {
    const { unmount } = render(<Reader name="chart" />);
    unmount();
    act(() => { stored.set('darkMode', 'false'); });
    render(<Reader name="chart" />);
    expect(screen.getByLabelText('chart')).toHaveTextContent('light');
  });
});
