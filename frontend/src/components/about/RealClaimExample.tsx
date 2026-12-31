import { useEffect, useState } from "react";
import { Box, Button, Chip, Paper, Typography, alpha, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";

import { getEntity } from "../../api/entities";
import { getExplanation, type ExplanationRead } from "../../api/explanations";
import { isWithinOneGroup } from "../../utils/claimPresentation";

/** The live example: Ba-Duan-Jin and pain in fibromyalgia (claim shown in the funder deck). */
export const EXAMPLE_ENTITY = "fibromyalgia";
export const EXAMPLE_CLAIM = "2dd1e07912acf6f3";

function nameOf(names: Record<string, string> | undefined, lang: string, fallback: string) {
  return names?.[lang] ?? names?.en ?? fallback;
}

/**
 * A real computed claim, read live: its three figures and the weight of each source.
 * Renders nothing when the claim is missing (another base, a re-extraction).
 */
export function RealClaimExample() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const lang = i18n?.language?.slice(0, 2) || "en";
  const fr = lang === "fr";
  const [data, setData] = useState<ExplanationRead | null>(null);

  useEffect(() => {
    let alive = true;
    getEntity(EXAMPLE_ENTITY)
      .then((entity) => getExplanation(entity.id, EXAMPLE_CLAIM))
      .then((explanation) => {
        if (alive && explanation?.claim) setData(explanation);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;

  const claim = data.claim;
  const role = (type: string) => claim.participants.find((p) => p.role_type === type);
  const agent = role("agent");
  const target = role("target");
  const condition = role("condition");
  const pct = (v: number) => `${Math.round(v * 100)}${fr ? "\u202f%" : "%"}`;
  const signed = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${v.toFixed(2).replace(".", fr ? "," : ".")}`);
  const share = (v: number) => `${v.toFixed(1).replace(".", fr ? "," : ".")}${fr ? "\u202f%" : "%"}`;

  const figures = [
    { label: t("about.scores.example_score", "score"), value: signed(claim.score) },
    { label: t("about.scores.example_confidence", "confidence"), value: pct(claim.confidence) },
    { label: t("about.scores.example_disagreement", "disagreement"), value: pct(claim.disagreement) },
  ];

  return (
    <Box component="section" aria-labelledby="about-scores-example" data-testid="about-scores-example">
      <Typography id="about-scores-example" variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", mb: 1 }}>
        {t("about.scores.example_title", "A real example")}
      </Typography>
      <Typography sx={{ color: "text.secondary", fontSize: 17, mb: 3 }}>
        {t("about.scores.example_lead", "Read live from the base. The figures change when articles are added.")}
      </Typography>
      <Paper sx={{ p: { xs: 2.5, md: 3.5 } }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
          <Typography sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 800, mr: 1 }}>
            {nameOf(agent?.display_names, lang, agent?.entity_slug ?? "")} → {nameOf(target?.display_names, lang, target?.entity_slug ?? "")}
          </Typography>
          {condition && <Chip label={nameOf(condition.display_names, lang, condition.entity_slug ?? "")} variant="outlined" />}
          <Chip
            label={isWithinOneGroup(claim) ? t("claim.comparator_one_group", "result within one group") : t(`about.scores.comparator_${claim.comparator_category}`, {
              defaultValue: { placebo: "against placebo", active: "against another treatment", unspecified: "comparator not stated" }[claim.comparator_category],
            })}
            sx={{ bgcolor: claim.comparator_category === "unspecified" ? alpha(theme.palette.warning.main, 0.2) : undefined, fontWeight: 700 }}
          />
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 2, mt: 3, maxWidth: 520 }}>
          {figures.map((f) => (
            <Box key={f.label}>
              <Typography sx={{ fontSize: { xs: 30, md: 40 }, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{f.value}</Typography>
              <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{f.label}</Typography>
            </Box>
          ))}
        </Box>

        <Typography sx={{ fontWeight: 700, mt: 3, mb: 1 }}>
          {t("about.scores.example_weights", { defaultValue: "Weight of each source ({{count}})", count: data.source_chain.length })}
        </Typography>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.25 }}>
          {data.source_chain.map((s) => (
            <Box component="li" key={s.relation_id} sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 4.5em", gap: 1.5, alignItems: "center" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={s.source_title}>
                  {s.source_title}
                  {s.source_year ? ` (${s.source_year})` : ""}
                </Typography>
                {s.within_group && (
                  <Typography sx={{ fontSize: 13, color: "warning.dark", fontWeight: 600 }}>
                    {t("about.scores.example_within_tag", "change within one group · half weight")}
                  </Typography>
                )}
                <Box sx={{ height: 10, borderRadius: 5, bgcolor: "action.hover", mt: 0.5 }}>
                  <Box sx={{ height: "100%", width: `${s.contribution_percentage}%`, borderRadius: 5, bgcolor: "success.main" }} />
                </Box>
              </Box>
              <Typography sx={{ fontSize: 14, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{share(s.contribution_percentage)}</Typography>
            </Box>
          ))}
        </Box>

        <Box sx={{ mt: 3, p: 2, borderRadius: 2, bgcolor: alpha(theme.palette.warning.main, 0.12) }}>
          <Typography sx={{ fontWeight: 700 }}>
            {t("about.scores.example_lesson", "+1 means every counted result points the same way. It does not say by how much pain goes down.")}
          </Typography>
          {data.source_chain.some((s) => s.within_group) && (
            <Typography sx={{ mt: 0.75 }}>
              {t("about.scores.example_within", "Marked results describe a change inside the treated group, not a difference with the control: they count for half.")}
            </Typography>
          )}
          {claim.comparator_category === "unspecified" && !isWithinOneGroup(claim) && (
            <Typography sx={{ mt: 0.75 }}>
              {t("about.scores.example_comparator", "The comparator is not stated: open the articles before reading it as better than another treatment.")}
            </Typography>
          )}
        </Box>
        <Button component={RouterLink} to={`/entities/${EXAMPLE_ENTITY}/claims/${EXAMPLE_CLAIM}`} variant="outlined" sx={{ mt: 2.5 }}>
          {t("about.scores.example_open", "Open the detail of the computation")}
        </Button>
      </Paper>
    </Box>
  );
}
