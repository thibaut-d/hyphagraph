/**
 * ExtractedRelationsList component
 *
 * Displays extracted relations and allows user to select which ones to create.
 */
import { ComputedRiskDifferenceNote } from "./extraction/ComputedRiskDifferenceNote";
import React from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Checkbox,
  Stack,
  Alert,
} from "@mui/material";
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  MedicalServices as MedicalServicesIcon,
  Science as ScienceIcon,
  Warning as WarningIcon,
} from "@mui/icons-material";
import type {
  ExtractedRelation,
  RelationType,
  ConfidenceLevel,
  ExtractedRelationEvidenceContext,
  ExtractedEntity,
} from "../types/extraction";
import {
  getRelationDisplayRoles,
  getRelationKey,
} from "../utils/extractionRelation";
import { getExtractedEntityDisplayLabel } from "../utils/entityDisplay";

interface ExtractedRelationsListProps {
  relations: ExtractedRelation[];
  entities?: ExtractedEntity[];
  selectedRelations: Set<string>;
  onToggle: (relationKey: string) => void;
}

const confidenceColors: Record<ConfidenceLevel, "success" | "warning" | "error"> = {
  high: "success",
  medium: "warning",
  low: "error",
};

const relationTypeIcons: Record<RelationType, React.ReactElement> = {
  treats: <MedicalServicesIcon fontSize="small" />,
  causes: <WarningIcon fontSize="small" />,
  prevents: <MedicalServicesIcon fontSize="small" />,
  increases_risk: <TrendingUpIcon fontSize="small" />,
  decreases_risk: <TrendingDownIcon fontSize="small" />,
  associated_with: <ScienceIcon fontSize="small" />,
  prevalence_in: <ScienceIcon fontSize="small" />,
  mechanism: <ScienceIcon fontSize="small" />,
  contraindicated: <WarningIcon fontSize="small" />,
  interacts_with: <ScienceIcon fontSize="small" />,
  metabolized_by: <ScienceIcon fontSize="small" />,
  biomarker_for: <ScienceIcon fontSize="small" />,
  affects_population: <ScienceIcon fontSize="small" />,
  measures: <ScienceIcon fontSize="small" />,
  diagnoses: <ScienceIcon fontSize="small" />,
  predicts: <ScienceIcon fontSize="small" />,
  other: <ScienceIcon fontSize="small" />,
};

function humanizeScopeKey(key: string) {
  return key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function renderEvidenceContextChips(t: TFunction, evidenceContext?: ExtractedRelationEvidenceContext | null) {
  if (!evidenceContext) {
    return null;
  }

  const chips: React.ReactElement[] = [
    <Chip
      key="statement-kind"
      label={t("extraction_preview.relation.statementKind." + evidenceContext.statement_kind)}
      size="small"
      variant="outlined"
      color={evidenceContext.statement_kind === "finding" ? "primary" : "default"}
    />,
  ];

  if (evidenceContext.finding_polarity) {
    chips.push(
      <Chip
        key="finding-polarity"
        label={t("extraction_preview.relation.findingPolarity." + evidenceContext.finding_polarity)}
        size="small"
        variant="outlined"
        color={
          evidenceContext.finding_polarity === "supports"
            ? "success"
            : evidenceContext.finding_polarity === "contradicts"
              ? "error"
              : "warning"
        }
      />,
    );
  }

  if (evidenceContext.evidence_strength) {
    chips.push(
      <Chip
        key="evidence-strength"
        label={t("extraction_preview.relation.evidence", {
          value: t("extraction_preview.relation.strength." + evidenceContext.evidence_strength),
        })}
        size="small"
        variant="outlined"
      />,
    );
  }

  if (evidenceContext.study_design) {
    chips.push(
      <Chip
        key="study-design"
        label={t("extraction_preview.relation.studyDesign." + evidenceContext.study_design)}
        size="small"
        variant="outlined"
      />,
    );
  }

  if (evidenceContext.sample_size || evidenceContext.sample_size_text) {
    chips.push(
      <Chip
        key="sample-size"
        label={evidenceContext.sample_size_text || `n=${evidenceContext.sample_size}`}
        size="small"
        variant="outlined"
      />,
    );
  }

  return chips;
}

function renderScopeChips(t: TFunction, scope?: ExtractedRelation["scope"]) {
  if (!scope) {
    return null;
  }

  return Object.entries(scope).map(([key, value]) => (
    <Chip
      key={`scope-${key}`}
      label={`${t("extraction_preview.relation.scope." + key, humanizeScopeKey(key))} · ${String(value)}`}
      size="small"
      variant="outlined"
    />
  ));
}

function RelationToken({
  role,
  label,
}: {
  role?: string;
  label: string;
}) {
  return (
    <Box
      sx={{
        display: "inline-flex",
        flexWrap: "wrap",
        alignItems: "center",
        maxWidth: "100%",
        minWidth: 0,
        px: 1,
        py: 0.5,
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        color: "text.primary",
        gap: 0.5,
      }}
    >
      {role && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ overflowWrap: "anywhere", textTransform: "uppercase", letterSpacing: 0.3 }}
        >
          {role}
        </Typography>
      )}
      <Typography
        variant="body2"
        fontWeight={600}
        sx={{ overflowWrap: "anywhere", whiteSpace: "normal" }}
      >
        {label}
      </Typography>
    </Box>
  );
}

export const ExtractedRelationsList: React.FC<ExtractedRelationsListProps> = ({
  relations,
  entities = [],
  selectedRelations,
  onToggle,
}) => {
  const { t } = useTranslation();
  const entityLabels = new Map(
    entities.map((entity) => [entity.slug, getExtractedEntityDisplayLabel(entity)] as const),
  );

  if (relations.length === 0) {
    return (
      <Alert severity="info">
        {t("extraction_preview.relation.empty")}
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      {relations.map((relation, index) => {
        const relationKey = getRelationKey(relation);
        const isSelected = selectedRelations.has(relationKey);
        const roles = getRelationDisplayRoles(relation).map(({ role, value }) => ({
          role: t("extraction_preview.relation.role." + role, role),
          value: entityLabels.get(value) || value,
        }));
        const evidenceContext = relation.evidence_context ?? relation.study_context;
        const evidenceChips = renderEvidenceContextChips(t, evidenceContext);
        const scopeChips = renderScopeChips(t, relation.scope);

        return (
          <Card
            key={`${relationKey}-${index}`}
            variant="outlined"
            sx={{
              opacity: isSelected ? 1 : 0.6,
              transition: "opacity 0.2s",
              "&:hover": { opacity: 1 },
            }}
          >
            <CardContent>
              <Stack spacing={2}>
                {/* Relation header with checkbox */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: { xs: 1, sm: 2 },
                    flexWrap: { xs: "wrap", sm: "nowrap" },
                  }}
                >
                  <Checkbox
                    slotProps={{ input: { "aria-label": t("extraction_preview.relation.select", { number: index + 1 }) } }}
                    checked={isSelected}
                    onChange={() => onToggle(relationKey)}
                    sx={{ mt: -1 }}
                  />

                  <Box sx={{
                    flex: { xs: "1 0 100%", sm: "1 1 0" },
                    order: { xs: 1, sm: 0 },
                    minWidth: 0,
                    "& .MuiChip-root": { height: "auto" },
                    "& .MuiChip-label": { whiteSpace: "normal", overflowWrap: "anywhere", py: 0.5 },
                  }}>
                    {/* Relation type and hyperedge role set */}
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        flexWrap: "wrap",
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 0.5,
                          px: 1,
                          py: 0.5,
                          bgcolor: "primary.main",
                          color: "primary.contrastText",
                          borderRadius: 1,
                          maxWidth: "100%",
                        }}
                      >
                        {relationTypeIcons[relation.relation_type]}
                        <Typography variant="body2" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
                          {t("extraction_preview.relation.relationType." + relation.relation_type)}
                        </Typography>
                      </Box>
                    </Box>

                    {((evidenceChips && evidenceChips.length > 0) || (scopeChips && scopeChips.length > 0)) && (
                      <Box sx={{ mt: 1, display: "flex", gap: 1, flexWrap: "wrap" }}>
                        {scopeChips}
                        {evidenceChips}
                      </Box>
                    )}

                    <Box sx={{ mt: 1, display: "flex", gap: 1, flexWrap: "wrap" }}>
                      {roles.map(({ role, value }) => (
                        <RelationToken
                          key={`${relationKey}-${role}-${value}`}
                          role={role}
                          label={value}
                        />
                      ))}
                    </Box>

                    {/* Notes */}
                    {relation.notes && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 1, fontStyle: "italic" }}
                      >
                        {t("extraction_preview.relation.note")} · {relation.notes}
                      </Typography>
                    )}

                    {evidenceContext?.assertion_text && evidenceContext.assertion_text !== relation.text_span.trim() && (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {t("extraction_preview.relation.core")}
                        </Typography>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {evidenceContext.assertion_text}
                        </Typography>
                      </Box>
                    )}

                    {evidenceContext?.methodology_text && (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {t("extraction_preview.relation.methods")}
                        </Typography>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {evidenceContext.methodology_text}
                        </Typography>
                      </Box>
                    )}

                    {evidenceContext?.statistical_support && (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {t("extraction_preview.relation.statistics")}
                        </Typography>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {evidenceContext.statistical_support}
                        </Typography>
                      </Box>
                    )}

                    <ComputedRiskDifferenceNote evidenceContext={evidenceContext} />
                  </Box>

                  {/* Confidence */}
                  <Chip
                    label={t("extraction_preview.relation.confidence." + relation.confidence)}
                    size="small"
                    color={confidenceColors[relation.confidence]}
                    sx={{ ml: { xs: "auto", sm: 0 } }}
                  />
                </Box>

                {/* Text span */}
                <Box
                  sx={{
                    p: 1.5,
                    bgcolor: "grey.50",
                    borderRadius: 1,
                    borderLeft: "3px solid",
                    borderColor: "primary.main",
                    ml: { xs: 0, sm: 5 }, // Align with content (after checkbox) on wider screens.
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontStyle: "italic", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                  >
                    "{relation.text_span}"
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
};
