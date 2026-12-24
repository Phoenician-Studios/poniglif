import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False until the page's scripts run. A press before that would be lost. */
export const useIsReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
