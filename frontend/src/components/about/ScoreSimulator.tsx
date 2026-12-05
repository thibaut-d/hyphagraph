import { useState } from "react";
import { Box, Button, Paper, Slider, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { computeReading, type Direction } from "./scoreMath";

interface Study {
  id: string;
  fallback: string;
  weight: number;
  direction: Direction;
}

const INITIAL: Study[] = [
  { id: "a", fallback: "Trial A", weight: 0.72, direction: 1 },
  { id: "b", fallback: "Review B", weight: 0.9, direction: 1 },
  { id: "c", fallback: "Trial C", weight: 0.45, direction: -1 },
  { id: "d", fallback: "Study D", weight: 0.3, direction: 0 },
];

function Gauge({ name, value, help, from = 0, display, color = "success.main" }: { name: string; value: number | null; help: string; from?: number; display: string; color?: string }) {
  // Position of the value on a bar going from `from` to 1.
  const pct = value === null ? 0 : ((value - from) / (1 - from)) * 100;
  const zero = ((0 - from) / (1 - from)) * 100;
  const left = Math.min(pct, zero);
  const width = Math.abs(pct - zero);
  const negative = value !== null && value < 0;
  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1 }}>
        <Typography sx={{ fontWeight: 800 }}>{name}</Typography>
        <Typography sx={{ fontWeight: 800, fontSize: 30, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }} aria-live="polite">
          {display}
        </Typography>
      </Box>
      <Box sx={{ position: "relative", height: 14, borderRadius: 7, bgcolor: "action.hover", mt: 0.5, overflow: "hidden" }}>
        {from < 0 && <Box sx={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 2, bgcolor: "text.secondary", opacity: 0.5 }} />}
        <Box
          sx={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${left}%`,
            width: `${width}%`,
            bgcolor: negative ? "error.main" : color,
            transition: "all .25s",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          }}
        />
      </Box>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mt: 0.75 }}>{help}</Typography>
    </Box>
  );
}

/** Four fictitious studies whose direction and weight the reader changes; the three figures follow. */
export function ScoreSimulator() {
  const { t, i18n } = useTranslation();
  const [studies, setStudies] = useState<Study[]>(INITIAL);
  const reading = computeReading(studies);
  const pct = (v: number) =>
    new Intl.NumberFormat(i18n?.language === "fr" ? "fr-FR" : "en-GB", { style: "percent", maximumFractionDigits: 0 }).format(v);
  const signed = (v: number | null) =>
    v === null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2).replace(".", i18n?.language === "fr" ? "," : ".")}`;

  const update = (id: string, patch: Partial<Study>) =>
    setStudies((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" },
        gap: 3,
      }}
    >
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        {studies.map((study) => (
          <Box
            key={study.id}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "6.5em auto minmax(0,1fr)" },
              gap: { xs: 1, sm: 2 },
              alignItems: "center",
              py: 1.5,
              borderTop: 1,
              borderColor: "divider",
              "&:first-of-type": { borderTop: 0 },
            }}
          >
            <Typography sx={{ fontWeight: 700 }}>{t(`about.scores.study_${study.id}`, study.fallback)}</Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={study.direction}
              onChange={(_, value: Direction | null) => value !== null && update(study.id, { direction: value })}
              aria-label={t("about.scores.direction_label", { defaultValue: "Direction of {{study}}", study: t(`about.scores.study_${study.id}`, study.fallback) })}
            >
              <ToggleButton value={1} color="success">{t("about.scores.for", "For")}</ToggleButton>
              <ToggleButton value={0}>{t("about.scores.neutral", "Neutral")}</ToggleButton>
              <ToggleButton value={-1} color="error">{t("about.scores.against", "Against")}</ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: { xs: 1, sm: 0 } }}>
              <Slider
                size="small"
                min={0}
                max={1}
                step={0.05}
                value={study.weight}
                onChange={(_, value) => update(study.id, { weight: value as number })}
                aria-label={t("about.scores.weight_label", { defaultValue: "Weight of {{study}}", study: t(`about.scores.study_${study.id}`, study.fallback) })}
              />
              <Typography sx={{ fontVariantNumeric: "tabular-nums", minWidth: "2.6em", textAlign: "right", fontSize: 15 }}>
                {study.weight.toFixed(2).replace(".", i18n?.language === "fr" ? "," : ".")}
              </Typography>
            </Box>
          </Box>
        ))}
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, mt: 1, flexWrap: "wrap" }}>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t("about.scores.fictitious", "Fictitious example.")}</Typography>
          <Button size="small" onClick={() => setStudies(INITIAL)}>
            {t("about.scores.reset", "Reset")}
          </Button>
        </Box>
      </Paper>
      <Paper sx={{ p: { xs: 2, md: 3 }, display: "flex", flexDirection: "column", gap: 3 }} data-testid="about-score-reading">
        <Gauge
          name={t("about.scores.score_name", "Score")}
          value={reading.score}
          from={-1}
          display={signed(reading.score)}
          help={t("about.scores.score_help", "The direction, from −1 (against) to +1 (for).")}
        />
        <Gauge
          name={t("about.scores.confidence_name", "Confidence")}
          value={reading.confidence}
          display={pct(reading.confidence)}
          help={t("about.scores.confidence_help", "How much evidence: grows with the total weight, never reaches 100 %.")}
        />
        <Gauge
          name={t("about.scores.disagreement_name", "Disagreement")}
          value={reading.disagreement}
          display={pct(reading.disagreement)}
          color="warning.main"
          help={t("about.scores.disagreement_help", "How much results cancel out: 0 % they all agree, 100 % they cancel exactly.")}
        />
      </Paper>
    </Box>
  );
}
