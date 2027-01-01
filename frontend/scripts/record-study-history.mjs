// Append a row only after a public delivery is confirmed. Use its recorded
// availability (or earliest confirmed access), never the Git or AI timestamp.
// From frontend: node scripts/record-study-history.mjs [--check]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { fileURLToPath, URL } from 'node:url';
import { format } from 'prettier';
import assert from 'node:assert/strict';
import process from 'node:process';

// Deployment receipts: TODO.md (JAN-DATA-I) and LIB-I delivery log.
// 94a99ffd uses the time service was confirmed reopened.
const releases = [
  ['677018cccfd5ff763c637a90ec6a4da0012f6536', '2026-12-27T17:33:44+01:00'],
  ['5479825728f372e997c04c436214abfabcd7d7b5', '2026-12-27T18:08:01+01:00'],
  ['49b1c6f13bf03e594f6482201fde25451fc67599', '2026-12-27T18:20:10+01:00'],
  ['c3dd24ea66a9e6b08585277e207021e89930cc56', '2026-12-27T18:34:10+01:00'],
  ['94a99ffd40e7af7c74a446635cf4df962622bd49', '2026-12-27T18:44:57+01:00'],
  ['a66acb6cf43d2b827c8cd96cfc11a4d11d5a050e', '2026-12-27T18:55:30+01:00'],
  ['8720be26fe321323e7c63927240cded4c6f7ff12', '2026-12-27T19:36:34+01:00'],
  ['640d44f50f9d327e21108c5c8da7ed72e6b0d480', '2026-12-27T20:37:53+01:00'],
  ['1f952a1b207e8ed17586bb10922bf3be66bacfe7', '2026-12-27T21:36:13+01:00'],
  ['0e17f6d7e6289554e8bf8108140d5a7d80163f69', '2026-12-27T22:59:52+01:00'],
  ['b43577ac24901e8b255efa7e44f02134d076e3ff', '2026-12-27T23:51:41+01:00'],
  ['55f92aafa3b37036ca14aa0f8d2f4d60b9cab08f', '2026-12-28T00:06:28+01:00'],
  ['26b9741b75ad45acbfc0a5d675af984104c4a3e3', '2026-12-30T01:51:40+01:00'],
  ['8d80e69edadbee0c8aab55676a05468481b99e6b', '2026-12-30T14:37:11+01:00'],
  ['49e5e6f3585080738e57e5375f69fd6b02c23949', '2026-12-30T17:46:44+01:00'],
  ['b4c3c98702bef596f557512ef361eb0cbff678f3', '2026-12-30T19:26:52+01:00'],
  ['f3dbc3053680ff274fabcf021b8fca446da44534', '2026-12-30T19:41:49.763+01:00'],
];

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = 'frontend/src/components/research/';
const output = root + dir + 'studyPublicHistory.json';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

// Read only public manifests. Neither graph internals nor unpublished material
// belong in the delivered asset. Legacy alert/alerts shapes represent the same warning.
function snapshot(commit) {
  const tree = commit + ':' + dir;
  const files = git('ls-tree', '--name-only', tree).trim().split(/\r?\n/);
  const read = (file) => JSON.parse(git('show', tree + file));
  const links = files.includes('guideAccess.json') ? read('guideAccess.json') : [];
  const books = files.includes('niceBookshelf.json') ? read('niceBookshelf.json') : [];
  const readings = new Map();
  for (const file of files.filter((f) => /^studySelections(?:Suite\d*)?\.json$/.test(f))) {
    const batch = read(file);
    const companion = file.replace('Selections', 'Guidelines');
    const guides = files.includes(companion) ? read(companion) : null;
    assert.match(batch.outputSha256, /^[0-9a-f]{64}$/);
    if (guides) assert.equal(guides.compilationSha256, batch.outputSha256);
    for (const { alert, alerts, ...topic } of batch.topics) {
      const { slug } = topic;
      // The slug names the question: two questions may read the same record.
      assert(!readings.has(slug), 'Duplicate topic in ' + commit);
      const references = guides?.entries.filter((g) => g.slug === slug) ?? [];
      assert(references.length <= 1, 'Multiple guidance records require explicit comparison');
      const guide = references[0];
      const matches = (item) =>
        guide &&
        item.slug === slug &&
        item.edition === guide.edition &&
        item.original_url === guide.url &&
        item.original_locator === guide.locator;
      readings.set(slug, {
        ...topic,
        alerts: alerts ?? (alert ? [alert] : []),
        compilation: batch.outputSha256,
        guide,
        pdf: links.find(matches),
        book: books.find(matches),
      });
    }
  }
  assert(readings.size > 0, 'No public readings found at ' + commit);
  return readings;
}

function changes(previous, current) {
  const fields = [];
  if (!previous) fields.push('first');
  else {
    for (const key of ['question', 'answer', 'limits', 'alerts', 'results']) {
      if (!same(previous[key], current[key])) fields.push(key);
    }
    if (!fields.length && previous.compilation !== current.compilation) fields.push('compilation');
  }
  const note = { fields };
  if (!same(previous?.guide, current.guide)) {
    if (!current.guide) fields.push('guideRemoved');
    else {
      fields.push(!previous ? 'withGuide' : previous.guide ? 'guideChanged' : 'guideAdded');
      note.kind = current.guide.kind ?? current.guide.scope;
      note.guide = current.guide.source + ' · ' + current.guide.edition;
    }
  }
  if (previous?.pdf?.url !== current.pdf?.url) {
    if (!current.pdf) fields.push('pdfRemoved');
    else {
      fields.push(previous?.pdf ? 'pdfChanged' : 'pdf');
      note.page = current.pdf.page;
    }
  }
  if (!same(previous?.book, current.book)) {
    if (!current.book) fields.push('bookRemoved');
    else {
      fields.push(previous?.book ? 'bookChanged' : 'book');
      note.book = current.book.label;
    }
  }
  return note;
}

function history() {
  const records = new Map();
  let previous = new Map();
  let lastTime = 0;
  for (const [commit, at] of releases) {
    assert.match(commit, /^[0-9a-f]{40}$/);
    assert(Date.parse(at) > lastTime, 'Invalid or out-of-order release date');
    lastTime = Date.parse(at);
    const current = snapshot(commit);
    // Never silently replay an old entry for a removed or reintroduced reading.
    for (const id of previous.keys()) if (!current.has(id)) records.delete(id);
    for (const [slug, reading] of current) {
      const { entity, compilation } = reading;
      const events = records.get(slug)?.events ?? [];
      const delta = changes(previous.get(slug), reading);
      if (delta.fields.length) events.push({ commit, at, ...delta });
      records.set(slug, { entity, slug, compilation, events });
    }
    previous = current;
  }
  return [...records.values()];
}

const json = await format(JSON.stringify(history()), { parser: 'json', printWidth: 100 });
if (process.argv.includes('--check')) {
  assert.equal(
    readFileSync(output, 'utf8').replace(/\r\n/g, '\n'),
    json,
    'Rebuild studyPublicHistory.json',
  );
} else {
  writeFileSync(output, json);
}
