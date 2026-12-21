import type { Assertion, PairedObservation, Question, Source } from './model';

export const li: Source = {
  id: 'arXiv:2102.05610',
  language: 'en',
  citation: 'Li et al. · CVPR 2021 · Table 3',
  publication: {
    type: 'paper',
    issuer: 'Li et al.',
    year: 2021,
    jurisdiction: null,
    title: 'Searching for Fast Model Families on Datacenter Accelerators',
  },
  columns: 'liColumns',
  locator: 'tableLi',
  page: 8,
  url: 'https://arxiv.org/pdf/2102.05610#page=8',
  excerpt:
    'EfficientNet-B0 [54] 77.3% 5.3 0.39 19.7 52.4% 13.4 / 38.1\nResNet-50 [23] 76.0% 26 4.1 122.5 57.2% 35.1 / 35.6',
};
const ridnik: Source = {
  id: 'arXiv:2204.03475',
  language: 'en',
  citation: 'Ridnik et al. · 2022 · Table 10',
  publication: {
    type: 'paper',
    issuer: 'Ridnik et al.',
    year: 2022,
    jurisdiction: null,
    title: 'Solving ImageNet: a Unified Scheme for Training any Backbone to Top Results',
  },
  columns: 'ridnikColumns',
  locator: 'tableRidnik',
  page: 11,
  url: 'https://arxiv.org/pdf/2204.03475#page=11',
  excerpt: 'EfficienetNet-B0 79.3 5112 1047 316\nResNet50 81.0 2819 785 316',
};
const release = 'v1.0.22';
function registry(file: string, locator: string, lines: string, excerpt: string): Source {
  return {
    id: 'timm/' + release + '/' + file,
    language: 'en',
    citation: 'timm ' + release + ' · ' + file,
    publication: {
      type: 'resultTable',
      issuer: 'timm ' + release,
      year: 2025,
      jurisdiction: null,
      title: file,
    },
    url:
      'https://github.com/huggingface/pytorch-image-models/blob/' +
      release +
      '/results/' +
      file +
      '?plain=1#' +
      lines,
    columns: 'registryColumns',
    locator,
    excerpt,
  };
}
const imagenet = registry(
  'results-imagenet.csv',
  'tableImageNet',
  'L1363-L1378',
  'tf_efficientnet_b0.in1k,224,76.542,23.458,93.008,6.992,5.29,0.875,bicubic\nresnet50.tv_in1k,224,76.156,23.844,92.866,7.134,25.56,0.875,bilinear',
);
const matched = registry(
  'results-imagenetv2-matched-frequency.csv',
  'tableMatched',
  'L1389-L1404',
  'tf_efficientnet_b0.in1k,224,63.540,36.460,84.680,15.320,5.29,0.875,bicubic,-13.002,-8.328,-26\nresnet50.tv_in1k,224,63.190,36.810,84.640,15.360,25.56,0.875,bilinear,-12.966,-8.226,-26',
);

function observation(
  id: string,
  source: Source,
  statement: string,
  measurement: PairedObservation,
): Assertion & { observation: PairedObservation } {
  return {
    id,
    source,
    kind: 'finding',
    statement,
    observation: measurement,
    review: 'draft',
    grade: 'na',
    certainty: 'notAssessed',
    methods: measurement.origin === 'cited' ? 'reportedElsewhere' : 'protocolReported',
    fidelity: 'typedRows',
    policy: {
      allEvidence: { status: 'include', reason: 'traceable' },
      approvedOnly: { status: 'hold', reason: 'independentCheck' },
    },
  };
}

const weights: Pick<PairedObservation, 'versions' | 'preprocessing' | 'resolution'> = {
  versions: ['tf_efficientnet_b0.in1k', 'resnet50.tv_in1k'],
  preprocessing: ['crop 0.875 · bicubic', 'crop 0.875 · bilinear'],
  resolution: 224,
};
const records = [
  observation('B1', li, 'visionGpuResult', {
    metric: 'latency',
    protocol: 'visionGpu',
    details: 'visionBatch',
    values: [38.1, 35.6],
    dataset: 'ImageNet',
    hardware: 'NVIDIA V100',
    batch: 128,
    origin: 'reported',
  }),
  observation('B2', li, 'visionTpuResult', {
    metric: 'latency',
    protocol: 'visionTpu',
    details: 'visionBatch',
    values: [13.4, 35.1],
    dataset: 'ImageNet',
    hardware: 'TPU v3',
    batch: 128,
    origin: 'reported',
  }),
  observation('B3', ridnik, 'visionRateResult', {
    metric: 'throughput',
    protocol: 'visionPeak',
    details: 'visionPeakDetails',
    values: [5112, 2819],
    dataset: 'ImageNet',
    hardware: 'NVIDIA V100 16 GB',
    resolution: 224,
    origin: 'reported',
  }),
  observation('B4', li, 'visionBaseResult', {
    metric: 'top1',
    protocol: 'visionOriginal',
    details: 'visionOriginalDetails',
    values: [77.3, 76],
    dataset: 'ImageNet',
    origin: 'cited',
  }),
  observation('B5', ridnik, 'visionUsiResult', {
    metric: 'top1',
    protocol: 'visionUsi',
    details: 'visionUsiDetails',
    values: [79.3, 81],
    dataset: 'ImageNet',
    resolution: 224,
    origin: 'reported',
  }),
  observation('B6', imagenet, 'visionValResult', {
    ...weights,
    metric: 'top1',
    protocol: 'visionVal',
    details: 'visionRegistry',
    values: [76.542, 76.156],
    dataset: 'ImageNet',
    split: 'validation',
    origin: 'registry',
  }),
  observation('B7', matched, 'visionV2Result', {
    ...weights,
    metric: 'top1',
    protocol: 'visionMatched',
    details: 'visionRegistry',
    values: [63.54, 63.19],
    dataset: 'ImageNet-V2',
    split: 'Matched Frequency',
    origin: 'registry',
  }),
  observation('B8', li, 'visionOpsResult', {
    metric: 'macs',
    protocol: 'visionCompute',
    details: 'visionOpsDetails',
    values: [0.39, 4.1],
    dataset: 'ImageNet',
    origin: 'reported',
  }),
];

export const classifierQuestion: Question = {
  key: 'image-classification',
  title: 'visionQuestion',
  scope: 'visionScope',
  summary: 'visionSummary',
  definition: 'visionDefinition',
  limits: 'visionLimits',
  missing: 'visionMissing',
  conditions: [
    { role: 'systemA', name: 'efficientNet' },
    { role: 'systemB', name: 'resNet' },
  ],
  operator: 'context',
  predicate: 'pairedMeasure',
  junction: 'pairedContext',
  agreement: 'protocolDependent',
  series: {
    snapshot: 'Vision-18A',
    measures: [
      {
        key: 'latency',
        label: 'latencyLabel',
        unit: 'batchMs',
        better: 'lower',
        definition: 'latencyDefinition',
        limit: 'latencyLimit',
        digits: 1,
      },
      {
        key: 'throughput',
        label: 'throughputLabel',
        unit: 'imagesSecond',
        better: 'higher',
        definition: 'throughputDefinition',
        limit: 'throughputLimit',
        digits: 0,
        ratePerSecond: true,
      },
      {
        key: 'top1',
        label: 'top1Label',
        unit: 'percentUnit',
        better: 'higher',
        definition: 'top1Definition',
        limit: 'top1Limit',
        digits: 3,
        scaleMax: 100,
      },
      {
        key: 'macs',
        label: 'opsLabel',
        unit: 'billionOps',
        better: 'lower',
        definition: 'opsDefinition',
        limit: 'opsLimit',
        digits: 2,
      },
    ],
  },
  assertions: records,
  branches: records.map((a) => ({
    id: a.id,
    term: { role: 'testProtocolRole', name: a.observation.protocol },
  })),
};
