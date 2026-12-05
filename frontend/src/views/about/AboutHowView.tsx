import type { ComponentType, ReactNode } from "react";
import { Box, Link, Paper, Stack, Typography, useTheme } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import FunctionsRoundedIcon from "@mui/icons-material/FunctionsRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { AboutTitle, RoleTable, SectionTitle } from "../../components/about/AboutBlocks";
import { MarkedPassage } from "../../components/about/MarkedPassage";
import { RetrievalCompare } from "../../components/about/RetrievalCompare";
import { ComputeStepIcon, ExtractIcon, ImportIcon, ReadIcon } from "../../components/about/StepIcons";

function StepNumber({ n }: { n: number }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-grid",
        placeItems: "center",
        width: 34,
        height: 34,
        borderRadius: "50%",
        bgcolor: "text.primary",
        color: "background.paper",
        fontWeight: 800,
      }}
    >
      {n}
    </Box>
  );
}

/** The way back to the article, drawn under the four steps. */
function BackToSource({ label }: { label: string }) {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
      <svg width="40" height="48" viewBox="0 0 40 48" aria-hidden="true" style={{ flex: "none" }}>
        <rect x={4} y={4} width={32} height={40} rx={3} fill={theme.palette.background.paper} stroke={ink} strokeWidth={2.5} />
        <path d="M11 15h18M11 23h18M11 31h11" stroke={ink} strokeWidth={2.5} />
      </svg>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box aria-hidden sx={{ display: "flex", alignItems: "center" }}>
          <svg width="12" height="18" viewBox="0 0 12 18" style={{ flex: "none" }}>
            <path d="M10 2L3 9l7 7" fill="none" stroke={theme.palette.success.main} strokeWidth={3} />
          </svg>
          <Box sx={{ flex: 1, ml: "-6px", borderTop: 3, borderColor: "success.main", borderTopStyle: "dashed" }} />
        </Box>
        <Typography sx={{ mt: 1, fontWeight: 700 }}>{label}</Typography>
      </Box>
    </Box>
  );
}

function Actor({ Icon, color, title, children }: { Icon: ComponentType<SvgIconProps>; color: string; title: string; children: ReactNode }) {
  return (
    <Paper sx={{ p: 3 }}>
      <Box sx={{ width: 56, height: 56, borderRadius: "50%", bgcolor: color, color: "#fff", display: "grid", placeItems: "center" }}>
        <Icon sx={{ fontSize: 30 }} />
      </Box>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 2, lineHeight: 1.2 }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 1, color: "text.secondary" }}>{children}</Typography>
    </Paper>
  );
}

/** "About" page 2: from a publication to a topic page, in four steps. */
export function AboutHowView() {
  const { t } = useTranslation();
  const theme = useTheme();

  const steps = [
    { Icon: ImportIcon, title: t("about.how.step1_title", "Import"), text: t("about.how.step1_text", "Articles come from PubMed, a PDF or a web page."), out: t("about.how.step1_out", "A source") },
    { Icon: ExtractIcon, title: t("about.how.step2_title", "Extract"), text: t("about.how.step2_text", "An AI notes each result with its roles and the passage that supports it."), out: t("about.how.step2_out", "One relation per result") },
    { Icon: ComputeStepIcon, title: t("about.how.step3_title", "Compute"), text: t("about.how.step3_text", "The engine weighs comparable results and measures how much they disagree."), out: t("about.how.step3_out", "A computed claim") },
    { Icon: ReadIcon, title: t("about.how.step4_title", "Read"), text: t("about.how.step4_text", "One page per topic: overview, synthesis, disagreements, evidence."), out: t("about.how.step4_out", "A topic page") },
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-how">
      <AboutTitle lead={t("about.how.lead", "Four steps. At each one, the result keeps its conditions and its link to the article.")}>
        {t("about.how.title", "From publication to topic page, without losing the source.")}
      </AboutTitle>

      {/* The four steps */}
      <Box component="section" aria-label={t("about.how.steps_label", "The four steps")}>
        <Box
          component="ol"
          sx={{
            listStyle: "none",
            p: 0,
            m: 0,
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(4, minmax(0,1fr))" },
            gap: 2.5,
          }}
        >
          {steps.map(({ Icon, title, text, out }, i) => (
            <Paper component="li" key={title} sx={{ p: 2.5, display: "flex", flexDirection: "column" }}>
              <Icon />
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1.5 }}>
                <StepNumber n={i + 1} />
                <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
                  {title}
                </Typography>
              </Box>
              <Typography sx={{ mt: 1, color: "text.secondary", flex: 1 }}>{text}</Typography>
              <Typography sx={{ mt: 1.5, fontSize: 14, fontWeight: 700, color: "success.main" }}>→ {out}</Typography>
            </Paper>
          ))}
        </Box>
        <Paper sx={{ mt: 2.5, p: { xs: 2, md: 2.5 }, boxShadow: "none", border: 1, borderColor: "divider" }}>
          <BackToSource label={t("about.how.back", "At every step, a link leads back to the article.")} />
        </Paper>
      </Box>

      {/* Extraction, up close */}
      <Box component="section" aria-labelledby="about-how-extract">
        <SectionTitle id="about-how-extract">{t("about.how.extract_title", "Extraction, up close")}</SectionTitle>
        <Typography sx={{ color: "text.secondary", fontSize: 17 }}>
          {t("about.how.extract_lead", "The AI reads the article like a reader with a highlighter, one colour per role.")}
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1fr)" },
            gap: 3,
            mt: 3,
            alignItems: "stretch",
          }}
        >
          <Paper sx={{ p: { xs: 2.5, md: 3.5 }, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <Typography sx={{ fontSize: { xs: 18, md: 21 }, lineHeight: 1.75 }} data-testid="about-how-passage">
              <MarkedPassage
                text={t(
                  "about.how.passage",
                  "<population>Sixty sedentary women with fibromyalgia</population> were assigned to <intervention>deep-water running</intervention> or to <comparator>walking or running on land</comparator>. <measure>Pain intensity</measure> was measured <timing>after 15 weeks</timing>.",
                )}
              />
            </Typography>
            <Typography sx={{ mt: 2, fontSize: 13, color: "text.secondary" }}>
              {t("about.how.passage_note", "Passage rephrased from Assis et al., 2006.")}
            </Typography>
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3.5 } }}>
            <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 15, mb: 1 }}>
              {t("about.how.result_title", "The recorded result")}
            </Typography>
            <RoleTable
              values={{
                population: t("about.why.trial_population", "60 sedentary women with fibromyalgia"),
                intervention: t("about.why.trial_intervention", "Deep-water running"),
                comparator: t("about.why.trial_comparator", "Walking or running on land"),
                measure: t("about.why.trial_measure", "Pain intensity"),
                timing: t("about.why.trial_timing", "15 weeks"),
              }}
            />
            <Typography sx={{ mt: 1.5, fontSize: 14, color: "text.secondary" }}>
              {t("about.how.result_note", "Plus the direction of the result and the exact passage, kept with it.")}
            </Typography>
          </Paper>
        </Box>
      </Box>

      {/* Why keep the result whole */}
      <Box component="section" aria-labelledby="about-how-whole">
        <SectionTitle id="about-how-whole">{t("about.how.whole_title", "A passage, a link, or the whole result")}</SectionTitle>
        <Typography sx={{ color: "text.secondary", fontSize: 17, mb: 3 }}>
          {t("about.how.whole_lead", "Asked about aquatic exercise, a system can find three different things.")}
        </Typography>
        <RetrievalCompare />
        <Typography sx={{ mt: 2, color: "text.secondary" }}>
          {t("about.how.whole_note", "A classic graph can store the same comparison through an intermediate node. The choice here is to record it whole from the start.")}{" "}
          <Link component={RouterLink} to="/about/methods" sx={{ fontWeight: 700 }}>
            {t("about.how.whole_more", "Compare the methods →")}
          </Link>
        </Typography>
      </Box>

      {/* Who does what */}
      <Box component="section" aria-labelledby="about-how-who">
        <SectionTitle id="about-how-who">{t("about.how.who_title", "Who does what")}</SectionTitle>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" },
            gap: 3,
            mt: 2,
          }}
        >
          <Actor Icon={AutoAwesomeRoundedIcon} color="#7551FF" title={t("about.how.ai_title", "The AI reads and writes")}>
            {t("about.how.ai_text", "It extracts results from articles and, on request, writes a readable text from the computed figures.")}
          </Actor>
          <Actor Icon={FunctionsRoundedIcon} color={theme.palette.success.main} title={t("about.how.engine_title", "The engine computes")}>
            {t("about.how.engine_text", "Explicit rules, no AI: the same data always give the same figures.")}
          </Actor>
          <Actor Icon={VisibilityRoundedIcon} color="#2B7DE0" title={t("about.how.you_title", "You check")}>
            {t("about.how.you_text", "Every figure opens onto its results, every result onto its passage and its article.")}
          </Actor>
        </Box>
      </Box>
    </Stack>
  );
}
