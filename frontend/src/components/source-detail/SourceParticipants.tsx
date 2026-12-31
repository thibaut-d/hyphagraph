import { Box, Link, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { RoleRead } from "../../types/relation";
import { participantName } from "../../utils/claimPresentation";

function readableWords(value: string) {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function SourceParticipants({ roles }: { roles: RoleRead[] }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language.split("-")[0];

  // Keep the source order and each link, even when several targets share a row.
  const groups: RoleRead[][] = [];
  for (const role of roles) {
    const previous = groups[groups.length - 1];
    if (role.role_type === "target" && previous?.[0].role_type === "target") {
      previous.push(role);
    } else {
      groups.push([role]);
    }
  }

  return (
    <Box
      component="span"
      sx={{
        display: "grid",
        gridTemplateColumns: "min(38%, 10rem) minmax(0, 1fr)",
        alignItems: "baseline",
        columnGap: 1.5,
        mt: 0.5,
        overflowWrap: "anywhere",
      }}
    >
      {groups.map((group) => {
        const first = group[0];
        const roleLabel = group.length > 1
          ? t("sources.multiple_topics", "Topics")
          : t("sources.role_labels." + first.role_type, readableWords(first.role_type));

        return (
          <Box key={first.id} component="span" sx={{ display: "contents" }}>
            <Typography component="span" variant="body2" color="text.secondary">
              {roleLabel}
            </Typography>
            <Box component="span" sx={{ display: "flex", flexWrap: "wrap", columnGap: 2 }}>
              {group.map((role) => {
                const slug = role.entity_slug;
                const name = participantName(role, language);
                const label = name === role.entity_id
                  ? t("sources.missing_entity_name", "Name unavailable")
                  : name === slug
                    ? t("sources.entity_labels." + slug, readableWords(slug))
                    : name;
                return (
                  <Link
                    key={role.id}
                    component={RouterLink}
                    to={`/entities/${slug || role.entity_id}`}
                    sx={{ py: 0.75, fontWeight: 600, lineHeight: 1.5 }}
                  >
                    {label}
                  </Link>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
