import { useState } from "react";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Button, Link, ListItem, Stack, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";

import type { WatchChange, WatchFinding, WatchPublication, WatchReading, WatchSource } from "../../api/watch";
import { formatClaimStatement } from "../../utils/claimPresentation";
import { watchDate } from "../../utils/watchPresentation";
import { DirectionBadge } from "../ui";

const DIRECTIONS = ["supports", "contradicts", "neutral"];

function useStatement(finding: Pick<WatchFinding, "kind" | "participants">): string {
  const { t, i18n } = useTranslation();
  return finding.participants.length
    ? formatClaimStatement(
      { kind: finding.kind || "other", participants: finding.participants, qualifiers: [] }, t, i18n.language,
    )
    : t("relation.untitled", "Untitled relation");
}

function Line({ badges, children }: { badges: ReactNode; children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, columnGap: 1.5, rowGap: 0.5, alignItems: "flex-start" }}
    >
      <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: "wrap", alignItems: "center", flexShrink: 0, minHeight: 24 }}>{badges}</Stack>
      <Typography variant="body2" component="div" sx={{ minWidth: 0, lineHeight: "24px" }}>{children}</Typography>
    </Box>
  );
}

function FindingLine({ finding }: { finding: WatchFinding }) {
  const statement = useStatement(finding);
  // Opposite directions of one statement are shown side by side, each with its count.
  const directions = [
    ...DIRECTIONS.filter((direction) => finding.directions[direction]),
    ...Object.keys(finding.directions).filter((direction) => !DIRECTIONS.includes(direction)),
  ];
  const several = finding.relation_ids.length > 1;
  return (
    <Line
      badges={directions.map((direction) => (
        <Stack key={direction} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <DirectionBadge direction={direction} />
          {several && <Typography variant="caption">× {finding.directions[direction]}</Typography>}
        </Stack>
      ))}
    >
      {several
        ? statement
        : <Link component={RouterLink} to={`/relations/${finding.relation_ids[0]}`} color="inherit">{statement}</Link>}
    </Line>
  );
}

function ChangeLine({ change }: { change: WatchChange }) {
  const { t } = useTranslation();
  const statement = useStatement(change);
  return (
    <Line
      badges={(
        <>
          <DirectionBadge direction={change.previous_direction} />
          <span aria-hidden>→</span>
          <Box component="span" sx={visuallyHidden}>{t("watch.becomes", "becomes")}</Box>
          <DirectionBadge direction={change.direction} />
        </>
      )}
    >
      <Link component={RouterLink} to={`/relations/${change.relation_id}`} color="inherit">{statement}</Link>
    </Line>
  );
}

function Item({ source, date, lines, shown, moreKey }: {
  source: WatchSource;
  date: string | null;
  lines: ReactNode[];
  shown: number;
  moreKey: "watch.more_findings" | "watch.more_changes";
}) {
  const { t, i18n } = useTranslation();
  const [all, setAll] = useState(false);
  const details = [
    date ? watchDate(date).toLocaleDateString(i18n.language, { day: "numeric", month: "long", year: "numeric" }) : source.year,
    source.journal,
    source.study_design && source.study_design !== "withdrawn" && t(`watch.design.${source.study_design}`, { defaultValue: source.study_design.replace(/_/g, " ") }),
  ].filter(Boolean).join(" · ");
  const hidden = lines.length - shown;
  return (
    <ListItem
      divider
      sx={{ display: "block", px: { xs: 2, sm: 3 }, py: 2, overflowWrap: "anywhere", "&:last-of-type": { borderBottom: 0 } }}
    >
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, lineHeight: 1.4 }}>
        <Link component={RouterLink} to={`/sources/${source.id}`}>{source.title}</Link>
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{details}</Typography>
      {source.publication_notice && (
        <Typography
          variant="body2"
          sx={{ mt: 0.25, fontWeight: 700, color: source.publication_notice.status === "concern" ? "warning.dark" : "error.main" }}
        >
          {t(`publication_notice.${source.publication_notice.status}`)}
        </Typography>
      )}
      {lines.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t("watch.no_finding", "No finding extracted.")}</Typography>
      ) : (
        <Stack component="ul" spacing={1} sx={{ listStyle: "none", p: 0, m: 0, mt: 1.25 }}>
          {all ? lines : lines.slice(0, shown)}
        </Stack>
      )}
      {hidden > 0 && (
        <Button size="small" sx={{ mt: 1, ml: -0.75 }} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("watch.less", "Show less") : t(moreKey, { count: hidden })}
        </Button>
      )}
    </ListItem>
  );
}

export function PublicationItem({ publication }: { publication: WatchPublication }) {
  return (
    <Item
      source={publication.source}
      date={publication.source.pubmed_date}
      shown={2}
      moreKey="watch.more_findings"
      lines={publication.findings.map((finding) => <FindingLine key={finding.relation_ids[0]} finding={finding} />)}
    />
  );
}

export function ReadingItem({ reading }: { reading: WatchReading }) {
  return (
    <Item
      source={reading.source}
      date={reading.changes[0].changed_at}
      shown={3}
      moreKey="watch.more_changes"
      lines={reading.changes.map((change) => <ChangeLine key={change.relation_id} change={change} />)}
    />
  );
}
