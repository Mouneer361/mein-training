import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

// Neue Versionen werden im Hintergrund geladen, aber erst auf Knopfdruck aktiviert.
let bereit = false;
let neuLaden: (() => Promise<void>) | undefined;
const hoerer = new Set<() => void>();

export function updateEinrichten(): void {
  neuLaden = registerSW({
    immediate: true,
    onNeedRefresh() {
      bereit = true;
      hoerer.forEach((f) => f());
    },
  });
}

export function useUpdateBereit(): boolean {
  return useSyncExternalStore(
    (f) => {
      hoerer.add(f);
      return () => hoerer.delete(f);
    },
    () => bereit,
  );
}

export const updateAnwenden = () => void neuLaden?.();
