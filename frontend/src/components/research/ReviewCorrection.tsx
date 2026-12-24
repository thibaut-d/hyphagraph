import { useState } from 'react';
import { Alert, Box, Button, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { researchReviews, reviewPath, type ReviewDetail } from '../../api/researchReviews';
import type { InferenceRead } from '../../types/inference';
import type { PassageRead } from '../../types/relation';
import { SectionCard } from '../ui';
import { assertionText, originalPassage, publicationUrl } from './readingTrail';

interface Props {
  item: ReviewDetail;
  reading: InferenceRead;
  reload: () => Promise<void>;
}

function Evidence({ original, passage }: { original: string; passage: PassageRead }) {
  const { t, i18n } = useTranslation();
  const url = publicationUrl(passage.url);
  return (
    <Stack gap={1}>
      <Typography variant="subtitle2" color="text.secondary">
        {t('research.text')}
      </Typography>
      <Typography variant="body2">{original}</Typography>
      <Typography variant="subtitle2">
        {t('passage.original')} · {passage.locator}
      </Typography>
      <Typography
        component="blockquote"
        lang="en"
        sx={{ m: 0, bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}
      >
        {passage.excerpt}
      </Typography>
      <Typography variant="body2">
        {passage.note[i18n.language.startsWith('fr') ? 'fr' : 'en']}
      </Typography>
      {url && (
        <Link
          target="_blank"
          rel="noopener noreferrer"
          href={url}
          sx={{ py: 1, typography: 'body2' }}
        >
          DOI · {passage.doi}
        </Link>
      )}
    </Stack>
  );
}

export function ReviewCorrection({ item, reading, reload }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { correction, version } = item;
  const path = (id: string) => reviewPath({ ...item, id });
  if (!correction && !item.can_correct && !item.resubmitted_id) return null;
  if (!editing)
    return (
      <>
        {correction && (
          <SectionCard>
            <Stack gap={1.5} divider={<Divider />}>
              {correction.items.map(({ relation, wording, original, passage }) => (
                <Stack key={relation} gap={1}>
                  <Typography component="h2" fontWeight={700}>
                    {t(item.action === 'ready' ? 'correction.accepted' : 'correction.proposed')}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap' }}>{wording}</Typography>
                  <Box component="details">
                    <Box
                      component="summary"
                      sx={{ color: 'primary.main', py: 1.25, cursor: 'pointer', fontWeight: 700 }}
                    >
                      {t('correction.compare')}
                    </Box>
                    <Evidence original={original} passage={passage} />
                  </Box>
                </Stack>
              ))}
              <Typography variant="body2" color="text.secondary">
                {t('correction.scope')}
              </Typography>
              <Link component={RouterLink} to={path(correction.parent_id)} sx={{ py: 1 }}>
                {t('correction.previous', { number: version.based_on })}
              </Link>
            </Stack>
          </SectionCard>
        )}
        {item.resubmitted_id ? (
          <Button component={RouterLink} to={path(item.resubmitted_id)}>
            {t('correction.next', { number: version.number + 1 })}
          </Button>
        ) : (
          item.can_correct &&
          !item.changed &&
          !item.received && (
            <Button
              variant="contained"
              sx={{ alignSelf: { sm: 'start' } }}
              onClick={() => setEditing(true)}
            >
              {t('correction.open')}
            </Button>
          )
        )}
      </>
    );

  const relations = Object.values(reading.relations_by_kind).flat();
  const flagged = version.pins.flatMap((pin) => {
    const row = relations.find((r) => r.id === pin.relation && r.source_id === pin.source);
    if (!row || row.passage?.assessment !== 'conflict') return [];
    const passage = originalPassage(row);
    const original = assertionText(row);
    if (!original || !passage || passage.relation_revision_id !== pin.revision) return [];
    const previous = correction?.items.find((i) => i.relation === pin.relation)?.wording;
    return [
      {
        relation: pin.relation,
        original,
        passage,
        previous,
        wording: draft[pin.relation] ?? previous ?? '',
      },
    ];
  });
  const complete =
    flagged.length > 0 &&
    flagged.every((x) => x.wording.trim() && x.wording.trim() !== x.original) &&
    flagged.some((x) => x.wording.trim() !== x.previous);
  async function submit() {
    if (!complete || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await researchReviews.correct(
        item.id,
        flagged.map(({ relation, wording }) => ({ relation, wording: wording.trim() })),
      );
      navigate(reviewPath(result));
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <SectionCard>
      <Stack gap={1.5}>
        <Typography component="h2" fontSize={19} fontWeight={700}>
          {t('correction.title')}
        </Typography>
        {flagged.length === 0 && <Alert severity="warning">{t('correction.missing')}</Alert>}
        {flagged.map(({ relation, original, passage, wording }) => (
          <Stack key={relation} gap={1.5}>
            <Evidence original={original} passage={passage} />
            <TextField
              required
              multiline
              minRows={3}
              label={t('correction.wording')}
              disabled={busy}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
              value={wording}
              onChange={(event) => setDraft({ ...draft, [relation]: event.target.value })}
            />
          </Stack>
        ))}
        <Typography variant="body2" color="text.secondary">
          {t('correction.scope')}
        </Typography>
        {!complete && flagged.length > 0 && flagged.every((x) => x.wording.trim()) && (
          <Typography variant="body2">{t('correction.same')}</Typography>
        )}
        {failed && (
          <Alert
            severity="error"
            action={<Button onClick={reload}>{t('reviewGraph.refresh')}</Button>}
          >
            {t('correction.failed')}
          </Alert>
        )}
        <Button variant="contained" disabled={!complete || busy} onClick={submit}>
          {t('correction.send', { number: version.number + 1 })}
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            setEditing(false);
            setDraft({});
            setFailed(false);
          }}
        >
          {t('correction.cancel')}
        </Button>
      </Stack>
    </SectionCard>
  );
}
