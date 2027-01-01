/**
 * ClaimDetailView
 *
 * One claim (e.g. "ssris treats pain — in fibromyalgia"): its computed reading,
 * limitations, contradictions and the chain of sources behind the score.
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Typography,
  Stack,
  CircularProgress,
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Button,
  Divider,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import ErrorIcon from "@mui/icons-material/Error";

import { getExplanation, ExplanationRead, formatExplanationSummary } from "../api/explanations";
import {
  claimPath,
  formatClaimComparators,
  formatClaimStatement,
  independentSourceCount,
  participantName,
  reviewOverlapSummary,
} from "../utils/claimPresentation";
import { getEntity } from "../api/entities";
import type { EntityRead } from "../types/entity";
import { EvidenceTrace } from "../components/EvidenceTrace";
import { usePageErrorHandler } from "../hooks/usePageErrorHandler";
import { entityPath, entitySubpath } from "../utils/entityPath";
import { LinkedReport } from "../components/report/ReportContent";
import { EntityPageHeader } from "../components/entity/EntityPageHeader";
import { ClaimNotFound } from "../components/entity/ClaimNotFound";
import { ErrorCode, parseError } from "../utils/errorHandler";

export function ClaimDetailView() {
  const { id, claimId } = useParams<{ id: string; claimId: string }>();
  const { t, i18n } = useTranslation();
  const handlePageError = usePageErrorHandler();
  const navigate = useNavigate();
  const fromResearch = useLocation().state?.fromResearchClaim === claimId;

  const [entity, setEntity] = useState<EntityRead | null>(null);
  const [explanation, setExplanation] = useState<ExplanationRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [missingClaimEntity, setMissingClaimEntity] = useState<EntityRead | null>(null);
  useEffect(() => {
    if (!id || !claimId) {
      setError("Missing entity ID or claim ID");
      handlePageError(new Error("Missing entity ID or claim ID"), "Missing entity ID or claim ID");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setMissingClaimEntity(null);
    getEntity(id)
      .then(async (entityData) => {
        let explanationData: ExplanationRead;
        try {
          explanationData = await getExplanation(entityData.id, claimId);
        } catch (err) {
          if (parseError(err).code !== ErrorCode.NOT_FOUND) throw err;
          setMissingClaimEntity(entityData);
          return;
        }
        // A merged record gives its results new ids: the server returns the current one.
        if (explanationData.claim.claim_id !== claimId) {
          navigate(claimPath(entityData.slug || entityData.id, explanationData.claim.claim_id), {
            replace: true,
          });
        }
        setEntity(entityData);
        setExplanation(explanationData);
      })
      .catch((err) => {
        console.error("Failed to load claim details:", err);
        const parsedError = handlePageError(err, "Failed to load claim details");
        setEntity(null);
        setExplanation(null);
        setError(parsedError.userMessage);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [handlePageError, id, claimId, navigate]);

  if (loading) {
    return (
      <Stack alignItems="center" mt={4}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary" mt={2}>
          {t("claim.loading", "Loading claim details...")}
        </Typography>
      </Stack>
    );
  }

  if (missingClaimEntity) {
    return <ClaimNotFound entity={missingClaimEntity} />;
  }

  if (error || !explanation || !entity || !id || !claimId) {
    return <Alert severity="error">{error || t("common.error", "An error occurred")}</Alert>;
  }

  const claim = explanation.claim;
  // The breadcrumb names the concept as the reading does, not by its slug.
  const entityLabel = participantName(
    claim.participants.find((p) => p.entity_id === entity.id) ??
      { role_type: "", entity_id: entity.id, entity_slug: entity.slug },
    i18n?.language,
  );
  const singleVote = claim.counted_studies === 1;
  const statement = formatClaimStatement(claim, t, i18n?.language);
  const comparators = formatClaimComparators(claim, t, i18n?.language);
  const canonicalEntityPath = entityPath(entity);

  const contradictionDetail = explanation.contradictions;
  const hasContradictions =
    Boolean(contradictionDetail) &&
    ((contradictionDetail?.supporting_sources.length || 0) > 0 ||
      (contradictionDetail?.contradicting_sources.length || 0) > 0);

  // Consensus needs several independent sources: many findings from one study are not a consensus.
  const isHighConfidence = explanation.confidence > 0.7 && independentSourceCount(claim) >= 3;
  const isMediumConfidence = explanation.confidence > 0.4 && independentSourceCount(claim) >= 2;

  const consensusStatus = hasContradictions
    ? "disputed"
    : isHighConfidence
      ? "strong"
      : isMediumConfidence
        ? "moderate"
        : "weak";

  const consensusConfig = {
    strong: {
      label: t("property.consensus.strong", "Strong Consensus"),
      color: "success" as const,
      icon: <CheckCircleIcon />,
    },
    moderate: {
      label: t("property.consensus.moderate", "Moderate Consensus"),
      color: "warning" as const,
      icon: <WarningIcon />,
    },
    weak: {
      label: t("property.consensus.weak", "Weak Evidence"),
      color: "error" as const,
      icon: <ErrorIcon />,
    },
    disputed: {
      label: t("property.consensus.disputed", "Disputed / Contradictory"),
      color: "error" as const,
      icon: <WarningIcon />,
    },
  };

  const consensus = consensusConfig[consensusStatus];

  const scoreColor =
    explanation.score === null
      ? "default"
      : explanation.score > 0.3
        ? "success"
        : explanation.score < -0.3
          ? "error"
          : "warning";

  const limitations: string[] = [];

  if (!isHighConfidence) {
    limitations.push(
      t(
        "property.limitation.confidence_detail",
        "Confidence is {{value}}%: interpret this conclusion with caution.",
        { value: Math.round(explanation.confidence * 100) },
      ),
    );
  }

  if (hasContradictions) {
    limitations.push(
      t(
        "property.limitation.contradictions_detail",
        "Conflicting sources exist and increase uncertainty.",
      ),
    );
  }

  if (independentSourceCount(claim) < 3) {
    limitations.push(
      t(
        "property.limitation.sources_detail",
        "Limited source diversity ({{count}} source(s)).",
        { count: independentSourceCount(claim) },
      ),
    );
  }

  const overlap = reviewOverlapSummary(claim, t);
  if (overlap) {
    limitations.push(t("claim.limitation.review_overlap", { summary: overlap }));
  }

  if (claim.context_count > 0) {
    limitations.push(
      t(
        "claim.limitation.context_statements",
        "{{count}} statement(s) from introductions or methods are listed but not counted in the score.",
        { count: claim.context_count },
      ),
    );
  }

  return (
    <Stack spacing={3}>
      <EntityPageHeader
        entityRef={entity.slug || entity.id}
        entityLabel={entityLabel}
        claimId={claimId}
        activeTab="calculation"
        extraCrumbs={[{ label: t("research.calculation") }]}
        longTitle
        title={statement}
        subtitle={
          <Stack spacing={1.5} component="span" sx={{ display: "flex" }}>
            <span>
              {[
                comparators,
                t("claim.evidence_counts", {
                  defaultValue: "{{findings}} finding(s) from {{sources}} source(s)",
                  findings: claim.finding_count,
                  sources: claim.source_count,
                }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <Box component="span" sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Chip icon={consensus.icon} label={consensus.label} color={consensus.color} />
              <Chip
                label={t("property.confidence", "Confidence: {{value}}%", {
                  value: Math.round(explanation.confidence * 100),
                })}
                variant="outlined"
              />
              <Chip
                label={singleVote
                  ? t("research.singleVote", "One vote in the calculation")
                  : t("property.disagreement", "Weighted disagreement: {{value}}%", {
                      value: Math.round(explanation.disagreement * 100),
                    })}
                variant="outlined"
                color={explanation.disagreement > 0.3 ? "warning" : "default"}
              />
            </Box>
            {(claim.review_count ?? 0) > 1 && (
              <span>{t("research.pooled", { count: claim.review_count })}</span>
            )}
          </Stack>
        }
        actions={
          <>
            <LinkedReport
              type="finding"
              id={`${entity.slug || entity.id}/${claimId}`}
              title={statement.slice(0, 500)}
            />
            <Button
              startIcon={<ArrowBackIcon />}
              onClick={() => fromResearch ? navigate(-1) : navigate(canonicalEntityPath)}
              variant="outlined"
              size="small"
            >
              {fromResearch ? t("research.resume") : t("common.back", "Back to entity")}
            </Button>
          </>
        }
      />

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {t("property.conclusion", "Conclusion")}
          </Typography>

          {explanation.score !== null && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t("property.score_label", "Computed Score")}
              </Typography>
              <Chip label={explanation.score.toFixed(3)} color={scoreColor} size="medium" />
            </Box>
          )}

          <Typography variant="body1" sx={{ fontStyle: "italic", color: "text.secondary" }}>
            {formatExplanationSummary(explanation.summary, t, claim.counted_studies)}
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 1 }}>
            {t("property.summary_disclaimer", "Generated summary. Use evidence below for auditability.")}
          </Typography>
        </CardContent>
      </Card>

      {limitations.length > 0 && (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6">{t("property.limitations", "Known Limitations")}</Typography>
              <List dense>
                {limitations.map((item, index) => (
                  <ListItem key={index}>
                    <ListItemText primary={item} />
                  </ListItem>
                ))}
              </List>
            </Stack>
          </CardContent>
        </Card>
      )}

      {hasContradictions && contradictionDetail && (
        <Card sx={{ borderColor: "error.main", borderWidth: 2, borderStyle: "solid" }}>
          <CardContent>
            <Stack spacing={2}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <WarningIcon color="error" />
                <Typography variant="h6" color="error">
                  {t("property.contradictions", "Contradictory Evidence")}
                </Typography>
              </Box>

              <Alert severity="error">
                {t(
                  "property.contradictions_warning",
                  "Conflicting evidence is present and displayed explicitly.",
                )}
              </Alert>

              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Chip
                  color="success"
                  variant="outlined"
                  label={t("property.supporting_sources", "Supporting: {{count}}", {
                    count: contradictionDetail.supporting_sources.length,
                  })}
                />
                <Chip
                  color="error"
                  variant="outlined"
                  label={t("property.contradicting_sources", "Contradicting: {{count}}", {
                    count: contradictionDetail.contradicting_sources.length,
                  })}
                />
                <Chip
                  variant="outlined"
                  label={t("property.disagreement_score", "Disagreement score: {{value}}", {
                    value: contradictionDetail.disagreement_score.toFixed(2),
                  })}
                />
              </Box>
            </Stack>
          </CardContent>
        </Card>
      )}

      <Divider />

      <Box>
        <Typography variant="h5" gutterBottom>
          {t("property.evidence", "Supporting Evidence")}
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          {t(
            "property.evidence_description",
            "Complete evidence chain supporting this conclusion.",
          )}
        </Typography>

        {explanation.source_chain.length > 0 ? (
          <EvidenceTrace sourceChain={explanation.source_chain} />
        ) : (
          <Alert severity="warning">{t("property.no_evidence", "No evidence chain available")}</Alert>
        )}
      </Box>

      <Box sx={{ display: "flex", justifyContent: "center" }}>
        <Button variant="outlined" onClick={() => navigate(entitySubpath(entity, `claims/${claimId}/evidence`))}>
          {t("property.view_all_evidence", "View All Related Evidence")}
        </Button>
      </Box>
    </Stack>
  );
}
