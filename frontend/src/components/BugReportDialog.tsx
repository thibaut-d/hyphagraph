import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  submitBugReport,
  type ReportKind,
  type ReportOrigin,
  type ReportSubject,
} from "../api/bugReport";
import { useAuthContext } from "../auth/AuthContext";
import { ErrorCode, parseError } from "../utils/errorHandler";
import { CaptchaField } from "./report/CaptchaField";
import { useCaptcha } from "./report/useCaptcha";

interface BugReportDialogProps {
  open: boolean;
  onClose: () => void;
  /** Set when the report was opened from a reading */
  subject?: ReportSubject;
  origin?: ReportOrigin;
}

export function BugReportDialog({ open, onClose, subject, origin = "reader" }: BugReportDialogProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuthContext();

  const [kind, setKind] = useState<ReportKind | "">("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setKind(subject ? "content" : "");
    setMessage("");
    setContact("");
    setError(null);
    setSuccess(false);
  }, [open, subject]);

  // Separate from the reset: the session can load or expire while a message is being written.
  const anonymous = !user;
  const captcha = useCaptcha(open && anonymous, setError, subject);

  const handleSubmit = async () => {
    if (!kind) {
      setError(t("bug_report.kind_required", "Choose what your message is about."));
      return;
    }
    if (message.trim().length < 10) {
      setError(
        t("bug_report.message_too_short", "Please describe the issue in at least 10 characters."),
      );
      return;
    }
    if (!user && (!captcha.challenge || !captcha.answer.trim())) {
      setError(t("bug_report.captcha_required", "Please answer the CAPTCHA."));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await submitBugReport({
        kind,
        // Only when it differs: an API from before this release refuses unknown fields.
        ...(origin !== "reader" && { origin }),
        message: message.trim(),
        contact_email: contact.trim() || undefined,
        language: i18n.language?.slice(0, 2),
        subject,
        page_url: window.location.href.slice(0, 2048),
        user_agent: navigator.userAgent.slice(0, 512),
        ...(anonymous &&
          captcha.challenge && {
            captcha_token: captcha.challenge.token,
            captcha_answer: captcha.answer.trim(),
          }),
      });
      setSuccess(true);
    } catch (err) {
      const { code, field } = parseError(err);
      if (field === "captcha_answer") {
        captcha.reload();
        setError(t("bug_report.captcha_wrong", "Check the calculation, then send again."));
      } else if (field?.endsWith("contact_email")) {
        setError(t("bug_report.contact_invalid", "Check the email address or leave it empty."));
      } else if (code === ErrorCode.RATE_LIMIT_EXCEEDED) {
        setError(t("bug_report.too_many", "Too many reports at once. Try again in a minute."));
      } else {
        setError(t("bug_report.submit_error", "Failed to submit report. Please try again."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!submitting) onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="bug-report-title"
    >
      <DialogTitle id="bug-report-title">{t("bug_report.title", "Report a problem")}</DialogTitle>
      <DialogContent>
        {success ? (
          <Alert severity="success" sx={{ mt: 1 }}>
            {t("bug_report.success", "Thank you! Your report has been submitted.")}
          </Alert>
        ) : (
          <Stack spacing={2} sx={{ mt: 1 }}>
            {subject && (
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {t("bug_report.about", "About:")} <strong>{subject.title}</strong>
              </Typography>
            )}
            {origin === "ai_assisted" && (
              <Alert severity="info">
                {t(
                  "bug_report.ai_hint",
                  "Paste the text prepared by your assistant, check it, then send it yourself.",
                )}
              </Alert>
            )}
            <FormControl disabled={submitting}>
              <FormLabel id="bug-report-kind">
                {t("bug_report.kind_label", "What is it about?")}
              </FormLabel>
              <RadioGroup
                row
                aria-labelledby="bug-report-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as ReportKind)}
              >
                <FormControlLabel
                  value="bug"
                  control={<Radio />}
                  label={t("bug_report.kind_bug", "Bug")}
                />
                <FormControlLabel
                  value="suggestion"
                  control={<Radio />}
                  label={t("bug_report.kind_suggestion", "Suggestion")}
                />
                <FormControlLabel
                  value="content"
                  control={<Radio />}
                  label={t("bug_report.kind_content", "Inaccurate content")}
                />
              </RadioGroup>
            </FormControl>
            <TextField
              label={t("bug_report.message_label", "Your message")}
              multiline
              minRows={4}
              fullWidth
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 4000 } }}
              disabled={submitting}
              helperText={`${message.length}/4000`}
            />
            <TextField
              type="email"
              autoComplete="email"
              label={t("bug_report.contact_label", "Email for a reply (optional)")}
              fullWidth
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 320 } }}
              disabled={submitting}
              helperText={t(
                "bug_report.contact_hint",
                "Erased 90 days after the report is closed.",
              )}
            />

            {!user && <CaptchaField captcha={captcha} disabled={submitting} />}

            <Typography variant="body2" color="text.secondary">
              {t(
                "bug_report.privacy",
                "The page address and your browser version are sent with the message. Do not include any information that could identify a patient.",
              )}
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={submitting}>
          {success ? t("common.close", "Close") : t("common.cancel", "Cancel")}
        </Button>
        {!success && (
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={submitting || (!user && !captcha.challenge)}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {submitting
              ? t("common.submitting", "Submitting…")
              : t("bug_report.submit", "Submit Report")}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
