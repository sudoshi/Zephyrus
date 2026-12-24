import { useEffect, useSyncExternalStore } from 'react';
import type { Dispatch, SetStateAction } from 'react';

interface HealthcareThemeColors {
  background: string;
  surface: string;
  text: string;
  border: string;
}

interface HealthcareColors {
  primary: string;
  secondary: string;
  tertiary: string;
  quaternary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  dark: HealthcareThemeColors;
  light: HealthcareThemeColors;
}

export const HEALTHCARE_COLORS: HealthcareColors = {
  primary: '#0077B6',
  secondary: '#48CAE4',
  tertiary: '#90E0EF',
  quaternary: '#CAF0F8',
  success: '#2E7D32',
  warning: '#ED6C02',
  error: '#D32F2F',
  info: '#0288D1',
  dark: {
    background: '#1E293B',
    surface: '#334155',
    text: '#F8FAFC',
    border: '#475569'
  },
  light: {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#1E293B',
    border: '#E2E8F0'
  }
};

// One preference shared by every caller. Per-component state left charts and
// surfaces on the old theme after the navbar toggle changed it.
const STORAGE_KEY = 'darkMode';
const listeners = new Set<() => void>();
const storedPreference = (): boolean => localStorage.getItem(STORAGE_KEY) !== 'false';
let isDark: boolean | null = null;

function applyPreference(dark: boolean): void {
  localStorage.setItem(STORAGE_KEY, String(dark));
  document.documentElement.classList.toggle('dark', dark);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    // AuthenticatedLayout keeps its own copy, so read storage again next time.
    if (listeners.size === 0) isDark = null;
  };
}

const getSnapshot = (): boolean => (isDark ??= storedPreference());

const setIsDarkMode: Dispatch<SetStateAction<boolean>> = (next) => {
  isDark = typeof next === 'function' ? next(getSnapshot()) : next;
  applyPreference(isDark);
  listeners.forEach((listener) => listener());
};

export const useDarkMode = (): [boolean, Dispatch<SetStateAction<boolean>>] => {
  const isDarkMode = useSyncExternalStore(subscribe, getSnapshot, () => true);

  // Auth pages force the dark class, so restore the preference on mount.
  useEffect(() => applyPreference(isDarkMode), [isDarkMode]);

  return [isDarkMode, setIsDarkMode];
};
