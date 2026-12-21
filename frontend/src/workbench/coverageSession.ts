import { createContext } from 'react';
import type { GapFile, PaperId } from './coeliacEvidence';
import type { CoverageAction } from './coverageFile';

export interface CoverageSession {
  file: GapFile;
  send: (action: CoverageAction<PaperId>) => void;
  queue: () => void;
  open: () => void;
}
export const CoverageOrigin = createContext<string[] | undefined>(undefined);
export const CoverageContext = createContext<CoverageSession | undefined>(undefined);
