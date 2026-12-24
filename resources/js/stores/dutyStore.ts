import { create } from 'zustand';

const STORAGE_KEY = 'zephyrus.duty';

/** The duty one account chose to work as. It orders navigation; it grants nothing. */
interface Duty {
  readonly userId: number | null;
  readonly role: string | null;
}

interface DutyState extends Duty {
  /** A null role means "all my duties". */
  setDuty: (userId: number, role: string | null) => void;
  clear: () => void;
}

const NONE: Duty = { userId: null, role: null };

function stored(): Duty {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return NONE;
    const { userId, role } = value as Record<string, unknown>;
    return typeof userId === 'number' && typeof role === 'string' ? { userId, role } : NONE;
  } catch {
    // Blocked or malformed storage only loses the preference.
    return NONE;
  }
}

function store(duty: Duty): void {
  try {
    if (duty.role === null) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, JSON.stringify(duty));
  } catch {
    // The choice still applies until the page reloads.
  }
}

export const useDutyStore = create<DutyState>((set) => ({
  ...stored(),
  setDuty: (userId, role) => {
    store({ userId, role });
    set({ userId, role });
  },
  clear: () => {
    store(NONE);
    set(NONE);
  },
}));
