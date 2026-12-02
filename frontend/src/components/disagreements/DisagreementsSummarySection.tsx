import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import CategoryRoundedIcon from "@mui/icons-material/CategoryRounded";
import ThumbDownAltRoundedIcon from "@mui/icons-material/ThumbDownAltRounded";
import { StatCard } from "../ui";

interface DisagreementsSummarySectionProps {
  groupCount: number;
  contradictionCount: number;
}

export function DisagreementsSummarySection({
  groupCount,
  contradictionCount,
}: DisagreementsSummarySectionProps) {
  const { t } = useTranslation();

  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" } }}>
      <StatCard
        icon={CategoryRoundedIcon}
        label={t("disagreements.stats.types", "Conflicting Relation Types")}
        value={groupCount}
      />
      <StatCard
        icon={ThumbDownAltRoundedIcon}
        label={t("disagreements.stats.total", "Total Contradictions")}
        value={
          <Box component="span" sx={{ color: "error.main" }}>
            {contradictionCount}
          </Box>
        }
      />
    </Box>
  );
}
