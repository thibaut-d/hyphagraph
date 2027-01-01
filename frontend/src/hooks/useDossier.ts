import { useCallback, useEffect, useRef, useState } from "react";

import { computeMetaAnalysis } from "../api/workshop";
import type { Dossier } from "../api/workshop";
import { emptyDossier, parseDossier } from "../utils/dossierFile";
import type { FileProblem } from "../utils/dossierFile";

const STORAGE_KEY = "workshop.dossier";

interface Kept {
  dossier: Dossier;
  unsaved: boolean;
}

function readTab(): Kept & { refused: boolean } {
  const fresh = { dossier: emptyDossier(), unsaved: false };
  try {
    const text = sessionStorage.getItem(STORAGE_KEY);
    if (!text) return { ...fresh, refused: false };
    const kept = JSON.parse(text) as { dossier: unknown; unsaved: unknown };
    const parsed = parseDossier(JSON.stringify(kept.dossier));
    if ("problem" in parsed) return { ...fresh, refused: true };
    return { dossier: parsed.dossier, unsaved: kept.unsaved === true, refused: false };
  } catch {
    return { ...fresh, refused: true };
  }
}

export type OpenProblem = FileProblem | "invalid" | "unreachable" | "changed";

/**
 * The dossier being prepared. It lives in this tab and survives a reload, not the
 * closing of the tab: only an exported file keeps it.
 */
export function useDossier() {
  const [initial] = useState(readTab);
  const [{ dossier, unsaved }, setKept] = useState<Kept>(initial);
  const [storageRefused, setRefused] = useState(initial.refused);

  useEffect(() => {
    if (dossier === initial.dossier && unsaved === initial.unsaved) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ dossier, unsaved }));
      setRefused(false);
    } catch {
      setRefused(true);
    }
  }, [dossier, unsaved, initial]);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const edits = useRef(0);
  const change = useCallback((next: Dossier) => { edits.current += 1; setKept({ dossier: next, unsaved: true }); }, []);
  const exported = useCallback(() => setKept((kept) => ({ ...kept, unsaved: false })), []);
  const startOver = useCallback(() => { edits.current += 1; setKept({ dossier: emptyDossier(), unsaved: false }); }, []);

  /** Replaces the dossier only once the server has accepted the file, and if nothing was typed meanwhile. */
  const open = useCallback(async (text: string): Promise<OpenProblem | null> => {
    const parsed = parseDossier(text);
    if ("problem" in parsed) return parsed.problem;
    const before = edits.current;
    try {
      await computeMetaAnalysis(parsed.dossier);
    } catch (failure) {
      return (failure as { code?: string }).code === "VALIDATION_ERROR" ? "invalid" : "unreachable";
    }
    if (edits.current !== before) return "changed";
    setKept({ dossier: parsed.dossier, unsaved: false });
    return null;
  }, []);

  return { dossier, unsaved, storageRefused, change, open, exported, startOver };
}
