import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Button,
  Link,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";

import { ExportMenu } from "../components/ExportMenu";
import {
  DataTableCard,
  DirectionBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionCard,
} from "../components/ui";
import { listRelations } from "../api/relations";
import type { RelationRead } from "../types/relation";

const PAGE_SIZE = 50;

export default function RelationsView() {
  const { t } = useTranslation();
  const [relations, setRelations] = useState<RelationRead[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRelations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listRelations(PAGE_SIZE, 0);
      setRelations(response.items);
      setTotal(response.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error", "An error occurred"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadRelations();
  }, [loadRelations]);

  const header = (
    <PageHeader
      title={t("relations.title", "Relations")}
      subtitle={t(
        "relations.description",
        "Browse current document-grounded relations across sources."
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
  if (isLoading) {
    body = (
      <SectionCard>
        <LoadingState />
      </SectionCard>
    );
  } else if (error) {
    body = (
      <SectionCard>
        <ErrorState message={error} onRetry={() => void loadRelations()} />
      </SectionCard>
    );
  } else if (relations.length === 0) {
    body = (
      <SectionCard>
        <EmptyState title={t("relations.no_data", "No relations")} />
      </SectionCard>
    );
  } else {
    body = (
      <DataTableCard
        aria-label={t("relations.title", "Relations")}
        footer={
          <Typography variant="caption" color="text.secondary">
            {t("relations.count", "Showing {{count}} of {{total}} relation(s)", {
              count: relations.length,
              total,
            })}
          </Typography>
        }
      >
        <TableHead>
          <TableRow>
            <TableCell>{t("relations.column_kind", "Relation")}</TableCell>
            <TableCell>{t("relations.column_direction", "Direction")}</TableCell>
            <TableCell align="right">{t("relations.column_confidence", "Confidence")}</TableCell>
            <TableCell>{t("relations.column_source", "Source")}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {relations.map((relation) => (
            <TableRow key={relation.id} hover>
              <TableCell>
                <Link component={RouterLink} to={`/relations/${relation.id}`} fontWeight={700}>
                  {relation.kind || t("relation.untitled", "Untitled relation")}
                </Link>
              </TableCell>
              <TableCell>
                <DirectionBadge direction={relation.direction} />
              </TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {relation.confidence != null ? `${Math.round(relation.confidence * 100)}%` : "—"}
              </TableCell>
              <TableCell sx={{ minWidth: 260 }}>
                {[
                  relation.source_title || relation.source_id,
                  relation.source_year ? `(${relation.source_year})` : null,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DataTableCard>
    );
  }

  return (
    <>
      {header}
      {body}
    </>
  );
}
