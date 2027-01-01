import { assertionText, recordedText, type ReadingTrail } from "../research/readingTrail";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

import type { RelationRead } from "../../types/relation";
import { sourceRelationKind } from "./sourceRelationKind";
import { SourceParticipants } from "./SourceParticipants";
import { formatDirectionLabel, normalizeRelationDirection } from "../../utils/relationPresentation";
import { resultLinks } from "virtual:study-catalogue";
import { practicePath } from "../research/practiceNav";

// A later revision must not silently inherit an interpretation of the old one.
function summaryFor(relation: RelationRead) {
  const link = resultLinks[relation.id];
  if (!link || link.sourceId !== relation.source_id || !relation.roles.length ||
      !relation.roles.every(role => role.relation_revision_id === link.revision)) return;
  return practicePath(link.area, link.id);
}

// Only indexed guidance uses the documented "locator — statement" format.
function guidanceLocator(relation: RelationRead) {
  if (relation.kind !== "other" || !recordedText(relation.scope?.guidance_key)) return;
  const text = assertionText(relation);
  if (!text) return;
  const split = text.indexOf(" — ");
  if (split > 0) return text.slice(0, split);
}

interface SourceRelationsSectionProps {
  relations: RelationRead[];
  relationsError: string | null;
  trail?: ReadingTrail;
  highlightedRelationId?: string | null;
  onDeleteRelation?: (relation: RelationRead) => void;
}

export function SourceRelationsSection({
  relations,
  relationsError,
  highlightedRelationId,
  trail,
  onDeleteRelation,
}: SourceRelationsSectionProps) {
  const { t, i18n } = useTranslation();
  const unknownKind = t("sources.unknown_relation_kind", "Uncategorized");
  const [directionFilter, setDirectionFilter] = useState<"all" | "supports" | "contradicts" | "other">("all");
  const hasRelations = relations.length > 0;
  const highlightedRelation = highlightedRelationId
    ? relations.find((relation) => relation.id === highlightedRelationId) ?? null
    : null;

  const resolveNotes = (notes: string | Record<string, string> | null | undefined) => {
    if (!notes) {
      return null;
    }

    if (typeof notes === "string") {
      return notes;
    }

    return notes.en || Object.values(notes)[0] || null;
  };


  const getDirectionBucket = (relation: RelationRead): "supports" | "contradicts" | "other" => {
    const direction = normalizeRelationDirection(relation.direction);
    return direction === "neutral" ? "other" : direction;
  };

  const supportsCount = relations.filter((relation) => getDirectionBucket(relation) === "supports").length;
  const contradictsCount = relations.filter((relation) => getDirectionBucket(relation) === "contradicts").length;
  const otherCount = relations.length - supportsCount - contradictsCount;
  const filteredRelations = relations.filter((relation) =>
    directionFilter === "all" ? true : getDirectionBucket(relation) === directionFilter,
  );

  const groupedRelations = filteredRelations.reduce<Record<string, RelationRead[]>>((groups, relation) => {
    const key = relation.kind || unknownKind;
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(relation);
    return groups;
  }, {});

  const orderedKinds = Object.keys(groupedRelations).sort((a, b) => a.localeCompare(b));
  // The parent anchors a requested row on mount. A collapsed first frame
  // would clamp the scroll position to the height of the closed groups.
  const [expandedKinds, setExpandedKinds] = useState(orderedKinds);

  useEffect(() => {
    if (relations.length === 0) {
      setExpandedKinds([]);
      return;
    }

    const availableKinds = Array.from(
      new Set(relations.map((relation) => relation.kind || unknownKind)),
    );

    setExpandedKinds((current) => {
      if (current.length === 0) {
        return availableKinds;
      }

      const next = current.filter((kind) => availableKinds.includes(kind));
      return next.length > 0 ? next : availableKinds;
    });
  }, [relations, unknownKind]);

  useEffect(() => {
    if (!highlightedRelation) {
      return;
    }

    const highlightedKind = highlightedRelation.kind || unknownKind;

    setExpandedKinds((current) =>
      current.includes(highlightedKind) ? current : [...current, highlightedKind],
    );

    const highlightedDirection = getDirectionBucket(highlightedRelation);
    setDirectionFilter((current) => (current === "all" || current === highlightedDirection ? current : "all"));
  }, [highlightedRelation, unknownKind]);

  const toggleGroup = (kind: string) => {
    setExpandedKinds((current) =>
      current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind],
    );
  };

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h5">{t("sources.linked_relations_entities", "Linked relations and entities")}</Typography>
        {hasRelations && (
          <Chip label={`${relations.length} ${t("sources.relations_count", "relations")}`} color="primary" size="small" />
        )}
      </Box>

      <Divider sx={{ mb: 2 }} />

      {relationsError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {relationsError}
        </Alert>
      )}

      {highlightedRelation && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t(
            "sources.highlighted_relation",
            {
              defaultValue: "Your selection · {{kind}}",
              kind: guidanceLocator(highlightedRelation) || sourceRelationKind(highlightedRelation.kind, t) || unknownKind,
            },
          )}
        </Alert>
      )}

      {relations.length === 0 && !relationsError ? (
        <Alert severity="info">
          {t("sources.no_relations", "No relations yet. Extract knowledge from this source to create relations.")}
        </Alert>
      ) : relations.length > 0 ? (
        <Stack spacing={2}>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t("sources.relation_summary", "Summary")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              <Chip label={`${supportsCount} ${t("evidence.supports", "Supports")}`} color="success" size="small" />
              <Chip label={`${contradictsCount} ${t("evidence.contradicts", "Contradicts")}`} color="error" size="small" />
              <Chip label={`${otherCount} ${t("evidence.neutral", "Neutral")}`} variant="outlined" size="small" />
            </Box>
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t("sources.filter_relations", "Filter relations")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              <Chip
                label={t("common.all", "All")}
                color={directionFilter === "all" ? "primary" : "default"}
                variant={directionFilter === "all" ? "filled" : "outlined"}
                onClick={() => setDirectionFilter("all")}
              />
              <Chip
                label={t("evidence.supports", "Supports")}
                color={directionFilter === "supports" ? "success" : "default"}
                variant={directionFilter === "supports" ? "filled" : "outlined"}
                onClick={() => setDirectionFilter("supports")}
              />
              <Chip
                label={t("evidence.contradicts", "Contradicts")}
                color={directionFilter === "contradicts" ? "error" : "default"}
                variant={directionFilter === "contradicts" ? "filled" : "outlined"}
                onClick={() => setDirectionFilter("contradicts")}
              />
              <Chip
                label={t("evidence.neutral", "Neutral")}
                color={directionFilter === "other" ? "primary" : "default"}
                variant={directionFilter === "other" ? "filled" : "outlined"}
                onClick={() => setDirectionFilter("other")}
              />
            </Box>
          </Box>

          {filteredRelations.length === 0 ? (
            <Alert severity="info">
              {t("sources.no_filtered_relations", "No relations match the current filter.")}
            </Alert>
          ) : (
            orderedKinds.map((kind) => {
              const relationsInGroup = groupedRelations[kind];
              const supportsInGroup = relationsInGroup.filter((relation) => getDirectionBucket(relation) === "supports").length;
              const contradictsInGroup = relationsInGroup.filter((relation) => getDirectionBucket(relation) === "contradicts").length;
              const otherInGroup = relationsInGroup.length - supportsInGroup - contradictsInGroup;

              return (
                <Accordion
                  key={kind}
                  expanded={expandedKinds.includes(kind)}
                  onChange={() => toggleGroup(kind)}
                  disableGutters
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, width: "100%" }}>
                      <Typography sx={{ fontWeight: 600 }}>{sourceRelationKind(kind, t)}</Typography>
                      <Chip label={`${relationsInGroup.length}`} size="small" color="primary" />
                      {supportsInGroup > 0 && <Chip label={`${supportsInGroup} ${t("evidence.supports", "Supports")}`} size="small" color="success" />}
                      {contradictsInGroup > 0 && <Chip label={`${contradictsInGroup} ${t("evidence.contradicts", "Contradicts")}`} size="small" color="error" />}
                      {otherInGroup > 0 && <Chip label={`${otherInGroup} ${t("evidence.neutral", "Neutral")}`} size="small" variant="outlined" />}
                    </Box>
                  </AccordionSummary>
                  <AccordionDetails sx={{ px: 0 }}>
                    <List sx={{ pt: 0 }}>
                      {relationsInGroup.map((relation) => {
                        const isHighlighted = relation.id === highlightedRelationId;
                        const summary = summaryFor(relation);
                        const locator = guidanceLocator(relation);
                        const notes = resolveNotes(relation.notes);
                        const prefix = locator && locator + " — ";
                        const resolvedNotes = prefix && notes?.startsWith(prefix)
                          ? notes.slice(prefix.length)
                          : notes;

                        return (
                          <ListItem
                            key={relation.id}
                            id={`relation-${relation.id}`}
                            data-highlighted={isHighlighted ? "true" : "false"}
                            sx={{
                              borderLeft: 3,
                              borderColor:
                                isHighlighted
                                  ? "primary.main"
                                  : getDirectionBucket(relation) === "supports"
                                    ? "success.main"
                                    : getDirectionBucket(relation) === "contradicts"
                                      ? "error.main"
                                      : "grey.400",
                              mb: 1,
                              bgcolor: isHighlighted ? "action.selected" : "background.default",
                            }}
                            secondaryAction={onDeleteRelation &&
                              <Box sx={{ display: "flex", gap: 0.5 }}>
                                <IconButton
                                  component={RouterLink}
                                  to={`/relations/${relation.id}/edit`}
                                  edge="end"
                                  size="small"
                                  title={t("common.edit", "Edit")}
                                >
                                  <EditIcon fontSize="small" />
                                </IconButton>
                                <IconButton
                                  edge="end"
                                  size="small"
                                  color="error"
                                  onClick={() => onDeleteRelation(relation)}
                                  title={t("common.delete", "Delete")}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Box>
                            }
                          >
                            <ListItemText
                              primary={
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                  <Link
                                    component={RouterLink}
                                    to={`/relations/${relation.id}`}
                                    state={trail ? { reading: { ...trail, focusId: relation.id } } : undefined}
                                    underline="hover"
                                    color="inherit"
                                    sx={{ fontWeight: locator ? 700 : 500, overflowWrap: "anywhere" }}
                                  >
                                    {locator || sourceRelationKind(relation.kind, t) || unknownKind}
                                  </Link>
                                  {relation.direction && (
                                    <Chip
                                      label={formatDirectionLabel(relation.direction, t)}
                                      size="small"
                                      color={{ supports: "success" as const, contradicts: "error" as const, other: "default" as const }[getDirectionBucket(relation)]}
                                      sx={{ fontSize: "0.7rem" }}
                                    />
                                  )}
                                </Box>
                              }
                              secondary={
                                <>
                                  {isHighlighted && (
                                    <>
                                      <Typography
                                        component="span"
                                        variant="caption"
                                        color="primary.main"
                                        sx={{ display: "block", mb: 0.5, fontWeight: 600 }}
                                      >
                                        {t("sources.highlighted_relation_row", "Your selection")}
                                      </Typography>
                                      {resolvedNotes && (
                                        <Typography
                                          component="span"
                                          variant="body2"
                                          color="text.primary"
                                          sx={{ display: "block", mb: 0.75 }}
                                        >
                                          {!locator && <strong>{t("evidence.table.notes", "Notes")} · </strong>}
                                          <span>{resolvedNotes}</span>
                                        </Typography>
                                      )}
                                    </>
                                  )}
                                  <SourceParticipants roles={relation.roles} />
                                  {summary && (
                                    <Link component={RouterLink} to={summary} sx={{ display: "inline-block", py: 1 }}>
                                      {i18n.language.startsWith("fr") ? "Lire la synthèse" : "Read the summary"}
                                    </Link>
                                  )}
                                </>
                              }
                            />
                          </ListItem>
                        );
                      })}
                    </List>
                  </AccordionDetails>
                </Accordion>
              );
            })
          )}
        </Stack>
      ) : null}
    </Paper>
  );
}
