import { assertionText, type ReadingTrail } from "../research/readingTrail";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Chip,
  Divider,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import FormatQuoteIcon from "@mui/icons-material/FormatQuote";

import type { RelationRead } from "../../types/relation";
import { sourceRelationKind } from "./sourceRelationKind";
import type { SourceRead } from "../../types/source";

interface SourceEvidenceSectionProps {
  source: SourceRead;
  relations: RelationRead[];
  trail?: ReadingTrail;
  selectedId?: string;
}

function resolveLocalizedText(
  value: string | Record<string, string> | null | undefined,
  preferredLanguage: string,
) {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  return value[preferredLanguage] || value.en || Object.values(value)[0] || null;
}

export function SourceEvidenceSection({
  source,
  relations,
  trail,
  selectedId,
}: SourceEvidenceSectionProps) {
  const { t, i18n } = useTranslation();
  const preferredLanguage = i18n?.language || "en";
  const sourceSummary = resolveLocalizedText(source.summary, preferredLanguage);
  const statements = relations.flatMap((relation) => {
    const text = assertionText(relation);
    return text && relation.id !== selectedId ? [{
      relationId: relation.id,
      relationKind: sourceRelationKind(relation.kind, t) || t("sources.unknown_relation_kind", "Uncategorized"),
      direction: relation.direction || t("relation.no_direction", "No direction"),
      text,
    }] : [];
  });
  const hasEvidence = Boolean(sourceSummary) || statements.length > 0;

  if (selectedId && !hasEvidence) return null;
  return (
    <Paper id="source-evidence" sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <FormatQuoteIcon color="primary" />
          <Typography variant="h5">
            {t("sources.evidence_statements", "Publication and extractions")}
          </Typography>
        </Box>

        <Typography variant="body2" color="text.secondary">
          {t(
            "sources.evidence_statements_description",
            "Check extracted assertions against the publication."
          )}
        </Typography>

        {!hasEvidence ? (
          <Alert severity="info">
            {t(
              "sources.no_evidence_statements",
              "No summary or extracted assertion is available."
            )}
          </Alert>
        ) : (
          <Stack spacing={2}>
            {sourceSummary && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t("sources.document_summary", "Document summary")}
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: "background.default" }}>
                  <Typography variant="body1">{sourceSummary}</Typography>
                </Paper>
              </Box>
            )}

            {sourceSummary && statements.length > 0 && <Divider />}

            {statements.length > 0 && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t("sources.recorded_statements", "Extracted assertions")}
                </Typography>
                <Stack spacing={1.5}>
                  {statements.map((statement) => (
                    <Paper
                      key={`${statement.relationId}-${statement.text}`}
                      variant="outlined"
                      sx={{ p: 2, bgcolor: "background.default" }}
                    >
                      <Stack spacing={1}>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                          <Chip label={statement.relationKind} size="small" />
                          <Chip label={t(`evidence_trace.direction.${statement.direction}`, statement.direction)} size="small" variant="outlined" />
                        </Box>
                        <Typography variant="body2">
                          {statement.text}
                        </Typography>
                        <Link
                          component={RouterLink}
                          to={`/relations/${statement.relationId}`}
                          state={trail ? { reading: { ...trail, focusId: statement.relationId } } : undefined}
                          underline="hover"
                          sx={{ width: "fit-content" }}
                        >
                          {t("sources.open_statement_relation", "Open relation evidence")}
                        </Link>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
