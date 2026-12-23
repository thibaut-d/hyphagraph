import { useTranslation } from "react-i18next";
import { Stack, Typography } from "@mui/material";

interface SourceVerificationSummaryProps {
  relationsCount: number;
  statementsCount: number;
}

export function SourceVerificationSummary({
  relationsCount,
  statementsCount,
}: SourceVerificationSummaryProps) {
  const { t } = useTranslation();
  return (
    <Stack gap={0.75}>
      <Typography variant="subtitle2">
        {t("sources.verification_summary", "Recorded in the graph")}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t("sources.verification_summary_description",
          "{{relationsCount}} linked relations, {{statementsCount}} with an extracted assertion.",
          { relationsCount, statementsCount })}
      </Typography>
    </Stack>
  );
}
