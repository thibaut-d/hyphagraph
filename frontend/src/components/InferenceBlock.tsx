import { useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { useTranslation } from "react-i18next";

import type { ClaimInference, InferenceRead } from "../types/inference";
import type { RelationRead } from "../types/relation";
import {
  formatDirectionLabel,
  formatRelationKind,
  formatRelationStatement,
  formatRelationContext,
  normalizeRelationDirection,
} from "../utils/relationPresentation";
import {
  claimPath,
  formatBreakdownPart,
  formatClaimComparators,
  formatClaimStatement,
  reviewOverlapSummary,
} from "../utils/claimPresentation";

function getScoreInterpretation(score: number | null): {
  key: "supports" | "contradicts" | "mixed" | "none";
  color: "success" | "error" | "warning" | "default";
} {
  if (score === null) {
    return { key: "none", color: "default" };
  }
  if (score >= 0.3) {
    return { key: "supports", color: "success" };
  }
  if (score <= -0.3) {
    return { key: "contradicts", color: "error" };
  }
  return { key: "mixed", color: "warning" };
}

function ScoreBar({ score }: { score: number | null }) {
  const { t } = useTranslation();

  if (score === null) {
    return (
      <Typography variant="body2" color="text.secondary">
        {t("inference.no_score", "No computed score yet")}
      </Typography>
    );
  }

  const percentage = ((score + 1) / 2) * 100;
  const { color } = getScoreInterpretation(score);
  const progressColor = color === "default" ? "primary" : color;

  return (
    <Box sx={{ width: "100%" }}>
      <Stack direction="row" spacing={2} alignItems="center">
        <Box sx={{ flex: 1 }}>
          <LinearProgress
            variant="determinate"
            value={percentage}
            color={progressColor}
            sx={{ height: 8, borderRadius: 1 }}
          />
        </Box>
        <Typography
          variant="h6"
          sx={{
            minWidth: 60,
            textAlign: "right",
            color: `${color}.main`,
            fontWeight: "bold",
          }}
        >
          {score.toFixed(2)}
        </Typography>
      </Stack>
      <Stack direction="row" justifyContent="space-between" mt={1}>
        <Typography variant="caption" color="text.secondary">
          {t("inference.score_negative", "More contradicting evidence")}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t("inference.score_neutral", "Mixed or limited signal")}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t("inference.score_positive", "More supporting evidence")}
        </Typography>
      </Stack>
    </Box>
  );
}

function RelationDisplay({ relation, kind }: { relation: RelationRead; kind: string }) {
  const { t, i18n } = useTranslation();
  const direction = normalizeRelationDirection(relation.direction);
  const contextParts = formatRelationContext(relation, t, i18n.language);

  return (
    <Box sx={{ p: 1.5, bgcolor: "background.default", borderRadius: 1 }}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={0.75}>
        <Chip
          label={formatDirectionLabel(relation.direction, t)}
          size="small"
          color={
            direction === "supports"
              ? "success"
              : direction === "contradicts"
                ? "error"
                : "default"
          }
        />
        <Chip
          label={t("inference.evidence_confidence", {
            defaultValue: "Evidence confidence: {{value}}%",
            value: relation.confidence != null ? Math.round(relation.confidence * 100) : "N/A",
          })}
          size="small"
          variant="outlined"
        />
      </Stack>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {formatRelationStatement(relation, t, i18n.language, kind)}
      </Typography>
      {contextParts.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
          {contextParts.join(" • ")}
        </Typography>
      )}
      <Link
        component={RouterLink}
        to={`/sources/${relation.source_id}`}
        variant="caption"
        sx={{ display: "inline-block", mt: 0.75 }}
      >
        {t("inference.open_source", "Open source evidence")}
      </Link>
    </Box>
  );
}

function InferenceLegend() {
  const { t } = useTranslation();

  return (
    <Alert severity="info" sx={{ mb: 2 }}>
      <Typography variant="body2">
        {t(
          "claim.legend_text",
          "A score of +1 means the findings support the claim and −1 means they contradict it. At 0, findings may be neutral or cancel each other out. The score does not measure effect size. Confidence reflects the weight of evidence. Disagreement indicates opposing findings."
        )}
      </Typography>
    </Alert>
  );
}

/** Roll-up claims: each part with its own counts, so a subtype's contradictions stay visible. */
function ClaimBreakdown({ claim }: { claim: ClaimInference }) {
  const { t, i18n } = useTranslation();
  if (!claim.breakdown?.length) return null;
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2" gutterBottom>
        {t("claim.breakdown_title", "Adds up")}
      </Typography>
      <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>
        {claim.breakdown.map((part) => (
          <Typography component="li" variant="body2" key={`${part.component}-${part.entity_id}-${part.qualifiers.map((q) => q.value).join(",")}`}>
            {part.component === "subtype" && part.entity_slug ? (
              <Link component={RouterLink} to={`/entities/${part.entity_slug}`}>
                {formatBreakdownPart(part, t, i18n?.language)}
              </Link>
            ) : (
              formatBreakdownPart(part, t, i18n?.language)
            )}
            {" — "}
            <Box component="span" sx={{ color: part.contradicting_count > 0 ? "warning.main" : "text.secondary" }}>
              {t("claim.findings_chip", {
                defaultValue: "{{supporting}} supporting · {{neutral}} neutral · {{contradicting}} contradicting",
                supporting: part.supporting_count,
                neutral: part.neutral_count,
                contradicting: part.contradicting_count,
              })}
            </Box>
          </Typography>
        ))}
      </Stack>
    </Box>
  );
}

function ClaimCard({ claim, entityRef }: { claim: ClaimInference; entityRef: string }) {
  const { t, i18n } = useTranslation();
  const { score, confidence, disagreement } = claim;
  const interpretation = getScoreInterpretation(score);
  const comparators = formatClaimComparators(claim, t, i18n?.language);

  const interpretationText = {
    supports: t("claim.reading_supports", "The findings support this claim."),
    contradicts: t("claim.reading_contradicts", "The findings contradict this claim."),
    mixed: claim.finding_count > 0 && claim.neutral_count === claim.finding_count
      ? t("claim.reading_neutral", "Neutral evidence does not establish that there is no effect.")
      : claim.supporting_count > 0 && claim.contradicting_count > 0
        ? t("claim.reading_opposed", "Some findings support this claim and others contradict it.")
        : t("claim.reading_mixed", "The findings do not point clearly in one direction."),
    none: t("claim.reading_none", "No finding yet: only context statements mention this claim."),
  }[interpretation.key];

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", sm: "flex-start" }}
          spacing={2}
          mb={2}
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {t("claim.under_review", "Claim under review")}
            </Typography>
            <Typography variant="h6">{formatClaimStatement(claim, t, i18n?.language)}</Typography>
            {comparators && (
              <Typography variant="body2" color="text.secondary">
                {comparators}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {interpretationText}
            </Typography>
          </Box>
          <Button
            component={RouterLink}
            to={claimPath(entityRef, claim.claim_id)}
            size="small"
            startIcon={<HelpOutlineIcon />}
            variant="outlined"
          >
            {t("inference.explain", "View detail")}
          </Button>
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Chip
            label={t("claim.findings_chip", {
              defaultValue: "{{supporting}} supporting · {{neutral}} neutral · {{contradicting}} contradicting",
              supporting: claim.supporting_count,
              neutral: claim.neutral_count,
              contradicting: claim.contradicting_count,
            })}
            size="small"
            variant="outlined"
          />
          <Chip
            label={t("claim.sources_chip", {
              defaultValue: "{{count}} source(s)",
              count: claim.source_count,
            })}
            size="small"
            variant="outlined"
          />
          {reviewOverlapSummary(claim, t) && (
            <Chip
              label={reviewOverlapSummary(claim, t)}
              title={t(claim.contested ? "domain.contested_hint" : "claim.overlap_hint")}
              size="small"
              color={claim.contested ? "warning" : "default"}
              variant="outlined"
              data-testid="claim-overlap-chip"
            />
          )}
          {claim.context_count > 0 && (
            <Chip
              label={t("claim.context_chip", {
                defaultValue: "{{count}} context statement(s), not counted",
                count: claim.context_count,
              })}
              size="small"
              variant="outlined"
            />
          )}
          <Chip
            label={t("inference.confidence_chip", {
              defaultValue: "{{value}}% confidence",
              value: Math.round(confidence * 100),
            })}
            size="small"
            color={confidence > 0.7 ? "success" : confidence > 0.4 ? "warning" : "default"}
            variant="outlined"
          />
          <Chip
            label={t("inference.disagreement_chip", {
              defaultValue: "{{value}}% disagreement",
              value: Math.round(disagreement * 100),
            })}
            size="small"
            color={disagreement > 0.3 ? "warning" : "default"}
            variant="outlined"
          />
        </Stack>

        {score !== null && (
          <Box sx={{ mt: 2 }}>
            <ScoreBar score={score} />
          </Box>
        )}
        <ClaimBreakdown claim={claim} />
      </CardContent>
    </Card>
  );
}

/** Same thresholds as the claim reading above and the inference index. */
const CONTRADICTION_SCORE = -0.3;
const HIGH_DISAGREEMENT = 0.3;
const CLAIM_PAGE = 25;
const RELATION_PAGE = 10;

/**
 * Show the first items of a long list and reveal the rest on demand.
 * Rendering every claim of a well-documented entity at once (970 for
 * fibromyalgia) froze the page for ~10 s on a desktop and much longer on
 * phones (TODO-redesign.md RDS-E3).
 */
function useProgressiveList<T>(items: T[], step: number) {
  const [visible, setVisible] = useState(step);
  return {
    shown: items.slice(0, visible),
    remaining: Math.max(items.length - visible, 0),
    showMore: () => setVisible((current) => current + step),
  };
}

function ShowMoreButton({ remaining, step, onClick }: { remaining: number; step: number; onClick: () => void }) {
  const { t } = useTranslation();
  if (remaining <= 0) return null;
  return (
    <Button variant="outlined" onClick={onClick} sx={{ alignSelf: "flex-start" }}>
      {t("inference.show_more", "Show {{count}} more ({{remaining}} not shown)", {
        count: Math.min(step, remaining),
        remaining,
      })}
    </Button>
  );
}

function RelationKindCard({ kind, relations }: { kind: string; relations: RelationRead[] }) {
  const { t } = useTranslation();
  const { shown, remaining, showMore } = useProgressiveList(relations, RELATION_PAGE);
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">
          {formatRelationKind(kind, t)} <Typography component="span" color="text.secondary">({relations.length})</Typography>
        </Typography>
        <Stack spacing={1} mt={1}>
          {shown.map((relation) => (
            <RelationDisplay key={relation.id} relation={relation} kind={kind} />
          ))}
          <ShowMoreButton remaining={remaining} step={RELATION_PAGE} onClick={showMore} />
        </Stack>
      </CardContent>
    </Card>
  );
}

export function InferenceBlock({
  inference,
  currentEntitySlug,
}: {
  inference: InferenceRead | null;
  currentEntitySlug?: string;
}) {
  const { t } = useTranslation();
  const claimInferences = inference?.claim_inferences;
  const [flaggedClaims, otherClaims] = useMemo(() => {
    const flagged: ClaimInference[] = [];
    const other: ClaimInference[] = [];
    for (const claim of claimInferences ?? []) {
      const contradicts = claim.score !== null && claim.score <= CONTRADICTION_SCORE;
      const disputed = claim.disagreement > HIGH_DISAGREEMENT;
      (contradicts || disputed ? flagged : other).push(claim);
    }
    return [flagged, other];
  }, [claimInferences]);
  const claimList = useProgressiveList(otherClaims, CLAIM_PAGE);
  const rollupList = useProgressiveList(inference?.rollup_claims ?? [], CLAIM_PAGE);

  if (!inference) {
    return null;
  }
  const entityRef = currentEntitySlug || inference.entity_id;

  return (
    <Stack spacing={3}>
      {inference.claim_inferences && inference.claim_inferences.length > 0 && (
        <Box>
          <Typography variant="h5" gutterBottom>
            {t("inference.computed_reading_title", "Computed Reading of the Evidence")}
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            {t(
              "claim.computed_reading_description",
              "Each claim adds up the findings of every source that reports it, weighted by source reliability. Introduction and method statements are shown but not counted. It is a computed reading of the evidence, not an unquestionable conclusion."
            )}
          </Typography>
          <InferenceLegend />
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("inference.claims_summary", {
              defaultValue:
                "{{total}} claims, of which {{flagged}} lean towards contradiction or are disputed (always listed first).",
              total: inference.claim_inferences.length,
              flagged: flaggedClaims.length,
            })}
          </Typography>
          <Stack spacing={2}>
            {/* Contradictions are never hidden behind "show more". */}
            {flaggedClaims.length > 0 && (
              <Typography variant="h6" component="h3">
                {t("inference.flagged_claims_title", "Contradicting or disputed claims")}
              </Typography>
            )}
            {flaggedClaims.map((claim) => (
              <ClaimCard key={claim.claim_id} claim={claim} entityRef={entityRef} />
            ))}
            {flaggedClaims.length > 0 && otherClaims.length > 0 && (
              <Typography variant="h6" component="h3" sx={{ pt: 1 }}>
                {t("inference.other_claims_title", "Other claims, by amount of evidence")}
              </Typography>
            )}
            {claimList.shown.map((claim) => (
              <ClaimCard key={claim.claim_id} claim={claim} entityRef={entityRef} />
            ))}
            <ShowMoreButton remaining={claimList.remaining} step={CLAIM_PAGE} onClick={claimList.showMore} />
          </Stack>
        </Box>
      )}

      {rollupList.shown.length > 0 && (
        <Box>
          <Typography variant="h5" gutterBottom>
            {t("inference.rollup_title", "Including subtypes and subgroups")}
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            {t(
              "inference.rollup_description",
              "These claims add up the findings about this entity and about its subtypes (for example chronic low back pain under low back pain) or subgroups (for example abdominal pain under pain). Each part keeps its own counts: a subtype that contradicts the others stays visible."
            )}
          </Typography>
          <Stack spacing={2}>
            {rollupList.shown.map((claim) => (
              <ClaimCard key={claim.claim_id} claim={claim} entityRef={entityRef} />
            ))}
            <ShowMoreButton remaining={rollupList.remaining} step={CLAIM_PAGE} onClick={rollupList.showMore} />
          </Stack>
        </Box>
      )}

      <Box>
        <Typography variant="h5" gutterBottom>
          {t("inference.source_evidence_title", "Source Evidence")}
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          {t(
            "inference.source_evidence_description",
            "These source-backed relations are the evidence the computed reading is built from. Use them to inspect the exact relation statements, their direction, and their context."
          )}
        </Typography>
        <Stack spacing={2}>
          {Object.entries(inference.relations_by_kind).map(([kind, relations]) => (
            <RelationKindCard key={kind} kind={kind} relations={relations} />
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}
