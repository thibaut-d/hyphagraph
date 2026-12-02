import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  Paper,
  Typography,
  Stack,
  TextField,
  Button,
} from "@mui/material";

import { login as apiLogin, register as apiRegister } from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { AuthCard } from "../components/ui";
import { Alert, AlertTitle, Box, Link as MuiLink } from "@mui/material";

export function AccountView() {
  const { t } = useTranslation();
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [passwordConfirmError, setPasswordConfirmError] = useState("");
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [error, setError] = useState("");
  const { isRunning, run } = useAsyncAction((message) => setError(message ?? ""));
  const returnTo = typeof location.state?.returnTo === "string" ? location.state.returnTo : null;

  const handleLogin = async () => {
    setError("");
    setRegistrationSuccess(false);
    const result = await run(async () => {
      const res = await apiLogin({
        username: email,
        password,
      });
      login(res.access_token);
    }, t("account.login_error", "Login failed"));

    if (!result.ok) {
      return;
    }

    navigate(returnTo ?? "/", { replace: true });
  };

  const handleRegister = async () => {
    setError("");
    setPasswordConfirmError("");
    setRegistrationSuccess(false);

    if (password.length < 8) {
      setError(t("account.password_too_short", "Password must be at least 8 characters"));
      return;
    }
    if (password !== passwordConfirm) {
      setPasswordConfirmError(t("account.password_mismatch", "Passwords do not match"));
      return;
    }

    const result = await run(async () => {
      await apiRegister({ email, password, password_confirmation: passwordConfirm });
      // Show success message instead of auto-login
      // (in case email verification is required)
      setRegistrationSuccess(true);
      setPassword(""); // Clear password for security
      setPasswordConfirm("");
    }, t("account.register_error", "Registration failed"));

    if (!result.ok) {
      return;
    }
  };

  if (user) {
    return (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h5">
          {t("account.title", "My account")}
        </Typography>

        <Typography sx={{ mt: 2 }}>
          {t("account.logged_as", "Logged in as")} {user.email}
        </Typography>

        <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
          <Button
            variant="outlined"
            component={Link}
            to="/change-password"
          >
            {t("account.change_password", "Change Password")}
          </Button>
          <Button
            variant="outlined"
            color="error"
            onClick={logout}
          >
            {t("account.logout", "Logout")}
          </Button>
        </Stack>
      </Paper>
    );
  }

  return (
    <AuthCard title={t("account.login", "Login")}>
      <Stack
        component="form"
        spacing={2}
        onSubmit={(event) => {
          event.preventDefault();
          const submitterAction = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("data-action");
          if (submitterAction === "register" || (!submitterAction && passwordConfirm.trim().length > 0)) {
            void handleRegister();
            return;
          }
          void handleLogin();
        }}
      >
        <TextField
          label={t("account.email", "Email")}
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <TextField
          label={t("account.password", "Password")}
          name="password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <TextField
          label={t("account.password_confirm", "Confirm Password")}
          name="password_confirmation"
          type="password"
          value={passwordConfirm}
          onChange={(e) => {
            setPasswordConfirm(e.target.value);
            setPasswordConfirmError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void handleRegister();
            }
          }}
          error={!!passwordConfirmError}
          helperText={passwordConfirmError || t("account.password_confirm_hint", "Only required for registration")}
        />

        {error && <Typography color="error">{error}</Typography>}

        {registrationSuccess && (
          <Alert severity="success">
            <AlertTitle>{t("account.registration_success", "Registration Successful!")}</AlertTitle>
            {t(
              "account.check_email",
              "Please check your email for a verification link. You may need to verify your email before logging in."
            )}
            <Box sx={{ mt: 1 }}>
              <MuiLink component={Link} to="/resend-verification" underline="hover" variant="body2">
                {t("account.resend_verification", "Resend verification email")}
              </MuiLink>
            </Box>
          </Alert>
        )}

        <Button type="submit" variant="contained" disabled={isRunning} data-action="login">
          {t("account.login", "Login")}
        </Button>

        <Button
          type="submit"
          variant="outlined"
          disabled={isRunning}
          data-action="register"
        >
          {t("account.register", "Register")}
        </Button>

        <MuiLink
          component={Link}
          to="/forgot-password"
          underline="hover"
          variant="body2"
          sx={{ textAlign: "center", mt: 1 }}
        >
          {t("account.forgot_password", "Forgot password?")}
        </MuiLink>
      </Stack>
    </AuthCard>
  );
}
