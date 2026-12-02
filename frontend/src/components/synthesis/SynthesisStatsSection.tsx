import { useTranslation } from "react-i18next";
import { Box, LinearProgress } from "@mui/material";
import HubRoundedIcon from "@mui/icons-material/HubRounded";
import LibraryBooksRoundedIcon from "@mui/icons-material/LibraryBooksRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import CategoryRoundedIcon from "@mui/icons-material/CategoryRounded";
import { StatCard } from "../ui";

interface SynthesisStatsSectionProps {
  totalRelations: number;
  uniqueSourcesCount: number;
  averageConfidence: number;
  relationTypeCount: number;
}

export function SynthesisStatsSection({
  totalRelations,
  uniqueSourcesCount,
  averageConfidence,
  relationTypeCount,
}: SynthesisStatsSectionProps) {
  const { t } = useTranslation();

  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
      }}
    >
      <StatCard
        icon={HubRoundedIcon}
        label={t("synthesis.stats.relations", "Total Relations")}
        value={totalRelations}
      />
      <StatCard
        icon={LibraryBooksRoundedIcon}
        label={t("synthesis.stats.sources", "Unique Sources")}
        value={uniqueSourcesCount}
      />
      <StatCard
        icon={VerifiedRoundedIcon}
        label={t("synthesis.stats.confidence", "Avg. Confidence")}
        value={`${Math.round(averageConfidence * 100)}%`}
        hint={
          <LinearProgress
            variant="determinate"
            value={averageConfidence * 100}
            aria-label={t("synthesis.stats.confidence", "Avg. Confidence")}
            sx={{ mt: 1, height: 6, minWidth: 120 }}
          />
        }
      />
      <StatCard
        icon={CategoryRoundedIcon}
        label={t("synthesis.stats.kinds", "Relation Types")}
        value={relationTypeCount}
      />
    </Box>
  );
}
