import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";

import { DraftsContext, forgetDrafts } from "../components/workshop/drafts";
import { FiguresStep } from "../components/workshop/FiguresStep";
import { QuestionStep } from "../components/workshop/QuestionStep";
import { ResultStep } from "../components/workshop/ResultStep";
import { today } from "../components/workshop/shared";
import { StudiesStep } from "../components/workshop/StudiesStep";
import { PageHeader } from "../components/ui";
import { useDossier } from "../hooks/useDossier";
import { useNotification } from "../notifications/NotificationContext";
import type { Dossier } from "../api/workshop";
import { dossierFilename, MAX_FILE_BYTES } from "../utils/dossierFile";
import { downloadText } from "../utils/downloadText";

const STEPS = ["question", "studies", "figures", "result"] as const;
type Step = (typeof STEPS)[number];

export function MetaAnalysisView() {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const [params, setParams] = useSearchParams();
  const asked = params.get("step") as Step;
  const step = STEPS.includes(asked) ? asked : "question";
  const index = STEPS.indexOf(step);
  const { dossier, unsaved, storageRefused, change, open, exported, startOver } = useDossier();
  const [problem, setProblem] = useState<string | null>(null);
  const [opened, setOpened] = useState(0); // remounts the fields when another dossier takes the place
  const [drafts] = useState(() => new Map<string, string>());
  const file = useRef<HTMLInputElement>(null);

  const replaced = () => { drafts.clear(); setOpened((n) => n + 1); };
  const deleteAndChange = (next: Dossier) => {
    const keys = new Set(next.studies.map((study) => study.key));
    forgetDrafts(drafts, (owner) => !keys.has(owner) && !/^search-\d+$/.test(owner));
    change(next);
  };

  const go = (next: Step) => {
    setParams(next === "question" ? {} : { step: next });
    window.scrollTo?.({ top: 0 });
  };
  const mayReplace = () => !unsaved || window.confirm(t("metaAnalysis.replace"));

  const openFile = async (chosen: File) => {
    setProblem(null);
    if (chosen.size > MAX_FILE_BYTES) {
      setProblem(t("metaAnalysis.problem.too_large"));
      return;
    }
    // A file that moved or cannot be read is reported like an unreadable one.
    const failure = await open(await chosen.text().catch(() => ""));
    if (failure) {
      setProblem(t(`metaAnalysis.problem.${failure}`));
      return;
    }
    replaced();
    showSuccess(t("metaAnalysis.opened"));
  };

  return (
    <>
      <PageHeader
        title={t("nav.meta_analysis")}
        subtitle={t("metaAnalysis.description")}
        actions={(
          <>
            <Button
              size="small"
              onClick={() => { if (mayReplace()) { startOver(); setProblem(null); replaced(); go("question"); } }}
            >
              {t("metaAnalysis.new")}
            </Button>
            <Button size="small" variant="outlined" onClick={() => { if (mayReplace()) file.current?.click(); }}>
              {t("metaAnalysis.open")}
            </Button>
            <Button
              size="small" variant="contained" startIcon={<DownloadRoundedIcon />}
              onClick={() => {
                downloadText(JSON.stringify(dossier, null, 2), dossierFilename(dossier.name, today(), "json"), "application/json");
                exported();
              }}
            >
              {t("metaAnalysis.export")}
            </Button>
            <input
              ref={file} type="file" accept=".json,application/json" hidden data-testid="dossier-file"
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                event.target.value = ""; // the same file can be chosen again
                if (chosen) void openFile(chosen);
              }}
            />
          </>
        )}
      />
      <Stack spacing={2} sx={{ mb: 2 }}>
        {problem && <Alert severity="error" onClose={() => setProblem(null)}>{problem}</Alert>}
        {storageRefused
          ? <Alert severity="warning">{t("metaAnalysis.storage_refused")}</Alert>
          : <Typography variant="body2" color="text.secondary">{t("metaAnalysis.stays_in_tab")}</Typography>}
        <TextField
          size="small" label={t("metaAnalysis.name")} value={dossier.name} sx={{ maxWidth: 560 }}
          onChange={(event) => change({ ...dossier, name: event.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }}
        />
      </Stack>
      <Tabs
        value={step} onChange={(_, next: Step) => go(next)} variant="scrollable" scrollButtons={false}
        aria-label={t("metaAnalysis.step.label")}
        sx={{ mb: 2, "& .MuiTab-root": { minWidth: 0, px: { xs: 1, sm: 2 }, fontSize: { xs: "0.8125rem", sm: "0.875rem" } } }}
      >
        {STEPS.map((name, i) => (
          <Tab key={name} value={name} id={`meta-tab-${name}`} aria-controls="meta-panel" label={`${i + 1}. ${t(`metaAnalysis.step.${name}`)}`} />
        ))}
      </Tabs>
      <DraftsContext.Provider value={drafts}>
        <Box id="meta-panel" role="tabpanel" aria-labelledby={`meta-tab-${step}`} key={opened}>
          {step === "question" && <QuestionStep dossier={dossier} onChange={change} />}
          {step === "studies" && <StudiesStep dossier={dossier} onChange={deleteAndChange} />}
          {step === "figures" && <FiguresStep dossier={dossier} onChange={change} onGo={go} />}
          {step === "result" && <ResultStep dossier={dossier} onChange={change} onGo={go} />}
        </Box>
      </DraftsContext.Provider>
      <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
        {index > 0 ? <Button onClick={() => go(STEPS[index - 1])}>{t("metaAnalysis.previous")}</Button> : <span />}
        {index < STEPS.length - 1 && (
          <Button variant="contained" onClick={() => go(STEPS[index + 1])}>{t("metaAnalysis.next")}</Button>
        )}
      </Stack>
    </>
  );
}
