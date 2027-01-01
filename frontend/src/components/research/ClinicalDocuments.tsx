import { documentFilters as filters } from './discoveryLinks';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { Favorite } from '../notebook/Favorite';
import { discoveryPath, type Language } from './discovery';
import { commonArea, practicePath } from './practiceNav';
import { cardThemeLabel, themeLabel, themesOf } from './practiceSubjects';
import { buildDocuments, selectDocuments } from './documentIndex';
import practice from './practiceReadings.json';
import consultations from './consultationReadings.json';

const { documents, invalid } = buildDocuments([...consultations, ...practice.readings]);
const sites = [...new Set(documents.map((d) => d.site))].sort(
  (a, b) =>
    Number(b === 'has-sante.fr') - Number(a === 'has-sante.fr') || host(a).localeCompare(host(b)),
);
const citations = documents.flatMap((d) => d.citations);
const themes = [...new Set(citations.flatMap((c) => themesOf(c.card)))];
const years = [...new Set(citations.map((c) => c.year).filter(Boolean))].sort().reverse();
const pageSize = 12;
function host(site: string) {
  return (
    (
      {
        'has-sante.fr': 'HAS',
        'ameli.fr': 'Assurance Maladie',
        'nice.org.uk': 'NICE',
        'ema.europa.eu': 'EMA',
        'ansm.sante.fr': 'ANSM',
        'cdc.gov': 'CDC',
        'who.int': 'OMS / WHO',
        'cancer.fr': 'INCa',
      } as Record<string, string>
    )[site] || site
  );
}

export default function ClinicalDocuments({ lang }: { lang: Language }) {
  const fr = lang === 'fr';
  const [params, set] = useSearchParams();
  const location = useLocation();
  const navigation = useNavigationType();
  // Each filter replaces the URL. An earlier deferred replacement must never
  // overwrite the next selection. A link or browser Back starts a new list.
  const pending = useRef(params);
  useLayoutEffect(() => {
    if (navigation !== 'REPLACE') pending.current = params;
  }, [navigation, params]);
  const found = useMemo(() => selectDocuments(documents, params), [params]);
  // Keep the former common theme selectable only while an older link uses it.
  const theme = params.get('refArea') || '';
  const themeChoices = theme === commonArea ? [...themes, theme] : themes;
  const limit = Math.max(pageSize, Number(params.get('refLimit')) || 0);
  const kinds = fr
    ? {
        guide: 'Guides et recommandations',
        opinion: 'Avis et évaluations',
        report: 'Rapports et synthèses',
        tool: 'Fiches et outils',
        medicine: 'Documents du médicament',
        other: 'Autres références',
      }
    : {
        guide: 'Guidelines and guides',
        opinion: 'Opinions and assessments',
        report: 'Reports and summaries',
        tool: 'Tools and forms',
        medicine: 'Medicine information',
        other: 'Other references',
      };
  const text = params.get('refSearch') || '';
  function update(key?: string, value?: string) {
    const next = new URLSearchParams(pending.current);
    if (!key) filters.forEach((k) => next.delete(k));
    else {
      if (key !== 'refLimit' && key !== 'refOpen') {
        next.delete('refLimit');
        next.delete('refOpen');
      }
      if (value) next.set(key, value);
      else next.delete(key);
    }
    pending.current = next;
    set(next, { replace: true, preventScrollReset: true, flushSync: true });
  }
  function filter(key: string, label: string, options: string[], display = (v: string) => v) {
    return (
      <TextField
        select
        size="small"
        label={label}
        value={params.get(key) || ''}
        onChange={(e) => update(key, e.target.value)}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        sx={{ minWidth: 0 }}
      >
        <option value="">{fr ? 'Tous' : 'All'}</option>
        {options.map((v) => (
          <option key={v} value={v}>
            {display(v)}
          </option>
        ))}
      </TextField>
    );
  }
  const list = new URLSearchParams({ mode: 'physician', goal: 'guidance', first: 'need' });
  for (const key of filters) {
    const v = params.get(key);
    if (v) list.set(key, v);
  }
  return (
    <Stack
      gap={2}
      data-documents=""
      sx={{
        overflowWrap: 'anywhere',
        '& a:not(.MuiButton-root)': {
          color: 'primary.main',
          textDecoration: 'underline',
          textUnderlineOffset: '3px',
        },
        '& button, & .MuiButton-root': { minHeight: 44 },
      }}
    >
      <Typography color="text.secondary">
        {fr
          ? 'Références des questions médicales, actualisées à chaque publication des fiches. Le site de diffusion peut différer de l’auteur. Vérifiez la version en vigueur dans l’original.'
          : 'References from clinical questions, refreshed whenever the cards are published. The hosting site may differ from the author. Check the current version in the original.'}
      </Typography>
      {invalid > 0 && (
        <Typography role="alert">
          {fr ? 'Liens indisponibles' : 'Unavailable links'} · {invalid}
        </Typography>
      )}
      <Box
        component="form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          update('refSearch', String(new FormData(e.currentTarget).get('terms')).trim());
        }}
        sx={{ display: 'flex', gap: 1 }}
      >
        <TextField
          placeholder={fr ? 'Titre, question, repère…' : 'Title, question, locator…'}
          key={text}
          name="terms"
          size="small"
          fullWidth
          type="search"
          defaultValue={text}
          label={fr ? 'Rechercher' : 'Search documents'}
          slotProps={{ htmlInput: { maxLength: 120 } }}
        />
        <Button type="submit" variant="contained" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
          {fr ? 'Filtrer' : 'Filter'}
        </Button>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr 0.6fr' },
        }}
      >
        {filter('refArea', fr ? 'Thème' : 'Topic', themeChoices, (id) => themeLabel(id, lang))}
        {filter('refSite', fr ? 'Organisme ou site' : 'Institution or site', sites, host)}
        {filter(
          'refKind',
          fr ? 'Type de document' : 'Document type',
          Object.keys(kinds),
          (k) => kinds[k as keyof typeof kinds],
        )}
        {filter('refYear', fr ? 'Année citée' : 'Year cited', years)}
      </Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography role="status" fontWeight={700}>
          {found.length} document{found.length === 1 ? '' : 's'}
        </Typography>
        <Button onClick={() => update()}>{fr ? 'Effacer les filtres' : 'Clear filters'}</Button>
      </Stack>
      {found.length === 0 && (
        <Typography>
          {fr ? 'Aucun document pour ces critères.' : 'No documents match these filters.'}
        </Typography>
      )}
      {found.slice(0, limit).map((doc) => {
        const rows = new Map(doc.citations.map((c) => [c.card.id, c.card]));
        const open = params.get('refOpen') === doc.url;
        return (
          <Box
            component="article"
            key={doc.url}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              bgcolor: 'background.paper',
              p: 2,
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {[doc.site, kinds[doc.kind], ...doc.years].join(' · ')}
            </Typography>
            <Typography component="h3" variant="subtitle1" fontWeight={700}>
              {doc.title}
            </Typography>
            <Typography variant="body2">
              {[...new Set(doc.citations.map((c) => cardThemeLabel(c.card, lang, theme)))].join(' · ')}
            </Typography>
            <Stack
              direction="row"
              gap={1}
              flexWrap="wrap"
              alignItems="center"
              justifyContent="space-between"
            >
              <Button component="a" href={doc.url} target="_blank" rel="noopener noreferrer">
                {fr ? 'Ouvrir l’original' : 'Open original'} ↗
              </Button>
              <Button
                aria-label={
                  (fr ? 'Questions et passages · ' : 'Questions and passages · ') + doc.title
                }
                aria-expanded={open}
                onClick={() => update('refOpen', open ? '' : doc.url)}
              >
                {rows.size} question{rows.size === 1 ? '' : 's'} · Passages {open ? '−' : '+'}
              </Button>
            </Stack>
            {open &&
              Array.from(rows.values()).map((card) => {
                const to = card.id.startsWith('consultation-')
                  ? discoveryPath(true, { goal: 'consultation', facet: card.id })
                  : practicePath(card.area, card.id);
                return (
                  <Box key={card.id} sx={{ borderTop: 1, borderColor: 'divider', py: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      {cardThemeLabel(card, lang, theme)}
                    </Typography>
                    <Link
                      data-question={card.id}
                      to={to}
                      state={{ clinicalList: list.toString(), clinicalSource: location.key }}
                    >
                      {card.question[lang]}
                    </Link>
                    {doc.citations
                      .filter((c) => c.card.id === card.id)
                      .map(({ source: s }, i) => {
                        const locator = typeof s.locator === 'string' ? s.locator : s.locator[lang];
                        return (
                          <Stack
                            key={i}
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                          >
                            <Box>
                              <Typography variant="body2">
                                {[s.issuer, s.title !== doc.title ? s.title : null, s.edition]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Typography>
                              <a href={s.url} target="_blank" rel="noopener noreferrer">
                                {locator} ↗
                              </a>
                            </Box>
                            <Favorite
                              compact
                              kind="passage"
                              id={
                                s.relation_id ??
                                card.id +
                                  ':' +
                                  s.url +
                                  ':' +
                                  (typeof s.locator === 'string' ? s.locator : s.locator.fr)
                              }
                              version={s.relation_revision_id ?? card.revision}
                              title={s.title + ' · ' + locator}
                              original={s.url}
                              to={to}
                            />
                          </Stack>
                        );
                      })}
                  </Box>
                );
              })}
          </Box>
        );
      })}
      {found.length > limit && (
        <Button variant="outlined" onClick={() => update('refLimit', String(limit + pageSize))}>
          {fr ? 'Voir plus de documents' : 'Show more documents'}
        </Button>
      )}
    </Stack>
  );
}
