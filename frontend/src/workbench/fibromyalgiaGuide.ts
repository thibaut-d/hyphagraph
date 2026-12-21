import type { DossierGuide } from './model';
import { fibromyalgiaGuidelineUrl, has } from './fibromyalgiaSources';
import { maintenanceMedicines } from './fibromyalgiaMedicines';

// The overview on p. 15 specifies which lines can coexist and which opinions are required.
// Recommendation numbers below refer to the June 2025 full guideline, not the short leaflet.
export const hasTreatmentGuide: DossierGuide = {
  question: 'hasGuideTitle',
  issuer: 'hasGuideIssuer',
  status: 'hasGuideStatus',
  summary: 'hasGuideSummary',
  back: 'hasGuideBack',
  source: { label: 'hasGuideDiagram', url: fibromyalgiaGuidelineUrl(15), language: 'fr' },
  sections: [
    {
      category: 'hasFirst',
      question: 'hasBase',
      teaser: 'hasBaseScope',
      summary: 'hasBaseSummary',
      readings: [
        { ...has(16, 'R.30–32', 'hasBaseCare'), heading: 'hasBaseCareTitle' },
        { ...has(17, 'R.33–35', 'hasActivity'), heading: 'hasActivityTitle' },
        { ...has(18, 'R.37–39', 'hasReview'), heading: 'hasReviewTitle' },
      ],
    },
    {
      category: 'hasSecond',
      question: 'hasAdd',
      teaser: 'hasAddScope',
      summary: 'hasAddSummary',
      readings: [
        { ...has(24, 'R.61–65', 'hasMeds'), heading: 'hasMedsTitle' },
        { ...has(25, 'R.67', 'painMedReassess'), heading: 'hasToleranceTitle' },
        { ...has(28, 'R.94–95', 'hasSpa'), heading: 'hasSpaTitle' },
        { ...has(29, 'R.102', 'hasRelax'), heading: 'hasRelaxTitle' },
        { ...has(30, 'R.103–105', 'hasHypnosis'), heading: 'hasHypnosisTitle' },
      ],
      explore: { label: 'hasGuideCompare', back: 'hasSecond', group: maintenanceMedicines },
    },
    {
      category: 'hasThird',
      question: 'hasStim',
      teaser: 'hasStimScope',
      summary: 'hasStimSummary',
      readings: [
        { ...has(29, 'R.98', 'hasTens'), heading: 'hasTensTitle' },
        { ...has(29, 'R.99–100', 'hasBrain'), heading: 'hasBrainTitle' },
        { ...has(28, 'R.94', 'hasStop'), heading: 'hasStopTitle' },
      ],
    },
  ],
};
