import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
import { formatClaimStatement, participantName } from "../utils/claimPresentation";
import { isComparator, relationContext } from "../utils/relationContext";
import { RelationFilters } from "../components/relations/RelationFilters";

const PAGE_SIZE = 50;
const READINGS = ["supports", "contradicts", "neutral"];

function RelationItem({ relation }: { relation: RelationRead }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  // Comparators are listed in the context, not as a party to the statement.
  const participants = relation.roles.filter((role) => !isComparator(role));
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
        <DirectionBadge
          direction={relation.direction}
          label={relation.direction && READINGS.includes(relation.direction) ? t(`relations.reading_${relation.direction}`) : undefined}
        />
        {relation.confidence != null && (
          <Typography variant="body2" color="text.secondary">
            {t("relations.confidence_value", "Confidence: {{value}}%", { value: Math.round(relation.confidence * 100) })}
          </Typography>
        )}
      </Stack>
      {relationContext(relation, t, language).map(({ row, value }) => (
        <Typography key={row} variant="body2">
          <Box component="span" sx={{ color: "text.secondary" }}>{t(`relations.context_${row}`)}{" · "}</Box>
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
  const { t, i18n } = useTranslation();
  // The filters live in the address, so a filtered list can be shared and reopened.
  const [searchParams, setSearchParams] = useSearchParams();
  const entityId = searchParams.get("entity") ?? "";
  const kind = searchParams.get("kind") ?? "";
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(null);
  const latestRequest = useRef(0);
  const [relations, setRelations] = useState<RelationRead[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRelations = useCallback(async (from: number) => {
    const request = ++latestRequest.current;
    setIsLoading(true);
    setError(null);
    if (from === 0) setRelations([]);
    try {
      const response = await listRelations(PAGE_SIZE, from, { entityId, kind });
      // A slower answer to earlier filters must not replace the current list.
      if (request !== latestRequest.current) return;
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
      if (request !== latestRequest.current) return;
      setError(err instanceof Error ? err.message : t("common.error", "An error occurred"));
    } finally {
      if (request === latestRequest.current) setIsLoading(false);
    }
  }, [t, entityId, kind]);

  useEffect(() => {
    void loadRelations(0);
  }, [loadRelations]);

  const setFilter = (key: "entity" | "kind", value: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  };
  const clearFilters = () => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("entity");
      next.delete("kind");
      return next;
    });
  };

  // A shared link only carries the id: read the name from the rows it returns.
  const entityRole = relations.flatMap((relation) => relation.roles).find((role) => role.entity_id === entityId);
  const entityLabel = picked?.id === entityId
    ? picked.label
    : entityRole
      ? participantName(entityRole, i18n.language)
      : t("relations.filter_entity_selected", "Selected entity");

  const header = (
    <PageHeader
      title={t("relations.title", "Relations")}
      subtitle={t(
        "relations.description",
        "Each title names the link studied between concepts. The line below says what the source concludes."
      )}
      actions={
        <>
          <ExportMenu
            exportType="relations"
            buttonText={entityId || kind
              ? t("export.relations_filtered", "Export this selection")
              : t("export.relations", "Export Relations")}
            size="small"
            // On this endpoint, "kind" is the kind of source.
            filterParams={{ entity_id: entityId || undefined, relation_kind: kind || undefined }}
          />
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
          <EmptyState
            title={entityId || kind
              ? t("relations.no_match", "No relation matches these filters")
              : t("relations.no_data", "No relations")}
          />
        )}
      </SectionCard>
    );
  }

  return (
    <>
      {header}
      <RelationFilters
        entity={entityId ? { id: entityId, label: entityLabel } : null}
        kind={kind}
        onEntityChange={(entity) => {
          setPicked(entity);
          setFilter("entity", entity?.id ?? "");
        }}
        onKindChange={(value) => setFilter("kind", value)}
        onClear={clearFilters}
      />
      {body}
    </>
  );
}
