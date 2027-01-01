import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Button, Chip, Stack, TextField, Typography,
} from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";

import { COUNTED, DIRECTIONS, SPREAD_KINDS } from "../../api/workshop";
import type { Figures, Start, Study } from "../../api/workshop";
import { changeStudy, emptyFigures, missingFigures } from "../../utils/dossier";
import { EmptyState, SectionCard } from "../ui";
import { ChoiceField } from "./ChoiceField";
import { NumberField } from "./NumberField";
import { useGroupNames } from "./shared";
import type { StepProps } from "./shared";

const EMPTY_START: Start = { mean: null, sd: null };

interface FiguresFormProps {
  studyKey: string;
  figures: Figures;
  /** Names of the two groups. */
  names: [string, string];
  onChange: (figures: Figures) => void;
}

function FiguresForm({ studyKey, figures, names, onChange }: FiguresFormProps) {
  const { t } = useTranslation();
  const label = (name: string) => t(`metaAnalysis.figures.${name}`);
  const change = (part: Partial<Figures>) => onChange({ ...figures, ...part });
  const named = (kind: "field" | "start_field", name: string, group: string) =>
    t(`metaAnalysis.figures.${kind}`, { label: label(name), group });
  const changeStart = (index: 0 | 1, part: Partial<Start>) => {
    const start: [Start, Start] = [...(figures.start ?? [EMPTY_START, EMPTY_START])];
    start[index] = { ...start[index], ...part };
    change({ start: start.every((group) => group.mean === null && group.sd === null) ? null : start });
  };
  const row = { display: "grid", gap: 1.5, alignItems: "start" } as const;
  const texts = (fields: readonly ("measure" | "timepoint" | "document" | "location" | "note")[]) => fields.map((field) => (
    <TextField
      key={field} size="small" label={label(field)} value={figures[field]}
      onChange={(event) => change({ [field]: event.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }}
      sx={field === "note" ? { gridColumn: "1 / -1" } : undefined}
    />
  ));
  const pair = { ...row, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } };

  return (
    <Stack spacing={2.5}>
      <Box sx={pair}>{texts(["document", "location", "measure", "timepoint"])}</Box>
      <Box>
        <Typography component="h4" variant="subtitle2" sx={{ mb: 1.5 }}>{label("final")}</Typography>
        <Stack spacing={1.5}>
          {(["intervention", "comparator"] as const).map((group, index) => {
            const set = (part: Partial<Figures["intervention"]>) => change({ [group]: { ...figures[group], ...part } });
            return (
              <Box key={group} role="group" aria-label={names[index]}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{names[index]}</Typography>
                <Box sx={{ ...row, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                  <NumberField
                    draft={`${studyKey}:${group}-mean`} label={label("mean")} name={named("field", "mean", names[index])}
                    value={figures[group].mean} onChange={(mean) => set({ mean })}
                  />
                  <NumberField
                    draft={`${studyKey}:${group}-spread`} label={label("spread")} name={named("field", "spread", names[index])} min={0}
                    value={figures[group].spread} onChange={(spread) => set({ spread })}
                  />
                  <NumberField
                    draft={`${studyKey}:${group}-size`} label={label("size")} name={named("field", "size", names[index])} min={1} max={1e6} whole
                    value={figures[group].size} onChange={(size) => set({ size })}
                  />
                </Box>
              </Box>
            );
          })}
        </Stack>
      </Box>
      <Box sx={pair}>
        <ChoiceField
          label={label("spread_kind")} value={figures.spread_kind} onChange={(spread_kind) => change({ spread_kind })}
          options={SPREAD_KINDS.map((value) => ({ value, label: t(`metaAnalysis.spread_kind.${value}`) }))}
        />
        <ChoiceField
          label={label("high_means")} value={figures.high_means} onChange={(high_means) => change({ high_means })}
          options={DIRECTIONS.map((value) => ({ value, label: t(`metaAnalysis.high_means.${value}`) }))}
        />
        <ChoiceField
          label={label("counted")} value={figures.counted} onChange={(counted) => change({ counted })}
          options={COUNTED.map((value) => ({ value, label: t(`metaAnalysis.counted.${value}`) }))}
        />
        <ChoiceField
          label={label("adjusted")} value={figures.adjusted === null ? "" : figures.adjusted ? "yes" : "no"}
          onChange={(value) => change({ adjusted: value === "" ? null : value === "yes" })}
          options={[
            { value: "", label: t("metaAnalysis.unspecified") },
            { value: "no", label: t("metaAnalysis.no") }, { value: "yes", label: t("metaAnalysis.yes") },
          ]}
        />
      </Box>
      <Box>
        <Typography component="h4" variant="subtitle2">{label("start")}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{label("start_help")}</Typography>
        <Box sx={pair}>
          {([0, 1] as const).map((index) => (
            <Box key={index} role="group" aria-label={`${label("start")}, ${names[index]}`}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{names[index]}</Typography>
              <Box sx={{ ...row, gridTemplateColumns: "1fr 1fr" }}>
                <NumberField
                  draft={`${studyKey}:start-${index}-mean`} label={label("mean")} name={named("start_field", "mean", names[index])}
                  value={figures.start?.[index].mean ?? null} onChange={(mean) => changeStart(index, { mean })}
                />
                <NumberField
                  draft={`${studyKey}:start-${index}-sd`} label={label("sd")} name={named("start_field", "sd", names[index])} min={0}
                  value={figures.start?.[index].sd ?? null} onChange={(sd) => changeStart(index, { sd })}
                />
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
      <Box sx={pair}>{texts(["note"])}</Box>
    </Stack>
  );
}

export function FiguresStep({ dossier, onChange, onGo }: StepProps & { onGo: (step: "studies") => void }) {
  const { t } = useTranslation();
  const names = useGroupNames(dossier);
  const included = dossier.studies.filter((study) => study.decision === "included");
  const [open, setOpen] = useState<string | null>(
    () => included.find((study) => missingFigures(study.figures) > 0)?.key ?? null,
  );
  const summary = (study: Study) => {
    const missing = missingFigures(study.figures);
    return missing
      ? <Chip size="small" label={t("metaAnalysis.figures.missing", { count: missing })} />
      : <Chip size="small" color="success" variant="outlined" label={t("metaAnalysis.figures.complete")} />;
  };

  return (
    <SectionCard flush title={t("metaAnalysis.figures.title")} subtitle={t("metaAnalysis.figures.help")}>
      {included.length === 0 && (
        <EmptyState
          title={t("metaAnalysis.figures.empty")}
          action={<Button variant="outlined" onClick={() => onGo("studies")}>{t("metaAnalysis.figures.go_to_studies")}</Button>}
        />
      )}
      {included.map((study) => (
        <Accordion
          key={study.key} disableGutters elevation={0} square expanded={open === study.key}
          onChange={(_, expanded) => setOpen(expanded ? study.key : null)}
          slotProps={{ transition: { unmountOnExit: true }, heading: { component: "h3" } }}
          sx={{ borderTop: 1, borderColor: "divider", "&::before": { display: "none" } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: { xs: 2, sm: 3 } }}>
            <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" alignItems="center">
              <Typography component="span" variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{study.label}</Typography>
              {summary(study)}
            </Stack>
          </AccordionSummary>
          <AccordionDetails sx={{ px: { xs: 2, sm: 3 }, pt: 1.5, pb: 3 }}>
            <FiguresForm
              studyKey={study.key} figures={study.figures ?? emptyFigures()} names={names}
              onChange={(figures) => onChange(changeStudy(dossier, study.key, { figures }))}
            />
          </AccordionDetails>
        </Accordion>
      ))}
    </SectionCard>
  );
}
