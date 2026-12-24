import React, { useEffect } from 'react';
import { Dialog, DialogPanel } from '@headlessui/react';
import { Command } from 'cmdk';
import { router, usePage } from '@inertiajs/react';
import { useUIStore } from '@/stores/uiStore';
import { flattenNavigation } from '@/config/navigationConfig';
import type { NavigationAccess } from '@/config/navigationConfig';
import type { PageProps } from '@/types';

export function CommandPalette() {
  const open = useUIStore((s) => s.commandPaletteOpen);
  const setOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const page = usePage<PageProps>();
  const isAdmin = Boolean(page.props.auth?.is_admin);
  const access: NavigationAccess = {
    isAdmin, can: page.props.auth?.can, features: page.props.features,
    effectiveRoles: page.props.auth?.effective_roles,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const entries = flattenNavigation(access);
  const groups = entries.reduce<Record<string, typeof entries[number][]>>((acc, item) => {
    (acc[item.group] ??= []).push(item);
    return acc;
  }, {});

  return (
    <Dialog open={open} onClose={setOpen} aria-label="Search Zephyrus" className="fixed inset-0 z-[90]">
      <div className="modal-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
      <DialogPanel className="z-glass z-sheet z-search fixed left-1/2 top-[12dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden">
        <Command className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark" label="Command Palette">
          <Command.Input
            className="w-full border-b border-healthcare-border dark:border-healthcare-border-dark bg-transparent px-4 py-3 text-sm text-inherit placeholder:text-healthcare-text-secondary dark:placeholder:text-healthcare-text-secondary-dark outline-none"
            placeholder="Search pages and actions..."
            data-autofocus=""
          />
          <Command.List className="max-h-[min(20rem,52dvh)] overflow-y-auto p-2">
            <Command.Empty className="px-4 py-6 text-center text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              No results found.
            </Command.Empty>
            {Object.entries(groups).map(([group, items]) => (
              <Command.Group
                key={group}
                heading={group}
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-healthcare-text-secondary dark:[&_[cmdk-group-heading]]:text-healthcare-text-secondary-dark"
              >
                {items.map((item) => (
                  <Command.Item
                    key={item.href}
                    value={`${item.group} ${item.label}`}
                    onSelect={() => {
                      setOpen(false);
                      router.visit(item.href);
                    }}
                    className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-sm aria-selected:bg-healthcare-hover dark:aria-selected:bg-healthcare-hover-dark"
                  >
                    {item.label}
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
          </Command.List>
          <div className="border-t border-healthcare-border dark:border-healthcare-border-dark px-4 py-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            <span className="mr-3">
              <kbd className="rounded bg-healthcare-hover dark:bg-healthcare-hover-dark px-1.5 py-0.5 text-xs font-medium text-inherit">↑↓</kbd> Navigate
            </span>
            <span className="mr-3">
              <kbd className="rounded bg-healthcare-hover dark:bg-healthcare-hover-dark px-1.5 py-0.5 text-xs font-medium text-inherit">↵</kbd> Select
            </span>
            <span>
              <kbd className="rounded bg-healthcare-hover dark:bg-healthcare-hover-dark px-1.5 py-0.5 text-xs font-medium text-inherit">Esc</kbd> Close
            </span>
          </div>
        </Command>
      </DialogPanel>
    </Dialog>
  );
}
