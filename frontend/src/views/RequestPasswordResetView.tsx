import React, { useState } from "react";
import { requestPasswordReset } from "../api/auth";
import { Link as RouterLink } from "react-router-dom";
import { Alert, AlertTitle, Box, Button, Link, Stack } from "@mui/material";
import { AuthCard, LabelledField } from "../components/ui";
import { useTranslation } from "react-i18next";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useValidationMessage } from "../hooks/useValidationMessage";

type ValidationField = "email";

export default function RequestPasswordResetView() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const {
    setValidationMessage,
    clearValidationMessage: clearError,
    getFieldError,
    hasFieldError,
  } = useValidationMessage<ValidationField>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { isRunning: loading, run } = useAsyncAction((message) => setSubmitError(message ?? ""));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setSubmitError(null);
    if (!email.trim()) {
      setValidationMessage(t("forgot_password.email_required"), "email");
      return;
    }
    const result = await run(async () => {
      await requestPasswordReset(email.trim());
      setSubmitted(true);
    }, t("forgot_password.error"));

    if (!result.ok) {
      return;
    }
  };

  const backToLogin = (
    <Link component={RouterLink} to="/account" underline="hover">
      {t("forgot_password.back_to_login")}
    </Link>
  );

  if (submitted) {
    return (
      <AuthCard title={t("forgot_password.title")} footer={backToLogin}>
        <Alert severity="info">
          <AlertTitle>{t("forgot_password.check_email_title")}</AlertTitle>
          {t("forgot_password.check_email_message")}
          <Box sx={{ mt: 1 }}>{t("forgot_password.check_spam")}</Box>
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("forgot_password.title")}
      subtitle={t("forgot_password.subtitle")}
      footer={backToLogin}
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
        <LabelledField
          id="forgot-password-email"
          label={t("forgot_password.email_label")}
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearError("email");
          }}
          required
          disabled={loading}
          placeholder={t("forgot_password.email_placeholder")}
          error={hasFieldError("email")}
          helperText={getFieldError("email")}
        />

        {submitError && <Alert severity="error">{submitError}</Alert>}

        <Button type="submit" variant="contained" size="large" fullWidth disabled={loading}>
          {loading ? t("forgot_password.sending") : t("forgot_password.submit")}
        </Button>
      </Stack>
    </AuthCard>
  );
}
