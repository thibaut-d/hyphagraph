import { useEffect, useMemo, useState, useCallback } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingFlatIcon from "@mui/icons-material/TrendingFlat";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { ScrollToTop } from "../components/ScrollToTop";
import { DataTableCard, EmptyState, LoadingState, PageHeader, SectionCard, StatCard } from "../components/ui";
import TableRowsRoundedIcon from "@mui/icons-material/TableRowsRounded";
import { useInfiniteScroll } from "../hooks/useInfiniteScroll";
import { listEntities } from "../api/entities";
import { getInferenceForEntity } from "../api/inferences";
import type { EntityRead } from "../types/entity";
import type { ClaimInference } from "../types/inference";
import { claimPath, formatClaimStatement } from "../utils/claimPresentation";

const PAGE_SIZE = 20;
// Rendering thousands of table rows (each with chips and a button) froze the page for
// seconds, and again each time an entity's readings arrived: show them in steps.
const ROW_STEP = 100;
const INFERENCE_LOAD_ERROR = "Failed to load inferences";

interface EntityWithInferences {
  entity: EntityRead;
  claims: ClaimInference[];
  isLoading: boolean;
  error: string | null;
}

interface InferenceIndexRow {
  entityId: string;
  entitySlug: string;
  claimId: string;
  kind: string;
  statement: string;
  score: number | null;
  confidence: number;
  disagreement: number;
  evidenceCount: number;
}

type ScoreDirectionFilter = "all" | "supports" | "mixed" | "contradicts" | "no_data";

function getScoreDirection(score: number | null): ScoreDirectionFilter {
  if (score === null) {
    return "no_data";
  }
  if (score > 0.3) {
    return "supports";
  }
  if (score < -0.3) {
    return "contradicts";
  }
  return "mixed";
}

const DIRECTION_LABELS: Record<ScoreDirectionFilter, [key: string, fallback: string]> = {
  all: ["inferences.direction_all", "All directions"],
  supports: ["inferences.direction_supports", "Support-leaning"],
  contradicts: ["inferences.direction_contradicts", "Contradiction-leaning"],
  mixed: ["inferences.direction_mixed", "Mixed / balanced"],
  no_data: ["inferences.direction_no_data", "No score"],
};

function useDirectionLabel() {
  const { t } = useTranslation();
  return (direction: ScoreDirectionFilter) => {
    const [key, fallback] = DIRECTION_LABELS[direction] ?? DIRECTION_LABELS.all;
    return t(key, fallback);
  };
}

function ScoreDirectionChip({ score }: { score: number | null }) {
  const direction = getScoreDirection(score);
  const label = useDirectionLabel()(direction);

  if (direction === "supports") {
    return <Chip icon={<TrendingUpIcon />} color="success" label={label} size="small" />;
  }
  if (direction === "contradicts") {
    return <Chip icon={<TrendingDownIcon />} color="error" label={label} size="small" />;
  }
  if (direction === "mixed") {
    return <Chip icon={<TrendingFlatIcon />} color="warning" label={label} size="small" />;
  }

  return <Chip icon={<TrendingFlatIcon />} label={label} size="small" variant="outlined" />;
}

function ConfidenceChip({ confidence }: { confidence: number }) {
  const color = confidence > 0.7 ? "success" : confidence > 0.4 ? "warning" : "default";
  return (
    <Chip
      label={`${Math.round(confidence * 100)}%`}
      size="small"
      color={color}
      variant="outlined"
    />
  );
}

function DisagreementChip({ disagreement }: { disagreement: number }) {
  const color = disagreement > 0.3 ? "warning" : "default";
  return (
    <Chip
      label={`${Math.round(disagreement * 100)}%`}
      size="small"
      color={color}
      variant="outlined"
    />
  );
}

export default function InferencesView() {
  const { t, i18n } = useTranslation();
  const directionLabel = useDirectionLabel();
  const [items, setItems] = useState<EntityWithInferences[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [kindFilter, setKindFilter] = useState("all");
  const [scoreDirectionFilter, setScoreDirectionFilter] = useState<ScoreDirectionFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleRowCount, setVisibleRowCount] = useState(ROW_STEP);

  const loadEntityInference = useCallback(async (entity: EntityRead) => {
    setItems((prev) =>
      prev.map((item) =>
        item.entity.id === entity.id ? { ...item, isLoading: true, error: null } : item,
      ),
    );

    try {
      const inference = await getInferenceForEntity(entity.id);
      setItems((prev) =>
        prev.map((item) =>
          item.entity.id === entity.id
            ? {
                entity,
                claims: inference.claim_inferences || [],
                isLoading: false,
                error: null,
              }
            : item,
        ),
      );
    } catch {
      setItems((prev) =>
        prev.map((item) =>
          item.entity.id === entity.id
            ? {
                entity,
                claims: [],
                isLoading: false,
                error: INFERENCE_LOAD_ERROR,
              }
            : item,
        ),
      );
    }
  }, []);

  const loadPage = useCallback(
    async (currentOffset: number) => {
      setIsLoadingPage(true);

      try {
        const response = await listEntities({
          limit: PAGE_SIZE,
          offset: currentOffset,
        });

        setTotal(response.total);
        setHasMore(currentOffset + response.items.length < response.total);

        const newItems: EntityWithInferences[] = response.items.map((entity) => ({
          entity,
          claims: [],
          isLoading: true,
          error: null,
        }));

        if (currentOffset === 0) {
          setItems(newItems);
        } else {
          setItems((prev) => [...prev, ...newItems]);
        }

        response.items.forEach((entity) => {
          void loadEntityInference(entity);
        });
      } finally {
        setIsLoadingPage(false);
      }
    },
    [loadEntityInference],
  );

  useEffect(() => {
    void loadPage(0);
  }, [loadPage]);

  const handleLoadMore = () => {
    const newOffset = offset + PAGE_SIZE;
    setOffset(newOffset);
    void loadPage(newOffset);
  };


  // A claim is listed under each of its entities: show it once, under the first one met.
  const rows = useMemo<InferenceIndexRow[]>(() => {
    const seen = new Set<string>();
    return items.flatMap((item) =>
      item.claims
        .filter((claim) => {
          if (seen.has(claim.claim_id)) return false;
          seen.add(claim.claim_id);
          return true;
        })
        .map((claim) => ({
          entityId: item.entity.id,
          entitySlug: item.entity.slug,
          claimId: claim.claim_id,
          kind: claim.kind,
          statement: formatClaimStatement(claim, t, i18n?.language),
          score: claim.score,
          confidence: claim.confidence,
          disagreement: claim.disagreement,
          evidenceCount: claim.finding_count,
        })),
    );
  }, [items, t, i18n?.language]);

  const availableKinds = useMemo(
    () => ["all", ...Array.from(new Set(rows.map((row) => row.kind))).sort()],
    [rows],
  );

  const filteredRows = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesKind = kindFilter === "all" || row.kind === kindFilter;
      const matchesDirection =
        scoreDirectionFilter === "all" || getScoreDirection(row.score) === scoreDirectionFilter;
      const matchesSearch =
        normalizedSearch.length === 0 ||
        row.entitySlug.toLowerCase().includes(normalizedSearch) ||
        row.statement.toLowerCase().includes(normalizedSearch);

      return matchesKind && matchesDirection && matchesSearch;
    });
  }, [kindFilter, rows, scoreDirectionFilter, searchTerm]);

  useEffect(() => {
    setVisibleRowCount(ROW_STEP);
  }, [kindFilter, scoreDirectionFilter, searchTerm]);
  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleRowCount),
    [filteredRows, visibleRowCount],
  );
  const hiddenRowCount = filteredRows.length - visibleRows.length;
  // Load more entities only once every row already loaded is shown.
  const loadMoreRef = useInfiniteScroll({
    hasMore: hasMore && !isLoadingPage && hiddenRowCount === 0,
    isLoading: isLoadingPage,
    onLoadMore: handleLoadMore,
  });

  const errorItems = items.filter((item) => item.error);
  const loadingEntities = items.filter((item) => item.isLoading).length;
  const supportLeaningCount = rows.filter((row) => getScoreDirection(row.score) === "supports").length;
  const contradictionLeaningCount = rows.filter((row) => getScoreDirection(row.score) === "contradicts").length;
  const mixedCount = rows.filter((row) => getScoreDirection(row.score) === "mixed").length;
  const highDisagreementCount = rows.filter((row) => row.disagreement > 0.3).length;
  // Counts grow as entities load: show a placeholder until the first readings arrive,
  // then mark each count as a lower bound while more entities remain.
  const awaitingFirstRows = rows.length === 0 && (isLoadingPage || loadingEntities > 0 || (hasMore && total === 0));
  const count = (value: number) => (awaitingFirstRows ? "…" : hasMore ? `${value}+` : value);

  return (
    <>
      <ScrollToTop />

      <PageHeader
        title={t("inferences.title", "Inference Index")}
        subtitle={
          <>
            {t(
              "inferences.description",
              "Scan computed role-level readings across entities in one index. Each row shows the role, score direction, confidence, disagreement, and evidence count behind that reading."
            )}
            <Box component="span" sx={{ display: "block", mt: 0.5 }}>
              {total > 0 && !awaitingFirstRows
                ? t("inferences.showing", {
                    defaultValue: "{{rows}} rows built from {{entities}} loaded entities out of {{total}} total entities.",
                    rows: filteredRows.length,
                    entities: items.length,
                    total,
                  })
                : t("inferences.loading", "Loading entity index...")}
            </Box>
          </>
        }
      />

      <Stack spacing={3}>
        <Box
          component="section"
          aria-label={t("inferences.summary", "Index summary")}
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
          }}
        >
          <StatCard
            icon={TableRowsRoundedIcon}
            label={t("inferences.stat_rows", "Readings")}
            value={count(rows.length)}
            hint={t("inferences.stat_loading", "{{loading}} entities loading, {{errors}} failed", {
              loading: loadingEntities,
              errors: errorItems.length,
            })}
          />
          <StatCard
            icon={TrendingUpIcon}
            label={t("inferences.stat_supports", "Support-leaning readings")}
            value={count(supportLeaningCount)}
          />
          <StatCard
            icon={TrendingDownIcon}
            label={t("inferences.stat_contradicts", "Contradiction-leaning readings")}
            value={count(contradictionLeaningCount)}
          />
          <StatCard
            icon={TrendingFlatIcon}
            label={t("inferences.stat_mixed", "Mixed readings")}
            value={count(mixedCount)}
            hint={t("inferences.stat_high_disagreement", "{{count}} with high disagreement", {
              count: highDisagreementCount,
            })}
          />
        </Box>

        <SectionCard title={t("inferences.filters", "Filters")} titleComponent="h2">
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField
              label={t("inferences.search_claim", "Search entity or claim")}
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              fullWidth
              size="small"
            />
            <FormControl sx={{ minWidth: 220 }} size="small">
              <InputLabel id="role-filter-label">
                {t("inferences.kind_filter", "Relation type")}
              </InputLabel>
              <Select
                labelId="role-filter-label"
                value={kindFilter}
                label={t("inferences.kind_filter", "Relation type")}
                onChange={(event) => setKindFilter(event.target.value)}
              >
                {availableKinds.map((role) => (
                  <MenuItem key={role} value={role}>
                    {role === "all" ? t("common.all", "All") : role}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl sx={{ minWidth: 220 }} size="small">
              <InputLabel id="direction-filter-label">
                {t("inferences.direction_filter", "Score direction")}
              </InputLabel>
              <Select
                labelId="direction-filter-label"
                value={scoreDirectionFilter}
                label={t("inferences.direction_filter", "Score direction")}
                onChange={(event) =>
                  setScoreDirectionFilter(event.target.value as ScoreDirectionFilter)
                }
              >
                {(["all", "supports", "mixed", "contradicts", "no_data"] as ScoreDirectionFilter[]).map(
                  (direction) => (
                    <MenuItem key={direction} value={direction}>
                      {directionLabel(direction)}
                    </MenuItem>
                  ),
                )}
              </Select>
            </FormControl>
          </Stack>
        </SectionCard>

        {errorItems.length > 0 && (
          <Alert severity="warning">
            {t(
              "inferences.partial_errors",
              "Some entities could not load inferences. Retry those entities from the list below."
            )}
            <Stack spacing={1} sx={{ mt: 2 }}>
              {errorItems.map((item) => (
                <Box
                  key={item.entity.id}
                  sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}
                >
                  <Typography variant="body2">{item.entity.slug}: {item.error}</Typography>
                  <Button size="small" onClick={() => void loadEntityInference(item.entity)}>
                    Retry
                  </Button>
                </Box>
              ))}
            </Stack>
          </Alert>
        )}

        {items.length === 0 && !isLoadingPage ? (
          <SectionCard>
            <EmptyState
              title={t(
                "inferences.noEntities",
                "No entities found. Create entities and relations to see computed inferences."
              )}
            />
          </SectionCard>
        ) : (
          <DataTableCard dense aria-label={t("inferences.title", "Inference Index")}>
            <TableHead>
              <TableRow>
                <TableCell>{t("inferences.table.entity", "Entity")}</TableCell>
                <TableCell>{t("inferences.table.claim", "Claim")}</TableCell>
                <TableCell>{t("inferences.table.direction", "Score direction")}</TableCell>
                <TableCell>{t("inferences.table.score", "Score")}</TableCell>
                <TableCell>{t("inferences.table.confidence", "Confidence")}</TableCell>
                <TableCell>{t("inferences.table.disagreement", "Disagreement")}</TableCell>
                <TableCell>{t("inferences.table.finding_count", "Findings")}</TableCell>
                <TableCell align="right">{t("inferences.table.detail", "Detail")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleRows.map((row) => (
                <TableRow key={row.claimId} hover>
                  <TableCell sx={{ minWidth: 160 }}>
                    <Link component={RouterLink} to={`/entities/${row.entitySlug}`} fontWeight={700}>
                      {row.entitySlug}
                    </Link>
                  </TableCell>
                  <TableCell>{row.statement}</TableCell>
                  <TableCell>
                    <ScoreDirectionChip score={row.score} />
                  </TableCell>
                  <TableCell>
                    {row.score === null ? t("common.not_available", "N/A") : row.score.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <ConfidenceChip confidence={row.confidence} />
                  </TableCell>
                  <TableCell>
                    <DisagreementChip disagreement={row.disagreement} />
                  </TableCell>
                  <TableCell>{row.evidenceCount}</TableCell>
                  <TableCell align="right">
                    <Button
                      component={RouterLink}
                      to={claimPath(row.entitySlug, row.claimId)}
                      size="small"
                      startIcon={<HelpOutlineIcon />}
                      variant="outlined"
                      sx={{ whiteSpace: "nowrap" }}
                    >
                      {t("inference.explain", "View detail")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}

              {filteredRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8}>
                    <Alert severity="info">
                      {t(
                        "inferences.no_filtered_rows",
                        "No inference rows match the current filters."
                      )}
                    </Alert>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </DataTableCard>
        )}

        {hiddenRowCount > 0 && (
          <Box sx={{ display: "flex", justifyContent: "center" }}>
            <Button variant="outlined" onClick={() => setVisibleRowCount((count) => count + ROW_STEP * 5)}>
              {t("inferences.show_more_rows", "Show more readings ({{count}} not shown)", {
                count: hiddenRowCount,
              })}
            </Button>
          </Box>
        )}

        {hasMore && hiddenRowCount === 0 && (
          <Box ref={loadMoreRef} sx={{ display: "flex", justifyContent: "center" }}>
            {isLoadingPage ? (
              <LoadingState />
            ) : (
              <Button variant="outlined" onClick={handleLoadMore}>
                {t("common.loadMore", "Load More")}
              </Button>
            )}
          </Box>
        )}

        {isLoadingPage && offset === 0 && <LoadingState />}
      </Stack>
    </>
  );
}
