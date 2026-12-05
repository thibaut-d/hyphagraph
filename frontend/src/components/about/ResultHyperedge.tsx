import { useMemo } from "react";
import { useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";

import { RESULT_ROLES, seededRandom } from "./roles";

const W = 600;
const H = 400;
const CX = 290;
const CY = 195;
const RX = 190;
const RY = 150;
const NODE_R = 130;

/**
 * Hero drawing: a field of publications; one result is kept whole, linked to
 * its five roles and to the article it comes from.
 */
export function ResultHyperedge() {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.palette.text.primary;
  const ground = theme.palette.background.paper;

  const dots = useMemo(() => {
    const rand = seededRandom(7);
    const out: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 360; i++) {
      const x = rand() * (W - 8);
      const y = rand() * (H - 10);
      if (((x - CX) / (RX + 30)) ** 2 + ((y - CY) / (RY + 30)) ** 2 < 1) continue;
      if (x > 470 && y > 270) continue; // keep the source document clear
      out.push({ x, y });
    }
    return out;
  }, []);

  const nodes = RESULT_ROLES.map((role, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / RESULT_ROLES.length;
    const x = CX + Math.cos(angle) * NODE_R;
    const y = CY + Math.sin(angle) * NODE_R * 0.85;
    const anchor: "middle" | "end" | "start" = Math.abs(x - CX) < 5 ? "middle" : x < CX ? "end" : "start";
    const tx = anchor === "middle" ? x : x + (anchor === "end" ? -18 : 18);
    const ty = anchor === "middle" ? y - 22 : y + 7;
    return { ...role, x, y, anchor, tx, ty };
  });

  const label = {
    fontFamily: theme.typography.fontFamily,
    paintOrder: "stroke" as const,
    stroke: ground,
    strokeWidth: 5,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={t(
        "about.why.hero_alt",
        "Many publications as small rectangles. One of them is opened: its result stays linked to its population, intervention, comparator, measure and timing, and to the source article.",
      )}
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      {dots.map((d, i) => (
        <rect key={i} x={d.x} y={d.y} width={6} height={8} rx={1} fill={theme.palette.divider} />
      ))}
      <ellipse
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="rgba(117,81,255,0.08)"
        stroke="#7551FF"
        strokeWidth={2.5}
        strokeDasharray="10 7"
      />
      {nodes.map((n) => (
        <line key={`l-${n.id}`} x1={CX} y1={CY} x2={n.x} y2={n.y} stroke={ink} strokeOpacity={0.35} strokeWidth={1.5} />
      ))}
      <circle cx={CX} cy={CY} r={36} fill={ink} />
      <text x={CX} y={CY + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill={ground} fontFamily={label.fontFamily}>
        {t("about.roles.result", "result")}
      </text>
      {nodes.map((n) => (
        <g key={n.id}>
          <circle cx={n.x} cy={n.y} r={14} fill={n.color} />
          <text x={n.tx} y={n.ty} textAnchor={n.anchor} fontSize={21} fontWeight={700} fill={ink} {...label}>
            {t(`about.roles.${n.id}`, n.fallback)}
          </text>
        </g>
      ))}
      <line x1={CX + RX * 0.5} y1={CY + RY * 0.866} x2={522} y2={345} stroke={ink} strokeWidth={2} strokeDasharray="4 4" />
      <g transform="translate(522 316)">
        <rect width={44} height={58} rx={3} fill={ground} stroke={ink} strokeWidth={2.5} />
        <path d="M9 15h26M9 26h26M9 37h17" stroke={ink} strokeWidth={2.5} />
      </g>
      <text x={544} y={394} textAnchor="middle" fontSize={17} fill={theme.palette.text.secondary} {...label}>
        {t("about.roles.source", "source article")}
      </text>
    </svg>
  );
}
