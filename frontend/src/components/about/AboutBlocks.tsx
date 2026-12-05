import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { RESULT_ROLES, type ResultRoleId } from "./roles";

/** Page title of an "About" page: states the page's point. */
export function AboutTitle({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <Box>
      <Typography
        variant="h3"
        component="h1"
        sx={{ fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.08, fontSize: { xs: 32, md: 44 }, maxWidth: "18em" }}
      >
        {children}
      </Typography>
      {lead && (
        <Typography sx={{ mt: 2, fontSize: { xs: 17, md: 19 }, color: "text.secondary", maxWidth: "40em" }}>{lead}</Typography>
      )}
    </Box>
  );
}

/** Section heading inside an "About" page. */
export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Typography id={id} variant="h4" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em", mb: 1.5 }}>
      {children}
    </Typography>
  );
}

/** A coloured dot with the role's translated name. */
export function RoleName({ role }: { role: ResultRoleId }) {
  const { t } = useTranslation();
  const spec = RESULT_ROLES.find((r) => r.id === role)!;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontWeight: 700 }}>
      <Box component="span" aria-hidden sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: spec.color, flex: "none" }} />
      {t(`about.roles.${spec.id}`, spec.fallback)}
    </Box>
  );
}

/** The five roles of one result as a definition list (role → value). */
export function RoleTable({ values }: { values: Record<ResultRoleId, string> }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {RESULT_ROLES.map((role) => (
        <Box
          key={role.id}
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "9.5em minmax(0,1fr)" },
            gap: { xs: 0.25, sm: 1.5 },
            py: 1.1,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Box component="dt">
            <RoleName role={role.id} />
          </Box>
          <Box component="dd" sx={{ m: 0 }}>
            {values[role.id]}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
