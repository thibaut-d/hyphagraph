import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";

import { computeMetaAnalysis } from "../../api/workshop";
import type { Dossier, MetaResult } from "../../api/workshop";
import { possibleRepeats } from "../../utils/dossier";
import { dossierFilename, emptyDossier, resultCsv } from "../../utils/dossierFile";
import { downloadText } from "../../utils/downloadText";
import { showNumber } from "../../utils/numberEntry";
import { ErrorState, LoadingState, SectionCard } from "../ui";
import { ForestPlot } from "./ForestPlot";
import { today, useGroupNames, useInterval } from "./shared";
import type { StepProps } from "./shared";

interface Answer {
  asked: Dossier;
  result: MetaResult | null;
  failure: { code?: string; message?: string } | null;
}

function Line({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <Stack
      component="li" direction="row" spacing={2} justifyContent="space-between" alignItems="center"
      sx={{ px: { xs: 2, sm: 3 }, py: 1, borderTop: 1, borderColor: "divider" }}
    >
      <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</Box>
      {end}
    </Stack>
  );
}

const PLAIN_LIST = { listStyle: "none", m: 0, p: 0 } as const;

export function ResultStep({ dossier, onChange, onGo }: StepProps & { onGo: (step: "figures") => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const names = useGroupNames(dossier);
  const interval = useInterval();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Only what the calculation reads: renaming the dossier must not compute it again.
  const { studies, removed } = dossier;
  const asked = useMemo(() => ({ ...emptyDossier(), studies, removed }), [studies, removed]);

  useEffect(() => {
    let active = true;
    computeMetaAnalysis(asked)
      .then((result) => { if (active) setAnswer({ asked, result, failure: null }); })
      .catch((failure: Answer["failure"]) => { if (active) setAnswer({ asked, result: null, failure: failure ?? {} }); });
    return () => { active = false; };
  }, [asked, attempt]);

  const retry = useCallback(() => { setAnswer(null); setAttempt((n) => n + 1); }, []);

  if (!answer) return <SectionCard><LoadingState /></SectionCard>;
  const { result, failure } = answer;
  if (!result) {
    return (
      <SectionCard>
        <ErrorState
          message={failure?.code === "VALIDATION_ERROR"
            ? t("metaAnalysis.result.invalid", { detail: failure.message })
            : t("metaAnalysis.result.failed")}
          onRetry={retry}
        />
      </SectionCard>
    );
  }

  const stale = answer.asked !== asked;
  const label = (key: string) => dossier.studies.find((study) => study.key === key)?.label ?? key;
  const show = (value: number, digits = 2) => showNumber(value, language, digits);
  const { combined } = result;
  const excluded = dossier.studies.filter((study) => study.decision === "excluded");
  const counted = new Set(result.effects.map((effect) => effect.key));
  const repeats = [...possibleRepeats(dossier, counted)];
  const without = new Map(result.without.map((row) => [row.key, row.combined]));
  // Taking one of two studies out leaves nothing to combine: only the difference before treatment remains to show.
  const compare = combined !== null && combined.studies > 2;
  // Studies taken out by hand stay in the table, with their box unticked.
  const incomplete = result.left_out.filter(({ reason }) => reason !== "removed");
  const count = (key: string, wanted: boolean) => {
    const others = dossier.removed.filter((other) => other !== key);
    onChange({ ...dossier, removed: wanted ? others : [...others, key] });
  };

  return (
    // The previous result stays in place, dimmed, while the next one is computed.
    <Stack spacing={3} aria-busy={stale} sx={{ opacity: stale ? 0.5 : 1 }}>
      {result.pending > 0 && <Alert severity="info">{t("metaAnalysis.result.pending", { count: result.pending })}</Alert>}
      {repeats.length > 0 && (
        <Alert severity="warning">
          {t("metaAnalysis.result.repeats", {
            names: [...new Set(repeats.flatMap(([key, earlier]) => [earlier.label, label(key)]))].join(", "),
          })}
        </Alert>
      )}
      {result.mixed_adjustment && <Alert severity="warning">{t("metaAnalysis.result.mixed")}</Alert>}
      <SectionCard
        title={t("metaAnalysis.result.title")}
        actions={(
          <Button
            variant="outlined" size="small" startIcon={<DownloadRoundedIcon />} disabled={stale}
            onClick={() => downloadText(
              resultCsv(dossier, result, language.startsWith("fr") ? "fr" : "en"),
              dossierFilename(dossier.name, today(), "csv"), "text/csv;charset=utf-8",
            )}
          >
            {t("metaAnalysis.export_csv")}
          </Button>
        )}
      >
        {combined ? (
          <>
            <Typography variant="h3" component="p" data-testid="combined">{show(combined.value)}</Typography>
            <Typography variant="body2" color="text.secondary">{t("metaAnalysis.result.unit")}</Typography>
            <Typography sx={{ mt: 1.5 }}>
              {Math.abs(combined.value) < 0.005
                ? t("metaAnalysis.result.towards_none")
                : t("metaAnalysis.result.towards_a", { name: names[combined.value < 0 ? 0 : 1] })}{" "}
              {t(`metaAnalysis.result.${combined.cautious_low <= 0 && combined.cautious_high >= 0 ? "crosses_zero" : "excludes_zero"}`)}
            </Typography>
            <Box
              component="dl"
              sx={{ m: 0, mt: 2, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, "& dd": { m: 0, fontWeight: 700 }, "& dt": { color: "text.secondary", typography: "body2" } }}
            >
              <div><dt>{t("metaAnalysis.result.usual")}</dt><dd>{interval(combined.low, combined.high)}</dd></div>
              <div><dt>{t("metaAnalysis.result.cautious")}</dt><dd>{interval(combined.cautious_low, combined.cautious_high)}</dd></div>
              <div>
                <dt>{t("metaAnalysis.result.heterogeneity")}</dt>
                <dd>{t("metaAnalysis.result.heterogeneity_value", { i2: show(combined.i2, 0), tau2: show(combined.tau2, 3), q: show(combined.q) })}</dd>
              </div>
              <div>
                <dt>{t("metaAnalysis.combined.studies")}</dt>
                <dd>{t("metaAnalysis.result.based_on", { studies: combined.studies, people: combined.people.toLocaleString(language) })}</dd>
              </div>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t("metaAnalysis.result.cautious_help")}</Typography>
          </>
        ) : (
          <Alert severity="warning">
            {t(`metaAnalysis.refusal.${result.refusal}`, { names: result.repeated.map(label).join(", ") })}
          </Alert>
        )}
        <Typography sx={{ mt: 2, fontWeight: 700 }}>{t("metaAnalysis.result.caveat")}</Typography>
      </SectionCard>
      {(result.effects.length > 0 || dossier.removed.length > 0) && (
        <SectionCard flush title={t("metaAnalysis.result.effects")}>
          <ForestPlot dossier={dossier} result={result} names={names} onCount={count} />
        </SectionCard>
      )}
      {incomplete.length > 0 && (
        <SectionCard flush title={t("metaAnalysis.result.left_out")}>
          <Box component="ul" sx={PLAIN_LIST}>
            {incomplete.map(({ key, reason }) => (
              <Line
                key={key}
                end={<Button size="small" onClick={() => onGo("figures")}>{t("metaAnalysis.result.complete_figures")}</Button>}
              >
                {label(key)}
                <Typography variant="body2" color="text.secondary">{t(`metaAnalysis.left_out.${reason}`)}</Typography>
              </Line>
            ))}
          </Box>
        </SectionCard>
      )}
      {excluded.length > 0 && (
        <SectionCard flush title={t("metaAnalysis.result.excluded")}>
          <Box component="ul" sx={PLAIN_LIST}>
            {excluded.map((study) => (
              <Line key={study.key}>
                {study.label}
                <Typography variant="body2" color="text.secondary">{study.reason}</Typography>
              </Line>
            ))}
          </Box>
        </SectionCard>
      )}
      {(compare || result.effects.some((effect) => effect.start_gap !== null)) && (
        <SectionCard
          flush title={t(`metaAnalysis.result.${compare ? "without" : "start_gap"}`)}
          subtitle={compare ? t("metaAnalysis.result.without_help") : undefined}
        >
          <Box sx={{ overflowX: "auto" }}>
            <Box
              component="table"
              sx={{ width: "100%", borderCollapse: "collapse", "& th, & td": { px: { xs: 2, sm: 3 }, py: 1, borderTop: 1, borderColor: "divider", textAlign: "right" }, "& th:first-of-type": { textAlign: "left" }, "& thead th": { typography: "caption", color: "text.secondary" }, "& tbody th": { fontWeight: 400 }, "& td": { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } }}
            >
              <thead>
                <tr>
                  <th scope="col">{t(`metaAnalysis.result.${compare ? "without_study" : "study"}`)}</th>
                  {compare && <th scope="col">{t("metaAnalysis.result.without_value")}</th>}
                  <th scope="col">{t("metaAnalysis.result.start_gap")}</th>
                </tr>
              </thead>
              <tbody>
                {result.effects.map(({ key, start_gap: gap }) => {
                  const rest = without.get(key);
                  return (
                    <tr key={key}>
                      <th scope="row">{label(key)}</th>
                      {compare && <td>{rest && `${show(rest.value)} ${interval(rest.cautious_low, rest.cautious_high)}`}</td>}
                      <td>{gap === null ? t("metaAnalysis.unspecified") : show(gap)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Box>
          </Box>
        </SectionCard>
      )}
      <Typography variant="body2" color="text.secondary">
        {t("metaAnalysis.result.method_text", { method: result.method })}
      </Typography>
    </Stack>
  );
}
