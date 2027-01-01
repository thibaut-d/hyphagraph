import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Stack, Typography } from "@mui/material";

import { submitBugReport } from "../api/bugReport";
import { useAuthContext } from "../auth/AuthContext";
import { CaptchaField } from "../components/report/CaptchaField";
import { useCaptcha } from "../components/report/useCaptcha";
import { AuthCard, LabelledField } from "../components/ui";
import { siteDisplayName } from "../config/site";
import { ErrorCode, parseError } from "../utils/errorHandler";

/** Public contact form. Messages join the reports; no address is shown to robots. */
export function ContactView() {
  const { t, i18n } = useTranslation();
  const { user, loading } = useAuthContext();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captcha = useCaptcha(!loading && !user, setError);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      setError(t("contact.email_required", "Enter your email address so that we can reply."));
      return;
    }
    if (message.trim().length < 10) {
      setError(t("contact.message_too_short", "Write a message of at least 10 characters."));
      return;
    }
    if (!user && !captcha.answer.trim()) {
      setError(t("bug_report.captcha_required", "Please answer the CAPTCHA."));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await submitBugReport({
        kind: "contact",
        message: message.trim(),
        contact_email: email.trim(),
        language: i18n.language?.slice(0, 2),
        ...(!user &&
          captcha.challenge && {
            captcha_token: captcha.challenge.token,
            captcha_answer: captcha.answer.trim(),
          }),
      });
      setSent(true);
    } catch (err) {
      const { code, field } = parseError(err);
      if (field === "captcha_answer") {
        captcha.reload();
        setError(t("bug_report.captcha_wrong", "Check the calculation, then send again."));
      } else if (field?.endsWith("contact_email")) {
        setError(t("contact.email_invalid", "Check your email address."));
      } else if (code === ErrorCode.RATE_LIMIT_EXCEEDED) {
        setError(t("contact.too_many", "Too many messages at once. Try again in a minute."));
      } else {
        setError(t("contact.error", "Your message could not be sent. Please try again."));
      }
    } finally {
      setSending(false);
    }
  };

  const title = t("contact.title", "Write to us");
  if (sent)
    return (
      <AuthCard title={title}>
        <Alert severity="success">
          {t(
            "contact.success",
            "Thank you, your message has arrived. We will reply by email. Remember to check your spam folder.",
          )}
        </Alert>
      </AuthCard>
    );

  return (
    <AuthCard
      title={title}
      subtitle={t("contact.intro", {
        defaultValue:
          "A question about {{site}}, a collaboration, a study to suggest? Write to us.",
        site: siteDisplayName,
      })}
    >
      <Stack component="form" spacing={2.5} onSubmit={handleSubmit} noValidate>
        <LabelledField
          id="contact-email"
          label={t("contact.email_label", "Your email (so that we can reply)")}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={sending}
          slotProps={{ htmlInput: { maxLength: 320 } }}
        />
        <LabelledField
          id="contact-message"
          label={t("contact.message_label", "Your message")}
          multiline
          minRows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={sending}
          slotProps={{ htmlInput: { maxLength: 4000 } }}
          helperText={`${message.length}/4000`}
        />
        {!loading && !user && <CaptchaField captcha={captcha} disabled={sending} />}
        <Typography variant="body2" color="text.secondary">
          {t("contact.privacy", {
            defaultValue:
              "{{site}} does not give medical advice. Do not include any information that could identify a patient. Your email address is erased 90 days after your request is closed.",
            site: siteDisplayName,
          })}
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={sending || loading || (!user && !captcha.challenge)}
        >
          {sending ? t("common.submitting", "Submitting…") : t("contact.submit", "Send")}
        </Button>
      </Stack>
    </AuthCard>
  );
}
