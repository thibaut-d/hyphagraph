import { useLayoutEffect, useRef, type ComponentType } from "react";
import { Box, Button, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useLocation } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";

/** A page of study results, a magnifier, and a conversation to have with one's doctor. */
function PatientDrawing() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const paper = theme.palette.background.paper;
  return (
    <svg viewBox="0 0 360 240" style={{ width: "100%", height: "auto", display: "block" }} aria-hidden="true">
      <rect x={40} y={30} width={150} height={190} rx={10} fill={paper} stroke={ink} strokeWidth={3} />
      <path d="M62 62h90M62 84h106M62 106h70" stroke={theme.palette.text.secondary} strokeWidth={6} strokeLinecap="round" />
      <g>
        {["#7551FF", "#01B574", "#E0682B"].map((c, i) => (
          <g key={c} transform={`translate(62 ${136 + i * 24})`}>
            <circle cx={6} cy={6} r={7} fill={c} />
            <path d={`M22 6h${[80, 60, 70][i]}`} stroke={theme.palette.text.secondary} strokeWidth={5} strokeLinecap="round" />
          </g>
        ))}
      </g>
      <circle cx={170} cy={150} r={38} fill={alpha(theme.palette.success.main, 0.12)} stroke={theme.palette.success.main} strokeWidth={6} />
      <path d="M197 177l28 28" stroke={theme.palette.success.main} strokeWidth={12} strokeLinecap="round" />
      <path d="M232 40h96a14 14 0 0 1 14 14v46a14 14 0 0 1-14 14h-58l-22 18v-18h-16a14 14 0 0 1-14-14v-46a14 14 0 0 1 14-14z" fill={theme.palette.primary.main} />
      <path d="M250 66h62M250 86h40" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

function Finding({ Icon, color, title, text }: { Icon: ComponentType<SvgIconProps>; color: string; title: string; text: string }) {
  return (
    <Paper sx={{ p: 3 }}>
      <Box sx={{ width: 56, height: 56, borderRadius: "50%", bgcolor: color, color: "#fff", display: "grid", placeItems: "center" }}>
        <Icon sx={{ fontSize: 30 }} />
      </Box>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 2, lineHeight: 1.2 }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 1, color: "text.secondary", fontSize: 17 }}>{text}</Typography>
    </Paper>
  );
}

/** "About" page for patients: plain words, what the site can and cannot do. */
export function AboutPatientsView() {
  const { t } = useTranslation();
  const theme = useTheme();

  const page = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();
  useLayoutEffect(() => {
    if (hash) return;
    const title = page.current?.querySelector('h1');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [hash]);

  const steps = [
    { title: t("about.patients.step1_title", "Look up your topic"), text: t("about.patients.step1_text", "A treatment, an exercise, a symptom: type it in the search box.") },
    { title: t("about.patients.step2_title", "Look at who was studied"), text: t("about.patients.step2_text", "Do the participants look like you? Age, sex, how long they had been in pain.") },
    { title: t("about.patients.step3_title", "Talk about it with your doctor"), text: t("about.patients.step3_text", "Write down your question, or share the link of the page.") },
  ];

  return (
    <Stack ref={page} spacing={{ xs: 5, md: 7 }} data-testid="about-patients">
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,6fr) minmax(0,4fr)" }, gap: { xs: 3, md: 5 }, alignItems: "center" }}>
        <AboutTitle
          lead={t("about.patients.lead", {
            defaultValue: "{{site}} gathers what studies say. It can help you understand research, not choose a treatment.",
            site: siteDisplayName,
          })}
        >
          {t("about.patients.title", "Living with chronic pain?")}
        </AboutTitle>
        <Paper sx={{ p: { xs: 2, md: 3 } }}>
          <PatientDrawing />
        </Paper>
      </Box>

      <Box component="section" aria-labelledby="about-patients-find">
        <SectionTitle id="about-patients-find">{t("about.patients.find_title", "What you can find here")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3, mt: 2 }}>
          <Finding Icon={MenuBookRoundedIcon} color="#7551FF" title={t("about.patients.find1_title", "What has been studied")} text={t("about.patients.find1_text", "Treatments, exercises, symptoms, and the articles that report on them.")} />
          <Finding Icon={GroupsRoundedIcon} color={theme.palette.success.main} title={t("about.patients.find2_title", "In which conditions")} text={t("about.patients.find2_text", "Which patients, compared with what, for how long.")} />
          <Finding Icon={CompareArrowsRoundedIcon} color="#E0682B" title={t("about.patients.find3_title", "Where studies disagree")} text={t("about.patients.find3_text", "Results that point in opposite directions are shown, not hidden.")} />
        </Box>
      </Box>

      <Paper component="section" aria-labelledby="about-patients-not" sx={{ p: { xs: 3, md: 4 }, bgcolor: alpha(theme.palette.error.main, 0.1), boxShadow: "none" }}>
        <Typography id="about-patients-not" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: "error.main" }}>
          {t("about.patients.not_title", "What this site does not do")}
        </Typography>
        <Box component="ul" sx={{ mt: 2, mb: 0, pl: 2.5, display: "grid", gap: 1, fontSize: 18 }}>
          <li>{t("about.patients.not_diagnosis", "It does not make a diagnosis.")}</li>
          <li>{t("about.patients.not_doctor", "It does not replace the advice of a doctor.")}</li>
          <li>{t("about.patients.not_treatment", "It does not tell you which treatment suits you.")}</li>
          <li>{t("about.patients.not_complete", "It does not hold every study, and it can contain errors.")}</li>
        </Box>
      </Paper>

      <Box component="section" aria-labelledby="about-patients-how">
        <SectionTitle id="about-patients-how">{t("about.patients.how_title", "How to use it")}</SectionTitle>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}>
          {steps.map((step, i) => (
            <Box component="li" key={step.title} sx={{ borderTop: 4, borderColor: "text.primary", pt: 1.5 }}>
              <Typography aria-hidden sx={{ fontSize: 44, fontWeight: 800, lineHeight: 1, color: "primary.main" }}>
                {i + 1}
              </Typography>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1, lineHeight: 1.2 }}>
                {step.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary", fontSize: 17 }}>{step.text}</Typography>
            </Box>
          ))}
        </Box>
        <Button component={RouterLink} to="/search" variant="contained" size="large" sx={{ mt: 3 }}>
          {t("about.patients.search_button", "Search a topic")}
        </Button>
      </Box>

      <Paper sx={{ p: { xs: 3, md: 4 } }}>
        <Typography sx={{ fontSize: { xs: 18, md: 21 }, fontWeight: 700 }}>
          {t("about.patients.care", "A doubt, a pain that changes or gets worse? See a health professional.")}
        </Typography>
      </Paper>
    </Stack>
  );
}
