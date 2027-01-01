/**
 * EntityTermsDisplay
 *
 * Read-only display component for entity terms.
 * Shows alternative names/aliases in a compact, readable format.
 * Used in entity detail views where editing is not needed.
 */

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Typography,
  Chip,
  Stack,
  CircularProgress,
} from "@mui/material";
import TranslateIcon from "@mui/icons-material/Translate";

import { listEntityTerms, EntityTermRead } from "../api/entityTerms";

// A merge keeps the absorbed slug ("hair-loss") as a name: show it as words, once.
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)+$/;

function readableTerms(terms: EntityTermRead[]): EntityTermRead[] {
  const shown = new Set(
    terms.filter((term) => !SLUG.test(term.term)).map((term) => term.term.toLowerCase().replace(/-/g, " ")),
  );
  return terms.flatMap((term) => {
    if (!SLUG.test(term.term)) return [term];
    const name = term.term.replace(/-/g, " ");
    if (shown.has(name)) return [];
    shown.add(name);
    return [{ ...term, term: name }];
  });
}

interface EntityTermsDisplayProps {
  entityId: string;
  compact?: boolean;
  onTermsLoaded?: (terms: EntityTermRead[]) => void;
}

export function EntityTermsDisplay({
  entityId,
  compact = false,
  onTermsLoaded,
}: EntityTermsDisplayProps) {
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language?.split("-")[0] ?? "en";

  const [terms, setTerms] = useState<EntityTermRead[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const loadTerms = async () => {
      setLoading(true);
      try {
        const data = await listEntityTerms(entityId);
        setTerms(data);
        onTermsLoaded?.(data);
      } catch (err) {
        // Log error but don't block UI - terms are optional
        console.error("Failed to load terms:", err);
        // Set empty array instead of error to allow page to function
        setTerms([]);
        onTermsLoaded?.([]);
      } finally {
        setLoading(false);
      }
    };

    loadTerms();
  }, [entityId, onTermsLoaded]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <CircularProgress size={16} />
        <Typography variant="caption" color="text.secondary">
          {t("entityTerms.loading", "Loading terms...")}
        </Typography>
      </Box>
    );
  }

  const visibleTerms = readableTerms(terms).filter(
    (term) =>
      !term.is_display_name &&
      (term.language === null || term.language === currentLanguage),
  );

  if (visibleTerms.length === 0) {
    return null; // Don't show anything if no terms
  }

  const getLanguageLabel = (code: string | null): string => {
    if (!code) return "";
    const labels: Record<string, string> = {
      en: t("entityTerms.lang_en", "English"),
      fr: t("entityTerms.lang_fr", "French"),
      es: t("entityTerms.lang_es", "Spanish"),
      de: t("entityTerms.lang_de", "German"),
      it: t("entityTerms.lang_it", "Italian"),
      pt: t("entityTerms.lang_pt", "Portuguese"),
      zh: t("entityTerms.lang_zh", "Chinese"),
      ja: t("entityTerms.lang_ja", "Japanese"),
      la: t("entityTerms.lang_la", "Latin"),
    };
    return labels[code] || code.toUpperCase();
  };

  if (compact) {
    // Compact mode: Just show terms as chips in a single row
    return (
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
        {visibleTerms.map((term) => (
          <Chip
            key={term.id}
            label={term.term}
            size="small"
            variant="outlined"
            icon={term.language ? undefined : <TranslateIcon />}
            color={term.term_kind === "abbreviation" ? "secondary" : term.term_kind === "brand" ? "primary" : "default"}
          />
        ))}
      </Box>
    );
  }

  // Full mode: Show with language labels and section header
  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <TranslateIcon fontSize="small" color="action" />
        <Typography variant="subtitle2" color="text.secondary">
          {t("entityTerms.alsoKnownAs", "Also known as")}
        </Typography>
      </Box>

      <Stack spacing={1}>
        {visibleTerms.map((term) => (
          <Box
            key={term.id}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              pl: 1,
              py: 0.5,
              borderLeft: 2,
              borderColor: "divider",
            }}
          >
            <Typography variant="body2">{term.term}</Typography>
            {term.language && (
              <Chip
                label={getLanguageLabel(term.language)}
                size="small"
                variant="outlined"
                sx={{ fontSize: "0.7rem", height: 18 }}
              />
            )}
            {term.term_kind === "abbreviation" && (
              <Chip
                label={t("entityTerms.kind_abbreviation", "Abbreviation")}
                size="small"
                variant="outlined"
                sx={{ fontSize: "0.7rem", height: 18 }}
              />
            )}
            {term.term_kind === "brand" && (
              <Chip
                label={t("entityTerms.kind_brand", "Brand")}
                size="small"
                variant="outlined"
                sx={{ fontSize: "0.7rem", height: 18 }}
              />
            )}
          </Box>
        ))}
      </Stack>
    </Box>
  );
}
