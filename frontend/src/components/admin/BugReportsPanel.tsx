import { useCallback, useEffect, useState } from "react";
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
  setBugReportResolved,
  type BugReportFilters,
  type BugReportPage,
  type BugReportRead,
} from "../../api/bugReport";
import { usePageErrorHandler } from "../../hooks/usePageErrorHandler";

const KINDS = {
  bug: "Bug",
  suggestion: "Suggestion",
  content: "Inaccurate content",
  unclassified: "Unclassified",
} as const;
type Kind = keyof typeof KINDS;
type State = "open" | "resolved";

const PAGE_SIZE = 25;

export function BugReportsPanel() {
  const handlePageError = usePageErrorHandler();
  const [kind, setKind] = useState<Kind | "all">("all");
  const [state, setState] = useState<State | "all">("open");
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
      resolved: state === "all" ? undefined : state === "resolved",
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
  }, [page, kind, state, version, handlePageError]);

  const toggle = useCallback(
    async (report: BugReportRead) => {
      try {
        await setBugReportResolved(report.id, !report.resolved);
        setVersion((v) => v + 1);
      } catch (err) {
        setError(handlePageError(err, "Failed to update report").userMessage);
      }
    },
    [handlePageError],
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
            setState(e.target.value as State | "all");
            setPage(0);
          }}
          sx={{ minWidth: 130 }}
        >
          <MenuItem value="all">All</MenuItem>
          <MenuItem value="open">Open</MenuItem>
          <MenuItem value="resolved">Resolved</MenuItem>
        </TextField>
        {data && (
          <>
            <Chip label={`Open: ${data.open_count}`} color="warning" size="small" />
            <Chip label={`Resolved: ${data.resolved_count}`} color="success" size="small" />
          </>
        )}
      </Stack>
      {!data && !error && <Typography>Loading…</Typography>}
      {data && (
        <>
          <Stack divider={<Divider />}>
            {data.items.map((report) => (
              <Report key={report.id} report={report} toggle={toggle} />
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
  toggle,
}: {
  report: BugReportRead;
  toggle: (report: BugReportRead) => void;
}) {
  // Older rows were stored without checking the address scheme.
  const link = report.page_url && /^https?:\/\//.test(report.page_url) ? report.page_url : null;
  const subject = [report.subject_type, report.subject_id, report.subject_version]
    .filter(Boolean)
    .join(" · ");
  return (
    <Stack component="article" gap={1} py={2} sx={{ overflowWrap: "anywhere" }}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Chip size="small" label={KINDS[report.kind ?? "unclassified"]} />
        <Chip
          size="small"
          label={report.resolved ? "Resolved" : "Open"}
          color={report.resolved ? "success" : "warning"}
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
      <Button size="small" sx={{ alignSelf: "start" }} onClick={() => toggle(report)}>
        {report.resolved ? "Reopen" : "Mark as resolved"}
      </Button>
    </Stack>
  );
}
