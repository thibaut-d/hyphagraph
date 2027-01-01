import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Button, Link, Stack, TextField, Typography,
} from "@mui/material";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";

import { readConcepts } from "../api/agent";
import type { Concept, Concepts } from "../api/agent";
import { PageHeader, SectionCard } from "../components/ui";
import { useNotification } from "../notifications/NotificationContext";
import { agentPrompt } from "../utils/agentPrompt";
import type { AgentLanguage } from "../utils/agentPrompt";

const TYPING_PAUSE_MS = 600;
const MIN_LENGTH = 2;
const MAX_LENGTH = 500;

const names = (concepts: Concept[]) => concepts.map((concept) => concept.name).join(", ");

/** What the site understood, before the visitor sends the question to their assistant. */
function Preview({ question, language }: { question: string; language: AgentLanguage }) {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState<{ question: string; found: Concepts | null } | null>(null);

  useEffect(() => {
    if (question.length < MIN_LENGTH) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      readConcepts(question, language).then(
        (found) => { if (active) setAnswer({ question, found }); },
        () => { if (active) setAnswer({ question, found: null }); },
      );
    }, TYPING_PAUSE_MS);
    return () => { active = false; clearTimeout(timer); };
  }, [question, language]);

  const checking = question.length >= MIN_LENGTH && answer?.question !== question;
  let lines: string[] = [];
  if (question.length >= MIN_LENGTH && answer && !checking) {
    if (!answer.found) lines = [t("chat.preview_failed")];
    else {
      const { concepts, ambiguous, ignored, nearby } = answer.found;
      if (concepts.length) lines.push(t("chat.recognised", { names: names(concepts) }));
      for (const term of ambiguous) {
        lines.push(t("chat.ambiguous", { term: term.matched, names: names(term.candidates) }));
      }
      if (!concepts.length && !ambiguous.length) lines.push(t("chat.none"));
      if (ignored.length) lines.push(t("chat.unused", { words: ignored.join(", ") }));
      if (nearby.length) lines.push(t("chat.nearby", { names: names(nearby) }));
    }
  }
  return (
    <Box sx={{ minHeight: 24 }}>
      {/* Outside the status: a screen reader would say it at each pause in typing. */}
      {checking && <Typography variant="body2">{t("chat.checking")}</Typography>}
      <Box role="status">
        {lines.map((line) => <Typography key={line} variant="body2" sx={{ overflowWrap: "anywhere" }}>{line}</Typography>)}
      </Box>
    </Box>
  );
}

/** Ask one's own AI assistant, which reads the base through /api/agent. */
export function ChatView() {
  const { t, i18n } = useTranslation();
  const language: AgentLanguage = i18n.language?.startsWith("fr") ? "fr" : "en";
  const { showSuccess, showError } = useNotification();
  const [text, setText] = useState("");
  const [refused, setRefused] = useState(false);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const question = text.trim();
  const prompt = agentPrompt(question, language);

  const mcpAddress = `${window.location.origin}/api/mcp`;

  useEffect(() => {
    if (refused) promptField.current?.focus();
  }, [refused]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setRefused(false);
      showSuccess(t("chat.copied"));
    } catch {
      setRefused(true);
      showError(t("chat.copy_failed"));
    }
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(mcpAddress);
      showSuccess(t("chat.mcp_copied"));
    } catch {
      showError(t("chat.mcp_failed"));
    }
  };

  return (
    <>
      <PageHeader title={t("chat.title")} subtitle={t("chat.description")} />
      <Stack spacing={2}>
        <SectionCard>
          <Stack spacing={2} alignItems="flex-start">
            <Box component="ol" aria-label={t("chat.how")} sx={{ m: 0, pl: 2.5 }}>
              {["copy", "paste", "check"].map((step) => (
                <Typography key={step} component="li" sx={{ mb: 0.5 }}>{t(`chat.step_${step}`)}</Typography>
              ))}
            </Box>
            <TextField
              fullWidth multiline minRows={2} label={t("chat.question")} placeholder={t("chat.placeholder")}
              helperText={t("chat.privacy")} value={text} onChange={(event) => setText(event.target.value)}
              slotProps={{ htmlInput: { maxLength: MAX_LENGTH }, inputLabel: { shrink: true } }}
            />
            <Preview question={question} language={language} />
            <Button
              variant="contained" startIcon={<ContentCopyRoundedIcon />} disabled={question.length < MIN_LENGTH}
              onClick={() => void copy()}
            >
              {t("chat.copy")}
            </Button>
            {refused && (
              <TextField
                fullWidth multiline maxRows={12} label={t("chat.prompt")} value={prompt}
                inputRef={promptField}
                onFocus={(event) => event.target.select()} slotProps={{ htmlInput: { readOnly: true } }}
              />
            )}
          </Stack>
        </SectionCard>
        <SectionCard>
          <Accordion
            disableGutters elevation={0} sx={{ bgcolor: "transparent", "&::before": { display: "none" } }}
            slotProps={{ heading: { component: "h2" }, transition: { unmountOnExit: true } }}
          >
            <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0, minHeight: 44 }}>
              <Typography component="span" fontWeight={700}>{t("chat.mcp_title")}</Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ px: 0 }}>
              <Typography sx={{ mb: 1 }}>{t("chat.mcp_text")}</Typography>
              <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mb: 1 }}>
                <Typography component="code" sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{mcpAddress}</Typography>
                <Button size="small" variant="outlined" startIcon={<ContentCopyRoundedIcon />} onClick={() => void copyAddress()}>
                  {t("chat.mcp_copy")}
                </Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">{t("chat.mcp_who")}</Typography>
              <Link href={`/api/agent?lang=${language}`} target="_blank" rel="noopener noreferrer" variant="body2">
                {t("chat.guide")}
              </Link>
            </AccordionDetails>
          </Accordion>
        </SectionCard>
      </Stack>
    </>
  );
}
