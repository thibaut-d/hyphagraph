import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Link, Stack, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";

import { READINGS } from "../../api/workshop";
import type { Decision, Study } from "../../api/workshop";
import { addStudy, changeStudy, deleteStudy, gathersStudies, possibleRepeats } from "../../utils/dossier";
import { designLabel } from "../../utils/watchPresentation";
import { EmptyState, SectionCard } from "../ui";
import { ChoiceField } from "./ChoiceField";
import type { StepProps } from "./shared";
import { SourceFinder } from "./SourceFinder";

const LIMIT = 200;

/** An excluded study always keeps a reason: an emptied one comes back. */
function Exclusion({ study, onExclude }: { study: Study; onExclude: (reason: string) => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState(study.reason);
  const excluded = study.decision === "excluded";
  const ready = reason.trim() !== "";
  return (
    <Stack
      component="form" direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "flex-start" }}
      onSubmit={(event) => { event.preventDefault(); if (ready) onExclude(reason.trim()); }}
    >
      <TextField
        size="small" fullWidth autoFocus={!excluded} label={t("metaAnalysis.studies.reason")} value={reason}
        placeholder={t("metaAnalysis.studies.reason_hint")} onChange={(event) => setReason(event.target.value)}
        helperText={ready ? undefined : t("metaAnalysis.studies.reason_needed")}
        onBlur={() => {
          if (!ready) setReason(study.reason);
          else if (!excluded || reason.trim() !== study.reason) onExclude(reason.trim());
        }}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
      {!excluded && <Button type="submit" variant="contained" disabled={!ready}>{t("metaAnalysis.studies.exclude")}</Button>}
    </Stack>
  );
}

interface StudyCardProps {
  study: Study;
  others: Study[];
  repeats: Study | undefined;
  onChange: (change: Partial<Omit<Study, "key">>) => void;
  onDelete: () => void;
}

function StudyCard({ study, others, repeats, onChange, onDelete }: StudyCardProps) {
  const { t } = useTranslation();
  const [excluding, setExcluding] = useState(false);
  const shown: Decision = excluding ? "excluded" : study.decision;
  const identifier = (field: "pmid" | "doi" | "registry") => (
    <TextField
      size="small" label={t(`metaAnalysis.studies.${field}`)} value={study[field] ?? ""}
      onChange={(event) => onChange({ [field]: event.target.value || null })} slotProps={{ htmlInput: { maxLength: 200 } }}
    />
  );
  const analysis = (field: "planned" | "reported") => (
    <TextField
      size="small" multiline maxRows={6} label={t(`metaAnalysis.studies.${field}`)} value={study[field]}
      onChange={(event) => onChange({ [field]: event.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }}
    />
  );

  return (
    <Box
      component="article" aria-label={study.label}
      sx={{ px: { xs: 2, sm: 3 }, py: 2, borderTop: 1, borderColor: "divider" }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: "center" }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{study.label}</Typography>
          {study.title && study.title !== study.label && (
            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{study.title}</Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            {[designLabel(study.study_design, t), study.pmid && `PMID ${study.pmid}`, t(`metaAnalysis.reading.${study.reading}`)].filter(Boolean).join(" · ")}
            {study.source_id && (
              <>
                {" · "}
                <Link component={RouterLink} to={`/sources/${study.source_id}`}>{t("metaAnalysis.studies.source")}</Link>
              </>
            )}
          </Typography>
        </Box>
        <ToggleButtonGroup
          exclusive size="small" color="primary" value={shown} sx={{ flexShrink: 0 }}
          aria-label={t("metaAnalysis.decision.label", { name: study.label })}
          onChange={(_, next: Decision | null) => {
            if (!next) return;
            setExcluding(next === "excluded" && study.decision !== "excluded");
            if (next !== "excluded") onChange({ decision: next, reason: "" });
          }}
        >
          {(["pending", "included", "excluded"] as const).map((decision) => (
            <ToggleButton key={decision} value={decision}>{t(`metaAnalysis.decision.${decision}`)}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      {shown === "excluded" && (
        <Box sx={{ mt: 1.5 }}>
          <Exclusion
            study={study}
            onExclude={(reason) => { setExcluding(false); onChange({ decision: "excluded", reason }); }}
          />
        </Box>
      )}
      {shown !== "excluded" && gathersStudies(study) && (
        <Alert severity={shown === "included" ? "warning" : "info"} sx={{ mt: 1.5 }}>{t("metaAnalysis.studies.gathers")}</Alert>
      )}
      {repeats && (
        <Alert
          severity="warning" sx={{ mt: 1.5 }}
          action={(
            <Button color="inherit" size="small" onClick={() => onChange({ same_trial_as: repeats.key })}>
              {t("metaAnalysis.studies.repeat_confirm")}
            </Button>
          )}
        >
          {t("metaAnalysis.studies.repeat", { name: repeats.label })}
        </Alert>
      )}
      <Accordion
        disableGutters elevation={0} sx={{ mt: 1, bgcolor: "transparent", "&::before": { display: "none" } }}
        slotProps={{ transition: { unmountOnExit: true } }}
      >
        <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0, minHeight: 36 }}>
          <Typography variant="body2">{t("metaAnalysis.studies.details")}</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ px: 0 }}>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            <StudyName study={study} onChange={(label) => onChange({ label })} />
            <ChoiceField
              label={t("metaAnalysis.studies.reading")} value={study.reading} onChange={(reading) => onChange({ reading })}
              options={READINGS.map((value) => ({ value, label: t(`metaAnalysis.reading.${value}`) }))}
            />
            {identifier("pmid")}
            {identifier("doi")}
            {identifier("registry")}
            <ChoiceField
              label={t("metaAnalysis.studies.same_trial")} value={study.same_trial_as ?? ""}
              onChange={(key) => onChange({ same_trial_as: key || null })}
              options={[
                { value: "", label: t("metaAnalysis.studies.no_other") },
                ...others.map((other) => ({ value: other.key, label: other.label })),
              ]}
            />
            {analysis("planned")}
            {analysis("reported")}
          </Box>
          <Button
            color="error" size="small" sx={{ mt: 1.5 }}
            onClick={() => { if (window.confirm(t("metaAnalysis.studies.delete_confirm", { name: study.label }))) onDelete(); }}
          >
            {t("metaAnalysis.studies.delete")}
          </Button>
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}

/** A study cannot lose its name: an emptied one comes back. */
function StudyName({ study, onChange }: { study: Study; onChange: (label: string) => void }) {
  const { t } = useTranslation();
  const [label, setLabel] = useState(study.label);
  return (
    <TextField
      size="small" label={t("metaAnalysis.studies.label")} value={label}
      onChange={(event) => { setLabel(event.target.value); if (event.target.value.trim()) onChange(event.target.value); }}
      onBlur={() => setLabel(study.label)} slotProps={{ htmlInput: { maxLength: 200 } }}
    />
  );
}

export function StudiesStep({ dossier, onChange }: StepProps) {
  const { t } = useTranslation();
  const [label, setLabel] = useState("");
  const { studies } = dossier;
  const full = studies.length >= LIMIT;
  const repeats = possibleRepeats(dossier);
  const count = (decision: Decision) => studies.filter((study) => study.decision === decision).length;

  return (
    <SectionCard
      flush title={t("metaAnalysis.studies.title")}
      subtitle={studies.length > 0 && (["included", "excluded", "pending"] as const)
        .map((decision) => `${t(`metaAnalysis.decision.${decision}`)} ${count(decision)}`).join(" · ")}
    >
      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 2.5, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        <SourceFinder
          disabled={full} taken={new Set(studies.flatMap((study) => study.source_id ?? []))}
          onAdd={(study) => onChange(addStudy(dossier, study))}
        />
        <Stack
          component="form" direction="row" spacing={1}
          onSubmit={(event) => {
            event.preventDefault();
            if (!label.trim()) return;
            onChange(addStudy(dossier, { label: label.trim() }));
            setLabel("");
          }}
        >
          <TextField
            size="small" fullWidth disabled={full} label={t("metaAnalysis.studies.by_hand")} value={label}
            placeholder={t("metaAnalysis.studies.by_hand_hint")} onChange={(event) => setLabel(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <Button type="submit" variant="outlined" disabled={full || !label.trim()}>{t("metaAnalysis.studies.add")}</Button>
        </Stack>
        {full && <Alert severity="info" sx={{ gridColumn: "1 / -1" }}>{t("metaAnalysis.studies.full")}</Alert>}
      </Box>
      {studies.length === 0 && <EmptyState title={t("metaAnalysis.studies.empty")} />}
      {studies.map((study) => (
        <StudyCard
          key={study.key} study={study} others={studies.filter((other) => other !== study)} repeats={repeats.get(study.key)}
          onChange={(change) => onChange(changeStudy(dossier, study.key, change))}
          onDelete={() => onChange(deleteStudy(dossier, study.key))}
        />
      ))}
    </SectionCard>
  );
}
