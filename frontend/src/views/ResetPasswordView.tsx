import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link as RouterLink } from "react-router-dom";
import { Alert, AlertTitle, Box, Button, Link, Stack } from "@mui/material";
import { AuthCard, LabelledField } from "../components/ui";
import { useTranslation } from "react-i18next";
import { resetPassword } from "../api/auth";
import { useNotification } from "../notifications/NotificationContext";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { useValidationMessage } from "../hooks/useValidationMessage";

type ValidationField = "newPassword" | "confirmPassword";

export default function ResetPasswordView() {
  const { t } = useTranslation();
  const { showError } = useNotification();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const {
    clearValidationMessage,
    setValidationMessage,
    getFieldError,
    hasFieldError,
  } = useValidationMessage<ValidationField>();
  const { isRunning, run } = useAsyncAction((message) => setSubmitError(message ?? ""));

  useEffect(() => {
    if (!token) {
      showError(new Error(t("reset_password.invalid_token")));
    }
  }, [token, showError, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    clearValidationMessage();

    // Validation
    if (newPassword.length < 8) {
      setValidationMessage(t("change_password.password_too_short"), "newPassword");
      return;
    }

    if (newPassword !== confirmPassword) {
      setValidationMessage(t("change_password.passwords_dont_match"), "confirmPassword");
      return;
    }

    if (!token) {
      showError(new Error(t("reset_password.invalid_token")));
      return;
    }

    const result = await run(async () => {
      await resetPassword(token, newPassword);
      setSuccess(true);

      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate("/account");
      }, 3000);
    }, t("reset_password.error"));

    if (!result.ok) {
      return;
    }
  };

  const backToLogin = (
    <Link component={RouterLink} to="/account" underline="hover">
      {t("reset_password.back_to_login")}
    </Link>
  );

  if (success) {
    return (
      <AuthCard
        title={t("reset_password.title")}
        footer={
          <Link component={RouterLink} to="/account" underline="hover">
            {t("reset_password.go_to_login")}
          </Link>
        }
      >
        <Alert severity="success">
          <AlertTitle>{t("reset_password.success_title")}</AlertTitle>
          {t("reset_password.success_message")}
          <Box sx={{ mt: 1 }}>{t("reset_password.success_redirect")}</Box>
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("reset_password.title")}
      subtitle={t("reset_password.subtitle")}
      footer={backToLogin}
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
        <LabelledField
          id="reset-password-new"
          label={t("change_password.new_password")}
          type="password"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            clearValidationMessage("newPassword");
          }}
          required
          disabled={isRunning || !token}
          placeholder={t("reset_password.new_password_placeholder")}
          error={hasFieldError("newPassword")}
          helperText={getFieldError("newPassword")}
        />
        <LabelledField
          id="reset-password-confirm"
          label={t("change_password.confirm_password")}
          type="password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            clearValidationMessage("confirmPassword");
          }}
          required
          disabled={isRunning || !token}
          placeholder={t("reset_password.confirm_password_placeholder")}
          error={hasFieldError("confirmPassword")}
          helperText={getFieldError("confirmPassword")}
        />

        {submitError && <Alert severity="error">{submitError}</Alert>}

        <Button type="submit" variant="contained" size="large" fullWidth disabled={isRunning || !token}>
          {isRunning ? t("reset_password.resetting") : t("reset_password.submit")}
        </Button>
      </Stack>
    </AuthCard>
  );
}
