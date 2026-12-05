import { useTheme } from "@mui/material";

const svgStyle = { width: "100%", height: 110, display: "block" } as const;

/** "Conclusions are computed": documents feeding a sum. */
export function ComputeIcon() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const green = theme.palette.success.main;
  return (
    <svg viewBox="0 0 240 120" style={svgStyle} aria-hidden="true">
      <g fill="none" stroke={ink} strokeWidth={3}>
        <rect x={20} y={20} width={44} height={56} rx={3} />
        <rect x={34} y={34} width={44} height={56} rx={3} fill={theme.palette.background.paper} />
        <path d="M92 62h48M132 52l12 10-12 10" stroke={green} strokeWidth={5} />
      </g>
      <circle cx={190} cy={62} r={34} fill={green} />
      <text x={190} y={72} textAnchor="middle" fontSize={30} fontWeight={800} fill="#fff">
        Σ
      </text>
    </svg>
  );
}

/** "Disagreements stay visible": votes on both sides of a line. */
export function DisagreementIcon() {
  const theme = useTheme();
  const green = theme.palette.success.main;
  const red = theme.palette.error.main;
  return (
    <svg viewBox="0 0 240 120" style={svgStyle} aria-hidden="true">
      <path d="M20 60h200" stroke={theme.palette.divider} strokeWidth={3} />
      <g fill={green}>
        <circle cx={150} cy={40} r={11} />
        <circle cx={178} cy={54} r={11} />
        <circle cx={130} cy={74} r={11} />
        <circle cx={198} cy={28} r={11} />
      </g>
      <g fill={red}>
        <circle cx={62} cy={78} r={11} />
        <circle cx={90} cy={94} r={11} />
      </g>
    </svg>
  );
}

/** "Every figure leads to the article": a dot linked to a clipped document. */
export function TraceIcon() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 240 120" style={svgStyle} aria-hidden="true">
      <circle cx={50} cy={60} r={26} fill={theme.palette.success.main} />
      <path d="M80 60h70" stroke={ink} strokeWidth={3} strokeDasharray="6 6" />
      <g transform="translate(160 26)">
        <rect width={56} height={70} rx={3} fill={theme.palette.background.paper} stroke={ink} strokeWidth={3} />
        <path d="M12 20h32M12 32h32M12 44h22" stroke={ink} strokeWidth={3} />
        <path d="M40 -6v26a8 8 0 0 1-16 0v-20" fill="none" stroke={theme.palette.error.main} strokeWidth={3} />
      </g>
    </svg>
  );
}
