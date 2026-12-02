import { describe, expect, it, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { getContrastRatio, useTheme } from "@mui/material/styles";

import { AppThemeProvider, createAppTheme, useColorMode } from "..";

const AA_TEXT = 4.5;

describe("createAppTheme", () => {
  it.each(["light", "dark"] as const)(
    "keeps %s text colours readable (WCAG AA) on page and surface",
    (mode) => {
      const { palette } = createAppTheme(mode);
      const backgrounds = [palette.background.default, palette.background.paper];
      const textColours = [
        palette.text.primary,
        palette.text.secondary,
        palette.primary.main,
        palette.success.main,
        palette.error.main,
        palette.warning.main,
        palette.info.main,
      ];
      for (const background of backgrounds) {
        for (const colour of textColours) {
          expect(
            getContrastRatio(colour, background),
            `${colour} on ${background}`,
          ).toBeGreaterThanOrEqual(AA_TEXT);
        }
      }
    },
  );

  it("keeps contained button text readable", () => {
    for (const mode of ["light", "dark"] as const) {
      const { palette } = createAppTheme(mode);
      expect(
        getContrastRatio(palette.primary.contrastText, palette.primary.main),
      ).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
});

function ModeProbe() {
  const { mode, toggleColorMode } = useColorMode();
  const theme = useTheme();
  return (
    <button type="button" onClick={toggleColorMode}>
      {mode}:{theme.palette.mode}
    </button>
  );
}

describe("AppThemeProvider", () => {
  beforeEach(() => window.localStorage.clear());

  it("defaults to light and persists the toggled mode", () => {
    const { unmount } = render(
      <AppThemeProvider>
        <ModeProbe />
      </AppThemeProvider>,
    );
    expect(screen.getByRole("button")).toHaveTextContent("light:light");

    act(() => screen.getByRole("button").click());
    expect(screen.getByRole("button")).toHaveTextContent("dark:dark");
    expect(window.localStorage.getItem("hyphagraph.colorMode")).toBe("dark");

    unmount();
    render(
      <AppThemeProvider>
        <ModeProbe />
      </AppThemeProvider>,
    );
    expect(screen.getByRole("button")).toHaveTextContent("dark:dark");
  });

  it("follows the system dark preference when nothing is stored", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("dark"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      render(
        <AppThemeProvider>
          <ModeProbe />
        </AppThemeProvider>,
      );
      expect(screen.getByRole("button")).toHaveTextContent("dark:dark");
    } finally {
      window.matchMedia = original;
    }
  });

  it("refuses to be used outside the provider", () => {
    expect(() => render(<ModeProbe />)).toThrow(/AppThemeProvider/);
  });
});

describe("filled semantic colours", () => {
  it.each(["light", "dark"] as const)("keep their text readable in %s mode", (mode) => {
    const { palette } = createAppTheme(mode);
    for (const key of ["primary", "success", "error", "warning", "info"] as const) {
      const colour = palette[key];
      expect(
        getContrastRatio(colour.contrastText, colour.main),
        `${key}: ${colour.contrastText} on ${colour.main}`,
      ).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
});
