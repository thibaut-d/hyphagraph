import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Divider,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";

import { getDomainReadingForEntity } from "../../api/inferences";
import type { ClaimParticipant, CompositeClaim, DomainClaim, DomainReadingRead } from "../../types/inference";
import { formatClaimComparators, formatQualifier, participantName, reviewOverlapSummary } from "../../utils/claimPresentation";

/** Grid order (backend/data/outcome_domains.json): OMERACT core domains first. */
const DOMAIN_ORDER = [
  "pain", "tenderness", "fatigue", "sleep", "physical_function", "emotional_function",
  "cognition", "global_impression", "stiffness", "adverse_events", "disposition",
];
const ROWS_SHOWN = 5;

type Verdict = "beneficial" | "unfavourable" | "uncertain" | "inconclusive" | "none"
  | "harm_more" | "harm_excess_unconfirmed" | "harm_inconclusive";
const HARMS = "adverse_events";

/** Same thresholds as the claim score bar (InferenceBlock): ±0.3. Neutral votes can reflect
 * insufficient evidence. A zero score can also result from opposing votes. */
export function verdictOf(score: number | null, allNeutral: boolean): Verdict {
  if (score === null) return "none";
  if (score >= 0.3) return "beneficial";
  if (score <= -0.3) return "unfavourable";
  if (score === 0 && allNeutral) return "inconclusive";
  return "uncertain";
}

/** Adverse events are read as harms (backend domains.py): a positive score means more harm;
 * a negative score does not establish safety. */
export function harmVerdictOf(score: number | null, allNeutral: boolean): Verdict {
  const verdict = verdictOf(score, allNeutral);
  if (verdict === "beneficial") return "harm_more";
  if (verdict === "unfavourable") return "harm_excess_unconfirmed";
  if (verdict === "inconclusive") return "harm_inconclusive";
  return verdict;
}

const VERDICT_COLOR: Record<Verdict, "success" | "error" | "warning" | "default"> = {
  harm_more: "error",
  harm_excess_unconfirmed: "default",
  harm_inconclusive: "warning",
  beneficial: "success",
  unfavourable: "error",
  uncertain: "warning",
  inconclusive: "default",
  none: "default",
};

/** Who the row is about, seen from the page: the treatment on a condition page, the
 * condition on a treatment page (when the page entity is the agent). */
export function counterparts(participants: ClaimParticipant[], entityId: string): ClaimParticipant[] {
  const others = participants.filter((p) => p.entity_id !== entityId);
  const treatments = others.filter((p) => p.role_type !== "condition");
  return treatments.length ? treatments : others;
}

function others(participants: ClaimParticipant[], entityId: string, language: string): string {
  return counterparts(participants, entityId).map((p) => participantName(p, language)).join(", ");
}

type Translate = ReturnType<typeof useTranslation>["t"];

/** "3 studies", or with an evidence synthesis "meta-analysis (2017) · 5 earlier reviews
 * agreeing, 1 disagreeing" (only the most recent synthesis votes, see backend domains.py). */
export function evidenceSummary(claim: DomainClaim, t: Translate): string {
  return reviewOverlapSummary(claim, t as never)
    ?? t("domain.studies", { count: claim.counted_studies || claim.source_count });
}

/** Mixed studies, not counting the reviews' vote (already announced as "reviews diverge"). */
function mixedStudies(claim: DomainClaim): number {
  return claim.mixed_studies - (claim.contested ? 1 : 0);
}

function DomainRow({ claim, entityId }: { claim: DomainClaim; entityId: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const allNeutral = claim.neutral_studies === (claim.counted_studies || claim.source_count);
  const verdict = claim.domain_key === HARMS ? harmVerdictOf(claim.score, allNeutral) : verdictOf(claim.score, allNeutral);
  const subgroup = (claim.qualifiers ?? [])
    .map((q) => formatQualifier(q, t as never))
    .join(", ");
  const subject = others(claim.participants, entityId, i18n.language) || t("domain.condition_not_stated");
  const subjectEntity = counterparts(claim.participants, entityId)[0];
  const comparator = formatClaimComparators(claim, t, i18n.language);

  return (
    <Box data-testid="domain-row">
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {subjectEntity?.entity_slug ? (
            <Link component={RouterLink} to={`/entities/${subjectEntity.entity_slug}`} underline="hover">
              {subject}
            </Link>
          ) : subject}
        </Typography>
        {comparator && (
          <Typography variant="body2" color="text.secondary">{comparator}</Typography>
        )}
        {subgroup && (
          <Typography variant="body2" color="text.secondary">({subgroup})</Typography>
        )}
        <Chip size="small" color={VERDICT_COLOR[verdict]} label={t(`domain.verdict.${verdict}`)} />
        <Typography variant="caption" color="text.secondary">
          {evidenceSummary(claim, t)}
          {mixedStudies(claim) > 0 && ` · ${t("domain.mixed_studies", { count: mixedStudies(claim) })}`}
        </Typography>
        <Button size="small" onClick={() => setOpen((v) => !v)} sx={{ minWidth: 0, px: 0.5 }}>
          {open ? t("domain.hide_detail") : t("domain.show_detail")}
        </Button>
      </Stack>
      <Collapse in={open} unmountOnExit>
        <Stack spacing={0.5} sx={{ pl: 2, pt: 0.5 }}>
          {claim.breakdown.map((part) => (
            <Typography key={part.entity_id} variant="caption" color="text.secondary">
              {participantName({ role_type: "", ...part }, i18n.language)}
              {" — "}
              {t(`domain.part.${part.component}`, { defaultValue: part.component })}
              {" · "}
              {t("domain.part_counts", {
                studies: part.source_count,
                supporting: part.supporting_count,
                neutral: part.neutral_count,
                contradicting: part.contradicting_count,
              })}
            </Typography>
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
}

function DomainGroup({ label, claims, entityId }: { label: string; claims: DomainClaim[]; entityId: string }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const shown = all ? claims : claims.slice(0, ROWS_SHOWN);
  return (
    <Box data-testid="domain-group">
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>{label}</Typography>
      <Stack spacing={1}>
        {shown.map((claim) => <DomainRow key={claim.claim_id} claim={claim} entityId={entityId} />)}
      </Stack>
      {!all && claims.length > ROWS_SHOWN && (
        <Button size="small" onClick={() => setAll(true)}>
          {t("domain.show_more", { count: claims.length - ROWS_SHOWN })}
        </Button>
      )}
    </Box>
  );
}

function CompositeGroup({ composites, entityId }: { composites: CompositeClaim[]; entityId: string }) {
  const { t, i18n } = useTranslation();
  const [all, setAll] = useState(false);
  const shown = all ? composites : composites.slice(0, ROWS_SHOWN);
  return (
    <Box data-testid="domain-composites">
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{t("domain.composites_title")}</Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        {t("domain.composites_description")}
      </Typography>
      <Stack spacing={1}>
        {shown.map(({ claim, covers }) => {
          const subject = others(claim.participants.filter((p) => p.role_type !== "target"), entityId, i18n.language)
            || t("domain.condition_not_stated");
          const outcome = claim.participants.filter((p) => p.role_type === "target")
            .map((p) => participantName(p, i18n.language)).join(", ");
          const verdict = verdictOf(claim.score, claim.finding_count > 0 && claim.neutral_count === claim.finding_count);
          return (
            <Stack key={claim.claim_id} direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{subject}</Typography>
              <Typography variant="body2">→ {outcome}</Typography>
              <Chip size="small" color={VERDICT_COLOR[verdict]} label={t(`domain.verdict.${verdict}`)} />
              <Typography variant="caption" color="text.secondary">
                {t("domain.studies", { count: claim.source_count })}
                {" · "}
                {t("domain.covers", { domains: covers.map((k) => t(`domain.name.${k}`, { defaultValue: k })).join(", ") })}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
      {!all && composites.length > ROWS_SHOWN && (
        <Button size="small" onClick={() => setAll(true)}>
          {t("domain.show_more", { count: composites.length - ROWS_SHOWN })}
        </Button>
      )}
    </Box>
  );
}

/** Treatment findings grouped by outcome domain (TODO-outcome-domains.md, DOM-4). */
export function OutcomeDomainSection({ entityId }: { entityId: string }) {
  const { t, i18n } = useTranslation();
  const [reading, setReading] = useState<DomainReadingRead | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setReading(null);
    getDomainReadingForEntity(entityId, controller.signal)
      .then(setReading)
      .catch(() => undefined); // optional reading: the page works without it
    return () => controller.abort();
  }, [entityId]);

  const groups = useMemo(() => {
    const byKey = new Map<string, DomainClaim[]>();
    for (const claim of reading?.domains ?? []) {
      // A finding with no treatment (only the condition and the outcome) has nothing to compare.
      if (!claim.participants.some((p) => p.entity_id !== entityId && p.role_type !== "condition")) continue;
      byKey.set(claim.domain_key, [...(byKey.get(claim.domain_key) ?? []), claim]);
    }
    const rank = (key: string) => (DOMAIN_ORDER.indexOf(key) + 1 || DOMAIN_ORDER.length + 1);
    return [...byKey.entries()]
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([key, claims]) => ({
        key,
        claims: [...claims].sort((a, b) => b.source_count - a.source_count || b.coverage - a.coverage),
      }));
  }, [reading, entityId]);

  if (!reading || (!groups.length && !reading.composites.length)) return null;
  const base = i18n.language.split("-")[0];

  return (
    <Card variant="outlined" data-testid="outcome-domains">
      <CardContent>
        <Typography variant="h6">{t("domain.title")}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t("domain.description")}
        </Typography>
        <Stack spacing={2} divider={<Divider flexItem />}>
          {groups.map(({ key, claims }) => (
            <DomainGroup
              key={key}
              label={claims[0].domain_labels[base] || claims[0].domain_labels.en || key}
              claims={claims}
              entityId={entityId}
            />
          ))}
          {reading.composites.length > 0 && <CompositeGroup composites={reading.composites} entityId={entityId} />}
        </Stack>
      </CardContent>
    </Card>
  );
}
