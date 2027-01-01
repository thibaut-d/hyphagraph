import { Box, Button, Chip, Paper, Stack, Typography, alpha, useTheme } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import GitHubIcon from "@mui/icons-material/GitHub";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { siteDisplayName } from "../../config/site";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";

const REPOSITORY_URL = "https://github.com/thibaut-d/hyphagraph";

/** One engine, its live application and the fields it could serve next. */
function EngineDrawing() {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.palette.text.primary;
  const ground = theme.palette.background.paper;
  const font = theme.typography.fontFamily;
  const label = { fontFamily: font, paintOrder: "stroke" as const, stroke: ground, strokeWidth: 5, strokeLinejoin: "round" as const };
  return (
    <svg
      viewBox="0 0 600 300"
      role="img"
      aria-label={t("about.project.engine_alt", {
        defaultValue: "The HyphaGraph engine feeds {{site}}, its application to chronic pain, and could feed other fields later.",
        site: siteDisplayName,
      })}
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      <path d="M190 150 C 270 150, 290 80, 370 80" fill="none" stroke={theme.palette.success.main} strokeWidth={5} />
      <path d="M190 150 C 270 150, 290 220, 370 220" fill="none" stroke={ink} strokeOpacity={0.4} strokeWidth={3} strokeDasharray="8 7" />
      <circle cx={120} cy={150} r={74} fill={ink} />
      <g stroke={ground} strokeWidth={2.5} strokeOpacity={0.7}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
          return <line key={i} x1={120} y1={150} x2={120 + Math.cos(a) * 40} y2={150 + Math.sin(a) * 34} />;
        })}
      </g>
      {["#7551FF", "#01B574", "#E0682B", "#D6127E", "#2B7DE0"].map((c, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        return <circle key={c} cx={120 + Math.cos(a) * 40} cy={150 + Math.sin(a) * 34} r={9} fill={c} />;
      })}
      <text x={120} y={258} textAnchor="middle" fontSize={22} fontWeight={800} fill={ink} {...label}>
        HyphaGraph
      </text>
      <rect x={370} y={46} width={220} height={68} rx={16} fill={theme.palette.success.main} />
      <text x={480} y={78} textAnchor="middle" fontSize={21} fontWeight={800} fill="#fff" fontFamily={font}>
        {siteDisplayName}
      </text>
      <text x={480} y={101} textAnchor="middle" fontSize={14} fill="#fff" fontFamily={font}>
        {t("about.project.engine_live", "chronic pain · online")}
      </text>
      <rect x={370} y={186} width={220} height={68} rx={16} fill="none" stroke={ink} strokeOpacity={0.5} strokeWidth={2.5} strokeDasharray="8 7" />
      <text x={480} y={218} textAnchor="middle" fontSize={19} fontWeight={700} fill={ink} fontFamily={font}>
        {t("about.project.engine_other", "Other fields")}
      </text>
      <text x={480} y={240} textAnchor="middle" fontSize={15} fill={theme.palette.text.secondary} fontFamily={font}>
        {t("about.project.engine_later", "later")}
      </text>
    </svg>
  );
}

/** Small drawings for the three research uses. */
function UseDrawing({ kind }: { kind: "review" | "signal" | "path" }) {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const green = theme.palette.success.main;
  const style = { width: "100%", height: 96, display: "block" } as const;
  if (kind === "review") {
    return (
      <svg viewBox="0 0 200 96" style={style} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(40 ${8 + i * 22})`}>
            <rect width={16} height={16} rx={3} fill={i < 3 ? green : "none"} stroke={i < 3 ? green : ink} strokeWidth={2} />
            {i < 3 && <path d="M4 8l3 3 6-6" fill="none" stroke="#fff" strokeWidth={2.5} />}
            <path d={`M28 8h${i === 2 ? 70 : 96}`} stroke={theme.palette.text.secondary} strokeWidth={5} strokeLinecap="round" />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "signal") {
    return (
      <svg viewBox="0 0 200 96" style={style} aria-hidden="true">
        <path d="M30 84h140" stroke={theme.palette.divider} strokeWidth={3} />
        {[
          [44, 46],
          [74, 40],
          [104, 50],
          [134, 34],
        ].map(([x, h], i) => (
          <rect key={i} x={x} y={84 - h} width={20} height={h} rx={3} fill={green} fillOpacity={0.55 + i * 0.12} />
        ))}
        <path d="M40 30 L160 14" stroke={ink} strokeWidth={2} strokeDasharray="5 5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 96" style={style} aria-hidden="true">
      <path d="M30 70 L80 30 L125 62 L170 24" fill="none" stroke={ink} strokeWidth={2.5} />
      <path d="M125 62 L170 24" fill="none" stroke={theme.palette.warning.main} strokeWidth={3} strokeDasharray="6 5" />
      {[
        [30, 70, "#7551FF"],
        [80, 30, "#01B574"],
        [125, 62, "#E0682B"],
      ].map(([x, y, c]) => (
        <circle key={`${x}`} cx={x as number} cy={y as number} r={10} fill={c as string} />
      ))}
      <circle cx={170} cy={24} r={11} fill={theme.palette.background.paper} stroke={theme.palette.warning.main} strokeWidth={3} />
      <text x={170} y={29} textAnchor="middle" fontSize={14} fontWeight={800} fill={theme.palette.warning.main} fontFamily={theme.typography.fontFamily}>
        ?
      </text>
    </svg>
  );
}

const ROADMAP = [
  { n: 1, priority: 1, id: "corpus", fallback: "Choose a reference corpus" },
  { n: 2, priority: 1, id: "extraction", fallback: "Check the extracted results" },
  { n: 3, priority: 1, id: "vocabulary", fallback: "Bring concepts together" },
  { n: 4, priority: 2, id: "trials", fallback: "Count each trial once" },
  { n: 5, priority: 2, id: "meta", fallback: "Prepare meta-analysis data" },
  { n: 6, priority: 3, id: "signals", fallback: "Spot weak signals" },
  { n: 7, priority: 3, id: "paths", fallback: "Explore paths between concepts" },
] as const;

/** "About" page 6: the project, what a pilot would test, and the roadmap. */
export function AboutProjectView() {
  const { t } = useTranslation();
  const theme = useTheme();
  const site = siteDisplayName;
  const priorityColor = [theme.palette.success.main, "#2B7DE0", "#7551FF"];

  const uses = [
    { kind: "review" as const, title: t("about.project.use_review_title", "Prepare a systematic review"), text: t("about.project.use_review_text", "Find the trials of a published review, such as the Cochrane review on aquatic exercise (16 trials), and time the sorting.") },
    { kind: "signal" as const, title: t("about.project.use_signal_title", "Spot a weak signal"), text: t("about.project.use_signal_text", "Bring together small independent studies that point the same way, with the ones that disagree.") },
    { kind: "path" as const, title: t("about.project.use_path_title", "Explore a lead"), text: t("about.project.use_path_text", "Follow sourced links between concepts to phrase a hypothesis to test. A lead is never presented as evidence.") },
  ];

  const needs = [
    { title: t("about.project.need_science_title", "Scientific expertise"), text: t("about.project.need_science_text", "A pain specialist and a methodologist set the criteria and review the results.") },
    { title: t("about.project.need_engineering_title", "Engineering"), text: t("about.project.need_engineering_text", "Complete the corpus, link the publications of one trial, test how concepts are grouped.") },
    { title: t("about.project.need_means_title", "Means"), text: t("about.project.need_means_text", "Access to articles, time to review, hosting and AI budget.") },
  ];

  const conditions = [
    { letter: "A", title: t("about.project.test_a_title", "Text passages"), text: t("about.project.test_a_text", "The AI receives excerpts of the articles.") },
    { letter: "B", title: t("about.project.test_b_title", "Whole results"), text: t("about.project.test_b_text", "The AI receives the comparisons, with their roles and sources.") },
    { letter: "C", title: t("about.project.test_c_title", "Results and computation"), text: t("about.project.test_c_text", "The AI also receives the weighted direction and the disagreement.") },
  ];
  const measures = [
    t("about.project.measure_missed", "Trials missed"),
    t("about.project.measure_comparator", "Wrong comparators"),
    t("about.project.measure_unsourced", "Claims without a source"),
    t("about.project.measure_time", "Sorting time"),
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-project">
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,5fr) minmax(0,6fr)" }, gap: { xs: 3, md: 5 }, alignItems: "center" }}>
        <AboutTitle
          lead={t("about.project.lead", "An open-source prototype. Next step: a pilot with a research team, on one well-defined question.")}
        >
          {t("about.project.title", { defaultValue: "HyphaGraph is the engine, {{site}} its first application.", site })}
        </AboutTitle>
        <Paper sx={{ p: { xs: 1.5, md: 2.5 } }}>
          <EngineDrawing />
        </Paper>
      </Box>

      {site === "AlgiaGraph" && (
        // True of this instance only: another deployment has its own owner.
        <Box component="section" aria-labelledby="about-project-owner">
          <SectionTitle id="about-project-owner">
            {t("about.project.owner_title", { defaultValue: "Who is behind {{site}}?", site })}
          </SectionTitle>
          <Typography sx={{ fontSize: 17, maxWidth: "42em" }}>
            {t("about.project.owner_text", {
              defaultValue: "{{site}} is an individual project. It has no ties to any institution at this time.",
              site,
            })}
          </Typography>
        </Box>
      )}

      <Box component="section" aria-labelledby="about-project-uses">
        <SectionTitle id="about-project-uses">{t("about.project.uses_title", "Three uses for research")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3, mt: 2 }}>
          {uses.map((use) => (
            <Paper key={use.kind} sx={{ p: 3 }}>
              <UseDrawing kind={use.kind} />
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800, mt: 1.5, lineHeight: 1.2 }}>
                {use.title}
              </Typography>
              <Typography sx={{ mt: 1, color: "text.secondary" }}>{use.text}</Typography>
            </Paper>
          ))}
        </Box>
      </Box>

      <Box component="section" aria-labelledby="about-project-test" data-testid="about-project-test">
        <SectionTitle id="about-project-test">{t("about.project.test_title", "A first test, in practice")}</SectionTitle>
        <Typography sx={{ color: "text.secondary", fontSize: 17, mb: 3 }}>
          {t("about.project.test_lead", "The 16 trials of the Cochrane review by Bidonde et al. on aquatic exercise. The review is hidden; same question, same articles, same AI model, three conditions.")}
        </Typography>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3 }}>
          {conditions.map((c) => (
            <Paper component="li" key={c.letter} sx={{ p: 3, display: "flex", gap: 2, alignItems: "flex-start" }}>
              <Box aria-hidden sx={{ flex: "none", width: 48, height: 48, borderRadius: "50%", bgcolor: "text.primary", color: "background.paper", display: "grid", placeItems: "center", fontSize: 22, fontWeight: 800 }}>
                {c.letter}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" component="h3" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                  {c.title}
                </Typography>
                <Typography sx={{ mt: 0.75, color: "text.secondary" }}>{c.text}</Typography>
              </Box>
            </Paper>
          ))}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 2.5 }}>
          <Typography sx={{ fontWeight: 700, mr: 1 }}>{t("about.project.test_measures", "A pain specialist and a methodologist count:")}</Typography>
          {measures.map((m) => (
            <Chip key={m} label={m} sx={{ fontWeight: 700, bgcolor: alpha(theme.palette.success.main, 0.15) }} />
          ))}
        </Box>
        <Typography sx={{ mt: 3, fontSize: { xs: 21, md: 26 }, fontWeight: 800, letterSpacing: "-0.01em", maxWidth: "30em" }}>
          {t("about.project.test_question", "On which research question would a first trial save you time?")}
        </Typography>
      </Box>

      <Paper component="section" aria-labelledby="about-project-pilot" sx={{ p: { xs: 3, md: 4.5 }, bgcolor: "primary.main", color: "primary.contrastText" }}>
        <Typography id="about-project-pilot" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          {t("about.project.pilot_title", "What a first pilot needs")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(3, minmax(0,1fr))" }, gap: 3, mt: 3 }}>
          {needs.map((need) => (
            <Box key={need.title} sx={{ borderTop: 3, borderColor: "currentColor", pt: 1.5 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 19 }}>{need.title}</Typography>
              <Typography sx={{ mt: 0.75 }}>{need.text}</Typography>
            </Box>
          ))}
        </Box>
        <Typography sx={{ mt: 3.5, fontSize: { xs: 18, md: 21 }, fontWeight: 700 }}>
          {t("about.project.pilot_deliverable", "Deliverable: a verifiable list of candidate trials, the ones missed, and the sorting time saved.")}
        </Typography>
      </Paper>

      <Box component="section" aria-labelledby="about-project-roadmap">
        <SectionTitle id="about-project-roadmap">{t("about.project.roadmap_title", "Seven workstreams, in order")}</SectionTitle>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
          {[1, 2, 3].map((p) => (
            <Chip
              key={p}
              label={t(`about.project.priority_${p}`, ["First pilot", "Then", "Once groupings are checked"][p - 1])}
              sx={{ bgcolor: priorityColor[p - 1], color: "#fff", fontWeight: 700 }}
            />
          ))}
        </Box>
        <Box
          component="ol"
          sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(7, minmax(0,1fr))" }, gap: 1.5 }}
        >
          {ROADMAP.map((item) => (
            <Paper component="li" key={item.id} sx={{ p: 2, borderTop: 6, borderColor: priorityColor[item.priority - 1], borderTopLeftRadius: 8, borderTopRightRadius: 8 }}>
              <Typography sx={{ fontSize: 30, fontWeight: 800, lineHeight: 1, color: priorityColor[item.priority - 1] }}>{item.n}</Typography>
              <Typography sx={{ fontWeight: 700, mt: 1, lineHeight: 1.25 }}>{t(`about.project.step_${item.id}`, item.fallback)}</Typography>
            </Paper>
          ))}
        </Box>
      </Box>

      <Paper sx={{ p: { xs: 3, md: 4 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between", border: 2, borderColor: "primary.main" }}>
        <Box sx={{ minWidth: 0, maxWidth: "40em" }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
            {t("about.project.further_title", "Going further")}
          </Typography>
          <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
            {t("about.project.further_text", "How this approach compares with RAG and knowledge graphs, and how the hypergraph computes, rule by rule.")}
          </Typography>
        </Box>
        <Button component={RouterLink} to="/about/methods" variant="contained" endIcon={<ArrowForwardRoundedIcon />}>
          {t("about.project.further_button", "Read the advanced chapter")}
        </Button>
      </Paper>

      <Paper sx={{ p: { xs: 3, md: 4 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
        <Box sx={{ minWidth: 0, maxWidth: "40em" }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
            {t("about.project.open_title", "Open source")}
          </Typography>
          <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
            {t("about.project.open_text", "The engine's code, its rules and their tests are public.")}
          </Typography>
        </Box>
        <Button href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" variant="contained" startIcon={<GitHubIcon />}>
          {t("about.project.open_button", "See the code")}
        </Button>
      </Paper>

      <Paper sx={{ p: { xs: 3, md: 4 }, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
        <Box sx={{ minWidth: 0, maxWidth: "40em" }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
            {t("about.project.contact_title", "Working together")}
          </Typography>
          <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
            {t("about.project.contact_text", "A question, a collaboration or a study to suggest: your message reaches the project directly.")}
          </Typography>
        </Box>
        <Button component={RouterLink} to="/contact" variant="contained">
          {t("contact.title", "Write to us")}
        </Button>
      </Paper>
    </Stack>
  );
}
