import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Box, Button, Link, List, ListItem, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";

import { ExportMenu } from "../components/ExportMenu";
import {
  DirectionBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionCard,
} from "../components/ui";
import { listRelations } from "../api/relations";
import type { RelationRead } from "../types/relation";
import { formatClaimStatement, formatQualifier, participantName } from "../utils/claimPresentation";

const PAGE_SIZE = 50;
const COMPARATOR_ROLES = ["control_group", "comparator", "comparison_group"];
const CONTEXT_KEYS = ["dosage", "comparator", "outcome_measure", "population", "timeframe"];

/** What tells two readings of the same statement apart: analysis, dose, comparator, measure. */
function relationContext(relation: RelationRead, t: TFunction, language: string) {
  const scope = Object.entries(relation.scope ?? {}).filter(
    (entry): entry is [string, string | number] =>
      typeof entry[1] === "number" || (typeof entry[1] === "string" && entry[1].trim() !== ""),
  );
  const comparators = relation.roles
    .filter((role) => COMPARATOR_ROLES.includes(role.role_type))
    .map((role) => participantName(role, language));

  const rows = scope
    .filter(([key]) => key.startsWith("subgroup."))
    .map(([key, value]) => {
      // "subgroup.target.severity" reads "sévérité: grave"; "subgroup.analysis" is already a sentence.
      const name = key.split(".").slice(1).pop() ?? key;
      const text = String(value);
      return { key, label: "subgroup", value: name === "analysis" ? text : formatQualifier({ key: name, value: text }, t) };
    });
  for (const key of CONTEXT_KEYS) {
    const written = scope.find(([name]) => name === key)?.[1];
    const value = written ?? (key === "comparator" ? comparators.join(", ") : "");
    if (value !== "") rows.push({ key, label: key, value: String(value) });
  }
  return rows;
}

function RelationItem({ relation }: { relation: RelationRead }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  // Comparators are listed in the context, not as a party to the statement.
  const participants = relation.roles.filter((role) => !COMPARATOR_ROLES.includes(role.role_type));
  const statement = participants.length > 0
    ? formatClaimStatement({ kind: relation.kind || "other", participants, qualifiers: [] }, t, language)
    : t("relation.untitled", "Untitled relation");

  return (
    <ListItem
      divider
      sx={{ display: "block", px: { xs: 2, sm: 3 }, py: 2, overflowWrap: "anywhere", "&:last-of-type": { borderBottom: 0 } }}
    >
      <Link component={RouterLink} to={`/relations/${relation.id}`} variant="subtitle1" sx={{ fontWeight: 700 }}>
        {statement}
      </Link>
      <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5, my: 1 }}>
        <DirectionBadge direction={relation.direction} />
        {relation.confidence != null && (
          <Typography variant="body2" color="text.secondary">
            {t("relations.confidence_value", "Confidence: {{value}}%", { value: Math.round(relation.confidence * 100) })}
          </Typography>
        )}
      </Stack>
      {relationContext(relation, t, language).map(({ key, label, value }) => (
        <Typography key={key} variant="body2">
          <Box component="span" sx={{ color: "text.secondary" }}>{t(`relations.context_${label}`)}{" · "}</Box>
          <span>{value}</span>
        </Typography>
      ))}
      <Typography variant="body2" sx={{ mt: 1 }}>
        <Box component="span" sx={{ color: "text.secondary" }}>{t("relations.source_label", "Source")}{" · "}</Box>
        <Link component={RouterLink} to={`/sources/${relation.source_id}`}>
          {[relation.source_title || relation.source_id, relation.source_year ? `(${relation.source_year})` : null]
            .filter(Boolean)
            .join(" ")}
        </Link>
      </Typography>
    </ListItem>
  );
}

export default function RelationsView() {
  const { t } = useTranslation();
  const [relations, setRelations] = useState<RelationRead[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRelations = useCallback(async (from: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listRelations(PAGE_SIZE, from);
      const next = from + response.items.length;
      setRelations((current) => {
        if (from === 0) return response.items;
        // A relation added meanwhile shifts the pages: never list a row twice.
        const known = new Set(current.map((relation) => relation.id));
        return [...current, ...response.items.filter((relation) => !known.has(relation.id))];
      });
      setTotal(response.total);
      setOffset(next);
      setHasMore(response.items.length > 0 && next < response.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error", "An error occurred"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadRelations(0);
  }, [loadRelations]);

  const header = (
    <PageHeader
      title={t("relations.title", "Relations")}
      subtitle={t(
        "relations.description",
        "Each entry gives the statement studied, then whether the source supports it, contradicts it or does not settle it."
      )}
      actions={
        <>
          <ExportMenu exportType="relations" buttonText={t("export.relations", "Export Relations")} size="small" />
          <Button
            component={RouterLink}
            to="/relations/batch"
            variant="contained"
            startIcon={<AddIcon />}
            size="small"
          >
            {t("relations.batch_create", "Batch Create")}
          </Button>
        </>
      }
    />
  );

  let body;
  if (relations.length > 0) {
    body = (
      <SectionCard flush>
        <List disablePadding aria-label={t("relations.title", "Relations")}>
          {relations.map((relation) => (
            <RelationItem key={relation.id} relation={relation} />
          ))}
        </List>
        <Stack spacing={1.5} sx={{ alignItems: "center", px: { xs: 2, sm: 3 }, py: 2, borderTop: 1, borderColor: "divider" }}>
          <Typography variant="caption" color="text.secondary">
            {t("relations.count", "Showing {{count}} of {{total}} relation(s)", { count: relations.length, total })}
          </Typography>
          {isLoading && <LoadingState />}
          {error && <ErrorState message={error} onRetry={() => void loadRelations(offset)} />}
          {hasMore && !isLoading && !error && (
            <Button variant="outlined" onClick={() => void loadRelations(offset)}>
              {t("common.load_more", "Load More")}
            </Button>
          )}
        </Stack>
      </SectionCard>
    );
  } else {
    body = (
      <SectionCard>
        {isLoading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadRelations(0)} />
        ) : (
          <EmptyState title={t("relations.no_data", "No relations")} />
        )}
      </SectionCard>
    );
  }

  return (
    <>
      {header}
      {body}
    </>
  );
}
