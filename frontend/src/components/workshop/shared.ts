import { useTranslation } from "react-i18next";

import type { Dossier } from "../../api/workshop";
import { showNumber } from "../../utils/numberEntry";

export interface StepProps {
  dossier: Dossier;
  onChange: (next: Dossier) => void;
}

/** Local day, not the UTC one. */
export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

/** Names typed in the question, or plain ones. */
export function useGroupNames({ question }: StepProps["dossier"]): [string, string] {
  const { t } = useTranslation();
  return [
    question.intervention.trim() || t("metaAnalysis.figures.group_a"),
    question.comparator.trim() || t("metaAnalysis.figures.group_b"),
  ];
}

export function useInterval() {
  const { t, i18n } = useTranslation();
  return (low: number, high: number) => t("metaAnalysis.result.interval", {
    low: showNumber(low, i18n.language), high: showNumber(high, i18n.language),
  });
}
