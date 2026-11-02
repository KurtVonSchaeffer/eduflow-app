import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** False in the server HTML and during hydration; true once React is running in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
