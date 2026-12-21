import { Box, Button, ButtonBase, IconButton, Stack, Typography } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Next from '@mui/icons-material/ChevronRightRounded';
import Add from '@mui/icons-material/AddRounded';
import {
  extendFrom,
  manualNetwork,
  readingsFor,
  type ManualDraft,
  type ManualRevision,
} from './manual';
import { ParallelReadings } from './ManualReadings';
import { useCopy } from './useCopy';

type Props = { draft: ManualDraft; update: (d: ManualDraft) => void };

export function OriginPicker({ draft, update }: Props) {
  const { t } = useCopy();
  const { concepts } = manualNetwork(draft);
  return (
    <Stack gap={1.5}>
      <Typography variant="body2" color="text.secondary">
        {t('networkReuse')}
      </Typography>
      {[...concepts.values()].map(({ id, label, introducedBy }) => (
        <Button
          key={id}
          aria-label={'M' + introducedBy + ' ' + label}
          onClick={() => update(extendFrom(draft, id))}
          variant="outlined"
          endIcon={<Next />}
          sx={{
            minHeight: 60,
            px: 1.75,
            py: 1.25,
            borderRadius: 2,
            justifyContent: 'space-between',
            textAlign: 'left',
            borderColor: 'divider',
            gap: 1,
          }}
        >
          <Box
            component="span"
            sx={{
              display: 'flex',
              gap: 1.5,
              alignItems: 'center',
              color: 'text.primary',
              fontSize: 16,
            }}
          >
            <Box component="span" sx={{ fontSize: 13, color: 'primary.main', fontWeight: 700 }}>
              M{introducedBy}
            </Box>
            {label}
          </Box>
        </Button>
      ))}
    </Stack>
  );
}

function Stem() {
  return (
    <Box aria-hidden="true" sx={{ width: 2, height: 9, mx: 'auto', bgcolor: 'primary.main' }} />
  );
}

export function ManualNetwork({ draft, update }: Props) {
  const { t } = useCopy();
  const { concepts, roots, outgoing, links } = manualNetwork(draft);
  const first = links[0].passage;
  const sharedSource =
    first.origin === 'library' &&
    links.every(
      ({ passage }) =>
        passage.origin === 'library' &&
        passage.source.id === first.source.id &&
        passage.source.citation === first.source.citation &&
        passage.source.page === first.source.page,
    )
      ? first.source
      : undefined;
  // Only an explicit pair of shared endpoints can share a target in the diagram.
  const extend = (id: string) => {
    const concept = concepts.get(id)!;
    return (
      <IconButton
        size="small"
        color="primary"
        aria-label={t('networkExtend') + ' · ' + concept.label}
        onClick={() => update(extendFrom(draft, id))}
        sx={{ width: 44, height: 44, flexShrink: 0 }}
      >
        <Add />
      </IconButton>
    );
  };
  function statement(r: ManualRevision, inside: boolean) {
    const { link, endpoints } = r;
    const active = draft.selected === r.id;
    // Keep an unqualified leaf with its parent without hiding any conditions.
    const leaf =
      inside &&
      !endpoints.alternative &&
      !link.condition &&
      !link.exception &&
      !outgoing.has(endpoints.object);
    const relation = (
      <ButtonBase
        aria-current={active ? 'true' : undefined}
        onClick={() => update({ ...draft, selected: r.id, overview: false })}
        data-relation={r.id}
        aria-label={
          t('networkInspect') +
          ' M' +
          r.id +
          ' · ' +
          link.subject +
          ' ' +
          link.predicate +
          ' ' +
          link.object +
          (link.alternative ? ' ' + t('networkOr') + ' ' + link.alternative : '') +
          (link.condition ? ' · ' + t('authorCondition') + ' · ' + link.condition : '') +
          (link.exception ? ' · ' + t('authorException') + ' · ' + link.exception : '')
        }
        sx={{
          flex: 1,
          minWidth: 0,
          gap: 1,
          minHeight: 44,
          px: 1.25,
          py: 0.9,
          borderRadius: 1.75,
          textAlign: 'left',
          border: 1,
          borderColor: active ? 'primary.main' : 'divider',
          bgcolor: active ? 'action.selected' : 'background.paper',
          '&:hover': { borderColor: 'primary.main' },
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack flex={1} gap={0.25} minWidth={0}>
          <Typography component="span" fontSize={15} color="primary" fontWeight={700}>
            {link.predicate}
          </Typography>
          {leaf && (
            <Typography component="span" fontSize={15} lineHeight={1.35} fontWeight={700}>
              {link.object}
            </Typography>
          )}
          {link.condition && (
            <Typography component="span" fontSize={14} lineHeight={1.4}>
              {link.condition}
            </Typography>
          )}
          {link.exception && (
            <Typography component="span" fontSize={14}>
              {t('authorException')} · {link.exception}
            </Typography>
          )}
          {!sharedSource && (
            <Typography component="span" variant="body2" color="text.secondary">
              {r.passage.origin === 'library'
                ? r.passage.source.citation
                : [r.passage.reference, r.passage.locator].join(' · ')}
            </Typography>
          )}
        </Stack>
        <Box
          component="span"
          sx={{
            display: 'flex',
            alignItems: 'center',
            fontSize: 13,
            fontWeight: 700,
            color: 'primary.main',
          }}
        >
          M{r.id}
          <Next fontSize="small" />
        </Box>
      </ButtonBase>
    );
    if (leaf)
      return (
        <Stack data-concept={endpoints.object} direction="row" alignItems="center" pb={0.75}>
          {relation}
          {extend(endpoints.object)}
        </Stack>
      );
    return (
      <Stack>
        <Stem />
        {relation}
        <Stem />
        {endpoints.alternative ? (
          <Box
            role="group"
            aria-label={t('networkOr')}
            data-choice={r.id}
            sx={{ position: 'relative', pl: 2.5, pt: 1.25 }}
          >
            <Box
              aria-hidden="true"
              sx={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 'calc(50% + 1px)',
                height: 32,
                borderTop: 2,
                borderLeft: 2,
                borderColor: 'primary.main',
                borderTopLeftRadius: 10,
              }}
            />
            {[endpoints.object, endpoints.alternative].map((id, i) => (
              <Box key={id} data-option={id} sx={{ position: 'relative' }}>
                {i === 1 && (
                  <Typography
                    sx={{
                      height: 32,
                      display: 'flex',
                      alignItems: 'center',
                      color: 'primary.main',
                      fontWeight: 700,
                      fontSize: 14,
                      pl: 1.5,
                    }}
                  >
                    {t('networkOr').toUpperCase()}
                  </Typography>
                )}
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    left: -20,
                    top: i === 0 ? 21 : 0,
                    ...(i === 0
                      ? { bottom: 0, borderTop: 2 }
                      : { height: 55, borderBottom: 2, borderBottomLeftRadius: 10 }),
                    borderLeft: 2,
                    width: 20,
                    borderColor: 'primary.main',
                  }}
                />
                <Box
                  sx={{
                    bgcolor: 'background.default',
                    borderRadius: 2,
                    pl: 1.5,
                    pr: 0.25,
                    pb: 0.5,
                  }}
                >
                  {node(id, true)}
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          node(endpoints.object, inside)
        )}
      </Stack>
    );
  }
  function node(id: string, inside: boolean) {
    const { label } = concepts.get(id)!;
    const next = outgoing.get(id) ?? [];
    const groups = next.filter(
      (r) => r.endpoints.alternative || readingsFor(next, r)[0].id === r.id,
    );
    return (
      <Stack key={id} data-concept={id}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{ pl: inside ? 0 : 1.25, minHeight: 44 }}
        >
          <Typography lineHeight={1.35} fontWeight={700} fontSize={16} py={0.75}>
            {label}
          </Typography>
          {extend(id)}
        </Stack>
        {groups.map((r, i) => {
          const group = readingsFor(next, r);
          return (
            <Box key={r.id}>
              {i > 0 && (
                <Typography variant="body2" mt={1.5} color="text.secondary">
                  {t('networkMore')} · {label}
                </Typography>
              )}
              {group.length > 1 ? (
                <ParallelReadings draft={draft} update={update} group={group}>
                  {node(r.endpoints.object, inside)}
                </ParallelReadings>
              ) : (
                statement(r, inside)
              )}
            </Box>
          );
        })}
      </Stack>
    );
  }
  return (
    <Stack gap={1}>
      {sharedSource && (
        <Stack direction="row" alignItems="center" gap={0.75} color="text.secondary">
          <Article sx={{ fontSize: 17 }} />
          <Typography
            fontSize={13}
            fontWeight={600}
            lang={sharedSource.language}
            sx={{ textWrap: 'balance' }}
          >
            {sharedSource.citation}
          </Typography>
        </Stack>
      )}
      {roots.map(({ id }, index) => (
        <Box key={id}>
          {index > 0 && (
            <Typography color="text.secondary" fontWeight={700} variant="body2" mb={1}>
              {t('networkRoot')}
            </Typography>
          )}
          {node(id, false)}
        </Box>
      ))}
      <Typography variant="body2" color="text.secondary" mt={1.5}>
        {t('networkRead')}
      </Typography>
    </Stack>
  );
}
