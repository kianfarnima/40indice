// URBAN NEXUS Ω — core types (metacognitive urban quality platform)

export type CapitalId =
  | 'human' | 'social' | 'economic' | 'physical'
  | 'natural' | 'cultural' | 'governance' | 'connectivity'

export type AxisId = 'K' | 'Q' | 'T' | 'R'

export type Stage = 'C' | 'A' | 'U' | 'E' | 'O'

export type EvidenceStream =
  | 'objective' | 'spatial' | 'behavioral' | 'perceptual'

export type DataStatus =
  | 'OBSERVED' | 'ADMINISTRATIVE' | 'SURVEYED' | 'DERIVED'
  | 'ESTIMATED' | 'IMPUTED' | 'PROXY' | 'SIMULATED'
  | 'MISSING' | 'NOT_APPLICABLE' | 'INVALID' | 'WITHHELD'

export type CalibrationStatus =
  'DRAFT' | 'PROVISIONAL' | 'CALIBRATED' | 'VALIDATED' | 'DEPRECATED'

export type EvidenceLevel =
  'initial_hypothesis' | 'convergent_evidence' | 'tested_hypothesis'

export type HypothesisVerdict =
  'SUPPORTED' | 'PARTIALLY_SUPPORTED' | 'REJECTED' | 'INCONCLUSIVE'

export type InterventionStatus =
  'ELIGIBLE' | 'CONDITIONAL' | 'NEEDS_DATA' | 'NEEDS_REDESIGN' | 'REJECTED'

export type DecisionVerdict =
  'SCALE' | 'MODIFY' | 'CONTINUE_MONITORING' | 'REDESIGN' | 'STOP' | 'INSUFFICIENT_EVIDENCE'

export type LearningGate = 'OK' | 'WARNING' | 'LEARNING_LOCK' | 'CYCLE_DISRUPTION'

export type ErrorCategory =
  'Data' | 'Source' | 'Extraction' | 'Calculation' | 'Spatial'
  | 'Statistical' | 'Interpretation' | 'Causal' | 'Model'
  | 'Tool' | 'Permission' | 'Configuration' | 'Methodological'

export interface IndicatorDef {
  code: string
  capital: CapitalId
  nameFa: string
  nameEn: string
  definition: string
  operationalDefinition: string
  role: string
  unit: string
  numerator: string
  denominator: string
  population: string
  direction: 'positive' | 'negative'
  formula: string
  normalization: 'minmax' | 'percentile' | 'benchmark' | 'policy'
  lower: number | null
  upper: number | null
  source: string
  alternateSources: string[]
  frequency: string
  spatialResolution: string
  temporalResolution: string
  groupResolution: string
  validation: string[]
  missingPolicy: string
  evidenceLevel: EvidenceLevel
  uncertainty: number
  weight: number
  version: string
  calibration: CalibrationStatus
}

export interface Observation {
  observationId: string
  indicatorId: string
  capitalId: CapitalId
  chainStage: Stage | null
  observationType: EvidenceStream
  rawValue: number | null
  unit: string
  numerator: number | null
  denominator: number | null
  normalizedValue: number | null
  geographyId: string
  populationGroup: string | null
  timePeriod: string
  collectionMethod: string
  sampleSize: number | null
  sourceId: string
  sourceVersion: string
  sourceUrl: string
  retrievalDate: string
  qualityFlags: string[]
  missingness: DataStatus
  uncertainty: number
  confidenceInterval: [number, number] | null
  evidenceLevel: EvidenceLevel
  transformationHistory: string[]
  calculationVersion: string
  validationStatus: 'VALID' | 'INVALID' | 'PROVISIONAL'
}

export interface SourceRecord {
  sourceId: string
  name: string
  organization: string
  url: string
  datasetId: string
  retrievalDate: string
  productionDate: string
  timeCoverage: string
  geoCoverage: string
  spatialUnit: string
  method: string
  license: string
  accessLevel: string
  limitations: string[]
  biasRisk: string
  dependency: string[]
  fitness: number
  version: string
  independenceGroup: string
}

export interface CapitalScore {
  capital: CapitalId
  score: number | null
  coverage: number
  validIndicators: number
  requiredIndicators: number
  weights: Record<string, number>
  missing: string[]
  status: 'OK' | 'INSUFFICIENT_COVERAGE' | 'NO_DATA'
}

export interface AxisScores {
  K: number | null
  Q: number | null
  T: number | null
  R: number | null
  coverage: { K: number; Q: number; T: number; R: number }
  provisional: boolean
}

export interface ChainProfile {
  C: number | null
  A: number | null
  U: number | null
  E: number | null
  O: number | null
  gaps: { CA: number | null; AU: number | null; UE: number | null; EO: number | null }
  positiveGaps: { CA: number; AU: number; UE: number; EO: number }
  primaryBottleneck: string | null
  lowBase: boolean
}

export interface EquityGap {
  indicator: string
  groupDimension: string
  maxScore: number
  minScore: number
  gap: number
  status: 'OK' | 'UNEQUAL_MEAN_OK' | 'INSUFFICIENT_EVIDENCE'
  groups: Record<string, number>
}

export interface BottleneckAddress {
  capital: CapitalId
  transition: string
  location: string
  group: string
  time: string
}

export interface Bottleneck {
  id: string
  capital: CapitalId
  fromStage: Stage
  toStage: Stage
  drop: number
  destinationScore: number | null
  address: BottleneckAddress
  affectedPopulation: number | null
  dataQuality: string
  independentSources: number
  uncertainty: number
  supportingEvidence: string[]
  opposingEvidence: string[]
  confidence: EvidenceLevel
  nextDataNeed: string
}

export interface Hypothesis {
  id: string
  bottleneckId: string
  statement: string
  friction: string
  causalGraph: string | null
  confounders: string[]
  mediators: string[]
  moderators: string[]
  alternatives: string[]
  supporting: string[]
  opposing: string[]
  missing: string[]
  sourceIndependence: number
  temporalPrecedence: boolean
  verdict: HypothesisVerdict
}

export interface Intervention {
  id: string
  title: string
  problem: string
  bottleneckId: string
  capital: CapitalId
  location: string
  targetGroup: string
  affectedPopulation: number | null
  causalHypothesis: string
  theoryOfChange: string
  mechanism: string
  responsible: string
  partners: string[]
  authority: string[]
  financialSource: string
  humanResources: string
  legalNeeds: string
  capitalCost: number | null
  maintenanceCost: number | null
  durationMonths: number | null
  dependencies: string[]
  baseline: string
  outputIndicator: string
  outcomeIndicator: string
  impactIndicator: string
  targetDate: string
  risks: string[]
  sideEffects: string[]
  stopRule: string
  successCriteria: string
  scaleRule: string
  adjustRule: string
  endRule: string
  lesson: string
  status: InterventionStatus
  effects: Record<CapitalId, 'positive' | 'negative' | 'neutral' | 'unknown'>
}

export interface PriorityScore {
  interventionId: string
  severity: number
  population: number
  leverage: number
  feasibility: number
  equity: number
  priority: number
  sensitivity: 'stable' | 'unstable'
  provisional: boolean
}

export interface DecisionCard {
  qualityVerdict: string
  capitalProfile: Record<CapitalId, number | null>
  chainProfile: ChainProfile
  gaps: ChainProfile['gaps']
  equity: EquityGap[]
  bottleneckAddress: BottleneckAddress | null
  causalMap: Hypothesis[]
  interventionPortfolio: Intervention[]
  priorityMatrix: PriorityScore[]
  evaluationPlan: string
  learningNotebook: string
  indicatorCoverage: number
  dataQuality: string
  sources: string[]
  uncertainty: string
  contradictions: string[]
  missingData: string[]
  calibration: CalibrationStatus
  protectionIndicators: { SI: number | null; GI: number | null; IRI: number | null }
  temporalChange: string
  limitations: string[]
  reproducibility: string
  managementSummary: string
  residentSummary: string
}

export interface SurveyItem {
  code: string
  layer: 'capacity' | 'access' | 'use' | 'experience' | 'outcome'
  text: string
  reverse: boolean
}

export interface SurveyResponse {
  respondentId: string
  answers: Record<string, number>
  timestamp: string
}

export interface SurveyScores {
  capacity: number | null
  access: number | null
  use: number | null
  experience: number | null
  outcome: number | null
  triggers: string[]
}

export interface DataGapReport {
  indicator: string
  reason: string
  impact: string
  sourcesChecked: string[]
  sourcesUnchecked: string[]
  alternative: string
  alternativeValidity: string
  collectionMethod: string
  targetPopulation: string
  spatialResolution: string
  temporalResolution: string
  costEstimate: string
  priority: 'high' | 'medium' | 'low'
  partialAnalysisPossible: boolean
}

export interface UncertaintyReport {
  measurement: number
  sampling: number
  missing: number
  spatial: number
  temporal: number
  model: number
  methodological: number
  causal: number
  predictive: number
  overall: number
}

export interface LearningComponent {
  capital: CapitalId
  sensing: number | null
  interpretation: number | null
  feedback: number | null
  adaptation: number | null
  memory: number | null
}

export interface LearningStatus {
  components: LearningComponent[]
  gate: LearningGate
  corrective: string
  adaptive: string
  generative: string
  problemGenerationRate: number | null
  problemResolutionRate: number | null
  imbalance: number | null
}

export interface MetacognitiveState {
  missionId: string
  objective: string
  subObjectives: string[]
  constraints: string[]
  successCriteria: string[]
  unknowns: string[]
  plan: string[]
  dependencies: Record<string, string[]>
  progress: number
  quality: number
  evidenceSufficiency: number
  deviation: number
  resourceUse: number
  toolStatus: Record<string, 'AVAILABLE' | 'UNAVAILABLE' | 'UNCONFIGURED' | 'REQUIRES_AUTHORIZATION' | 'RATE_LIMITED' | 'FAILED' | 'DISABLED'>
  errors: { category: ErrorCategory; message: string; timestamp: string }[]
  corrections: string[]
  bestResultId: string | null
  cycleCount: number
  maxCycles: number
  maxTimeMs: number
  maxCost: number
  startedAt: number
}

export interface AgentSpec {
  code: string
  name: string
  responsibility: string
  domain: 'management' | 'data' | 'scientific' | 'capital' | 'decision'
  inputs: string[]
  outputs: string[]
  tools: string[]
  successMetric: string
  validation: string
  errorPolicy: string
  stopCondition: string
  dependencies: string[]
}

export interface ToolSpec {
  id: string
  name: string
  description: string
  capabilities: string[]
  inputSchema: string
  outputSchema: string
  auth: string
  scope: string
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'UNCONFIGURED' | 'REQUIRES_AUTHORIZATION' | 'RATE_LIMITED' | 'FAILED' | 'DISABLED'
  rateLimit: string
  cost: string
  timeoutMs: number
  reliability: number
  lastCheck: string
}

export interface LLMConfig {
  provider: string
  model: string
  baseUrl: string
  apiKeyEnv: string
  timeoutMs: number
  maxTokens: number
  maxRunCost: number
  maxDailyCost: number
}

export interface ObservationQuery {
  indicator?: string
  capital?: CapitalId
  geography?: string
  timePeriod?: string
  stream?: EvidenceStream
}
