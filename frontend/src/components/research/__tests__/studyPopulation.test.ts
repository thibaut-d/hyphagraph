import { expect, it } from 'vitest';
import { matchingStudies } from '../physicianDiscovery';
import { studyTopics } from '../studyReading';

it.each([false, true])('keeps queries about cancer in the right population (%s)', (physician) => {
  const cancer = 'chronic-cancer-pain';
  const other = 'doctor-shopping';
  const primary = 'prescription-opioid-misuse-index';
  const ids = studyTopics()
    .filter((study) => [cancer, other, primary].includes(study.slug))
    .map((study) => study.entity);
  expect(ids).toHaveLength(3);
  const find = (query: string) => matchingStudies(query, ids, physician).map((s) => s.slug);

  expect(find('chronic cancer pain')).toEqual([cancer]);
  expect(find('douleur chronique cancer')).toEqual([cancer]);
  expect(find('opioïdes douleur cancer')).toEqual(['opioid-misuse', cancer, 'bone-metastatic-cancer']);
  expect(find('fentanyl cancer')).toEqual(['transmucosal-fentanyl']);
  expect(find('patch fentanyl hors cancer')).toEqual(['transdermal-fentanyl']);
  expect(find('tramadol codéine cancer')).toEqual([]);
  expect(find('tramadol codéine hors cancer')).toEqual([other]);
  expect(find('tramadol codeine non-cancer')).toEqual([other]);
  expect(find('POMI cancer')).toEqual(['opioid-misuse']);
  expect(find('POMI hors cancer')).toEqual([primary, 'pomi-5f']);
  expect(find('POMI sans cancer actif')).toEqual([primary]);
  expect(find('POMI without active cancer')).toEqual([primary]);
});
