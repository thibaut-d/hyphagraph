import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import WarningIcon from "@mui/icons-material/Warning";
import { EntityPageHeader } from "../entity/EntityPageHeader";

interface DisagreementsHeaderSectionProps {
  entityId: string;
  entityLabel: string;
  onBack: () => void;
}

export function DisagreementsHeaderSection({
  entityId,
  entityLabel,
  onBack,
}: DisagreementsHeaderSectionProps) {
  const { t } = useTranslation();

  return (
    <>
      <EntityPageHeader
        entityRef={entityId}
        entityLabel={entityLabel}
        activeTab="disagreements"
        extraCrumbs={[{ label: t("disagreements.title", "Disagreements") }]}
        title={
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.5 }}>
            <WarningIcon aria-hidden sx={{ color: "error.main", fontSize: "1em" }} />
            {t("disagreements.header", "Contradictory Evidence")}
          </Box>
        }
        actions={
          <Button startIcon={<ArrowBackIcon />} onClick={onBack} variant="outlined" size="small">
            {t("common.back", "Back to entity")}
          </Button>
        }
      />
      <Alert severity="warning">
        <Typography variant="body2">
          {t(
            "disagreements.honesty_principle",
            "⚠️ Scientific Honesty: We never hide contradictions. All conflicting evidence is shown here to enable informed decision-making."
          )}
        </Typography>
      </Alert>
    </>
  );
}
