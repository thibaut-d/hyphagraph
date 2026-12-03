import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Chip, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { getEntityHierarchy, type EntityHierarchy, type HierarchyLink } from "../../api/entities";

const SHOWN = 12;

function LinkRow({ label, links }: { label: string; links: HierarchyLink[] }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  if (!links.length) return null;
  const shown = expanded ? links : links.slice(0, SHOWN);
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
      <Typography variant="body2" color="text.secondary" component="span">
        {label}
      </Typography>
      {shown.map((link) => (
        <Chip
          key={link.link_id}
          label={link.slug.replace(/-/g, " ")}
          size="small"
          variant="outlined"
          clickable
          component={RouterLink}
          to={`/entities/${link.slug}`}
        />
      ))}
      {!expanded && links.length > SHOWN && (
        <Chip
          label={t("entity.hierarchy_more", { defaultValue: "+{{count}} more", count: links.length - SHOWN })}
          size="small"
          onClick={() => setExpanded(true)}
        />
      )}
    </Stack>
  );
}

/** "Kind of: low back pain" / "Subtypes: acute low back pain, chronic low back pain". */
export function EntityHierarchyLinks({ entityId }: { entityId: string }) {
  const { t } = useTranslation();
  const [hierarchy, setHierarchy] = useState<EntityHierarchy | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setHierarchy(null);
    getEntityHierarchy(entityId, controller.signal)
      .then(setHierarchy)
      .catch(() => undefined); // optional context: the page works without it
    return () => controller.abort();
  }, [entityId]);

  if (!hierarchy || (!hierarchy.parents.length && !hierarchy.children.length)) return null;
  return (
    <Stack spacing={1} data-testid="entity-hierarchy">
      <LinkRow label={t("entity.hierarchy_parents", "Kind of:")} links={hierarchy.parents} />
      <LinkRow label={t("entity.hierarchy_children", "Subtypes:")} links={hierarchy.children} />
    </Stack>
  );
}
