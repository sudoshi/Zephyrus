import { router } from '@inertiajs/react';
import { useCommandCenterStore } from '@/stores/commandCenterStore';
import { useDutyStore } from '@/stores/dutyStore';
import { useEddyStore } from '@/stores/eddyStore';

/**
 * Logout is an in-app visit, so module state outlives the account. Drop what the
 * next person at a shared workstation must not see. Clearing the history key
 * makes earlier entries unreadable: Back then asks the server.
 */
export function clearAccountState(): void {
  useEddyStore.getState().close();
  useEddyStore.getState().reset();
  useDutyStore.getState().clear();
  useCommandCenterStore.setState({ role: 'command' });
  router.clearHistory();
}
