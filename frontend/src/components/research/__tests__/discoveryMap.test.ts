import { describe, expect, it } from 'vitest';
import discovery from '../discoveryMap.json';
import rawMap from '../discoveryMap.json?raw';
import facets from '../discoveryFacets.json';
import rawFacets from '../discoveryFacets.json?raw';
import { studyTopics } from '../studyReading';
import { studySubject } from '../studySubject';

// Test against the lightweight catalogue. No detailed batch is needed to choose a topic.
const paths: Record<string, string[]> = discovery;
const goals = ['treatments', 'impact', 'risks', 'understanding'];
const populations: Record<string, [RegExp, RegExp]> = {
  'chronic-pain': [
    /eDOL|POMI|opioïdes?|méthadone|fentanyl|cannabis médical|drépanocytose|tramadol|buprénorphine|douleur du cancer|douleur chronique|rhumatologie/i,
    /eDOL|POMI|chronic widespread pain|opioids?|methadone|fentanyl|medical cannabis|sickle cell|tramadol|buprenorphine|cancer pain|chronic pain|rheumatic diseases|rheumatology/i,
  ],
  fibromyalgia: [/fibromyalgie/i, /fibromyalgia/i],
  migraine: [/migraine/i, /migraine/i],
  'back-pain': [/lombalgie|lombaire|cervicalgie/i, /back pain|neck pain/i],
  endometriosis: [/endométri|adénomyose|grossesse/i, /endometri|adenomyosis|pregnancy/i],
  bowel: [/intestin irritable|SII|rectocolite/i, /irritable bowel|IBS|ulcerative colitis/i],
  arthritis: [/spondyl|rhumatisme psoriasique/i, /spondyl|psoriatic arthritis/i],
  jaw: [/temporo-?mandibulaire/i, /temporomandibular/i],
  pelvic: [/pelvienne|vésicale|vessie|urinaires/i, /pelvic pain|bladder|urinary/i],
  fatigue: [/fatigue chronique|EM\/SFC/i, /chronic fatigue|ME\/CFS/i],
  'regional-pain': [/syndrome douloureux régional complexe/i, /complex regional pain syndrome/i],
};

// JSON.parse retains the last occurrence of a repeated key. Check the source too.
function expectUniqueKeys(source: string, parsed: object) {
  const keys = Array.from(
    source.matchAll(/("(?:[^"\\]|\\.)*")\s*:\s*[[{]/g),
    ([, key]) => JSON.parse(key) as string,
  );
  expect(keys.sort()).toEqual(Object.keys(parsed).sort());
}

describe('Editorial discovery paths', () => {
  it('covers each catalogue slug exactly once with an existing area, need and facet', () => {
    expectUniqueKeys(rawMap, discovery);
    const slugs = studyTopics().map((entry) => entry.slug);
    expect(slugs).toHaveLength(676);
    expect(Object.keys(paths).sort()).toEqual(slugs.sort());
    const used = new Set<string>();
    for (const [slug, path] of Object.entries(paths)) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(path, slug).toHaveLength(3);
      const [area, need, facet] = path;
      expect(Object.keys(populations), slug).toContain(area);
      expect(goals, slug).toContain(need);
      expect(facet, slug).toMatch(/^[a-z]+(?:-[a-z0-9]+)*$/);
      used.add(facet);
    }
    expect([...used].sort()).toEqual(Object.keys(facets).sort());
    expect(new Set(Object.values(paths).map(([, need]) => need))).toEqual(new Set(goals));
  });

  it('provides a single distinct bilingual label per facet', () => {
    expectUniqueKeys(rawFacets, facets);
    for (const lang of ['fr', 'en'] as const) {
      const seen = new Set<string>();
      for (const [id, label] of Object.entries(facets)) {
        expect(Object.keys(label).sort(), id).toEqual(['en', 'fr']);
        const text = label[lang];
        expect(text.trim(), id).toBe(text);
        expect(text.length, id).toBeGreaterThan(0);
        const key = text.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '');
        expect(seen.has(key), id + ' · ' + text).toBe(false);
        seen.add(key);
      }
    }
  });

  it('keeps graph entry points in their own clinical area', () => {
    const entries = {
      fibromyalgia: 'fibromyalgia',
      migraine: 'migraine',
      'back-pain': 'chronic-low-back-pain',
      endometriosis: 'endometriosis',
      bowel: 'irritable-bowel-syndrome',
      arthritis: 'axial-spondyloarthritis',
      jaw: 'temporomandibular-disorder',
      pelvic: 'chronic-prostatitis-chronic-pelvic-pain-syndrome',
      fatigue: 'myalgic-encephalomyelitis-chronic-fatigue-syndrome',
      'regional-pain': 'complex-regional-pain-syndrome',
    };
    for (const [area, slug] of Object.entries(entries)) {
      expect(paths[slug]?.[0], slug).toBe(area);
    }
  });

  it('matches the actual population in both languages', () => {
    const areas = new Set<string>();
    for (const { slug, question } of studyTopics()) {
      const [area] = paths[slug];
      areas.add(area);
      const [fr, en] = populations[area];
      expect(studySubject(slug, 'fr') + ' ' + question.fr, slug).toMatch(fr);
      expect(studySubject(slug, 'en') + ' ' + question.en, slug).toMatch(en);
    }
    expect(areas).toEqual(new Set(Object.keys(populations)));
  });

  it.each([
    ['mhealth-app-adherence', 'chronic-pain', 'impact'],
    ['french-adult', 'chronic-pain', 'understanding'],
    ['strong-opioids', 'chronic-pain', 'understanding'],
    ['children', 'chronic-pain', 'understanding'],
    ['alzheimers-disease-and-related-dementias', 'chronic-pain', 'understanding'],
    ['rheumatic-diseases', 'chronic-pain', 'understanding'],
    ['transmucosal-fentanyl', 'chronic-pain', 'risks'],
    ['opioid-analgesic-prescription', 'chronic-pain', 'understanding'],
    ['transdermal-fentanyl', 'chronic-pain', 'risks'],
    ['bone-metastatic-cancer', 'chronic-pain', 'understanding'],
    ['pain-management-training', 'chronic-pain', 'understanding'],
    ['pharmacy-students', 'chronic-pain', 'understanding'],
    ['morphine-sulfate', 'chronic-pain', 'risks'],
    ['opioid-overdose', 'chronic-pain', 'risks'],
    ['pain', 'fibromyalgia', 'treatments'],
    ['depression', 'fibromyalgia', 'treatments'],
    ['fatigue', 'migraine', 'risks'],
    ['constipation', 'migraine', 'risks'],
    ['acupuncture', 'endometriosis', 'treatments'],
    ['quality-of-life', 'bowel', 'impact'],
    ['sex', 'jaw', 'understanding'],
    ['general-population', 'bowel', 'understanding'],
    ['psoriatic-arthritis', 'arthritis', 'risks'],
    ['curcumin-or-curcuma-longa-extract', 'bowel', 'treatments'],
    ['inflammatory-bowel-disease', 'arthritis', 'risks'],
    ['ulcerative-colitis', 'bowel', 'risks'],
    ['assisted-reproductive-technology', 'endometriosis', 'risks'],
    ['central-nervous-system-depressant', 'fibromyalgia', 'treatments'],
    ['rating-of-perceived-exertion', 'fatigue', 'impact'],
    ['treatment-non-completion', 'fatigue', 'risks'],
    ['chronic-neck-pain', 'back-pain', 'treatments'],
    ['complex-regional-pain-syndrome', 'regional-pain', 'understanding'],
  ])(
    'uses the question behind %s rather than guessing from the slug or batch',
    (slug, area, goal) => {
      expect(paths[slug].slice(0, 2)).toEqual([area, goal]);
    },
  );
});
