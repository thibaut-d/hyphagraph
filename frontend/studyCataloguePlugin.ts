import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { practiceRecord } from './src/components/research/practiceRecord';

const catalogue = 'virtual:study-catalogue';
const batchPrefix = 'virtual:study-lot-';
type Label = { slug: string };
type Topic = Label & {
  entity: string;
  question: { fr: string; en: string };
  results: {
    anchorOrigin?: string;
    label?: { fr: string; en: string };
    start?: number;
    doi?: string;
    pmcid?: string;
    pmid?: string;
    block?: string;
    contextKind?: string;
    contextStart?: number;
    contextLength?: number;
    column: number | null;
  }[];
};

// Derive the public search index from the same files as the detailed readings.
// Each dynamic import receives a content hash from Rollup. No second catalogue
// to refresh when an input, access link or publication history changes.
export function studyCataloguePlugin() {
  let directory = '';
  const batches = new Map<string, string>();
  return {
    name: 'study-catalogue',
    configResolved(config: { root: string }) {
      directory = join(config.root, 'src/components/research');
    },
    resolveId(id: string) {
      if (id === catalogue || id.startsWith(batchPrefix)) return '\0' + id;
    },
    load(this: { addWatchFile: (file: string) => void }, id: string) {
      if (id.startsWith('\0' + batchPrefix)) {
        const batch = batches.get(id.slice(1));
        if (!batch) throw new Error('Unlisted study batch ' + id);
        return 'export default ' + batch;
      }
      if (id !== '\0' + catalogue) return;
      const files = readdirSync(directory);
      const read = (name: string) => {
        const file = join(directory, name);
        this.addWatchFile(file);
        return JSON.parse(readFileSync(file, 'utf8'));
      };
      const extended = files.includes('studySubjectsExtended.json')
        ? read('studySubjectsExtended.json')
        : {};
      const access: Label[] = read('guideAccess.json');
      const bookshelf: Label[] = read('niceBookshelf.json');
      const history: Label[] = read('studyPublicHistory.json');
      // Physician wording is separate from signed study compilations. Do not
      // publish it after a change of wording, population, evidence or revision
      // without rechecking the exact pair and the corresponding explanation.
      const readings = new Map(Object.entries(read('physicianReadings.json').readings)) as Map<
        string,
        {
          compilation: string;
          version: string;
          question: unknown;
          answer: unknown;
          limits: unknown;
        }
      >;
      const names = files
        .filter((name) => /^studySelections(?:Suite\d*)?\.json$/.test(name))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
      if (!names.length) throw new Error('Missing study catalogue');
      // Two questions may concern the same record, for example after a merge: the slug
      // names the question, the entity the record it reads.
      const slugs = new Set<string>();
      const index = [];
      const loaders = [];
      batches.clear();
      for (const name of names) {
        const suffix = name.slice('studySelections'.length, -5);
        const number = Number(suffix.replace('Suite', '') || (suffix ? 1 : 0));
        const selection = read(name);
        const guide = read('studyGuidelines' + suffix + '.json');
        if (!selection.outputSha256 || guide.compilationSha256 !== selection.outputSha256)
          throw new Error('Guidance compilation mismatch in ' + name);
        const key = batchPrefix + number;
        if (batches.has(key)) throw new Error('Duplicate study batch ' + name);
        const members = new Set<string>();
        for (const topic of selection.topics as Topic[]) {
          const { slug, entity, question, results } = topic;
          const reading = readings.get(slug);
          if (reading) {
            const { compilation, version, ...text } = reading;
            const digest = createHash('sha256')
              .update(JSON.stringify([selection.outputSha256, topic, text]))
              .digest('hex');
            if (compilation !== selection.outputSha256 || version !== digest)
              throw new Error('Review physician explanation for changed study ' + slug);
            readings.delete(slug);
          }
          if (
            results.length !== 2 ||
            results.some((pin) => {
              if (number < 34) return pin.anchorOrigin !== undefined;
              if (pin.anchorOrigin === 'publication_passage')
                return (
                  number < 74 ||
                  !pin.label?.fr.trim() ||
                  !pin.label.en.trim() ||
                  !pin.doi ||
                  !Number.isSafeInteger(pin.start) ||
                  (pin.start ?? -1) < 0 ||
                  !/^[1-9][0-9]{0,8}$/.test(pin.pmid ?? '') ||
                  !(
                    /^PMC[1-9][0-9]{0,8}$/.test(pin.pmcid ?? '') ||
                    (pin.pmcid === '' && pin.block === 'abstract' && pin.column === null)
                  )
                );
              if (pin.anchorOrigin === 'snapshot') return false;
              return (
                pin.anchorOrigin !== 'local_jats_numeric_match' ||
                !['row', 'paragraph'].includes(pin.contextKind ?? '') ||
                pin.column !== null ||
                !Number.isSafeInteger(pin.contextStart) ||
                (pin.contextStart ?? -1) < 0 ||
                !Number.isSafeInteger(pin.contextLength) ||
                (pin.contextLength ?? 0) < 1
              );
            })
          )
            throw new Error('Invalid finding count or anchor origin in ' + name + ': ' + slug);
          if (
            !slug ||
            !entity ||
            !question.fr ||
            !question.en ||
            slugs.has(slug)
          )
            throw new Error('Missing or ambiguous question in ' + name + ': ' + slug);
          if (
            number >= 14 &&
            (!extended[slug]?.fr ||
              !extended[slug]?.en ||
              typeof extended[slug].aliases !== 'string')
          )
            throw new Error('Missing search terms for ' + slug);
          slugs.add(slug);
          members.add(slug);
          index.push({ slug, entity, question, batch: number });
        }
        const belongs = (item: Label) => members.has(item.slug);
        if (!guide.entries.every(belongs)) throw new Error('Unknown guidance topic in ' + name);
        batches.set(
          key,
          JSON.stringify({
            selection,
            guide: {
              ...guide,
              access: access.filter(belongs),
              bookshelf: bookshelf.filter(belongs),
            },
            history: history.filter(belongs),
          }),
        );
        loaders.push(number + ':()=>import(' + JSON.stringify(key) + ')');
      }
      if (readings.size)
        throw new Error('Unknown physician studies: ' + [...readings.keys()].join(', '));
      // These clinical summaries cite guidelines directly. Study links are
      // optional further reading and never determine the clinical conclusion.
      const practice = read('practiceReadings.json');
      const clinicalIds = new Set<string>();
      const resultLinks = new Map<string, { sourceId: string; revision: string; area: string; id: string }>();
      for (const reading of practice.readings) {
        const { revision, date, content: card } = practiceRecord(reading, practice.date);
        const digest = createHash('sha256')
          .update(JSON.stringify([date, practice.author, card]))
          .digest('hex');
        if (
          digest !== revision ||
          clinicalIds.has(card.id) ||
          !card.sources.length ||
          card.studies.some((slug: string) => !slugs.has(slug))
        )
          throw new Error('Review clinical reading and references for ' + card.id);
        clinicalIds.add(card.id);
        for (const result of card.results ?? []) {
          if (!result.sourceId || !result.relationId || !result.relationRevision ||
              !result.sourceRevision || resultLinks.has(result.relationId))
            throw new Error('Review clinical result and its recorded revision for ' + card.id);
          resultLinks.set(result.relationId, {
            sourceId: result.sourceId, revision: result.relationRevision, area: card.area, id: card.id,
          });
        }
      }
      for (const slug of Object.keys(extended)) {
        if (!slugs.has(slug)) throw new Error('Unlisted study subject ' + slug);
      }
      return (
        'export const topics=' +
        JSON.stringify(index) +
        ';export const extended=' +
        JSON.stringify(extended) +
        ';export const resultLinks=' +
        JSON.stringify(Object.fromEntries(resultLinks)) +
        ';export const loaders={' +
        loaders.join(',') +
        '}'
      );
    },
  };
}
