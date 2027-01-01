import { formatDirectionLabel } from "../../utils/relationPresentation";
import { useTranslation } from "react-i18next";
import ThumbUpAltRoundedIcon from "@mui/icons-material/ThumbUpAltRounded";
import ThumbDownAltRoundedIcon from "@mui/icons-material/ThumbDownAltRounded";
import RemoveCircleRoundedIcon from "@mui/icons-material/RemoveCircleRounded";

import { StatusBadge } from "./StatusBadge";

/**
 * Direction of a piece of evidence. Contradictions use the error tone and a
 * distinct icon so they stay visible without relying on colour.
 */
export function DirectionBadge({ direction, label }: { direction: string | null | undefined; label?: string }) {
  const { t } = useTranslation();
  if (direction === "supports") {
    return <StatusBadge tone="success" icon={ThumbUpAltRoundedIcon} label={label ?? t("evidence.supports", "Supports")} />;
  }
  if (direction === "contradicts") {
    return <StatusBadge tone="error" icon={ThumbDownAltRoundedIcon} label={label ?? t("evidence.contradicts", "Contradicts")} />;
  }
  if (!direction) {
    return null;
  }
  return (
    <StatusBadge
      tone="pending"
      icon={RemoveCircleRoundedIcon}
      label={label ?? formatDirectionLabel(direction, t)}
    />
  );
}
