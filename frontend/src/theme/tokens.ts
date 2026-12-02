/**
 * Design tokens for the Horizon UI based redesign.
 *
 * Source: Horizon UI Figma community file (see TODO-redesign.md). Values that
 * the template uses for text but that fail WCAG AA (4.5:1) are replaced by a
 * darker or lighter variant; the original template value is kept as `light`
 * (light mode) or used only for fills, borders and decoration.
 */

export const brand = {
  /** Primary/Purple Blue/500 */
  primary: "#4318FF",
  /** Primary/Purple Blue/400, primary in the dark template */
  primaryLight: "#7551FF",
  primaryDark: "#3311DB",
  /** Lighter violet: readable (AA) on dark surfaces */
  primaryOnDark: "#9F86FF",
} as const;

export const lightTokens = {
  /** Secondary/Grey/300 */
  pageBackground: "#F4F7FE",
  surface: "#FFFFFF",
  /** Secondary/Grey/900 — 11.2:1 on white */
  textPrimary: "#2B3674",
  /** AA replacement for Secondary/Grey/700 (#707EAE, 3.97:1) — 5.3:1 on white */
  textSecondary: "#5D6A93",
  /** Secondary/Grey/600 — decorative only (2.2:1) */
  textDecorative: "#A3AED0",
  /** Secondary/Grey/400 */
  divider: "#E9EDF7",
  /** Secondary/Grey/500 */
  inputBorder: "#E0E5F2",
  /** Secondary/Dark Grey/100 */
  subtleFill: "#EFF4FB",
  success: { main: "#007A52", light: "#01B574", dark: "#005C3D" },
  error: { main: "#C4392D", light: "#EE5D50", dark: "#9A2C22" },
  warning: { main: "#A15C00", light: "#FFB547", dark: "#7A4500" },
  info: { main: "#0B6BCB", light: "#6AD2FF", dark: "#08529C" },
} as const;

export const darkTokens = {
  pageBackground: "#0B1437",
  surface: "#111C44",
  textPrimary: "#FFFFFF",
  /** 7.5:1 on the dark surface */
  textSecondary: "#A3AED0",
  textDecorative: "#8F9BBA",
  divider: "rgba(255, 255, 255, 0.10)",
  inputBorder: "rgba(255, 255, 255, 0.16)",
  subtleFill: "#1B254B",
  success: { main: "#01B574", light: "#3DD9A0", dark: "#00875A" },
  error: { main: "#EE5D50", light: "#F48A80", dark: "#C4392D" },
  warning: { main: "#FFB547", light: "#FFCB7D", dark: "#D9902A" },
  info: { main: "#6AD2FF", light: "#9DE1FF", dark: "#3AB6EA" },
} as const;

/** Shadows/Soft Shadow/Soft Shadow - Style 1 */
export const softShadow = "0px 18px 40px rgba(112, 144, 176, 0.12)";
/** Navbar shadow in the Main Dashboard frame */
export const floatingShadow = "14px 17px 40px 4px rgba(112, 144, 176, 0.08)";

export const radii = {
  /** Cards and large panels */
  card: 20,
  /** Inputs, menus, alerts */
  control: 16,
  /** Base unit (theme.shape.borderRadius): small buttons such as "more" */
  base: 10,
} as const;

export const fontFamily = [
  '"DM Sans"',
  "-apple-system",
  "BlinkMacSystemFont",
  '"Segoe UI"',
  "Roboto",
  '"Helvetica Neue"',
  "Arial",
  "sans-serif",
].join(",");
