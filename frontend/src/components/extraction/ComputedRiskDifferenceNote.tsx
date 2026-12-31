import { Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import type { ExtractedRelationEvidenceContext } from "../../types/extraction";

/** Shows the counts and interval behind a harm finding the source printed without a test. */
export function ComputedRiskDifferenceNote({
  evidenceContext,
}: {
  evidenceContext?: ExtractedRelationEvidenceContext | null;
}) {
  const { t, i18n } = useTranslation();
  const counts = evidenceContext?.arm_counts;
  const computed = evidenceContext?.computed_risk_difference;
  if (!counts || !computed) {
    return null;
  }
  const points = (value: number) =>
    new Intl.NumberFormat(i18n?.language || "en", {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    }).format(value * 100);

  return (
    <Typography variant="body2" component="span" sx={{ display: "block", overflowWrap: "anywhere" }}>
      {t("extraction_card.computed_risk_difference", {
        agent: `${counts.agent_events}/${counts.agent_total}`,
        control: `${counts.control_events}/${counts.control_total}`,
        difference: points(computed.difference),
        low: points(computed.ci_low),
        high: points(computed.ci_high),
      })}{" "}
      {computed.ci_low > 0
        ? t("extraction_card.computed_excess")
        : t("extraction_card.computed_no_clear_excess")}
    </Typography>
  );
}
