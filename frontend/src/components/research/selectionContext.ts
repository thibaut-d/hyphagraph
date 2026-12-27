import { createContext, useContext } from 'react';
import type { Pin } from './workGraph';

import type { GraphSnapshot } from '../../api/researchGraphs';

export interface Draft {
  pins: Pin[];
  base?: {
    id: string;
    name: string;
    number: number;
    latest: number;
    hasReadings?: boolean;
    hasEdits?: boolean;
  };
  dirty: boolean;
}
interface Selection extends Draft {
  account: boolean;
  restore: (snapshot: GraphSnapshot, latest: number) => void;
  remove: (id: string) => void;
  add: (pin: Pin) => void;
}
export const SelectionContext = createContext<Selection | null>(null);

export function useSelection() {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error('Missing working selection');
  return selection;
}
