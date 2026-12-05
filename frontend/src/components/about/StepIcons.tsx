import { useTheme } from "@mui/material";

import { RESULT_ROLES } from "./roles";

const style = { width: "100%", height: 96, display: "block" } as const;

/** Step 1: a publication. */
export function ImportIcon() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 160 96" style={style} aria-hidden="true">
      <rect x={50} y={8} width={60} height={80} rx={4} fill={theme.palette.background.default} stroke={ink} strokeWidth={3} />
      <path d="M62 28h36M62 41h36M62 54h36M62 67h22" stroke={ink} strokeWidth={3} />
    </svg>
  );
}

/** Step 2: one result surrounded by its five roles. */
export function ExtractIcon() {
  const theme = useTheme();
  return (
    <svg viewBox="0 0 160 96" style={style} aria-hidden="true">
      <ellipse cx={80} cy={48} rx={60} ry={40} fill="rgba(117,81,255,0.08)" stroke="#7551FF" strokeWidth={2.5} strokeDasharray="7 5" />
      {RESULT_ROLES.map((role, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / RESULT_ROLES.length;
        const x = 80 + Math.cos(a) * 38;
        const y = 48 + Math.sin(a) * 26;
        return (
          <g key={role.id}>
            <line x1={80} y1={48} x2={x} y2={y} stroke={theme.palette.text.primary} strokeOpacity={0.35} strokeWidth={1.5} />
            <circle cx={x} cy={y} r={9} fill={role.color} />
          </g>
        );
      })}
      <circle cx={80} cy={48} r={8} fill={theme.palette.text.primary} />
    </svg>
  );
}

/** Step 3: weighted results, one against. */
export function ComputeStepIcon() {
  const theme = useTheme();
  const green = theme.palette.success.main;
  return (
    <svg viewBox="0 0 160 96" style={style} aria-hidden="true">
      <path d="M24 82h112" stroke={theme.palette.divider} strokeWidth={3} />
      <rect x={30} y={40} width={18} height={42} rx={2} fill={green} />
      <rect x={56} y={22} width={18} height={60} rx={2} fill={green} />
      <rect x={82} y={62} width={18} height={20} rx={2} fill={theme.palette.error.main} />
      <rect x={108} y={34} width={18} height={48} rx={2} fill={green} />
    </svg>
  );
}

/** Step 4: a page to read. */
export function ReadIcon() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 160 96" style={style} aria-hidden="true">
      <rect x={18} y={8} width={124} height={80} rx={6} fill={theme.palette.background.default} stroke={ink} strokeWidth={3} />
      <path d="M18 26h124" stroke={ink} strokeWidth={3} />
      <circle cx={30} cy={17} r={3} fill={ink} />
      <circle cx={40} cy={17} r={3} fill={ink} />
      <path d="M32 44h64M32 58h90M32 72h48" stroke={theme.palette.text.secondary} strokeWidth={6} strokeLinecap="round" />
      <circle cx={122} cy={44} r={7} fill={theme.palette.success.main} />
    </svg>
  );
}
