import { apiFetch } from './client';

type Wording = { fr: string; en: string };

export interface PhysicianExample {
  entry: 'diagnosis' | 'treatment' | 'referral' | 'followup';
  origin: 'ai_draft';
  revision: string;
  question: Wording;
  context: Wording;
  branches: {
    id: string;
    label: Wording;
    answer: Wording;
    score: number | null;
    studies?: { topic: string; context: string } | null;
    form_url?: string | null;
    sources: {
      edition: string;
      locator: string;
      url: string;
      document_sha256: string;
    }[];
  }[];
}

export function listPhysicianExamples() {
  return apiFetch<PhysicianExample[]>('/physician/examples');
}
