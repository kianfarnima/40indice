import { INDICATOR_BY_CODE, AXIS_INDICATORS, STATUS_BANDS } from './config'
import type {
  CapitalId, AxisId, CapitalScore, AxisScores, ChainProfile, EquityGap,
  Bottleneck, Hypothesis, Intervention, PriorityScore, DecisionCard,
  SurveyScores, DataGapReport, UncertaintyReport, LearningStatus, LearningGate,
  LearningComponent, BottleneckAddress,
} from './types'

export function clip(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value))
}

export function normalizePositive(x: number, L: number, U: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(L) || !Number.isFinite(U)) return null
  if (U <= L) return null
  return clip((100 * (x - L)) / (U - L), 0, 100)
}

export function normalizeNegative(x: number, L: number, U: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(L) || !Number.isFinite(U)) return null
  if (U <= L) return null
  return clip((100 * (U - x)) / (U - L), 0, 100)
}

export function normalizeIndicator(code: string, x: number, L: number | null, U: number | null): number | null {
  const def = INDICATOR_BY_CODE[code]
  if (!def) return null
  const lo = L ?? def.lower ?? 0
  const hi = U ?? def.upper ?? 100
  if (lo === null || hi === null) return null
  if (def.direction === 'negative') return normalizeNegative(x, lo, hi)
  return normalizePositive(x, lo, hi)
}

export function reverseLikert(raw: number): number {
  return 6 - raw
}

export function likertTo100(adjusted: number): number {
  return (100 * (adjusted - 1)) / 4
}

export function statusBand(score: number | null): string {
  if (score === null) return 'نامشخص'
  for (const b of STATUS_BANDS) {
    if (b.exclusive) {
      if (score >= b.lower && score < b.upper) return b.label
    } else {
      if (score >= b.lower && score <= b.upper) return b.label
    }
  }
  return 'نامشخص'
}

export function capitalScore(
  values: Record<string, number | null>,
  capital: CapitalId,
  weights?: Record<string, number>,
): CapitalScore {
  const codes = Object.keys(values).filter((c) => {
    const d = INDICATOR_BY_CODE[c]
    return d && d.capital === capital
  })
  const w = weights ?? {}
  let num = 0
  let den = 0
  const missing: string[] = []
  let valid = 0
  for (const code of codes) {
    const v = values[code]
    const weight = w[code] ?? 1
    if (v === null || !Number.isFinite(v)) {
      missing.push(code)
      continue
    }
    num += weight * v
    den += weight
    valid++
  }
  const required = codes.length
  const coverage = required > 0 ? den / required : 0
  let status: CapitalScore['status'] = 'OK'
  if (valid === 0) status = 'NO_DATA'
  else if (coverage < 0.5) status = 'INSUFFICIENT_COVERAGE'
  const score = den > 0 ? num / den : null
  const weightMap: Record<string, number> = {}
  for (const c of codes) weightMap[c] = w[c] ?? 1
  return { capital, score, coverage, validIndicators: valid, requiredIndicators: required, weights: weightMap, missing, status }
}

export function axisScores(
  normalizedValues: Record<string, number | null>,
): AxisScores {
  const result: AxisScores = {
    K: null, Q: null, T: null, R: null,
    coverage: { K: 0, Q: 0, T: 0, R: 0 },
    provisional: true,
  }
  for (const axis of ['K', 'Q', 'T', 'R'] as AxisId[]) {
    const codes = AXIS_INDICATORS[axis]
    const vals = codes.map((c) => normalizedValues[c]).filter((v): v is number => v !== null && Number.isFinite(v))
    const cov = codes.length > 0 ? vals.length / codes.length : 0
    result.coverage[axis] = cov
    if (vals.length === 0) {
      result[axis] = null
    } else if (cov < 0.5) {
      result[axis] = null
    } else {
      result[axis] = vals.reduce((a, b) => a + b, 0) / vals.length
    }
  }
  return result
}

export function chainProfile(C: number | null, A: number | null, U: number | null, E: number | null, O: number | null): ChainProfile {
  const gaps = {
    CA: C !== null && A !== null ? C - A : null,
    AU: A !== null && U !== null ? A - U : null,
    UE: U !== null && E !== null ? U - E : null,
    EO: E !== null && O !== null ? E - O : null,
  }
  const positiveGaps = {
    CA: Math.max(0, gaps.CA ?? 0),
    AU: Math.max(0, gaps.AU ?? 0),
    UE: Math.max(0, gaps.UE ?? 0),
    EO: Math.max(0, gaps.EO ?? 0),
  }
  let primaryBottleneck: string | null = null
  const transitions = [
    { key: 'C→A', gap: positiveGaps.CA, from: 'C' as const, to: 'A' as const },
    { key: 'A→U', gap: positiveGaps.AU, from: 'A' as const, to: 'U' as const },
    { key: 'U→E', gap: positiveGaps.UE, from: 'U' as const, to: 'E' as const },
    { key: 'E→O', gap: positiveGaps.EO, from: 'E' as const, to: 'O' as const },
  ]
  const maxGap = Math.max(...transitions.map((t) => t.gap))
  if (maxGap > 0) {
    const t = transitions.find((x) => x.gap === maxGap)
    primaryBottleneck = t ? t.key : null
  }
  const lowBase = C !== null && C < 40
  return { C, A, U, E, O, gaps, positiveGaps, primaryBottleneck, lowBase }
}

export function equityGap(
  indicator: string,
  groups: Record<string, number>,
  dimension: string,
): EquityGap {
  const vals = Object.values(groups).filter((v) => Number.isFinite(v))
  if (vals.length < 2) {
    return { indicator, groupDimension: dimension, maxScore: NaN, minScore: NaN, gap: NaN, status: 'INSUFFICIENT_EVIDENCE', groups }
  }
  const max = Math.max(...vals)
  const min = Math.min(...vals)
  const gap = max - min
  let status: EquityGap['status'] = 'OK'
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length
  if (mean >= 70 && gap >= 20) status = 'UNEQUAL_MEAN_OK'
  return { indicator, groupDimension: dimension, maxScore: max, minScore: min, gap, status, groups }
}

export function bottleneckAddress(b: Partial<BottleneckAddress>): BottleneckAddress {
  return {
    capital: b.capital ?? 'human',
    transition: b.transition ?? '',
    location: b.location ?? '',
    group: b.group ?? '',
    time: b.time ?? '',
  }
}

export function detectBottlenecks(
  chain: ChainProfile,
  capital: CapitalId,
  address: Partial<BottleneckAddress>,
  opts: { affectedPopulation?: number | null; dataQuality?: string; independentSources?: number; uncertainty?: number } = {},
): Bottleneck[] {
  const out: Bottleneck[] = []
  const transitions: { from: 'C' | 'A' | 'U' | 'E'; to: 'A' | 'U' | 'E' | 'O'; gap: number }[] = [
    { from: 'C', to: 'A', gap: chain.positiveGaps.CA },
    { from: 'A', to: 'U', gap: chain.positiveGaps.AU },
    { from: 'U', to: 'E', gap: chain.positiveGaps.UE },
    { from: 'E', to: 'O', gap: chain.positiveGaps.EO },
  ]
  for (const t of transitions) {
    if (t.gap > 0) {
      out.push({
        id: `${capital}-${t.from}-${t.to}`,
        capital,
        fromStage: t.from,
        toStage: t.to,
        drop: t.gap,
        destinationScore: chain[t.to],
        address: bottleneckAddress({ capital, transition: `${t.from}→${t.to}`, ...address }),
        affectedPopulation: opts.affectedPopulation ?? null,
        dataQuality: opts.dataQuality ?? 'unknown',
        independentSources: opts.independentSources ?? 0,
        uncertainty: opts.uncertainty ?? 0.3,
        supportingEvidence: [],
        opposingEvidence: [],
        confidence: opts.independentSources && opts.independentSources >= 2 ? 'convergent_evidence' : 'initial_hypothesis',
        nextDataNeed: '',
      })
    }
  }
  if (chain.lowBase) {
    out.push({
      id: `${capital}-lowbase`,
      capital,
      fromStage: 'C',
      toStage: 'C',
      drop: 0,
      destinationScore: chain.C,
      address: bottleneckAddress({ capital, transition: 'base-deficiency', ...address }),
      affectedPopulation: opts.affectedPopulation ?? null,
      dataQuality: opts.dataQuality ?? 'unknown',
      independentSources: opts.independentSources ?? 0,
      uncertainty: opts.uncertainty ?? 0.3,
      supportingEvidence: [],
      opposingEvidence: [],
      confidence: 'initial_hypothesis',
      nextDataNeed: 'base capacity data',
    })
  }
  return out
}

export function priorityScore(p: Omit<PriorityScore, 'priority' | 'sensitivity' | 'provisional'> & { weights?: Record<string, number> }): PriorityScore {
  const w = p.weights ?? { severity: 1, population: 1, leverage: 1, feasibility: 1, equity: 1 }
  const scores = { severity: p.severity, population: p.population, leverage: p.leverage, feasibility: p.feasibility, equity: p.equity }
  let num = 0
  let den = 0
  for (const k of Object.keys(scores)) {
    num += (w[k] ?? 1) * scores[k as keyof typeof scores]
    den += (w[k] ?? 1)
  }
  const priority = den > 0 ? num / den : 0
  return {
    interventionId: p.interventionId,
    severity: p.severity,
    population: p.population,
    leverage: p.leverage,
    feasibility: p.feasibility,
    equity: p.equity,
    priority,
    sensitivity: 'stable',
    provisional: true,
  }
}

export function safeguardStatus(intervention: Intervention): Intervention['status'] {
  const eff = Object.values(intervention.effects)
  const neg = eff.filter((e) => e === 'negative').length
  const pos = eff.filter((e) => e === 'positive').length
  if (neg >= 2) return 'REJECTED'
  if (neg === 1 && pos < 3) return 'NEEDS_REDESIGN'
  if (!intervention.baseline || !intervention.successCriteria) return 'NEEDS_DATA'
  return 'ELIGIBLE'
}

export function surveyScore(answers: Record<string, number>): SurveyScores {
  const layerItems: Record<string, string[]> = {
    capacity: ['C1', 'C2', 'C3'],
    access: ['A1', 'A2', 'A3'],
    use: ['U1', 'U2', 'U3'],
    experience: ['E1', 'E2', 'E3'],
    outcome: ['O1', 'O2', 'O3'],
  }
  const reverse = new Set(['C3', 'O2'])
  const triggers: string[] = []
  // triggers based on raw answers
  const triggerRules: Record<string, { op: 'le' | 'ge'; val: number }> = {
    E1: { op: 'le', val: 2 },
    U3: { op: 'le', val: 2 },
    U2: { op: 'le', val: 2 },
    A1: { op: 'le', val: 2 },
    C3: { op: 'ge', val: 4 },
    O3: { op: 'le', val: 2 },
    O2: { op: 'ge', val: 4 },
  }
  for (const [code, rule] of Object.entries(triggerRules)) {
    const raw = answers[code]
    if (raw === undefined) continue
    if (rule.op === 'le' && raw <= rule.val) triggers.push(code)
    if (rule.op === 'ge' && raw >= rule.val) triggers.push(code)
  }
  const layerScore = (items: string[]): number | null => {
    const vals = items.map((c) => answers[c]).filter((v) => v !== undefined && v >= 1 && v <= 5)
    if (vals.length === 0) return null
    const adjusted = vals.map((v, i) => {
      const code = items[i]
      return reverse.has(code) ? reverseLikert(v) : v
    })
    const mean = adjusted.reduce((a, b) => a + b, 0) / adjusted.length
    return likertTo100(mean)
  }
  return {
    capacity: layerScore(layerItems.capacity),
    access: layerScore(layerItems.access),
    use: layerScore(layerItems.use),
    experience: layerScore(layerItems.experience),
    outcome: layerScore(['O1', 'O3']), // O2 supplementary, excluded from main outcome
    triggers,
  }
}

export function dataGapReport(
  indicator: string,
  reason: string,
  opts: Partial<DataGapReport> = {},
): DataGapReport {
  return {
    indicator,
    reason,
    impact: opts.impact ?? 'unknown',
    sourcesChecked: opts.sourcesChecked ?? [],
    sourcesUnchecked: opts.sourcesUnchecked ?? [],
    alternative: opts.alternative ?? '',
    alternativeValidity: opts.alternativeValidity ?? '',
    collectionMethod: opts.collectionMethod ?? '',
    targetPopulation: opts.targetPopulation ?? '',
    spatialResolution: opts.spatialResolution ?? '',
    temporalResolution: opts.temporalResolution ?? '',
    costEstimate: opts.costEstimate ?? '',
    priority: opts.priority ?? 'medium',
    partialAnalysisPossible: opts.partialAnalysisPossible ?? true,
  }
}

export function uncertaintyReport(values: Partial<UncertaintyReport>): UncertaintyReport {
  const r: UncertaintyReport = {
    measurement: values.measurement ?? 0,
    sampling: values.sampling ?? 0,
    missing: values.missing ?? 0,
    spatial: values.spatial ?? 0,
    temporal: values.temporal ?? 0,
    model: values.model ?? 0,
    methodological: values.methodological ?? 0,
    causal: values.causal ?? 0,
    predictive: values.predictive ?? 0,
    overall: 0,
  }
  const nums = [r.measurement, r.sampling, r.missing, r.spatial, r.temporal, r.model, r.methodological, r.causal, r.predictive]
  r.overall = nums.reduce((a, b) => a + b, 0) / nums.length
  return r
}

export function learningGate(components: LearningComponent[]): LearningGate {
  const critical = components.filter((c) => {
    const vals = [c.sensing, c.interpretation, c.feedback, c.adaptation, c.memory].filter((v): v is number => v !== null)
    return vals.length > 0 && vals.some((v) => v < 40)
  })
  const weak = components.filter((c) => {
    const vals = [c.sensing, c.interpretation, c.feedback, c.adaptation, c.memory].filter((v): v is number => v !== null)
    return vals.length > 0 && vals.some((v) => v >= 40 && v < 60)
  })
  if (critical.length >= 2) return 'CYCLE_DISRUPTION'
  if (critical.length === 1) return 'LEARNING_LOCK'
  if (weak.length >= 1) return 'WARNING'
  return 'OK'
}

export function learningStatus(
  components: LearningComponent[],
  rates: { generation: number | null; resolution: number | null },
): LearningStatus {
  const gate = learningGate(components)
  const imbalance = rates.generation !== null && rates.resolution !== null ? rates.generation - rates.resolution : null
  return {
    components,
    gate,
    corrective: 'آیا اقدام به‌درستی اجرا شد؟',
    adaptive: 'آیا اقدام مناسبی انتخاب شده بود؟',
    generative: 'آیا فرض‌ها و قواعد بنیادی نیازمند تغییر هستند؟',
    problemGenerationRate: rates.generation,
    problemResolutionRate: rates.resolution,
    imbalance,
  }
}

export function generateDecisionCard(input: {
  axes: AxisScores
  capitals: Record<CapitalId, number | null>
  chain: ChainProfile
  equity: EquityGap[]
  bottlenecks: Bottleneck[]
  hypotheses: Hypothesis[]
  interventions: Intervention[]
  priorities: PriorityScore[]
  indicatorCoverage: number
  dataQuality: string
  sources: string[]
  uncertainty: string
  contradictions: string[]
  missingData: string[]
  calibration: string
  protection: { SI: number | null; GI: number | null; IRI: number | null }
  limitations: string[]
  managementSummary: string
  residentSummary: string
}): DecisionCard {
  const bn = input.bottlenecks[0] ?? null
  return {
    qualityVerdict: `Q=${input.axes.Q ?? 'NA'}, T=${input.axes.T ?? 'NA'}, R=${input.axes.R ?? 'NA'}`,
    capitalProfile: input.capitals,
    chainProfile: input.chain,
    gaps: input.chain.gaps,
    equity: input.equity,
    bottleneckAddress: bn ? bn.address : null,
    causalMap: input.hypotheses,
    interventionPortfolio: input.interventions,
    priorityMatrix: input.priorities,
    evaluationPlan: 'پایلوت با خط پایه و شاخص‌های خروجی/پیامد/اثر',
    learningNotebook: 'درس‌آموخته‌ها و قواعد پیشنهادی',
    indicatorCoverage: input.indicatorCoverage,
    dataQuality: input.dataQuality,
    sources: input.sources,
    uncertainty: input.uncertainty,
    contradictions: input.contradictions,
    missingData: input.missingData,
    calibration: input.calibration as DecisionCard['calibration'],
    protectionIndicators: input.protection,
    temporalChange: 'نامشخص',
    limitations: input.limitations,
    reproducibility: 'نسخه داده/الگوریتم/تنظیمات ثبت شده',
    managementSummary: input.managementSummary,
    residentSummary: input.residentSummary,
  }
}
