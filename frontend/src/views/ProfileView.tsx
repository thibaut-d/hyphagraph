import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Typography,
  Stack,
  Box,
  Button,
  Divider,
} from "@mui/material";
import {
  VpnKey as VpnKeyIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";

import { useAuthContext } from "../auth/AuthContext";
import { UserAvatar } from "../components/UserAvatar";
import { PageHeader, SectionCard } from "../components/ui";

export function ProfileView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout, loading: authLoading } = useAuthContext();

  if (authLoading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/account" replace />;
  }

  return (
    <Box sx={{ maxWidth: 800 }}>
      <PageHeader
        title={t("profile.my_profile", "My Profile")}
        subtitle={t("profile.signed_in", "Signed in")}
      />
      <Stack spacing={3}>
        <SectionCard>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={3} alignItems={{ sm: "center" }}>
            <UserAvatar email={user.email} size={80} />
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              <Box>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  {t("profile.email_label", "Email address")}
                </Typography>
                <Typography variant="body1" fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                  {user.email}
                </Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  {t("profile.user_id", "User ID")}
                </Typography>
                <Typography variant="body2" sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>
                  {user.id}
                </Typography>
              </Box>
            </Stack>
          </Stack>
        </SectionCard>

        <SectionCard title={t("profile.account_actions", "Account Actions")}>
          <Stack spacing={2}>
            <Button
              variant="outlined"
              startIcon={<VpnKeyIcon />}
              onClick={() => navigate("/change-password")}
              sx={{ justifyContent: "flex-start" }}
            >
              {t("profile.change_password", "Change Password")}
            </Button>
            <Button
              variant="outlined"
              startIcon={<SettingsIcon />}
              onClick={() => navigate("/settings")}
              sx={{ justifyContent: "flex-start" }}
            >
              {t("profile.settings", "Settings")}
            </Button>
            <Divider />
            <Button
              variant="outlined"
              color="error"
              onClick={() => {
                logout();
                navigate("/account");
              }}
              fullWidth
            >
              {t("profile.logout", "Logout")}
            </Button>
          </Stack>
        </SectionCard>
      </Stack>
    </Box>
  );
}
