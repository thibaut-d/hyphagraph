import { Box, Paper, Typography, alpha, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";

import { siteDisplayName } from "../../config/site";
import { RESULT_ROLES } from "./roles";

const VIEW = "0 0 220 130";
const svgStyle = { width: "100%", height: "auto", display: "block" } as const;

/** A page of text, one passage highlighted. */
function PassageDrawing() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const muted = theme.palette.text.secondary;
  return (
    <svg viewBox={VIEW} style={svgStyle} aria-hidden="true">
      <rect x={60} y={8} width={100} height={114} rx={6} fill={theme.palette.background.paper} stroke={ink} strokeWidth={2.5} />
      {[24, 36, 48].map((y) => (
        <path key={y} d={`M72 ${y}h76`} stroke={muted} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
      ))}
      <rect x={66} y={56} width={88} height={30} rx={4} fill={alpha("#F5C518", 0.55)} />
      <path d="M72 64h76M72 78h60" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      {[96, 108].map((y) => (
        <path key={y} d={`M72 ${y}h76`} stroke={muted} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
      ))}
    </svg>
  );
}

/** Two concepts and one plain link between them. */
function LinkDrawing() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox={VIEW} style={svgStyle} aria-hidden="true">
      <path d="M58 65H162" stroke={ink} strokeWidth={3} />
      <circle cx={42} cy={65} r={24} fill={RESULT_ROLES[1].color} />
      <circle cx={178} cy={65} r={24} fill={RESULT_ROLES[3].color} />
      <circle cx={110} cy={65} r={5} fill={ink} />
    </svg>
  );
}

/** One result surrounded by its five roles. */
function HyperedgeDrawing() {
  const theme = useTheme();
  const points = [
    [110, 22],
    [176, 50],
    [154, 110],
    [66, 110],
    [44, 50],
  ];
  return (
    <svg viewBox={VIEW} style={svgStyle} aria-hidden="true">
      <path
        d="M110 6 C150 6 200 26 196 56 C192 96 168 126 110 126 C52 126 28 96 24 56 C20 26 70 6 110 6Z"
        fill={alpha(theme.palette.success.main, 0.1)}
        stroke={theme.palette.success.main}
        strokeWidth={2.5}
        strokeDasharray="6 5"
      />
      {points.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M110 68L${x} ${y}`} stroke={theme.palette.text.primary} strokeWidth={2} />
      ))}
      <circle cx={110} cy={68} r={13} fill={theme.palette.text.primary} />
      {RESULT_ROLES.map((role, i) => (
        <circle key={role.id} cx={points[i][0]} cy={points[i][1]} r={12} fill={role.color} />
      ))}
    </svg>
  );
}

/** Three ways to retrieve what a study says: a passage, a link, or the whole result. */
export function RetrievalCompare() {
  const { t } = useTranslation();
  const theme = useTheme();
  const columns = [
    {
      key: "passage",
      Drawing: PassageDrawing,
      title: t("about.compare.passage_title", "Text search"),
      finds: t("about.compare.passage_finds", "A passage about aquatic exercise"),
      limit: t("about.compare.passage_limit", "The comparator may be in another passage."),
      highlight: false,
    },
    {
      key: "link",
      Drawing: LinkDrawing,
      title: t("about.compare.link_title", "Simple graph"),
      finds: t("about.compare.link_finds", "A link: aquatic exercise — pain"),
      limit: t("about.compare.link_limit", "The groups and the measure need other links."),
      highlight: false,
    },
    {
      key: "result",
      Drawing: HyperedgeDrawing,
      title: siteDisplayName,
      finds: t("about.compare.result_finds", "Water versus land, pain at 15 weeks, source passage"),
      limit: t("about.compare.result_limit", "The comparison is recorded whole, once, when the article is read."),
      highlight: true,
    },
  ];

  return (
    <Box
      data-testid="about-retrieval-compare"
      sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}
    >
      {columns.map(({ key, Drawing, title, finds, limit, highlight }) => (
        <Paper
          key={key}
          sx={{
            p: 3,
            display: "flex",
            flexDirection: "column",
            border: highlight ? 2 : 0,
            borderColor: "success.main",
            bgcolor: highlight ? alpha(theme.palette.success.main, 0.04) : undefined,
          }}
        >
          <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
            {title}
          </Typography>
          <Box sx={{ my: 1.5, maxWidth: 260, width: "100%", mx: "auto" }}>
            <Drawing />
          </Box>
          <Typography sx={{ fontSize: 13, fontWeight: 700, color: "text.secondary", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {t("about.compare.finds", "Finds")}
          </Typography>
          <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{finds}</Typography>
          <Typography sx={{ mt: 1, color: "text.secondary", flex: 1 }}>{limit}</Typography>
        </Paper>
      ))}
    </Box>
  );
}
