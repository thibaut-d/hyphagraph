import type { ReactNode } from "react";
import { Box, Button, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { ResultHyperedge } from "../../components/about/ResultHyperedge";
import { ComputeIcon, DisagreementIcon, TraceIcon } from "../../components/about/RuleIcons";
import { RESULT_ROLES } from "../../components/about/roles";

/** Values of the Assis et al. (2006) trial, in the role order of RESULT_ROLES. */
const TRIAL_VALUES: Record<(typeof RESULT_ROLES)[number]["id"], string> = {
  population: "60 sedentary women with fibromyalgia",
  intervention: "Deep-water running",
  comparator: "Walking or running on land",
  measure: "Pain intensity",
  timing: "15 weeks",
};

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", mb: 1.5 }}>
      {children}
    </Typography>
  );
}

/** "About" page 1: the state of things and the intention, before any technique. */
export function AboutWhyView() {
  const { t } = useTranslation();
  const theme = useTheme();
  const site = siteDisplayName;

  const facts = [
    { value: t("about.why.fact1_value", "17,236"), label: t("about.why.fact1_label", "articles on fibromyalgia indexed in PubMed") },
    { value: t("about.why.fact2_value", "1,095"), label: t("about.why.fact2_label", "randomised trials, often small and all slightly different") },
    { value: t("about.why.fact3_value", "1 sentence"), label: t("about.why.fact3_label", "is enough to lose what makes a result comparable") },
  ];

  const rules = [
    { icon: <ComputeIcon />, title: t("about.why.rule1_title", "Conclusions are computed, not written"), text: t("about.why.rule1_text", "Syntheses come from the extracted results, through explicit rules.") },
    { icon: <DisagreementIcon />, title: t("about.why.rule2_title", "Disagreements stay visible"), text: t("about.why.rule2_text", "Contrary results are shown, not smoothed away.") },
    { icon: <TraceIcon />, title: t("about.why.rule3_title", "Every figure leads to the article"), text: t("about.why.rule3_text", "From a synthesis to the result, then to the passage and the publication.") },
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-why">
      {/* Hero */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,5fr) minmax(0,6fr)" },
          gap: { xs: 3, md: 5 },
          alignItems: "center",
        }}
      >
        <Box>
          <Typography
            variant="h3"
            component="h1"
            sx={{ fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.08, fontSize: { xs: 32, md: 44 } }}
          >
            {t("about.why.title", "Thousands of studies. Keep the conditions of every result.")}
          </Typography>
          <Typography sx={{ mt: 2, fontSize: { xs: 17, md: 19 }, color: "text.secondary", maxWidth: "36em" }}>
            {t("about.why.lead", {
              defaultValue:
                "{{site}} links what studies on chronic pain report, without separating a result from its population, its comparator and its source.",
              site,
            })}
          </Typography>
        </Box>
        <Paper sx={{ p: { xs: 1.5, md: 2.5 } }}>
          <ResultHyperedge />
        </Paper>
      </Box>

      {/* State of things */}
      <Paper
        component="section"
        aria-labelledby="about-why-facts"
        sx={{ p: { xs: 3, md: 5 }, bgcolor: "primary.main", color: "primary.contrastText" }}
      >
        <Typography id="about-why-facts" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          {t("about.why.facts_title", "Many studies, few clear answers")}
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(13em, 1fr))",
            gap: 3,
            mt: 3,
          }}
        >
          {facts.map((fact) => (
            <Box key={fact.value}>
              <Typography sx={{ fontSize: { xs: 44, md: 60 }, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
                {fact.value}
              </Typography>
              <Typography sx={{ mt: 1, fontSize: 16 }}>{fact.label}</Typography>
            </Box>
          ))}
        </Box>
        <Typography sx={{ mt: 3, fontSize: 13, opacity: 0.9 }}>
          {t("about.why.facts_source", "PubMed searches “fibromyalgia” and “fibromyalgia AND Randomized Controlled Trial[pt]”, 5 December 2026.")}
        </Typography>
      </Paper>

      {/* The trap */}
      <Box component="section" aria-labelledby="about-why-trap">
        <Box id="about-why-trap">
          <SectionTitle>{t("about.why.trap_title", "The trap: a result summed up in one sentence")}</SectionTitle>
        </Box>
        <Typography sx={{ color: "text.secondary", fontSize: 17 }}>
          {t("about.why.trap_lead", "Same trial, two readings. Assis et al., 2006.")}
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1.4fr)" },
            gap: 3,
            mt: 3,
          }}
        >
          <Paper
            sx={{
              p: { xs: 3, md: 4 },
              bgcolor: alpha(theme.palette.error.main, 0.1),
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              boxShadow: "none",
            }}
          >
            <Typography component="blockquote" sx={{ m: 0, fontSize: { xs: 24, md: 30 }, fontWeight: 800, lineHeight: 1.15, color: "error.main" }}>
              {t("about.why.trap_quote", "“Aquatic exercise relieves pain.”")}
            </Typography>
            <Typography sx={{ mt: 2, fontSize: 16 }}>
              {t("about.why.trap_quote_note", "True at first sight. But the group exercising on land improved just as much.")}
            </Typography>
          </Paper>
          <Paper sx={{ p: { xs: 2.5, md: 3.5 } }}>
            <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 15, mb: 1 }}>
              {t("about.why.trap_card_title", "What the trial actually compared")}
            </Typography>
            <Box component="dl" sx={{ m: 0 }}>
              {RESULT_ROLES.map((role) => (
                <Box
                  key={role.id}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "9.5em minmax(0,1fr)" },
                    gap: { xs: 0.25, sm: 1.5 },
                    py: 1.1,
                    borderTop: 1,
                    borderColor: "divider",
                  }}
                >
                  <Box component="dt" sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
                    <Box component="span" aria-hidden sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: role.color, flex: "none" }} />
                    {t(`about.roles.${role.id}`, role.fallback)}
                  </Box>
                  <Box component="dd" sx={{ m: 0 }}>
                    {t(`about.why.trial_${role.id}`, TRIAL_VALUES[role.id])}
                  </Box>
                </Box>
              ))}
            </Box>
            <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2, bgcolor: "success.main", color: "success.contrastText", fontWeight: 700 }}>
              {t("about.why.trap_verdict", "Pain decreased in both groups. No advantage shown for water.")}
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* Intention */}
      <Box component="section" aria-labelledby="about-why-rules">
        <Box id="about-why-rules">
          <SectionTitle>{t("about.why.rules_title", "The intention, in three rules")}</SectionTitle>
        </Box>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" },
            gap: 3,
            mt: 2,
          }}
        >
          {rules.map((rule) => (
            <Paper key={rule.title} sx={{ p: 3 }}>
              {rule.icon}
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1.5, lineHeight: 1.2 }}>
                {rule.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary" }}>{rule.text}</Typography>
            </Paper>
          ))}
        </Box>
      </Box>

      {/* Try it */}
      <Paper sx={{ p: { xs: 3, md: 4 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
          {t("about.why.try_title", "See for yourself")}
        </Typography>
        <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap">
          <Button component={RouterLink} to="/entities" variant="contained">
            {t("about.why.try_entities", "Browse topics")}
          </Button>
          <Button component={RouterLink} to="/inferences" variant="outlined">
            {t("about.why.try_inferences", "See computed claims")}
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
