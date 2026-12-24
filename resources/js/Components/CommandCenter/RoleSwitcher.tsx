// resources/js/Components/CommandCenter/RoleSwitcher.tsx
import { useRef, type KeyboardEvent } from 'react';
import { useCommandCenterStore, type CommandRole } from '@/stores/commandCenterStore';

interface RoleOption {
  value: CommandRole;
  label: string;
}

const ROLES: RoleOption[] = [
  { value: 'command', label: 'Command' },
  { value: 'executive', label: 'Executive' },
];

export function RoleSwitcher() {
  const role = useCommandCenterStore((s) => s.role);
  const setRole = useCommandCenterStore((s) => s.setRole);
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const focusRole = (index: number) => {
    setRole(ROLES[index].value);
    tabsRef.current[index]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const pos = ROLES.findIndex((r) => r.value === role);
    if (pos === -1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusRole((pos + 1) % ROLES.length);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusRole((pos - 1 + ROLES.length) % ROLES.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusRole(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusRole(ROLES.length - 1);
    }
  };

  return (
    <div role="tablist" aria-label="Dashboard view" onKeyDown={onKeyDown}
         className="z-segments inline-flex rounded-md p-0.5
                    bg-healthcare-background dark:bg-healthcare-background-dark
                    border border-healthcare-border dark:border-healthcare-border-dark
                    transition-colors duration-300">
      {ROLES.map((r, i) => {
        const active = r.value === role;
        return (
          <button key={r.value} type="button" role="tab"
                  ref={(el) => { tabsRef.current[i] = el; }}
                  aria-selected={active}
                  // Roving tabindex: only the active tab is in the tab order.
                  tabIndex={active ? 0 : -1}
                  onClick={() => setRole(r.value)}
                  className={[
                    'rounded px-3 py-1 text-xs transition-colors duration-300',
                    active
                      ? 'bg-healthcare-surface dark:bg-healthcare-surface-dark shadow-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                      : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark',
                  ].join(' ')}>
            {r.label}
          </button>
        );
      })}
    </div>
  );
}
