import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Box, Button, FormControlLabel, Link, List, MenuItem, Radio, RadioGroup, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import ShareRoundedIcon from "@mui/icons-material/ShareRounded";

import { listWatchPublications, listWatchReadings, WATCH_DESIGNS, WATCH_PERIODS } from "../api/watch";
import type { WatchChosenSubject, WatchFilters, WatchPeriod, WatchSubject } from "../api/watch";
import { NarrowerSubjects } from "../components/watch/NarrowerSubjects";
import { SubjectPicker } from "../components/watch/SubjectPicker";
import type { ChosenSubject } from "../components/watch/SubjectPicker";
import { PublicationItem, ReadingItem } from "../components/watch/WatchItems";
import { EmptyState, ErrorState, LoadingState, PageHeader, SectionCard } from "../components/ui";
import { useWatchPages } from "../hooks/useWatchPages";
import { subjectLabel, watchDate } from "../utils/watchPresentation";
import { useNotification } from "../notifications/NotificationContext";

const DEFAULT_MONTHS: WatchPeriod = 3;
type ViewName = "publications" | "readings";

/** The whole selection lives in the address: the link alone reopens it. */
function readFilters(params: URLSearchParams): WatchFilters {
  const months = Number(params.get("months")) as WatchPeriod;
  const design = params.get("design") ?? "";
  return {
    subjects: [...new Set((params.get("subjects") ?? "").split(",").filter(Boolean))],
    link: params.get("link") === "all" ? "all" : "any",
    narrower: params.get("narrower") !== "no",
    months: WATCH_PERIODS.includes(months) ? months : DEFAULT_MONTHS,
    design: (WATCH_DESIGNS as readonly string[]).includes(design) ? design : "",
  };
}

function writeFilters(filters: WatchFilters, view: ViewName): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.subjects.length) params.set("subjects", filters.subjects.join(","));
  if (filters.subjects.length > 1 && filters.link === "all") params.set("link", "all");
  if (filters.subjects.length && !filters.narrower) params.set("narrower", "no");
  if (filters.months !== DEFAULT_MONTHS) params.set("months", String(filters.months));
  if (filters.design) params.set("design", filters.design);
  if (view === "readings") params.set("view", view);
  return params;
}

function pubmedSearch(subjects: WatchSubject[], link: string, since: string): string {
  const names = subjects.map((s) => `"${s.display_names.en ?? s.slug.replace(/-/g, " ")}"[tiab]`);
  const term = `(${names.join(link === "all" ? " AND " : " OR ")}) AND ${since.replace(/-/g, "/")}:3000[edat]`;
  return `https://pubmed.ncbi.nlm.nih.gov/?sort=date&term=${encodeURIComponent(term)}`;
}

/** Nothing in the period: offers the shortest longer one that has something. */
function EmptyPeriod({ view, filters, onChange }: {
  view: ViewName; filters: WatchFilters; onChange: (change: Partial<WatchFilters>) => void;
}) {
  const { t } = useTranslation();
  const [wider, setWider] = useState<{ months: WatchPeriod; count: number } | null>(null);
  const key = JSON.stringify(filters);

  useEffect(() => {
    let active = true;
    setWider(null);
    const current = JSON.parse(key) as WatchFilters;
    const longer = WATCH_PERIODS.filter((months) => months > current.months);
    Promise.all(longer.map(async (months) => {
      const wanted = { ...current, months };
      return view === "publications"
        ? (await listWatchPublications(wanted, 1, 0)).total
        : (await listWatchReadings(wanted, 1, 0)).change_total;
    })).then((counts) => {
      const first = counts.findIndex((count) => count > 0);
      if (active && first >= 0) setWider({ months: longer[first], count: counts[first] });
    }).catch(() => undefined); // Only the shortcut is missing: the period can still be changed above.
    return () => { active = false; };
  }, [key, view]);

  let action: ReactNode;
  if (wider) {
    action = (
      <Button variant="outlined" onClick={() => onChange({ months: wider.months })}>
        {t("watch.widen", {
          defaultValue: "Over {{period}}: {{total}}", period: t(`watch.months.${wider.months}`), total: wider.count,
        })}
      </Button>
    );
  } else if (filters.link === "all" && filters.subjects.length > 1) {
    action = <Button variant="outlined" onClick={() => onChange({ link: "any" })}>{t("watch.try_any", "Search any of these subjects")}</Button>;
  } else if (filters.design) {
    action = <Button variant="outlined" onClick={() => onChange({ design: "" })}>{t("watch.all_designs", "All study types")}</Button>;
  }
  return (
    <SectionCard>
      <EmptyState
        title={view === "publications"
          ? t("watch.no_publication", "No publication in this period.")
          : t("watch.no_reading", "No changed reading in this period.")}
        action={action}
      />
    </SectionCard>
  );
}

/** Consecutive items of one month, under its name. */
function Months<Item>({ items, dateOf, heading, children }: {
  items: Item[]; dateOf: (item: Item) => string | null; heading?: (month: string) => string; children: (item: Item) => ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const groups: { name: string; items: Item[] }[] = [];
  for (const item of items) {
    const date = dateOf(item);
    const name = date
      ? (heading ?? String)(watchDate(date).toLocaleDateString(i18n.language, { month: "long", year: "numeric" }))
      : t("watch.unknown_date", "Exact date unknown");
    const last = groups[groups.length - 1];
    if (last?.name === name) last.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups.map((group) => (
    <Box key={group.name} sx={{ mb: 3 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1, "&::first-letter": { textTransform: "uppercase" } }}>
        {group.name}
      </Typography>
      <SectionCard flush><List disablePadding>{group.items.map(children)}</List></SectionCard>
    </Box>
  ));
}

export function WatchView() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { showSuccess, showError } = useNotification();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const view: ViewName = params.get("view") === "readings" ? "readings" : "publications";
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [named, setNamed] = useState<Record<string, WatchChosenSubject>>({});

  const publications = useWatchPages(listWatchPublications, filters);
  const readings = useWatchPages(listWatchReadings, filters);
  const current = view === "publications" ? publications : readings;

  const update = (change: Partial<WatchFilters>, to: ViewName = view) => {
    setParams(writeFilters({ ...filters, ...change }, to));
  };

  // A shared link only carries slugs: the answer brings the names and subtypes. They are kept
  // while the next answer loads, so that the controls stay in place.
  const answered = publications.page?.subjects ?? readings.page?.subjects;
  useEffect(() => {
    if (answered) setNamed((all) => ({ ...all, ...Object.fromEntries(answered.map((s) => [s.slug, s])) }));
  }, [answered]);
  const known = filters.subjects.flatMap((slug) => named[slug] ?? []);
  const narrower = [...new Map(known.flatMap((s) => s.narrower).map((s) => [s.slug, s])).values()]
    .filter((s) => !filters.subjects.includes(s.slug));
  const chosen: ChosenSubject[] = filters.subjects.map((slug) => {
    const subject = named[slug];
    return {
      slug,
      label: (subject && subjectLabel(subject, language)) ?? picked[slug] ?? subjectLabel({ slug, display_names: {} }, language),
    };
  });

  const share = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function" && window.matchMedia?.("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showSuccess(t("watch.copied", "Link copied"));
    } catch {
      showError(t("watch.copy_failed", "The link could not be copied. It is in the address bar."));
    }
  };

  const errorMessage = (error: unknown) => {
    const { code, context } = error as { code?: string; context?: { entity_id?: string } };
    if (code === "ENTITY_NOT_FOUND") {
      return t("watch.unknown_subject", {
        defaultValue: "The subject “{{name}}” no longer exists. Remove it to see the others.",
        name: context?.entity_id ?? "",
      });
    }
    return error instanceof Error ? error.message : t("common.error", "An error occurred");
  };

  let body: ReactNode;
  if (current.items.length > 0) {
    body = (
      <>
        {view === "publications" ? (
          <Months items={publications.items} dateOf={(item) => item.source.pubmed_date}>
            {(item) => <PublicationItem key={item.source.id} publication={item} />}
          </Months>
        ) : (
          <Months
            items={readings.items} dateOf={(item) => item.changes[0].changed_at}
            heading={(month) => t("watch.corrected_in", { defaultValue: "Corrected in {{month}}", month })}
          >
            {(item) => <ReadingItem key={item.source.id} reading={item} />}
          </Months>
        )}
        {current.loading && <LoadingState />}
        {current.error != null && <ErrorState message={errorMessage(current.error)} onRetry={() => void current.loadMore()} />}
        {current.hasMore && !current.loading && current.error == null && (
          <Box sx={{ textAlign: "center", mb: 3 }}>
            <Button variant="outlined" onClick={() => void current.loadMore()}>{t("common.load_more", "Load More")}</Button>
          </Box>
        )}
      </>
    );
  } else if (current.loading) {
    body = <SectionCard><LoadingState variant="rows" /></SectionCard>;
  } else if (current.error != null) {
    body = <SectionCard><ErrorState message={errorMessage(current.error)} onRetry={() => void current.loadMore()} /></SectionCard>;
  } else {
    body = <EmptyPeriod view={view} filters={filters} onChange={update} />;
  }

  const count = (value: number | undefined) => (value === undefined ? "" : ` ${value.toLocaleString(language)}`);

  return (
    <>
      <PageHeader
        title={t("nav.watch", "Follow what is new")}
        subtitle={t("watch.description", "Recent publications on your subjects, and what they report.")}
        actions={(
          <Button variant="outlined" size="small" startIcon={<ShareRoundedIcon />} onClick={() => void share()}>
            {t("watch.share", "Share")}
          </Button>
        )}
      />
      <Box sx={{ display: "grid", gap: 1.5, mb: 1.5, gridTemplateColumns: { xs: "1fr 1fr", md: "minmax(0, 1fr) 160px 220px" } }}>
        <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, minWidth: 0 }}>
          <SubjectPicker
            value={chosen}
            onChange={(subjects) => {
              setPicked((labels) => ({ ...labels, ...Object.fromEntries(subjects.map((s) => [s.slug, s.label])) }));
              update({ subjects: subjects.map((s) => s.slug) });
            }}
          />
        </Box>
        <TextField
          select size="small" label={t("watch.period", "Period")} value={filters.months}
          onChange={(event) => update({ months: Number(event.target.value) as WatchPeriod })}
        >
          {WATCH_PERIODS.map((months) => <MenuItem key={months} value={months}>{t(`watch.months.${months}`)}</MenuItem>)}
        </TextField>
        <TextField
          select size="small" label={t("watch.design_label", "Study type")} value={filters.design}
          onChange={(event) => update({ design: event.target.value })}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">{t("watch.all_designs", "All study types")}</MenuItem>
          {WATCH_DESIGNS.map((design) => <MenuItem key={design} value={design}>{t(`watch.design.${design}`)}</MenuItem>)}
        </TextField>
      </Box>
      {filters.subjects.length > 1 && (
        <RadioGroup
          row aria-label={t("watch.link_label", "How the subjects are linked")} value={filters.link}
          onChange={(event) => update({ link: event.target.value as WatchFilters["link"] })}
        >
          <FormControlLabel value="any" control={<Radio size="small" />} label={t("watch.link_any", "Any of these subjects")} />
          <FormControlLabel value="all" control={<Radio size="small" />} label={t("watch.link_all", "Linked in one finding")} />
        </RadioGroup>
      )}
      {narrower.length > 0 && (
        <NarrowerSubjects
          key={filters.subjects.join()} subjects={narrower} included={filters.narrower}
          onChange={(included) => update({ narrower: included })}
        />
      )}
      <Tabs
        value={view} onChange={(_, next: ViewName) => update({}, next)} sx={{ mb: 2 }}
        aria-label={t("nav.watch", "Follow what is new")}
      >
        <Tab
          value="publications" id="watch-tab-publications" aria-controls="watch-panel"
          label={`${t("watch.publications", "Publications")}${count(publications.page?.total)}`}
        />
        <Tab
          value="readings" id="watch-tab-readings" aria-controls="watch-panel"
          label={`${t("watch.readings", "Changed readings")}${count(readings.page?.change_total)}`}
        />
      </Tabs>
      <Box id="watch-panel" role="tabpanel" aria-labelledby={`watch-tab-${view}`}>
        {view === "readings" && (
          <Typography variant="body2" sx={{ mb: 2 }}>
            {t("watch.readings_note", "A changed reading corrects the direction given to a finding already recorded. It is not a new study.")}
          </Typography>
        )}
        {body}
      </Box>
      {view === "publications" && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          {t("watch.publications_note", "Only publications already in the database are listed, at the date they entered PubMed.")}
          {known.length > 0 && publications.page && (
            <>
              {" "}
              <Link href={pubmedSearch(known, filters.link, publications.page.since)} target="_blank" rel="noopener noreferrer">
                {t("watch.pubmed", "Look for others on PubMed")}
              </Link>
            </>
          )}
        </Typography>
      )}
    </>
  );
}
