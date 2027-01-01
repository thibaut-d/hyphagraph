import { apiFetch } from "./client";

export type ReportKind = "bug" | "suggestion" | "content" | "contact";
/** ai_assisted: text prepared by the reader's own assistant, sent by the reader. */
export type ReportOrigin = "reader" | "ai_assisted";
export type ReportStatus = "new" | "in_progress" | "fixed" | "declined";

/** The exact reading a report is about. */
export interface ReportSubject {
  type: "consultation" | "synthesis" | "finding" | "claim" | "study";
  id: string;
  version?: string;
  title: string;
}

export interface CaptchaChallenge {
  token: string;
  /** A bare operation such as "6 - 3" */
  question: string;
}

export interface BugReportPayload {
  kind: ReportKind;
  origin?: ReportOrigin;
  message: string;
  contact_email?: string;
  language?: string;
  subject?: ReportSubject;
  page_url?: string;
  user_agent?: string;
  captcha_token?: string;
  captcha_answer?: string;
}

export interface BugReportRead {
  id: string;
  user_id: string | null;
  user_email: string | null;
  /** null for reports received before kinds existed */
  kind: ReportKind | null;
  origin: ReportOrigin;
  message: string;
  contact_email: string | null;
  language: string | null;
  subject_type: string | null;
  subject_id: string | null;
  subject_version: string | null;
  subject_title: string | null;
  page_url: string | null;
  user_agent: string | null;
  created_at: string;
  status: ReportStatus;
  internal_note: string | null;
  resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
}

export interface BugReportPage {
  items: BugReportRead[];
  total: number;
  /** New and in progress */
  open_count: number;
  counts: Record<ReportStatus, number>;
}

export interface BugReportFilters {
  page: number;
  page_size: number;
  kind?: ReportKind | "unclassified";
  status?: ReportStatus | "open";
  origin?: ReportOrigin;
}

export function getCaptcha(): Promise<CaptchaChallenge> {
  return apiFetch<CaptchaChallenge>("/bug-reports/captcha", { method: "GET" });
}

export function submitBugReport(payload: BugReportPayload): Promise<BugReportRead> {
  return apiFetch<BugReportRead>("/bug-reports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listBugReports(filters: BugReportFilters): Promise<BugReportPage> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined) query.set(key, String(value));
  return apiFetch<BugReportPage>(`/bug-reports?${query}`);
}

export async function countOpenReports(): Promise<number> {
  return (await listBugReports({ page: 1, page_size: 1 })).open_count;
}

export function updateBugReport(
  id: string,
  changes: { status?: ReportStatus; internal_note?: string },
): Promise<BugReportRead> {
  return apiFetch<BugReportRead>(`/bug-reports/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}
