import { createContext } from "react";

/** Optional shell destinations for route-owned navigation and scoped search. */
export const PageSlots = createContext<{
  navigation: HTMLElement | null;
  search: HTMLElement | null;
}>({ navigation: null, search: null });
