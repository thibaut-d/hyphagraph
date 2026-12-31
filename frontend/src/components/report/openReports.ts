import { createContext, useCallback, useEffect, useState } from "react";
import { countOpenReports } from "../../api/bugReport";
import { usePageErrorHandler } from "../../hooks/usePageErrorHandler";

/** Refreshes the open report count in the navigation after a report changes. */
export const OpenReportsContext = createContext<() => void>(() => {});

/** Open report count for administrators, reread whenever the page changes. */
export function useOpenReports(enabled: boolean, page: string) {
  const handlePageError = usePageErrorHandler();
  const [count, setCount] = useState(0);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let current = true;
    countOpenReports()
      .then((value) => {
        if (current) setCount(value);
      })
      .catch((error) => {
        if (current) handlePageError(error, "Failed to count open reports");
      });
    return () => {
      current = false;
    };
  }, [enabled, page, version, handlePageError]);

  return { count, refresh };
}
