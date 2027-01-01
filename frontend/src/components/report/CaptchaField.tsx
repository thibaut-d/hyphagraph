import { TextField, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import type { useCaptcha } from "./useCaptcha";

interface CaptchaFieldProps {
  captcha: ReturnType<typeof useCaptcha>;
  disabled: boolean;
}

export function CaptchaField({ captcha, disabled }: CaptchaFieldProps) {
  const { t } = useTranslation();
  if (!captcha.challenge)
    return (
      <Typography variant="body2" color="text.secondary">
        {t("bug_report.loading_captcha", "Loading CAPTCHA…")}
      </Typography>
    );
  return (
    <TextField
      label={t("bug_report.captcha_question", "What is {{question}}?", {
        question: captcha.challenge.question,
      })}
      fullWidth
      value={captcha.answer}
      onChange={(e) => captcha.setAnswer(e.target.value)}
      disabled={disabled}
      slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off" } }}
    />
  );
}
