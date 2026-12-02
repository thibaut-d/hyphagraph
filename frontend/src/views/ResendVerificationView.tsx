import React, { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, AlertTitle, Box, Button, Link, Stack } from "@mui/material";
import { AuthCard, LabelledField } from "../components/ui";
import { useTranslation } from "react-i18next";
import { resendVerificationEmail } from "../api/auth";
import { useAsyncAction } from "../hooks/useAsyncAction";

export default function ResendVerificationView() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { isRunning: loading, run } = useAsyncAction((message) =>
    setSubmitError(message ?? null),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    await run(async () => {
      await resendVerificationEmail(email);
      setSubmitted(true);
    }, t("resend_verification.error"));
  };

  const backToLogin = (
    <Link component={RouterLink} to="/account" underline="hover">
      {t("resend_verification.back_to_login")}
    </Link>
  );

  if (submitted) {
    return (
      <AuthCard title={t("resend_verification.title")} footer={backToLogin}>
        <Alert severity="info">
          <AlertTitle>{t("resend_verification.success_title")}</AlertTitle>
          {t("resend_verification.success_message", { email })}
          <Box sx={{ mt: 1 }}>{t("resend_verification.success_hint")}</Box>
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("resend_verification.title")}
      subtitle={t("resend_verification.subtitle")}
      footer={backToLogin}
    >
      <Stack component="form" spacing={2.5} onSubmit={(e) => { void handleSubmit(e); }}>
        <LabelledField
          id="resend-verification-email"
          label={t("resend_verification.email_label")}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={loading}
          placeholder={t("resend_verification.email_placeholder")}
        />

        {submitError && <Alert severity="error">{submitError}</Alert>}

        <Button type="submit" variant="contained" size="large" fullWidth disabled={loading}>
          {loading ? t("resend_verification.sending") : t("resend_verification.submit")}
        </Button>
      </Stack>
    </AuthCard>
  );
}
