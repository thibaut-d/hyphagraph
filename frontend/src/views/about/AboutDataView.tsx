import { useEffect, useState } from "react";
import { Box, Chip, Paper, Skeleton, Stack, Typography, alpha, useTheme } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useTranslation } from "react-i18next";

import { listEntities } from "../../api/entities";
import { listRelations } from "../../api/relations";
import { listSources } from "../../api/sources";
import { siteDisplayName } from "../../config/site";
import { AboutTitle, SectionTitle } from "../../components/about/AboutBlocks";

type Count = number | null | "error";

function useLiveCounts() {
  const [counts, setCounts] = useState<{ sources: Count; relations: Count; entities: Count }>({
    sources: null,
    relations: null,
    entities: null,
  });
  useEffect(() => {
    let alive = true;
    const set = (key: "sources" | "relations" | "entities") => (value: Count) => {
      if (alive) setCounts((c) => ({ ...c, [key]: value }));
    };
    listSources({ limit: 1, offset: 0 }).then((r) => set("sources")(r.total)).catch(() => set("sources")("error"));
    listRelations(1, 0).then((r) => set("relations")(r.total)).catch(() => set("relations")("error"));
    listEntities({ limit: 1, offset: 0 }).then((r) => set("entities")(r.total)).catch(() => set("entities")("error"));
    return () => {
      alive = false;
    };
  }, []);
  return counts;
}

/** An abstract (short) or a full text (long), drawn as a page. */
function PageDrawing({ lines }: { lines: number }) {
  const theme = useTheme();
  const ink = theme.palette.text.primary;
  const h = 26 + lines * 11;
  return (
    <svg viewBox={`0 0 90 ${Math.max(h, 70)}`} width={90} style={{ display: "block", flex: "none" }} aria-hidden="true">
      <rect x={4} y={4} width={82} height={h - 8} rx={4} fill={theme.palette.background.default} stroke={ink} strokeWidth={2.5} />
      <path d="M16 18h40" stroke={ink} strokeWidth={4} />
      {Array.from({ length: lines }, (_, i) => (
        <path key={i} d={`M16 ${32 + i * 11}h${i % 4 === 3 ? 38 : 58}`} stroke={theme.palette.text.secondary} strokeWidth={3} />
      ))}
    </svg>
  );
}

/** "About" page 5: where the data come from, what is read, and the known limits. */
export function AboutDataView() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const counts = useLiveCounts();
  const format = (n: number) => new Intl.NumberFormat(i18n?.language === "fr" ? "fr-FR" : "en-GB").format(n);

  const counters = [
    { key: "sources" as const, label: t("about.data.count_sources", "sources") },
    { key: "relations" as const, label: t("about.data.count_relations", "extracted relations") },
    { key: "entities" as const, label: t("about.data.count_entities", "entities") },
  ];

  const limits = [
    { title: t("about.data.limit_coverage_title", "Coverage"), text: t("about.data.limit_coverage_text", "The base does not hold all the literature. Its coverage remains to be measured.") },
    { title: t("about.data.limit_extraction_title", "Extraction errors"), text: t("about.data.limit_extraction_text", "The AI can misread a comparator, a population or a direction.") },
    { title: t("about.data.limit_merge_title", "Wrong merges"), text: t("about.data.limit_merge_text", "Two close but distinct terms can be merged by mistake.") },
    { title: t("about.data.limit_instrument_title", "Questionnaires that measure several things"), text: t("about.data.limit_instrument_text", "A score like the FIQ mixes pain, function and fatigue. It is read apart, never counted as a pain measure.") },
    { title: t("about.data.limit_rare_title", "Rare results"), text: t("about.data.limit_rare_text", "The AI synthesis text receives the main claims only and can leave out a rare result.") },
  ];

  return (
    <Stack spacing={{ xs: 5, md: 7 }} data-testid="about-data">
      <AboutTitle
        lead={t("about.data.lead", {
          defaultValue: "{{site}} only holds what has been imported. What is not in the base cannot appear.",
          site: siteDisplayName,
        })}
      >
        {t("about.data.title", "Published articles, read by an AI, with known limits.")}
      </AboutTitle>

      {/* Live counters */}
      <Paper component="section" aria-labelledby="about-data-now" sx={{ p: { xs: 3, md: 4.5 }, bgcolor: "primary.main", color: "primary.contrastText" }}>
        <Typography id="about-data-now" variant="h5" component="h2" sx={{ fontWeight: 800 }}>
          {t("about.data.now_title", "In the base right now")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(9em, 1fr))", gap: 3, mt: 2.5 }}>
          {counters.map(({ key, label }) => {
            const value = counts[key];
            return (
              <Box key={key} data-testid={`about-count-${key}`}>
                <Typography sx={{ fontSize: { xs: 42, md: 56 }, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
                  {value === null ? (
                    <Skeleton variant="text" width="3.5em" sx={{ bgcolor: "rgba(255,255,255,0.25)" }} />
                  ) : value === "error" ? (
                    "–"
                  ) : (
                    format(value)
                  )}
                </Typography>
                <Typography sx={{ mt: 1 }}>{label}</Typography>
              </Box>
            );
          })}
        </Box>
        <Typography sx={{ mt: 2.5, fontSize: 14, opacity: 0.9 }}>
          {t("about.data.now_note", "One article can give several relations: one per result.")}
        </Typography>
      </Paper>

      {/* What is read */}
      <Box component="section" aria-labelledby="about-data-read">
        <SectionTitle id="about-data-read">{t("about.data.read_title", "What the AI reads")}</SectionTitle>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 3, mt: 2 }}>
          <Paper sx={{ p: 3, display: "flex", gap: 2.5, alignItems: "center" }}>
            <PageDrawing lines={3} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
                {t("about.data.abstract_title", "Most often, the abstract")}
              </Typography>
              <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
                {t("about.data.abstract_text", "Articles imported from PubMed come with their abstract: the key results, without every detail.")}
              </Typography>
            </Box>
          </Paper>
          <Paper sx={{ p: 3, display: "flex", gap: 2.5, alignItems: "center" }}>
            <PageDrawing lines={9} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
                {t("about.data.fulltext_title", "The full text when it is open")}
              </Typography>
              <Typography sx={{ mt: 0.75, color: "text.secondary" }}>
                {t("about.data.fulltext_text", "When the article is freely available on PubMed Central, the full text replaces the abstract.")}
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* Synonyms */}
      <Box component="section" aria-labelledby="about-data-words">
        <SectionTitle id="about-data-words">{t("about.data.words_title", "Different words, one concept")}</SectionTitle>
        <Paper sx={{ p: { xs: 2.5, md: 3.5 }, mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" }, gap: 3, alignItems: "center" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }} aria-hidden>
            <Stack spacing={1}>
              <Chip label="Baduanjin" variant="outlined" />
              <Chip label="Ba-Duan-Jin" variant="outlined" />
              <Chip label="Eight Brocades" variant="outlined" />
            </Stack>
            <ArrowForwardRoundedIcon sx={{ fontSize: 36, color: "text.secondary" }} />
            <Chip label="Baduanjin" color="primary" sx={{ fontSize: 18, height: 44, px: 1, fontWeight: 700 }} />
          </Box>
          <Typography sx={{ fontSize: 17 }}>
            {t("about.data.words_text", "Synonyms are grouped into one entity, so their results add up. Each merge is recorded and can be undone.")}
          </Typography>
        </Paper>
        <Paper sx={{ p: { xs: 2.5, md: 3.5 }, mt: 2, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" }, gap: 3, alignItems: "center" }} data-testid="about-data-not-merged">
          <Stack spacing={2} aria-hidden>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
              <Chip label="Baduanjin" variant="outlined" sx={{ fontSize: 16 }} />
              <Typography sx={{ fontSize: 30, fontWeight: 800, color: "error.main", lineHeight: 1 }}>≠</Typography>
              <Chip label="Qigong" variant="outlined" sx={{ fontSize: 16 }} />
              <Typography sx={{ color: "error.main", fontWeight: 700 }}>{t("about.data.not_synonym", "not a synonym")}</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
              <Chip label="Baduanjin" variant="outlined" sx={{ fontSize: 16 }} />
              <Typography sx={{ color: "success.main", fontWeight: 700 }}>{t("about.data.is_a", "is a kind of")} →</Typography>
              <Chip label="Qigong" variant="outlined" sx={{ fontSize: 16 }} />
            </Box>
          </Stack>
          <Typography sx={{ fontSize: 17 }}>
            {t("about.data.not_merged_text", "A practice and its family are not synonyms: merging them would be an error. They must stay two entities; the model can link them by “is a kind of”, so that a qigong reading includes Baduanjin without mixing them up.")}
          </Typography>
        </Paper>
      </Box>

      {/* Known limits */}
      <Paper component="section" aria-labelledby="about-data-limits" sx={{ p: { xs: 3, md: 4 }, bgcolor: alpha(theme.palette.error.main, 0.1), boxShadow: "none" }}>
        <Typography id="about-data-limits" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: "error.main" }}>
          {t("about.data.limits_title", "Known limits")}
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 2.5, mt: 2 }}>
          {limits.map((limit) => (
            <Box key={limit.title}>
              <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{limit.title}</Typography>
              <Typography sx={{ mt: 0.5 }}>{limit.text}</Typography>
            </Box>
          ))}
        </Box>
        <Typography sx={{ mt: 3, fontWeight: 700 }}>
          {t("about.data.report", "Spotted an error? Use “Report a problem” at the bottom of the menu.")}
        </Typography>
      </Paper>
    </Stack>
  );
}
