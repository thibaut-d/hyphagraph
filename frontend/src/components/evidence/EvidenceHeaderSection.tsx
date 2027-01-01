import { useTranslation } from "react-i18next";
import { Box, Button, Chip } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { claimPath } from "../../utils/claimPresentation";
import { EntityPageHeader } from "../entity/EntityPageHeader";

interface EvidenceHeaderSectionProps {
  entityId: string;
  entityLabel: string;
  claim?: { id: string; label: string };
  relationCount: number;
  onBack: () => void;
}

export function EvidenceHeaderSection({
  entityId,
  entityLabel,
  claim,
  relationCount,
  onBack,
}: EvidenceHeaderSectionProps) {
  const { t } = useTranslation();

  const extraCrumbs = [
    ...(claim ? [{ label: claim.label, to: claimPath(entityId, claim.id) }] : []),
    { label: t("evidence.title", "Evidence") },
  ];

  return (
    <EntityPageHeader
      entityRef={entityId}
      entityLabel={entityLabel}
      activeTab="evidence"
      claimId={claim?.id}
      extraCrumbs={extraCrumbs}
      longTitle={Boolean(claim)}
      title={
        claim
          ? t("evidence.header_claim", { defaultValue: "Evidence for: {{claim}}", claim: claim.label })
          : t("evidence.header_all", "All Evidence")
      }
      subtitle={
        <>
          {claim ? t(
            "evidence.description_claim",
            "Every evidence item recorded for this result. Each row represents a relation from a source document."
          ) : t(
            "evidence.description",
            "Complete audit trail of all evidence items (hyperedges) involving this entity. Each row represents a relation from a source document."
          )}
          <Box component="span" sx={{ display: "block", mt: 1 }}>
            <Chip
              label={t("evidence.count", "{{count}} evidence items", { count: relationCount })}
              color="primary"
              variant="outlined"
              size="small"
            />
          </Box>
        </>
      }
      actions={
        <Button startIcon={<ArrowBackIcon />} onClick={onBack} variant="outlined" size="small">
          {t("common.back", "Back")}
        </Button>
      }
    />
  );
}
