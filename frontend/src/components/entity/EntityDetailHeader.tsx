import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { Stack, Box, Button, Chip, Typography } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import { EntityRead } from "../../types/entity";
import { EntityTermsDisplay } from "../EntityTermsDisplay";
import type { EntityTermRead } from "../../api/entityTerms";
import { entitySubpath } from "../../utils/entityPath";
import { SectionCard } from "../ui";
import { EntityPageHeader } from "./EntityPageHeader";
import { useAuthContext } from "../../auth/AuthContext";

function normalizeUiLanguage(language: string): string {
  return language.split("-")[0] || "en";
}

function resolveLocalizedText(
  value: Record<string, string> | null | undefined,
  preferredLanguage: string,
): string | null {
  if (!value) return null;
  return (
    value[preferredLanguage] ||
    value[""] ||
    value.en ||
    Object.values(value).find((candidate) => candidate.trim().length > 0) ||
    null
  );
}

/**
 * Header section for entity detail view.
 *
 * Displays entity title, summary, alternative names, and action buttons
 * (back, discover sources, edit, delete, create relation).
 */
export interface EntityDetailHeaderProps {
  /** The entity to display */
  entity: EntityRead;
  /** Callback when delete button is clicked */
  onDeleteClick: () => void;
}

export function EntityDetailHeader({
  entity,
  onDeleteClick,
}: EntityDetailHeaderProps) {
  const { t, i18n } = useTranslation();
  // Every action below needs a signed-in user (the API refuses them otherwise).
  const { user } = useAuthContext();
  const [displayName, setDisplayName] = useState<string | null>(null);
  const handleTermsLoaded = useCallback((terms: EntityTermRead[]) => {
    const currentLanguage = normalizeUiLanguage(i18n.language || "en");
    const preferred =
      terms.find((term) => term.is_display_name && term.language === currentLanguage) ||
      terms.find((term) => term.is_display_name && !term.language) ||
      terms.find((term) => term.is_display_name && term.language === "en");
    setDisplayName(preferred?.term ?? null);
  }, [i18n.language]);
  const primaryLabel = displayName || entity.slug;
  const summary = resolveLocalizedText(
    entity.summary,
    normalizeUiLanguage(i18n.language || "en"),
  );

  return (
    <>
      <EntityPageHeader
        entityRef={entity.slug || entity.id}
        entityLabel={primaryLabel}
        activeTab="overview"
        title={primaryLabel}
        subtitle={
          (displayName || entity.status === "draft") && (
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
              {displayName && <span>{entity.slug}</span>}
              {entity.status === "draft" && (
                <Chip
                  label={t("entity.status_draft", "Draft")}
                  size="small"
                  color="warning"
                  variant="outlined"
                />
              )}
            </Box>
          )
        }
        actions={
          user && (
            <>
              <Button
                component={RouterLink}
                to={`/sources/smart-discovery?entity=${entity.slug}`}
                variant="outlined"
                startIcon={<SearchIcon />}
                size="small"
              >
                {t("entity.discover_sources", "Discover Sources")}
              </Button>
              <Button
                component={RouterLink}
                to={entitySubpath(entity, "edit")}
                variant="outlined"
                startIcon={<EditIcon />}
                size="small"
              >
                {t("common.edit", "Edit")}
              </Button>
              <Button
                component={RouterLink}
                to={`/relations/new?entity_id=${entity.id}`}
                variant="contained"
                startIcon={<AddIcon />}
                size="small"
              >
                {t("relation.create", "Create relation")}
              </Button>
              <Button
                onClick={onDeleteClick}
                variant="outlined"
                color="error"
                startIcon={<DeleteIcon />}
                size="small"
              >
                {t("common.delete", "Delete")}
              </Button>
            </>
          )
        }
      />

      <SectionCard>
        <Stack spacing={2}>
          {summary && <Typography variant="body1">{summary}</Typography>}
          <EntityTermsDisplay entityId={entity.id} onTermsLoaded={handleTermsLoaded} />
        </Stack>
      </SectionCard>
    </>
  );
}
