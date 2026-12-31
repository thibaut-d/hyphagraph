import { useState } from "react";
import { useNavigate, Link as RouterLink, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Paper,
  Typography,
  Stack,
  Box,
  Button,
  TextField,
  Radio,
  RadioGroup,
  FormControlLabel,
  Alert,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import {
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  PauseCircleOutline as DeactivateIcon,
  Category as CategoryIcon,
} from "@mui/icons-material";

import { updateProfile, deactivateAccount, deleteAccount } from "../api/auth";
import { useAuthContext } from "../auth/AuthContext";
import { useNotification } from "../notifications/NotificationContext";
import { useAsyncAction } from "../hooks/useAsyncAction";
import { PageHeader, SectionCard } from "../components/ui";
import { readHomeReading, saveHomeReading, type HomeReading } from "../components/research/homeReading";

function HomeReadingSetting({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const [reading, setReading] = useState<{
    mode: HomeReading | null;
    status: "loaded" | "saved" | "load_error" | "save_error";
  }>(() => {
    try {
      return { mode: readHomeReading(userId), status: "loaded" };
    } catch {
      return { mode: null, status: "load_error" };
    }
  });

  function choose(mode: HomeReading) {
    try {
      saveHomeReading(userId, mode);
      setReading({ mode, status: "saved" });
    } catch {
      setReading({ mode: reading.mode, status: "save_error" });
    }
  }

  return (
    <Box>
      <Typography id="home-reading-label" variant="h6" component="h2" sx={{ fontWeight: 600 }}>
        {t("settings.home_reading")}
      </Typography>
      <Typography id="home-reading-help" variant="body2" color="text.secondary">
        {t("settings.home_reading_help")}
      </Typography>
      <RadioGroup
        row
        aria-labelledby="home-reading-label"
        aria-describedby="home-reading-help"
        value={reading.mode ?? ""}
      >
        {(["physician", "research"] as const).map((mode) => (
          <FormControlLabel
            key={mode}
            value={mode}
            label={t("journeys." + mode)}
            control={<Radio onChange={() => choose(mode)} />}
          />
        ))}
      </RadioGroup>
      {reading.status === "saved" && (
        <Typography role="status" variant="body2">{t("settings.home_reading_saved")}</Typography>
      )}
      {(reading.status === "load_error" || reading.status === "save_error") && (
        <Alert severity="error">{t("settings.home_reading_" + reading.status)}</Alert>
      )}
    </Box>
  );
}

export function SettingsView() {
  const { t } = useTranslation();
  const { showError } = useNotification();
  const navigate = useNavigate();
  const { user, logout, loading: authLoading } = useAuthContext();

  const [email, setEmail] = useState(user?.email || "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
  const { isRunning: loading, run: runProfileUpdate } = useAsyncAction(setError);
  const { isRunning: deleteLoading, run: runDeleteAccount } = useAsyncAction(setError);
  const { isRunning: deactivateLoading, run: runDeactivateAccount } = useAsyncAction(setError);

  if (authLoading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/account" replace />;
  }

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(null);

    // Check if email changed
    if (email === user.email) {
      showError(new Error(t("settings.email_unchanged", "Email address unchanged")));
      return;
    }

    // Basic email validation
    if (!email.includes("@")) {
      showError(new Error(t("settings.invalid_email", "Please enter a valid email address")));
      return;
    }

    const result = await runProfileUpdate(async () => {
      await updateProfile({ email });
      setSuccess(t("settings.email_updated", "Email address updated successfully"));

      // Note: User might need to re-verify their email
      setTimeout(() => {
        setSuccess(null);
      }, 5000);
    }, t("common.error", "An error occurred"));

    if (!result.ok) {
      return;
    }
  };

  const handleDeactivateAccount = async () => {
    const result = await runDeactivateAccount(async () => {
      await deactivateAccount();

      // Logout and redirect
      logout();
      navigate("/account");
    }, t("common.error", "An error occurred"));

    if (!result.ok) {
      setDeactivateDialogOpen(false);
    }
  };

  const handleDeleteAccount = async () => {
    const result = await runDeleteAccount(async () => {
      await deleteAccount();

      // Logout and redirect
      logout();
      navigate("/account");
    }, t("common.error", "An error occurred"));

    if (!result.ok) {
      setDeleteDialogOpen(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 960 }}>
      <PageHeader
        title={t("settings.title", "Settings")}
        actions={
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/profile")}
            variant="outlined"
            size="small"
          >
            {t("common.back", "Back")}
          </Button>
        }
      />
      <SectionCard>
      <Stack spacing={4}>

        {/* Success message */}
        {success && <Alert severity="success">{success}</Alert>}

        {/* Error message */}
        {error && <Alert severity="error">{error}</Alert>}

        <HomeReadingSetting key={user.id} userId={user.id} />
        <Divider />

        {/* Email settings */}
        <Box>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
            {t("settings.email_settings", "Email Settings")}
          </Typography>

          <form onSubmit={handleUpdateEmail}>
            <Stack spacing={2}>
              <TextField
                label={t("settings.email_address", "Email Address")}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                fullWidth
                helperText={t(
                  "settings.email_help",
                  "You may need to verify your new email address"
                )}
              />

              <Box sx={{ display: "flex", gap: 2 }}>
                <Button
                  variant="outlined"
                  onClick={() => setEmail(user.email)}
                  disabled={loading || email === user.email}
                >
                  {t("common.cancel", "Cancel")}
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={loading || email === user.email}
                >
                  {loading
                    ? t("settings.updating", "Updating...")
                    : t("settings.update_email", "Update Email")}
                </Button>
              </Box>
            </Stack>
          </form>
        </Box>

        <Divider />

        {/* Admin: UI categories (superusers only) */}
        {user.is_superuser && (
          <Box>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
              {t("settings.categories_title", "UI Categories")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t(
                "settings.categories_description",
                "Manage the UI category taxonomy used to organise entities in the navigation."
              )}
            </Typography>
            <Button
              component={RouterLink}
              to="/admin"
              variant="outlined"
              startIcon={<CategoryIcon />}
            >
              {t("settings.manage_categories", "Manage Categories")}
            </Button>
          </Box>
        )}

        <Divider />

        {/* Danger zone */}
        <Box>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: "error.main" }}>
            {t("settings.danger_zone", "Danger Zone")}
          </Typography>

          <Stack spacing={2}>
            {/* Deactivate Account */}
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                borderColor: "warning.main",
                backgroundColor: (theme) =>
                  theme.palette.mode === "light" ? "#fff3e0" : "#3d2e1e",
              }}
            >
              <Stack spacing={2}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
                    {t("settings.deactivate_account", "Deactivate Account")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t(
                      "settings.deactivate_warning",
                      "Temporarily disable your account without deleting your data. You can reactivate it later by logging in again."
                    )}
                  </Typography>
                </Box>

                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<DeactivateIcon />}
                  onClick={() => setDeactivateDialogOpen(true)}
                  sx={{ alignSelf: "flex-start" }}
                >
                  {t("settings.deactivate_account_button", "Deactivate My Account")}
                </Button>
              </Stack>
            </Paper>

            {/* Delete Account */}
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                borderColor: "error.main",
                backgroundColor: (theme) =>
                  theme.palette.mode === "light" ? "#ffebee" : "#3d1e1e",
              }}
            >
              <Stack spacing={2}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
                    {t("settings.delete_account", "Delete Account")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t(
                      "settings.delete_warning",
                      "Once you delete your account, there is no going back. This action is permanent and will remove all your data."
                    )}
                  </Typography>
                </Box>

                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteIcon />}
                  onClick={() => setDeleteDialogOpen(true)}
                  sx={{ alignSelf: "flex-start" }}
                >
                  {t("settings.delete_account_button", "Delete My Account")}
                </Button>
              </Stack>
            </Paper>
          </Stack>
        </Box>
      </Stack>

      {/* Deactivate confirmation dialog */}
      <Dialog
        open={deactivateDialogOpen}
        onClose={() => !deactivateLoading && setDeactivateDialogOpen(false)}
      >
        <DialogTitle>{t("settings.confirm_deactivate", "Confirm Account Deactivation")}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t(
              "settings.deactivate_confirmation",
              "Are you sure you want to deactivate your account? Your account will be temporarily disabled, but you can reactivate it by logging in again. Your data will be preserved."
            )}
          </DialogContentText>
          <DialogContentText sx={{ mt: 2, fontWeight: 600 }}>
            {t("settings.email_to_deactivate", "Account:")} {user.email}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeactivateDialogOpen(false)}
            disabled={deactivateLoading}
          >
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            onClick={handleDeactivateAccount}
            color="warning"
            variant="contained"
            disabled={deactivateLoading}
            autoFocus
          >
            {deactivateLoading
              ? t("settings.deactivating", "Deactivating...")
              : t("settings.deactivate_confirm_button", "Deactivate Account")}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => !deleteLoading && setDeleteDialogOpen(false)}
      >
        <DialogTitle>{t("settings.confirm_delete", "Confirm Account Deletion")}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t(
              "settings.delete_confirmation",
              "Are you absolutely sure you want to delete your account? This action cannot be undone and all your data will be permanently removed."
            )}
          </DialogContentText>
          <DialogContentText sx={{ mt: 2, fontWeight: 600 }}>
            {t("settings.email_to_delete", "Account:")} {user.email}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleteDialogOpen(false)}
            disabled={deleteLoading}
          >
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            onClick={handleDeleteAccount}
            color="error"
            variant="contained"
            disabled={deleteLoading}
            autoFocus
          >
            {deleteLoading
              ? t("settings.deleting", "Deleting...")
              : t("settings.delete_permanently", "Delete Permanently")}
          </Button>
        </DialogActions>
      </Dialog>
      </SectionCard>
    </Box>
  );
}
