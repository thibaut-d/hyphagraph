import type { ComponentType } from "react";
import { Box, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import CallSplitRoundedIcon from "@mui/icons-material/CallSplitRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import NotesRoundedIcon from "@mui/icons-material/NotesRounded";
import { useTranslation } from "react-i18next";

import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";
import { RealClaimExample } from "../../components/about/RealClaimExample";
import { ScoreSimulator } from "../../components/about/ScoreSimulator";

/** Source reliability by study design (create_source.quality_level_* scale). */
const RELIABILITY = [
  { id: "meta", fallback: "Systematic reviews, meta-analyses", min: 0.9, max: 1 },
  { id: "rct", fallback: "Randomised trials, cohort studies", min: 0.75, max: 0.89 },
  { id: "case_control", fallback: "Case-control studies", min: 0.65, max: 0.74 },
  { id: "observational", fallback: "Case series, observational studies", min: 0.5, max: 0.64 },
  { id: "case_report", fallback: "Case reports, expert opinion", min: 0.3, max: 0.49 },
  { id: "anecdotal", fallback: "Anecdotal evidence", min: 0, max: 0.29 },
];

function Factor({ value, label }: { value: string; label: string }) {
  return (
    <Box sx={{ textAlign: "center", minWidth: 0 }}>
      <Typography sx={{ fontSize: { xs: 34, md: 44 }, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
      <Typography sx={{ fontSize: 15, color: "text.secondary", mt: 0.75 }}>{label}</Typography>
    </Box>
  );
}

function Operator({ children }: { children: string }) {
  return (
    <Typography aria-hidden sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 800, color: "text.secondary", alignSelf: "flex-start", lineHeight: 1 }}>
      {children}
    </Typography>
  );
}

function Rule({ Icon, title, text }: { Icon: ComponentType<SvgIconProps>; title: string; text: string }) {
  return (
    <Paper sx={{ p: 2.5, display: "flex", gap: 2, alignItems: "flex-start" }}>
      <Box sx={{ width: 48, height: 48, borderRadius: "50%", bgcolor: "primary.main", color: "primary.contrastText", display: "grid", placeItems: "center", flex: "none" }}>
        <Icon />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 800, lineHeight: 1.2, fontSize: 18 }}>
          {title}
        </Typography>
        <Typography sx={{ mt: 0.75, color: "text.secondary" }}>{text}</Typography>
      </Box>
    </Paper>
  );
}

/** "About" page 4: what score, confidence and disagreement mean, and what they do not. */
export function AboutScoresView() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const fr = i18n?.language === "fr";
  const num = (v: number) => v.toFixed(2).replace(".", fr ? "," : ".");

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-scores">
      <AboutTitle lead={t("about.scores.lead", "A computed claim gathers the results that answer the same question. Three figures sum them up.")}>
        {t("about.scores.title", "Three figures: direction, weight, opposition.")}
      </AboutTitle>

      <Box component="section" aria-labelledby="about-scores-try">
        <SectionTitle id="about-scores-try">{t("about.scores.sim_title", "Try it")}</SectionTitle>
        <Typography sx={{ color: "text.secondary", fontSize: 17, mb: 3 }}>
          {t("about.scores.sim_lead", "Four studies on the same question. Change their direction or their weight.")}
        </Typography>
        <ScoreSimulator />
        <Box component="details" sx={{ mt: 2, color: "text.secondary", "& summary": { cursor: "pointer", fontWeight: 700 } }}>
          <summary>{t("about.scores.formulas", "The formulas")}</summary>
          <Box component="ul" sx={{ mt: 1, mb: 0, fontVariantNumeric: "tabular-nums" }}>
            <li>{t("about.scores.formula_score", "Score = Σ(weight × direction) / Σ weight, with direction +1, 0 or −1")}</li>
            <li>{t("about.scores.formula_confidence", "Confidence = 1 − e^(−Σ weight)")}</li>
            <li>{t("about.scores.formula_disagreement", "Disagreement = 1 − |Σ weight × direction| / Σ weight × |direction|")}</li>
          </Box>
        </Box>
      </Box>

      <RealClaimExample />

      <Box component="section" aria-labelledby="about-scores-weight">
        <SectionTitle id="about-scores-weight">{t("about.scores.weight_title", "The weight of a result")}</SectionTitle>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1.2fr)" },
            gap: 3,
            mt: 2,
          }}
        >
          <Paper sx={{ p: { xs: 2.5, md: 3.5 }, display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr)", gap: 1, alignItems: "start" }}>
              <Factor value={num(0.8)} label={t("about.scores.factor_source", "reliability of the source")} />
              <Operator>×</Operator>
              <Factor value={num(0.9)} label={t("about.scores.factor_extraction", "confidence of the extraction")} />
              <Operator>=</Operator>
              <Factor value={num(0.72)} label={t("about.scores.factor_weight", "weight")} />
            </Box>
            <Typography sx={{ color: "text.secondary" }}>
              {t("about.scores.weight_text", "A well-designed study, clearly reported, weighs more. A weight never exceeds 1.")}
            </Typography>
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3.5 } }}>
            <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 15, mb: 1.5 }}>
              {t("about.scores.ladder_title", "Reliability of a source, by type of study")}
            </Typography>
            <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.25 }}>
              {RELIABILITY.map((level) => (
                <Box component="li" key={level.id} sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 5.2em", gap: 1.5, alignItems: "center" }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, lineHeight: 1.3 }}>{t(`about.scores.level_${level.id}`, level.fallback)}</Typography>
                    <Box sx={{ position: "relative", height: 10, borderRadius: 5, bgcolor: "action.hover", mt: 0.5 }}>
                      <Box
                        sx={{
                          position: "absolute",
                          top: 0,
                          bottom: 0,
                          left: `${level.min * 100}%`,
                          width: `${(level.max - level.min) * 100 + 1}%`,
                          borderRadius: 5,
                          bgcolor: alpha(theme.palette.success.main, 0.35 + level.max * 0.6),
                        }}
                      />
                    </Box>
                  </Box>
                  <Typography sx={{ fontSize: 14, color: "text.secondary", fontVariantNumeric: "tabular-nums", textAlign: "right", whiteSpace: "nowrap" }}>
                    {level.min === 0 ? `< ${num(0.3)}` : `${num(level.min)}–${num(level.max)}`}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 1.5 }}>
              {t("about.scores.ladder_source", "Scale based on the Oxford CEBM levels and GRADE.")}
            </Typography>
          </Paper>
        </Box>
      </Box>

      <Box component="section" aria-labelledby="about-scores-rules">
        <SectionTitle id="about-scores-rules">{t("about.scores.rules_title", "What the engine never mixes")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 2.5, mt: 2 }}>
          <Rule
            Icon={CallSplitRoundedIcon}
            title={t("about.scores.rule_comparator_title", "Different comparators, different questions")}
            text={t("about.scores.rule_comparator_text", "Against placebo, against another treatment, comparator not stated: never averaged together.")}
          />
          <Rule
            Icon={ContentCopyRoundedIcon}
            title={t("about.scores.rule_once_title", "One source, one vote")}
            text={t("about.scores.rule_once_text", "A result stated twice in the same article counts once.")}
          />
          <Rule
            Icon={LayersRoundedIcon}
            title={t("about.scores.rule_reviews_title", "Reviews do not double the vote")}
            text={t("about.scores.rule_reviews_text", "Reviews are pooled into one vote; earlier trials they already cover are set aside.")}
          />
          <Rule
            Icon={NotesRoundedIcon}
            title={t("about.scores.rule_context_title", "Context weighs nothing")}
            text={t("about.scores.rule_context_text", "Introduction and method sentences stay attached as context, with a weight of 0.")}
          />
        </Box>
      </Box>

      <Paper
        component="section"
        aria-labelledby="about-scores-not"
        sx={{ p: { xs: 3, md: 4 }, bgcolor: alpha(theme.palette.error.main, 0.1), boxShadow: "none" }}
      >
        <Typography id="about-scores-not" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: "error.main" }}>
          {t("about.scores.not_title", "What the score is not")}
        </Typography>
        <Box component="ul" sx={{ mt: 2, mb: 0, pl: 2.5, display: "grid", gap: 1, fontSize: 17 }}>
          <li>{t("about.scores.not_effect", "Not a size of effect: +1 can mean three small trials pointing the same way.")}</li>
          <li>{t("about.scores.not_within", "Not a difference between groups: an improvement inside one group is not proof that it beats the other.")}</li>
          <li>{t("about.scores.not_probability", "Not a probability, nor a statistical confidence interval.")}</li>
          <li>{t("about.scores.not_advice", "Not a treatment recommendation.")}</li>
        </Box>
      </Paper>
    </Stack>
  );
}
