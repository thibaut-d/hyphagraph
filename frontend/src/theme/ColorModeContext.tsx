import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import type { PaletteMode } from "@mui/material";

import { createAppTheme } from "./createAppTheme";
import { ColorModeContext } from "./useColorMode";

const STORAGE_KEY = "hyphagraph.colorMode";


/**
 * Reads the stored preference. Storage can be unavailable (private mode,
 * blocked site data); the default mode then applies.
 *
 * The default is light until every view has been checked in dark mode
 * (TODO-redesign.md RDS-25); following `prefers-color-scheme` comes then.
 */
function readStoredMode(): PaletteMode | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function storeMode(mode: PaletteMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Preference simply won't persist across visits; the toggle still works.
  }
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [storedMode, setStoredMode] = useState<PaletteMode | null>(readStoredMode);
  const mode: PaletteMode = storedMode ?? "light";

  const toggleColorMode = useCallback(() => {
    const next: PaletteMode = mode === "light" ? "dark" : "light";
    storeMode(next);
    setStoredMode(next);
  }, [mode]);

  const theme = useMemo(() => createAppTheme(mode), [mode]);
  const value = useMemo(() => ({ mode, toggleColorMode }), [mode, toggleColorMode]);

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
