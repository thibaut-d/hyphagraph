import { alpha, createTheme } from "@mui/material/styles";
import type { PaletteMode, Shadows, Theme } from "@mui/material";

import {
  brand,
  darkTokens,
  fontFamily,
  lightTokens,
  radii,
  softShadow,
} from "./tokens";

function buildShadows(mode: PaletteMode): Shadows {
  const soft = mode === "light" ? softShadow : "none";
  const raised =
    mode === "light"
      ? "0px 20px 50px rgba(112, 144, 176, 0.20)"
      : "0px 20px 50px rgba(0, 0, 0, 0.45)";
  // Elevations 1–4 are cards and panels (soft shadow); higher elevations are
  // floating layers (menus, dialogs, drawers) and keep a visible shadow.
  return [
    "none",
    ...Array.from({ length: 4 }, () => soft),
    ...Array.from({ length: 20 }, () => raised),
  ] as Shadows;
}

/** Touch screens: WCAG 2.5.5 / UX brief §2.3.2 minimum 44px targets. */
const COARSE_POINTER = "@media (pointer: coarse)";

export function createAppTheme(mode: PaletteMode): Theme {
  const t = mode === "light" ? lightTokens : darkTokens;
  const primaryMain = mode === "light" ? brand.primary : brand.primaryOnDark;
  const semanticContrastText = mode === "light" ? "#FFFFFF" : darkTokens.pageBackground;

  return createTheme({
    palette: {
      mode,
      primary: {
        main: primaryMain,
        light: brand.primaryLight,
        dark: mode === "light" ? brand.primaryDark : brand.primaryLight,
        contrastText: mode === "light" ? "#FFFFFF" : darkTokens.pageBackground,
      },
      secondary: {
        main: t.textPrimary,
        contrastText: mode === "light" ? "#FFFFFF" : darkTokens.pageBackground,
      },
      // Filled chips and buttons: white on the AA-dark light-mode colours,
      // navy on the brighter dark-mode colours (white would be ~2.7–3.3:1).
      success: { ...t.success, contrastText: semanticContrastText },
      error: { ...t.error, contrastText: semanticContrastText },
      warning: { ...t.warning, contrastText: semanticContrastText },
      info: { ...t.info, contrastText: semanticContrastText },
      background: {
        default: t.pageBackground,
        paper: t.surface,
      },
      text: {
        primary: t.textPrimary,
        secondary: t.textSecondary,
        disabled: t.textDecorative,
      },
      divider: t.divider,
    },
    shape: { borderRadius: radii.base },
    shadows: buildShadows(mode),
    typography: {
      fontFamily,
      h1: { fontSize: "2.5rem", fontWeight: 700, letterSpacing: "-0.02em" },
      h2: { fontSize: "2.25rem", fontWeight: 700, letterSpacing: "-0.02em" },
      // Display Small: 34/42
      h3: { fontSize: "2.125rem", fontWeight: 700, lineHeight: 42 / 34, letterSpacing: "-0.02em" },
      h4: { fontSize: "1.875rem", fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.02em" },
      // Display Extra-Small: 24/32
      h5: { fontSize: "1.5rem", fontWeight: 700, lineHeight: 32 / 24, letterSpacing: "-0.02em" },
      h6: { fontSize: "1.25rem", fontWeight: 700, lineHeight: 1.4, letterSpacing: "-0.02em" },
      // Body Medium: 16/28, Body Small: 14/24
      body1: { fontSize: "1rem", lineHeight: 1.6 },
      body2: { fontSize: "0.875rem", lineHeight: 24 / 14 },
      button: { fontWeight: 700, textTransform: "none", letterSpacing: 0 },
      overline: { fontWeight: 700, letterSpacing: "0.08em" },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.pageBackground,
            WebkitFontSmoothing: "antialiased",
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 1 },
        styleOverrides: {
          root: { backgroundImage: "none" },
          rounded: { borderRadius: radii.card },
          outlined: { borderColor: t.divider },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: radii.card },
        },
      },
      MuiCardContent: {
        styleOverrides: {
          root: {
            padding: 24,
            "&:last-child": { paddingBottom: 24 },
          },
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { borderRadius: 0 },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            paddingInline: 18,
            [COARSE_POINTER]: { minHeight: 44 },
          },
          sizeSmall: { borderRadius: 12, paddingInline: 12 },
          outlined: { borderColor: t.inputBorder },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            "&.Mui-focusVisible": {
              outline: `2px solid ${primaryMain}`,
              outlineOffset: 2,
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: { [COARSE_POINTER]: { minWidth: 44, minHeight: 44 } },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: { textTransform: "none", fontWeight: 700 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            "& .MuiOutlinedInput-notchedOutline": { borderColor: t.inputBorder },
            [COARSE_POINTER]: { minHeight: 44 },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 500 },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: { height: 3, borderRadius: 3 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 700,
            fontSize: "0.9375rem",
            [COARSE_POINTER]: { minHeight: 44 },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: t.divider },
          head: {
            color: t.textSecondary,
            fontWeight: 500,
            fontSize: "0.75rem",
            lineHeight: 1.4,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
          },
          body: { color: t.textPrimary, fontWeight: 500 },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: radii.card },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: { borderRadius: radii.control },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: { borderRadius: radii.control },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: { borderRadius: 0 },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: radii.control },
        },
      },
      MuiAccordion: {
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            "&::before": { display: "none" },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: mode === "light" ? lightTokens.textPrimary : darkTokens.subtleFill,
            fontSize: "0.8125rem",
            borderRadius: 8,
          },
        },
      },
      MuiSnackbarContent: {
        styleOverrides: {
          root: { borderRadius: radii.control },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { borderRadius: 21, backgroundColor: t.subtleFill },
          bar: { borderRadius: 21 },
        },
      },
      MuiLink: {
        styleOverrides: {
          root: { fontWeight: 500 },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            "&.Mui-selected": { backgroundColor: alpha(primaryMain, 0.08) },
          },
        },
      },
    },
  });
}
