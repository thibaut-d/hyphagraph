import { useEffect, useState, type ReactNode } from "react";
import { Box, Button, Chip, Paper, Stack, Typography, useTheme } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { getEntity } from "../../api/entities";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";
import { DisagreementIcon } from "../../components/about/RuleIcons";
import { ExtractIcon, ImportIcon } from "../../components/about/StepIcons";

/** Topic shown as a worked example when this instance has it. */
const EXAMPLE_ENTITY = "fibromyalgia";

const miniStyle = { width: "100%", height: 96, display: "block" } as const;

function OverviewMini() {
  const { t } = useTranslation();
  const rows = [
    { label: t("about.reading.domain_pain", "Pain"), width: 82 },
    { label: t("about.reading.domain_fatigue", "Fatigue"), width: 60 },
    { label: t("about.reading.domain_sleep", "Sleep"), width: 44 },
  ];
  return (
    <Box aria-hidden sx={{ height: 96, display: "flex", flexDirection: "column", justifyContent: "center", gap: 1 }}>
      {rows.map((row) => (
        <Box key={row.label} sx={{ display: "grid", gridTemplateColumns: "5.5em minmax(0,1fr)", alignItems: "center", gap: 1, fontSize: 14 }}>
          <span>{row.label}</span>
          <Box sx={{ height: 14, width: `${row.width}%`, bgcolor: "success.main", borderRadius: 1 }} />
        </Box>
      ))}
    </Box>
  );
}

function SynthesisMini() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 200 96" style={miniStyle} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${12 + i * 64} 14)`}>
          <rect width={52} height={68} rx={6} fill={theme.palette.background.default} stroke={theme.palette.divider} strokeWidth={2} />
          <rect x={10} y={14} width={32} height={18} rx={3} fill={i === 0 ? "#7551FF" : ink} />
          <path d="M10 46h32M10 56h22" stroke={theme.palette.text.secondary} strokeWidth={4} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

function EvidenceMini() {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  return (
    <svg viewBox="0 0 200 96" style={miniStyle} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(24 ${10 + i * 28})`}>
          <rect width={16} height={20} rx={2} fill={theme.palette.background.default} stroke={ink} strokeWidth={2} />
          <path d={`M28 10h${i === 1 ? 90 : 120}`} stroke={theme.palette.text.secondary} strokeWidth={5} strokeLinecap="round" />
          <circle cx={i === 1 ? 134 : 162} cy={10} r={5} fill={i === 2 ? theme.palette.error.main : theme.palette.success.main} />
        </g>
      ))}
    </svg>
  );
}

function ClaimMini() {
  const theme = useTheme();
  return (
    <svg viewBox="0 0 160 96" style={miniStyle} aria-hidden="true">
      <rect x={30} y={18} width={100} height={60} rx={30} fill={theme.palette.success.main} />
      <text x={80} y={58} textAnchor="middle" fontSize={28} fontWeight={800} fill="#fff" fontFamily={theme.typography.fontFamily}>
        +1
      </text>
    </svg>
  );
}

function ContributionsMini() {
  const theme = useTheme();
  const shades = [theme.palette.success.dark, theme.palette.success.main, theme.palette.success.light];
  const widths = [44, 44, 32];
  let x = 20;
  return (
    <svg viewBox="0 0 160 96" style={miniStyle} aria-hidden="true">
      {widths.map((w, i) => {
        const rect = <rect key={i} x={x} y={34} width={w - 3} height={28} rx={3} fill={shades[i]} />;
        x += w;
        return rect;
      })}
    </svg>
  );
}

function Arrow() {
  return (
    <Box aria-hidden sx={{ display: "grid", placeItems: "center", alignSelf: "center", color: "text.secondary" }}>
      <ArrowForwardRoundedIcon sx={{ fontSize: 32, transform: { xs: "rotate(90deg)", md: "none" } }} />
    </Box>
  );
}

function TraceNode({ picture, title, text }: { picture: ReactNode; title: string; text: string }) {
  return (
    <Paper sx={{ p: 2, textAlign: "center", height: "100%" }}>
      {picture}
      <Typography sx={{ fontWeight: 800, mt: 1 }}>{title}</Typography>
      <Typography sx={{ fontSize: 15, color: "text.secondary", mt: 0.5 }}>{text}</Typography>
    </Paper>
  );
}

/** "About" page 3: how to read a topic page, from the overview to the article. */
export function AboutReadingView() {
  const { t } = useTranslation();
  const [exampleAvailable, setExampleAvailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getEntity(EXAMPLE_ENTITY, controller.signal)
      .then(() => setExampleAvailable(true))
      .catch(() => setExampleAvailable(false));
    return () => controller.abort();
  }, []);

  const levels = [
    { tab: t("entity.tab_overview", "Overview"), picture: <OverviewMini />, question: t("about.reading.overview_q", "What is known, outcome by outcome?"), text: t("about.reading.overview_text", "Results grouped by domain: pain, fatigue, sleep, physical function…") },
    { tab: t("entity.synthesis", "Synthesis"), picture: <SynthesisMini />, question: t("about.reading.synthesis_q", "What does the page rest on?"), text: t("about.reading.synthesis_text", "How many relations, sources and types of relation.") },
    { tab: t("entity.disagreements", "Disagreements"), picture: <DisagreementIcon />, question: t("about.reading.disagreements_q", "Where do studies contradict each other?"), text: t("about.reading.disagreements_text", "Results pulling in opposite directions, to open and compare.") },
    { tab: t("entity.tab_evidence", "Evidence"), picture: <EvidenceMini />, question: t("about.reading.evidence_q", "Which publications, which passages?"), text: t("about.reading.evidence_text", "Every relation with its roles and its article.") },
  ];

  const reflexes = [
    { title: t("about.reading.reflex1_title", "Check who and against what"), text: t("about.reading.reflex1_text", "Look at the population and the comparator before the score.") },
    { title: t("about.reading.reflex2_title", "A disagreement is to be opened"), text: t("about.reading.reflex2_text", "It invites a closer look. It is not a conclusion in itself.") },
    { title: t("about.reading.reflex3_title", "The score gives a direction"), text: t("about.reading.reflex3_text", "Not a size of effect, nor a proof of efficacy.") },
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-reading">
      <AboutTitle
        lead={t("about.reading.lead", "Each topic (a disease, a treatment, a symptom) has its page. Each tab answers one question.")}
      >
        {t("about.reading.title", "One topic page, four levels of reading.")}
      </AboutTitle>

      {/* Four tabs */}
      <Box
        component="section"
        aria-label={t("about.reading.levels_label", "The four tabs of a topic page")}
        sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(4, minmax(0,1fr))" }, gap: 2.5 }}
      >
        {levels.map((level, i) => (
          <Paper key={level.tab} sx={{ p: 2.5 }}>
            <Box sx={{ height: 96, "& svg": { height: "96px !important" } }}>{level.picture}</Box>
            <Chip label={`${i + 1}. ${level.tab}`} color="primary" sx={{ mt: 1.5, fontWeight: 700 }} />
            <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1.5, lineHeight: 1.2 }}>
              {level.question}
            </Typography>
            <Typography sx={{ mt: 1, color: "text.secondary" }}>{level.text}</Typography>
          </Paper>
        ))}
      </Box>

      {/* From a claim to the article */}
      <Box component="section" aria-labelledby="about-reading-trace">
        <SectionTitle id="about-reading-trace">{t("about.reading.trace_title", "From a conclusion to the article, in three clicks")}</SectionTitle>
        <Box
          sx={{
            mt: 2,
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr)" },
            gap: { xs: 1, md: 1.5 },
            alignItems: "stretch",
          }}
        >
          <TraceNode picture={<ClaimMini />} title={t("about.reading.trace_claim", "A computed claim")} text={t("about.reading.trace_claim_text", "Its score, confidence and disagreement.")} />
          <Arrow />
          <TraceNode picture={<ContributionsMini />} title={t("about.reading.trace_contrib", "Its contributions")} text={t("about.reading.trace_contrib_text", "The weight of each publication.")} />
          <Arrow />
          <TraceNode picture={<ExtractIcon />} title={t("about.reading.trace_result", "A result")} text={t("about.reading.trace_result_text", "Its roles and its passage.")} />
          <Arrow />
          <TraceNode picture={<ImportIcon />} title={t("about.reading.trace_article", "The article")} text={t("about.reading.trace_article_text", "Title, authors, DOI, PMID.")} />
        </Box>
      </Box>

      {/* Reading reflexes */}
      <Box component="section" aria-labelledby="about-reading-reflexes">
        <SectionTitle id="about-reading-reflexes">{t("about.reading.reflexes_title", "Three reading reflexes")}</SectionTitle>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}>
          {reflexes.map((reflex, i) => (
            <Box component="li" key={reflex.title} sx={{ borderTop: 4, borderColor: "text.primary", pt: 1.5 }}>
              <Typography sx={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: "primary.main" }} aria-hidden>
                {i + 1}
              </Typography>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1, lineHeight: 1.2 }}>
                {reflex.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary" }}>{reflex.text}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {exampleAvailable && (
        <Paper sx={{ p: { xs: 3, md: 4 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
            {t("about.reading.try_title", "Try it on a real page")}
          </Typography>
          <Button component={RouterLink} to={`/entities/${EXAMPLE_ENTITY}`} variant="contained">
            {t("about.reading.try_button", "Open the Fibromyalgia page")}
          </Button>
        </Paper>
      )}
    </Stack>
  );
}
