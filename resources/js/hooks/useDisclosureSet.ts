import { useCallback, useState } from 'react';

export interface DisclosureSet {
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  openAll: () => void;
  closeAll: () => void;
  allOpen: boolean;
}

/** Which of a list of collapsible groups are open. Everything starts closed. */
export function useDisclosureSet(keys: readonly string[]): DisclosureSet {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());

  const toggle = useCallback((key: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  return {
    isOpen: (key) => open.has(key),
    toggle,
    openAll: () => setOpen(new Set(keys)),
    closeAll: () => setOpen(new Set()),
    allOpen: keys.length > 0 && keys.every((key) => open.has(key)),
  };
}
