import { createContext } from 'react';
import type { DocumentFilters } from './guidanceNavigation';

// The topic reader owns this transient snapshot, not the personal research graph.
export type Snapshot = { context: string; filters: DocumentFilters; focus?: string };
export const DocumentMemory = createContext<{
  context: string;
  saved?: Snapshot;
  save: (snapshot: Snapshot) => void;
} | null>(null);
