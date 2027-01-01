import { useCallback, useContext, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  Divider,
  Link,
  MenuItem,
  Paper,
  Stack,
  TablePagination,
  TextField,
  Typography,
} from "@mui/material";

import {
  listBugReports,
  updateBugReport,
  type BugReportFilters,
  type BugReportPage,
  type BugReportRead,
  type ReportOrigin,
  type ReportStatus,
} from "../../api/bugReport";
import { OpenReportsContext } from "../report/openReports";
import { usePageErrorHandler } from "../../hooks/usePageErrorHandler";

const KINDS = {
  bug: "Bug",
  suggestion: "Suggestion",
  content: "Inaccurate content",
  contact: "Contact",
  unclassified: "Unclassified",
} as const;
type Kind = keyof typeof KINDS;

const ORIGINS = { reader: "Written by the reader", ai_assisted: "With an AI" } as const;

const STATUSES = {
  new: { label: "New", color: "warning" },
  in_progress: { label: "In progress", color: "info" },
  fixed: { label: "Fixed", color: "success" },
  declined: { label: "Not planned", color: "default" },
} as const;
type Changes = Parameters<typeof updateBugReport>[1];

const PAGE_SIZE = 25;

export function BugReportsPanel() {
  const handlePageError = usePageErrorHandler();
  const [kind, setKind] = useState<Kind | "all">("all");
  const [state, setState] = useState<ReportStatus | "open" | "all">("open");
  const [origin, setOrigin] = useState<ReportOrigin | "all">("all");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<BugReportPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const filters: BugReportFilters = {
      page: page + 1,
      page_size: PAGE_SIZE,
      kind: kind === "all" ? undefined : kind,
      status: state === "all" ? undefined : state,
      origin: origin === "all" ? undefined : origin,
    };
    listBugReports(filters)
      .then((result) => {
        if (!current) return;
        // Closing the last report of the last page leaves that page empty.
        if (!result.items.length && page > 0) setPage(page - 1);
        else setData(result);
        setError(null);
      })
      .catch((err) => {
        if (current) setError(handlePageError(err, "Failed to load reports").userMessage);
      });
    return () => {
      current = false;
    };
  }, [page, kind, state, origin, version, handlePageError]);

  const refreshOpenReports = useContext(OpenReportsContext);
  const update = useCallback(
    async (id: string, changes: Changes) => {
      try {
        await updateBugReport(id, changes);
        setVersion((v) => v + 1);
        refreshOpenReports();
      } catch (err) {
        setError(handlePageError(err, "Failed to update report").userMessage);
      }
    },
    [handlePageError, refreshOpenReports],
  );

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Bug Reports
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center" mt={2} mb={2}>
        <TextField
          select
          size="small"
          label="Kind"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as Kind | "all");
            setPage(0);
          }}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="all">All kinds</MenuItem>
          {Object.entries(KINDS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Status"
          value={state}
          onChange={(e) => {
            setState(e.target.value as ReportStatus | "open" | "all");
            setPage(0);
          }}
          sx={{ minWidth: 130 }}
        >
          <MenuItem value="all">All</MenuItem>
          <MenuItem value="open">Open</MenuItem>
          {Object.entries(STATUSES).map(([value, { label }]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Origin"
          value={origin}
          onChange={(e) => {
            setOrigin(e.target.value as ReportOrigin | "all");
            setPage(0);
          }}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="all">All origins</MenuItem>
          {Object.entries(ORIGINS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        {data &&
          Object.entries(STATUSES).map(([value, { label, color }]) => (
            <Chip
              key={value}
              label={`${label}: ${data.counts[value as ReportStatus]}`}
              color={color}
              size="small"
            />
          ))}
      </Stack>
      {!data && !error && <Typography>Loading…</Typography>}
      {data && (
        <>
          <Stack divider={<Divider />}>
            {data.items.map((report) => (
              <Report key={report.id} report={report} update={update} />
            ))}
          </Stack>
          {!data.items.length && (
            <Typography color="text.secondary">No reports for this selection</Typography>
          )}
          <TablePagination
            component="div"
            count={data.total}
            page={page}
            onPageChange={(_, next) => setPage(next)}
            rowsPerPage={PAGE_SIZE}
            rowsPerPageOptions={[PAGE_SIZE]}
          />
        </>
      )}
    </Paper>
  );
}

function Report({
  report,
  update,
}: {
  report: BugReportRead;
  update: (id: string, changes: Changes) => Promise<void>;
}) {
  const [note, setNote] = useState(report.internal_note ?? "");
  const [saving, setSaving] = useState(false);
  const save = async (changes: Changes) => {
    setSaving(true);
    await update(report.id, changes);
    setSaving(false);
  };
  // Older rows were stored without checking the address scheme.
  const link = report.page_url && /^https?:\/\//.test(report.page_url) ? report.page_url : null;
  const subject = [report.subject_type, report.subject_id, report.subject_version]
    .filter(Boolean)
    .join(" · ");
  return (
    <Stack component="article" gap={1} py={2} sx={{ overflowWrap: "anywhere" }}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Chip size="small" label={KINDS[report.kind ?? "unclassified"]} />
        {report.origin === "ai_assisted" && (
          <Chip size="small" variant="outlined" label="Reported with an AI" />
        )}
        <Chip
          size="small"
          label={STATUSES[report.status].label}
          color={STATUSES[report.status].color}
        />
        <Typography variant="body2" color="text.secondary">
          {new Date(report.created_at).toLocaleString()} ·{" "}
          {report.user_email ?? report.user_id ?? "Anonymous"}
          {report.language && ` · ${report.language}`}
        </Typography>
      </Stack>
      {report.subject_title && (
        <Stack>
          <Typography fontWeight={700}>{report.subject_title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {subject}
          </Typography>
        </Stack>
      )}
      <Typography sx={{ whiteSpace: "pre-wrap" }}>{report.message}</Typography>
      {report.contact_email && (
        <Typography variant="body2">
          Contact: <Link href={`mailto:${report.contact_email}`}>{report.contact_email}</Link>
        </Typography>
      )}
      {report.page_url && (
        <Typography variant="body2">
          {link ? (
            <Link href={link} target="_blank" rel="noopener noreferrer">
              {link}
            </Link>
          ) : (
            report.page_url
          )}
        </Typography>
      )}
      {report.user_agent && (
        <Typography variant="caption" color="text.secondary">
          {report.user_agent}
        </Typography>
      )}
      <Stack direction="row" gap={2} flexWrap="wrap" alignItems="start" mt={1}>
        <TextField
          select
          size="small"
          label="Status"
          value={report.status}
          disabled={saving}
          onChange={(e) => save({ status: e.target.value as ReportStatus })}
          sx={{ minWidth: 150 }}
        >
          {Object.entries(STATUSES).map(([value, { label }]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          multiline
          size="small"
          label="Internal note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 4000 } }}
          sx={{ flex: "1 1 240px" }}
        />
        <Button
          disabled={saving || note.trim() === (report.internal_note ?? "")}
          onClick={() => save({ internal_note: note })}
        >
          Save note
        </Button>
      </Stack>
    </Stack>
  );
}
