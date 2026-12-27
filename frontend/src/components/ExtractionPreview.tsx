/**
 * ExtractionPreview component
 *
 * Displays extraction results with entity linking suggestions and allows
 * user to review and approve entities/relations before saving to graph.
 */
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Paper,
  Typography,
  Stack,
  Chip,
  Button,
  Alert,
  Divider,
  CircularProgress,
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  Link as LinkIcon,
  AddCircle as AddCircleIcon,
  RemoveCircle as RemoveCircleIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import type {
  DocumentExtractionPreview,
  EntityLinkingDecision,
  SaveExtractionRequest,
  SaveExtractionResult,
} from "../types/extraction";
import { saveExtraction } from "../api/extraction";
import { EntityLinkingSuggestions } from "./EntityLinkingSuggestions";
import { ExtractedRelationsList } from "./ExtractedRelationsList";
import { getRelationKey } from "../utils/extractionRelation";

interface ExtractionPreviewProps {
  expectedSourceRevision?: string;
  preview: DocumentExtractionPreview;
  onSaveComplete: (result: SaveExtractionResult) => void;
  onCancel?: () => void;
}

export const ExtractionPreview: React.FC<ExtractionPreviewProps> = ({
  expectedSourceRevision,
  preview,
  onSaveComplete,
  onCancel,
}) => {
  const [entityDecisions, setEntityDecisions] = useState<
    Record<string, EntityLinkingDecision>
  >(() => {
    // Initialize decisions based on link suggestions
    const decisions: Record<string, EntityLinkingDecision> = {};

    preview.link_suggestions.forEach((suggestion) => {
      if (suggestion.match_type === "exact" || suggestion.match_type === "synonym") {
        // Auto-link high-confidence matches
        decisions[suggestion.extracted_slug] = {
          extracted_slug: suggestion.extracted_slug,
          action: "link",
          linked_entity_id: suggestion.matched_entity_id || undefined,
        };
      } else {
        // Default to creating new entities
        decisions[suggestion.extracted_slug] = {
          extracted_slug: suggestion.extracted_slug,
          action: "create",
        };
      }
    });

    return decisions;
  });

  const [selectedRelations, setSelectedRelations] = useState<Set<string>>(
    new Set(preview.relations.map(getRelationKey))
  );

  const { t, i18n } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const relationsToCreate = preview.relations.filter((r) =>
    selectedRelations.has(getRelationKey(r))
  );
  const participants = new Set(relationsToCreate.flatMap((r) => r.roles.map((role) => role.entity_slug)));
  const needed = (slug: string) => !expectedSourceRevision || participants.has(slug);
  const missingParticipant = expectedSourceRevision && [...participants].some((slug) => {
    const decision = entityDecisions[slug];
    return !decision || decision.action === "skip" ||
      (decision.action === "link" && !decision.linked_entity_id);
  });
  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      // Build save request from user decisions
      const entitiesToCreate = preview.entities.filter(
        (e) => needed(e.slug) && entityDecisions[e.slug]?.action === "create"
      );

      const entityLinks: Record<string, string> = {};
      Object.values(entityDecisions).forEach((decision) => {
        if (needed(decision.extracted_slug) && decision.action === "link" && decision.linked_entity_id) {
          entityLinks[decision.extracted_slug] = decision.linked_entity_id;
        }
      });

      const request: SaveExtractionRequest = {
        ...(expectedSourceRevision && { expected_source_revision: expectedSourceRevision }),
        entities_to_create: entitiesToCreate,
        entity_links: entityLinks,
        relations_to_create: relationsToCreate,
        user_language: i18n.language.slice(0, 2),
      };

      const result = await saveExtraction(preview.source_id, request);
      onSaveComplete(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("extraction_preview.save_error"));
    } finally {
      setSaving(false);
    }
  };

  const handleEntityDecisionChange = (slug: string, decision: EntityLinkingDecision) => {
    setEntityDecisions((prev) => ({
      ...prev,
      [slug]: decision,
    }));
  };

  const handleRelationToggle = (relationKey: string) => {
    setSelectedRelations((prev) => {
      const next = new Set(prev);
      if (next.has(relationKey)) {
        next.delete(relationKey);
      } else {
        next.add(relationKey);
      }
      return next;
    });
  };

  const stats = {
    toCreate: Object.values(entityDecisions).filter((d) => d.action === "create").length,
    toLink: Object.values(entityDecisions).filter((d) => d.action === "link").length,
    toSkip: Object.values(entityDecisions).filter((d) => d.action === "skip").length,
    relationsSelected: selectedRelations.size,
  };

  const hasExtractedItems = preview.entities.length > 0 || preview.relations.length > 0;
  // Auto-accept logic: If all entities are high-confidence matches, show quick save option
  const allHighConfidence =
    !expectedSourceRevision &&
    hasExtractedItems &&
    preview.entities.length > 0 &&
    preview.link_suggestions.every((s) => s.match_type === "exact" || s.match_type === "synonym") &&
    preview.entities.every((e) => e.confidence === "high");

  const hasDecisions = expectedSourceRevision
    ? stats.relationsSelected > 0 && !missingParticipant
    : stats.toCreate > 0 || stats.toLink > 0 || stats.relationsSelected > 0;

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 }, border: 2, borderColor: "primary.main" }}>
      <Stack spacing={3}>
        {!expectedSourceRevision && <>
        {/* Header */}
        <Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, minWidth: 0 }}>
            <CheckCircleIcon color="success" />
            <Typography variant="h5" sx={{ overflowWrap: "anywhere" }}>
              {t("extraction_preview.title")}
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {!hasExtractedItems ? (
              <>{t("extraction_preview.empty_msg")}</>
            ) : allHighConfidence ? (
              <>
                <strong>{t("extraction_preview.high_confidence_bold")}</strong>{" "}
                {t("extraction_preview.high_confidence_rest")}
              </>
            ) : (
              <>{t("extraction_preview.review_msg")}</>
            )}
          </Typography>
        </Box>

        {/* Stats */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Chip
            icon={<AddCircleIcon />}
            label={t("extraction_preview.new_entities", { count: stats.toCreate })}
            color="success"
            variant="outlined"
            sx={{ maxWidth: "100%" }}
          />
          <Chip
            icon={<LinkIcon />}
            label={t("extraction_preview.linked_entities", { count: stats.toLink })}
            color="info"
            variant="outlined"
            sx={{ maxWidth: "100%" }}
          />
          {stats.toSkip > 0 && (
            <Chip
              icon={<RemoveCircleIcon />}
              label={t("extraction_preview.skipped_entities", { count: stats.toSkip })}
              color="warning"
              variant="outlined"
              sx={{ maxWidth: "100%" }}
            />
          )}
          <Chip
            icon={<CheckCircleIcon />}
            label={t("extraction_preview.relations", { count: stats.relationsSelected })}
            color="primary"
            variant="outlined"
            sx={{ maxWidth: "100%" }}
          />
        </Box>

        <Divider />

        </>}
        {/* Entity Linking Suggestions */}
        <Box component={expectedSourceRevision ? "details" : "div"}>
          <Typography component={expectedSourceRevision ? "summary" : "h6"}
            variant={expectedSourceRevision ? "body2" : "h6"} gutterBottom
            sx={expectedSourceRevision ? { cursor: "pointer", color: "primary.main" } : undefined}>
            {expectedSourceRevision ? t("publicationDraft.links", { linked: stats.toLink, created: stats.toCreate }) :
              t("extraction_preview.entities_section", { count: preview.entity_count })}
          </Typography>
          <EntityLinkingSuggestions
            entities={preview.entities}
            linkSuggestions={preview.link_suggestions}
            decisions={entityDecisions}
            onDecisionChange={handleEntityDecisionChange}
          />
        </Box>

        {missingParticipant && <Alert severity="warning">{t("publicationDraft.missingLink")}</Alert>}
        {!expectedSourceRevision && <Divider />}

        {/* Relations */}
        <Box>
          <Typography variant="h6" gutterBottom>
            {t("extraction_preview.relations_section", { count: preview.relation_count })}
          </Typography>
          <ExtractedRelationsList
            relations={preview.relations}
            entities={preview.entities}
            selectedRelations={selectedRelations}
            onToggle={handleRelationToggle}
          />
        </Box>

        {!hasExtractedItems && (
          <Alert severity="warning">
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {t("extraction_preview.empty_title")}
            </Typography>
            <Typography variant="body2">
              {t("extraction_preview.empty_guidance")}
            </Typography>
          </Alert>
        )}

        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Help message when all entities are skipped */}
        {hasExtractedItems && stats.toCreate === 0 && stats.toLink === 0 && !saving && (
          <Alert severity="info">
            {t("extraction_preview.no_entities_alert")}
          </Alert>
        )}

        {/* Quick Save for High-Confidence Extractions */}
        {allHighConfidence && (
          <Alert severity="success" sx={{ bgcolor: "success.50" }}>
            <Box
              sx={{
                display: "flex",
                alignItems: { xs: "stretch", sm: "center" },
                justifyContent: "space-between",
                flexDirection: { xs: "column", sm: "row" },
                gap: 2,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  {t("extraction_preview.all_validated")}
                </Typography>
                <Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>
                  {t("extraction_preview.quick_save_stats", { create: stats.toCreate, link: stats.toLink, relations: stats.relationsSelected })}
                </Typography>
              </Box>
              <Button
                variant="contained"
                color="success"
                size="large"
                startIcon={saving ? <CircularProgress size={20} /> : <SaveIcon />}
                onClick={handleSave}
                disabled={saving || !hasDecisions}
                sx={{ minWidth: { sm: 180 }, width: { xs: "100%", sm: "auto" }, fontWeight: 600 }}
              >
                {saving ? t("extraction_preview.saving") : t("extraction_preview.quick_save")}
              </Button>
            </Box>
          </Alert>
        )}

        {/* Actions */}
        <Box
          sx={{
            display: "flex",
            gap: 2,
            justifyContent: "space-between",
            alignItems: { xs: "stretch", sm: "center" },
            flexDirection: { xs: "column", sm: "row" },
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            {!hasExtractedItems
              ? t("extraction_preview.empty_action_guidance")
              : hasDecisions
              ? t("extraction_preview.review_guidance")
              : t("extraction_preview.all_skipped")}
          </Typography>
          <Box sx={{ display: "flex", gap: 2, flexDirection: { xs: "column", sm: "row" } }}>
            {onCancel && (
              <Button
                onClick={onCancel}
                disabled={saving}
                variant="outlined"
                sx={{ width: { xs: "100%", sm: "auto" } }}
              >
                {t("common.cancel")}
              </Button>
            )}
            {!allHighConfidence && hasExtractedItems && (
              <Button
                variant="contained"
                size="large"
                startIcon={saving ? <CircularProgress size={16} /> : <SaveIcon />}
                onClick={handleSave}
                disabled={saving || !hasDecisions}
                sx={{ minWidth: { sm: 180 }, width: { xs: "100%", sm: "auto" } }}
              >
                {saving ? t("extraction_preview.saving") : t("extraction_preview.save_to_graph")}
              </Button>
            )}
          </Box>
        </Box>
      </Stack>
    </Paper>
  );
};
