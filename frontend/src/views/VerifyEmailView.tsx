import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link as RouterLink } from "react-router-dom";
import { Alert, Box, CircularProgress, Link, Stack } from "@mui/material";
import { AuthCard } from "../components/ui";
import { useTranslation } from "react-i18next";
import { verifyEmail } from "../api/auth";
import { parseError } from "../utils/errorHandler";

export default function VerifyEmailView() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError(t("verify_email.invalid_token"));
      setLoading(false);
      return;
    }

    const verify = async () => {
      try {
        await verifyEmail(token);
        setSuccess(true);
        setLoading(false);

        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate("/account");
        }, 3000);
      } catch (err: unknown) {
        const parsedError = parseError(
          err,
          t("verify_email.error_hint"),
        );
        setError(parsedError.userMessage);
        setLoading(false);
      }
    };

    void verify();
  }, [token, navigate, t]);

  if (loading) {
    return (
      <AuthCard title={t("verify_email.loading_title")}>
        <Alert severity="info" icon={<CircularProgress size={20} />}>
          {t("verify_email.loading_message")}
        </Alert>
      </AuthCard>
    );
  }

  if (success) {
    return (
      <AuthCard
        title={t("verify_email.success_title")}
        footer={
          <Link component={RouterLink} to="/account" underline="hover">
            {t("verify_email.go_to_login")}
          </Link>
        }
      >
        <Alert severity="success">
          {t("verify_email.success_message")}
          <Box sx={{ mt: 1 }}>{t("verify_email.success_hint")}</Box>
          <Box sx={{ mt: 1 }}>{t("verify_email.success_redirect")}</Box>
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("verify_email.error_title")}
      footer={
        <Stack spacing={1} alignItems="center">
          <Link component={RouterLink} to="/resend-verification" underline="hover">
            {t("verify_email.resend_link")}
          </Link>
          <Link component={RouterLink} to="/account" underline="hover">
            {t("verify_email.back_to_login")}
          </Link>
        </Stack>
      }
    >
      <Alert severity="error">
        {error}
        <Box sx={{ mt: 1 }}>{t("verify_email.error_hint")}</Box>
      </Alert>
    </AuthCard>
  );
}
