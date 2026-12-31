import { useTranslation } from "react-i18next";
import { Box, Button, Chip } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AutoGraphIcon from "@mui/icons-material/AutoGraph";
import { EntityPageHeader } from "../entity/EntityPageHeader";
import { ReportContent } from "../report/ReportContent";

interface SynthesisHeaderSectionProps {
  entityId: string;
  entityLabel: string;
  onBack: () => void;
}

export function SynthesisHeaderSection({
  entityId,
  entityLabel,
  onBack,
}: SynthesisHeaderSectionProps) {
  const { t } = useTranslation();

  return (
    <EntityPageHeader
      entityRef={entityId}
      entityLabel={entityLabel}
      activeTab="synthesis"
      extraCrumbs={[{ label: t("synthesis.title", "Synthesis") }]}
      title={
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          {t("synthesis.header", "Evidence Synthesis")}
          <Chip
            icon={<AutoGraphIcon />}
            label={t("synthesis.algorithmically_derived", "Algorithmically derived")}
            size="small"
            color="info"
            variant="outlined"
          />
        </Box>
      }
      subtitle={t(
        "synthesis.description",
        "Computed overview of the evidence linked to this entity, including confidence, disagreement, and source-backed relation quality."
      )}
      actions={
        <>
          <ReportContent type="synthesis" id={entityId} title={entityLabel} />
          <Button startIcon={<ArrowBackIcon />} onClick={onBack} variant="outlined" size="small">
            {t("common.back", "Back to entity")}
          </Button>
        </>
      }
    />
  );
}
