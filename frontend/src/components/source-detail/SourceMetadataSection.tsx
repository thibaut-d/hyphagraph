import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  Divider,
  Link,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import LinkIcon from "@mui/icons-material/Link";
import UploadFileIcon from "@mui/icons-material/UploadFile";

import { ExtractedFinding } from "../research/ExtractedFinding";
import { assertionText, publicationUrl, selectionPath, type ReadingTrail } from "../research/readingTrail";
import type { RelationRead } from "../../types/relation";
import type { SourceRead } from "../../types/source";
import { PublicationNoticeAlert } from "./PublicationNoticeAlert";
import { SourceVerificationSummary } from "./SourceVerificationSummary";
import { PageHeader, SectionCard } from "../ui";

interface SourceMetadataSectionProps {
  source: SourceRead;
  relationsCount: number;
  statementsCount: number;
  trail?: ReadingTrail;
  selected?: RelationRead;
  onDelete?: () => void;
}

export function SourceMetadataSection({
  source,
  relationsCount,
  statementsCount,
  onDelete,
  trail,
  selected,
}: SourceMetadataSectionProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const url = publicationUrl(source.url);

  const title = source.title ?? t("sources.untitled", "Untitled source");

  return (
    <Box>
      <PageHeader
        overline={
          <Breadcrumbs aria-label={t("source_metadata.breadcrumb", "Source breadcrumb")} sx={{ fontSize: "0.875rem" }}>
            <Link component={RouterLink} to="/sources" underline="hover" color="inherit">
              {t("menu.sources", "Sources")}
            </Link>
            <Typography fontSize="inherit" color="text.primary" noWrap sx={{ maxWidth: { xs: 200, md: 480 } }}>
              {title}
            </Typography>
          </Breadcrumbs>
        }
        title={title}
        longTitle
        subtitle={
          <Stack spacing={0.75} component="span" sx={{ display: "flex" }}>
            <Box component="span" sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Chip label={t(`sources.source_kind.${source.kind}`, source.kind)} size="small" />
              {source.year && <Chip label={source.year} size="small" variant="outlined" />}
              {source.origin && <span>{source.origin}</span>}
            </Box>
            {source.authors && source.authors.length > 0 && <span>{source.authors.join(", ")}</span>}
          </Stack>
        }
        actions={
          <>
            {trail && (
              <Button onClick={() => navigate(selectionPath(trail), { replace: true })} variant="outlined" size="small">
                {t("research.resume")}
              </Button>
            )}
            <Button
              component={RouterLink}
              to="/sources"
              variant="outlined"
              size="small"
              startIcon={<FormatListBulletedIcon />}
            >
              {t("source_metadata.back_to_sources", "Back to sources")}
            </Button>
            {onDelete && (
              <>
                <Button
                  component={RouterLink}
                  to={`/sources/${source.id}/edit`}
                  variant="outlined"
                  size="small"
                  startIcon={<EditIcon />}
                >
                  {t("common.edit", "Edit")}
                </Button>
                <Button onClick={onDelete} variant="outlined" color="error" size="small" startIcon={<DeleteIcon />}>
                  {t("common.delete", "Delete")}
                </Button>
              </>
            )}
          </>
        }
      />

      {source.publication_notice && <Box mb={2}><PublicationNoticeAlert notice={source.publication_notice} /></Box>}

      {selected && trail ? (
        <Box mb={2}>
          <SectionCard title={t("research.selected")}>
            <Stack gap={1.5}>
              <ExtractedFinding relation={selected} expanded />
              <Link component={RouterLink} state={{ reading: trail }} to={`/relations/${selected.id}`}>
                {t("research.relationRecord")}
              </Link>
            </Stack>
          </SectionCard>
        </Box>
      ) : trail?.focusId ? <Alert severity="warning" sx={{ mb: 2 }}>{t("research.missing")}</Alert> : null}
      <SectionCard>
        <Stack spacing={2.5}>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {(!selected || source.summary || statementsCount > (assertionText(selected) ? 1 : 0)) && (
              <Button component="a" href="#source-evidence" variant="text" size="small" startIcon={<LinkIcon />}>
                {t("source_metadata.jump_to_evidence", "Jump to evidence")}
              </Button>
            )}
            {onDelete && (
              <Button component="a" href="#knowledge-extraction" variant="text" size="small" startIcon={<UploadFileIcon />}>
                {t("source_metadata.jump_to_extraction", "Jump to extraction")}
              </Button>
            )}
          </Box>

          {/* Provenance */}
          {(url || source.source_metadata?.pmid || source.source_metadata?.doi) && (
            <>
              <Stack spacing={0.5}>
                <Typography variant="overline" color="text.secondary" lineHeight={1.5}>
                  {t("source_metadata.section_provenance", "Provenance")}
                </Typography>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                  {url && (
                    <Tooltip title={url}>
                      <Link
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: "0.875rem" }}
                      >
                        {t("source_metadata.full_text_link", "Open source link")}
                        <OpenInNewIcon sx={{ fontSize: "0.875rem" }} />
                      </Link>
                    </Tooltip>
                  )}
                  {source.source_metadata?.pmid && (
                    <Chip
                      label={`PMID: ${source.source_metadata.pmid}`}
                      size="small"
                      component="a"
                      href={`https://pubmed.ncbi.nlm.nih.gov/${source.source_metadata.pmid}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      clickable
                    />
                  )}
                  {source.source_metadata?.doi && (
                    <Chip
                      label={`DOI: ${source.source_metadata.doi}`}
                      {...(typeof source.source_metadata.doi === "string" && /^10\.\d{4,9}\/\S+$/i.test(source.source_metadata.doi)
                        ? { component: "a" as const, href: "https://doi.org/" + encodeURI(source.source_metadata.doi).replace(/#/g, "%23").replace(/\?/g, "%3F"), target: "_blank", rel: "noopener noreferrer", clickable: true }
                        : {})}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </Box>
              </Stack>
              <Divider />
            </>
          )}

          {/* Assessment */}
          {source.trust_level != null && (
            <Stack spacing={0.5}>
              <Typography variant="overline" color="text.secondary" lineHeight={1.5}>
                {t("source_metadata.section_assessment", "Quality assessment")}
              </Typography>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                <Chip
                  label={t("source_metadata.trust_label", "Evidence weight: {{pct}}%", { pct: Math.round(source.trust_level * 100) })}
                  size="small"
                  color={source.trust_level >= 0.9 ? "success" : source.trust_level >= 0.75 ? "info" : "default"}
                  sx={{ maxWidth: "100%" }}
                />
                <Typography variant="caption" color="text.secondary">
                  {t("source_metadata.trust_hint", "Algorithmic quality score — affects inference weighting")}
                </Typography>
              </Box>
            </Stack>
          )}

          <SourceVerificationSummary
            relationsCount={relationsCount}
            statementsCount={statementsCount}
          />
        </Stack>
      </SectionCard>
    </Box>
  );
}
