import type { ComponentType, ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import type { SvgIconProps } from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import ErrorRoundedIcon from "@mui/icons-material/ErrorRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";

export type StatusTone = "success" | "warning" | "error" | "info" | "pending";

const DEFAULT_ICONS: Record<StatusTone, ComponentType<SvgIconProps>> = {
  success: CheckCircleRoundedIcon,
  warning: ErrorRoundedIcon,
  error: CancelRoundedIcon,
  info: InfoRoundedIcon,
  pending: ScheduleRoundedIcon,
};

const TONE_COLOR: Record<StatusTone, string> = {
  success: "success.main",
  warning: "warning.main",
  error: "error.main",
  info: "info.main",
  pending: "text.secondary",
};

interface StatusBadgeProps {
  tone: StatusTone;
  /** Always shown: the colour is never the only signal. */
  label: ReactNode;
  icon?: ComponentType<SvgIconProps>;
}

/**
 * Status with an icon and a label (Horizon UI "Complex Table" status column).
 */
export function StatusBadge({ tone, label, icon }: StatusBadgeProps) {
  const Icon = icon ?? DEFAULT_ICONS[tone];
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      <Icon aria-hidden fontSize="small" sx={{ color: TONE_COLOR[tone] }} />
      <Typography component="span" variant="body2" fontWeight={700} color="text.primary">
        {label}
      </Typography>
    </Box>
  );
}
