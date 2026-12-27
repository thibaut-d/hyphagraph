import { useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Link,
  Stack,
  TextField,
  Typography,
  createFilterOptions,
} from '@mui/material';
import AutoAwesome from '@mui/icons-material/AutoAwesomeRounded';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import { researchGraphs, type GuidanceItem, type PublicationPlan } from '../../api/researchGraphs';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { DraftPreview } from './GraphPreparation';
import { PublishGuidance } from './GuidancePublication';
import { ReadingState } from './ReadingState';

export function GuidanceSources() {
  const { t } = useTranslation();
  const request = useAsyncResource({ deps: [], load: researchGraphs.guidanceSources });
  if (!request.data || request.loading || request.error) return <ReadingState request={request} />;
  if (!request.data.length) return <Alert severity="info">{t('hasDraft.empty')}</Alert>;
  return (
    <Stack gap={1}>
      {request.data.map((s) => (
        <Link component={RouterLink} key={s.id} to={'/?prepare=&publication=' + s.id}>
          {s.title} · {s.edition}
        </Link>
      ))}
    </Stack>
  );
}

const search = createFilterOptions<GuidanceItem>({
  stringify: (item) => item.locator + ' ' + item.excerpt.replace(/-\s+/g, ''),
  trim: true,
});

interface Props {
  source: string;
  guidance: NonNullable<PublicationPlan['guidance']>;
  fingerprint: string;
  missing: number;
  busy: boolean;
  execute: (action: () => Promise<void>) => Promise<void>;
}

export function GuidancePreparation({
  source,
  guidance,
  fingerprint,
  missing,
  busy,
  execute,
}: Props) {
  const { t, i18n } = useTranslation();
  const { items, latest } = guidance;
  const [selected, setSelected] = useState(() =>
    guidance.selected.flatMap((id) => items.filter((i) => i.relation === id)),
  );
  const [question, setQuestion] = useState(latest?.question ?? '');
  const [result, setResult] = useState(latest);
  const ready = selected.length > 0 && selected.length <= 8 && !!question.trim();
  function prepare() {
    if (!ready) return;
    return execute(async () => {
      setResult(null);
      setResult(
        await researchGraphs.prepareGuidance(source, {
          relations: selected.map((item) => item.relation),
          fingerprint,
          question: question.trim(),
          language: i18n.language.startsWith('fr') ? 'fr' : 'en',
        }),
      );
    });
  }
  return (
    <>
      {missing > 0 && <Alert severity="warning">{t('hasDraft.missing', { count: missing })}</Alert>}
      {items.length > 0 && (
        <>
          <Typography variant="body2">{t('hasDraft.hint', { count: items.length })}</Typography>
          <Autocomplete
            multiple
            filterSelectedOptions
            value={selected}
            disabled={busy}
            options={items}
            filterOptions={(options, state) => {
              const number = state.inputValue.trim().match(/^(?:r\.?\s*|point\s*)?(\d+)$/i)?.[1];
              if (!number) return search(options, state);
              return options.filter((item) => {
                const label = item.locator.split(' · ')[2];
                return label === 'R.' + number || label === 'Point ' + number;
              });
            }}
            getOptionDisabled={() => selected.length >= 8}
            getOptionKey={(item) => item.relation}
            getOptionLabel={(item) => item.locator.split(' · ').slice(2, 4).join(' · ')}
            isOptionEqualToValue={(a, b) => a.relation === b.relation}
            onChange={(_, value) => {
              setSelected(value);
              setResult(null);
            }}
            renderOption={({ key, ...props }, item) => (
              <li key={key} {...props}>
                <Box>
                  <Typography fontWeight={700} variant="body2">
                    {item.locator}
                  </Typography>
                  <Typography variant="body2">
                    {item.excerpt.slice(0, 140)}
                    {item.excerpt.length > 140 && '…'}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(props) => <TextField {...props} label={t('hasDraft.search')} />}
          />
          {selected.map((item) => (
            <Box component="details" key={item.relation}>
              <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main' }}>
                {item.locator}
              </Box>
              <Typography variant="body2" sx={{ my: 1, whiteSpace: 'pre-wrap' }}>
                {item.excerpt}
              </Typography>
              <Link href={item.url} target="_blank" rel="noopener noreferrer">
                {t('passage.open')}
              </Link>
            </Box>
          ))}
          <TextField
            fullWidth
            multiline
            minRows={2}
            label={t('practitionerCard.question')}
            value={question}
            disabled={busy}
            slotProps={{ htmlInput: { maxLength: 240 } }}
            onChange={(e) => {
              setQuestion(e.target.value);
              setResult(null);
            }}
            helperText={t('preparation.hint', { count: selected.length })}
          />
          <Button
            variant="contained"
            startIcon={<AutoAwesome />}
            disabled={busy || !ready}
            onClick={prepare}
          >
            {t(busy ? 'preparation.busy' : 'preparation.generate')}
          </Button>
        </>
      )}
      {result?.issue && <Alert severity="warning">{t('preparation.' + result.issue)}</Alert>}
      {result && <DraftPreview result={result} />}
      {result?.proposal &&
        result.run_id &&
        (result.run_id === latest?.run_id && guidance.correction ? (
          <Alert severity="warning">
            {t('hasPublish.revise')} {guidance.correction}
          </Alert>
        ) : (
          <PublishGuidance
            key={result.run_id}
            run={result.run_id}
            suggested={result.proposal.entry}
            active={result.run_id === latest?.run_id ? guidance.publication : null}
            busy={busy}
            execute={execute}
          />
        ))}
    </>
  );
}
