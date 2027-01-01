import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Box, Checkbox, Typography } from "@mui/material";

import type { Dossier, MetaResult } from "../../api/workshop";
import { showNumber } from "../../utils/numberEntry";
import { useInterval } from "./shared";

const HEIGHT = 32;

/** Nested so that the shape keeps its size while its place follows the width. */
function At({ x, children }: { x: string; children: ReactNode }) {
  return <svg x={x} y={HEIGHT / 2} overflow="visible">{children}</svg>;
}

interface PlotProps {
  limit: number;
  value: number;
  low: number;
  high: number;
  weight?: number | null;
  /** Combined result: the cautious interval is drawn thin, the usual one thick. */
  cautious?: [number, number];
}

function Plot({ limit, value, low, high, weight, cautious }: PlotProps) {
  const at = (x: number) => `${2 + (96 * (Math.max(-limit, Math.min(limit, x)) + limit)) / (2 * limit)}%`;
  const [from, to] = cautious ?? [low, high];
  const middle = HEIGHT / 2;
  return (
    <Box component="svg" aria-hidden width="100%" height={HEIGHT} sx={{ display: "block", color: cautious ? "primary.main" : "text.primary" }}>
      <Box component="line" x1="50%" x2="50%" y1={0} y2={HEIGHT} sx={{ stroke: "currentColor", opacity: 0.35 }} />
      <line x1={at(from)} x2={at(to)} y1={middle} y2={middle} stroke="currentColor" strokeWidth={2} />
      {from < -limit && <At x="2%"><path d="M0 -5 L-6 0 L0 5 Z" fill="currentColor" /></At>}
      {to > limit && <At x="98%"><path d="M0 -5 L6 0 L0 5 Z" fill="currentColor" /></At>}
      {cautious && <line x1={at(low)} x2={at(high)} y1={middle} y2={middle} stroke="currentColor" strokeWidth={8} />}
      {Math.abs(value) <= limit && (
        <At x={at(value)}>
          {cautious
            ? <Box component="path" d="M0 -9 L9 0 L0 9 L-9 0 Z" sx={{ fill: "currentColor", stroke: (theme) => theme.palette.background.paper, strokeWidth: 2 }} />
            : <Box component="circle" r={4 + 4 * Math.sqrt((weight ?? 0) / 100)} sx={{ fill: (theme) => theme.palette.primary.main, stroke: (theme) => theme.palette.background.paper, strokeWidth: 2 }} />}
        </At>
      )}
    </Box>
  );
}

interface ForestPlotProps {
  dossier: Dossier;
  result: MetaResult;
  names: [string, string];
  /** A study taken out keeps its line, so that it can be put back from the same place. */
  onCount: (key: string, counted: boolean) => void;
}

/** One table: each drawing sits beside the numbers it shows. */
export function ForestPlot({ dossier, result, names, onCount }: ForestPlotProps) {
  const { t, i18n } = useTranslation();
  const interval = useInterval();
  const { effects, combined } = result;
  const byKey = new Map(effects.map((effect) => [effect.key, effect]));
  // A study put back keeps its line until its effect arrives.
  const takenOut = new Set([
    ...dossier.removed, ...result.left_out.filter(({ reason }) => reason === "removed").map(({ key }) => key),
  ]);
  const rows = dossier.studies.filter((study) => byKey.has(study.key) || takenOut.has(study.key));
  const limit = Math.max(1, Math.min(3, ...[Math.max(...effects.flatMap((e) => [Math.abs(e.low), Math.abs(e.high)]))]));
  const show = (value: number) => showNumber(value, i18n.language);

  const row = {
    display: "grid", alignItems: "center", columnGap: 2, px: { xs: 2, sm: 3 }, py: 0.75,
    borderTop: 1, borderColor: "divider",
    gridTemplateColumns: { xs: "40px minmax(0, 1fr) auto", md: "56px minmax(0, 1fr) minmax(200px, 1.3fr) 190px 64px" },
  } as const;
  const plot = { gridColumn: { xs: "1 / -1", md: "auto" }, gridRow: { xs: 2, md: "auto" }, minWidth: 0 } as const;
  const onlyWide = { display: { xs: "none", md: "block" } } as const;
  const number = { textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } as const;

  return (
    <Box role="table" aria-label={t("metaAnalysis.result.effects")}>
      <Box role="row" sx={{ ...row, borderTop: 0, color: "text.secondary", typography: "caption" }}>
        <Box role="columnheader">{t("metaAnalysis.result.counted")}</Box>
        <Box role="columnheader">{t("metaAnalysis.result.study")}</Box>
        <Box role="columnheader" sx={{ ...plot, display: "flex", justifyContent: "space-between", gap: 2 }}>
          <Box sx={{ overflowWrap: "anywhere" }}>← {t("metaAnalysis.result.favours", { name: names[0] })}</Box>
          <Box sx={{ textAlign: "right", overflowWrap: "anywhere" }}>{t("metaAnalysis.result.favours", { name: names[1] })} →</Box>
        </Box>
        <Box role="columnheader" sx={{ textAlign: "right" }}>{t("metaAnalysis.result.effect")}</Box>
        <Box role="columnheader" sx={{ ...onlyWide, textAlign: "right" }}>{t("metaAnalysis.result.weight")}</Box>
      </Box>
      {rows.map(({ key, label }) => {
        const counted = !dossier.removed.includes(key);
        const effect = counted ? byKey.get(key) : undefined;
        return (
          <Box role="row" key={key} sx={row}>
            <Box role="cell">
              <Checkbox
                checked={counted} size="small" onChange={() => onCount(key, !counted)} sx={{ ml: -1 }}
                slotProps={{ input: { "aria-label": t("metaAnalysis.result.in_calculation", { name: label }) } }}
              />
            </Box>
            <Box role="rowheader" sx={{ overflowWrap: "anywhere" }}>{label}</Box>
            <Box role="cell" sx={effect ? plot : { ...plot, display: { xs: "none", md: "block" } }}>
              {effect && <Plot limit={limit} value={effect.value} low={effect.low} high={effect.high} weight={effect.weight} />}
            </Box>
            <Box role="cell" sx={effect ? number : { textAlign: "right", color: "text.secondary" }}>
              {effect ? `${show(effect.value)} ${interval(effect.low, effect.high)}` : !counted && t("metaAnalysis.left_out.removed")}
            </Box>
            <Box role="cell" sx={{ ...onlyWide, ...number }}>
              {effect?.weight == null ? "" : `${showNumber(effect.weight, i18n.language, 1)} %`}
            </Box>
          </Box>
        );
      })}
      {combined && (
        <Box role="row" sx={{ ...row, fontWeight: 700 }}>
          <Box role="cell" />
          <Box role="rowheader">{t("metaAnalysis.result.combined_row")}</Box>
          <Box role="cell" sx={plot}>
            <Plot
              limit={limit} value={combined.value} low={combined.low} high={combined.high}
              cautious={[combined.cautious_low, combined.cautious_high]}
            />
          </Box>
          <Box role="cell" sx={number}>{show(combined.value)} {interval(combined.low, combined.high)}</Box>
          <Box role="cell" sx={onlyWide} />
        </Box>
      )}
      <Box aria-hidden sx={{ ...row, py: 1, borderTop: 0, color: "text.secondary" }}>
        <Box sx={{ ...plot, gridColumn: { xs: "1 / -1", md: "3" }, display: "flex", justifyContent: "space-between" }}>
          {[-limit, 0, limit].map((tick) => (
            <Typography key={tick} variant="caption">{showNumber(tick, i18n.language, tick ? 1 : 0)}</Typography>
          ))}
        </Box>
      </Box>
      {combined && (
        <Typography variant="body2" color="text.secondary" sx={{ px: { xs: 2, sm: 3 }, pb: 2 }}>
          {t("metaAnalysis.result.drawing")}
        </Typography>
      )}
    </Box>
  );
}
