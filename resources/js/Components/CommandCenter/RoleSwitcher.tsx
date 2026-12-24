// resources/js/Components/CommandCenter/RoleSwitcher.tsx
import { CommandButton } from './CommandButton';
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
         className="z-segments z-view-switcher inline-flex border">
      {ROLES.map((r, i) => {
        const active = r.value === role;
        return (
          <CommandButton
            key={r.value}
            role="tab"
            variant={active ? 'inset' : 'flat'}
            ref={(el) => { tabsRef.current[i] = el; }}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => setRole(r.value)}
          >
            {r.label}
          </CommandButton>
        );
      })}
    </div>
  );
}
