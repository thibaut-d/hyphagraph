import { createContext, useContext } from 'react';
import type { Pin } from './workGraph';

interface Selection {
  pins: Pin[];
  remove: (id: string) => void;
  add: (pin: Pin) => void;
}
export const SelectionContext = createContext<Selection | null>(null);

export function useSelection() {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error('Missing working selection');
  return selection;
}
