import {
  normalizeIndicator,
  capitalScore,
  axisScores,
  chainProfile,
  detectBottlenecks,
  generateDecisionCard,
} from './scientific'
import { CAPITALS } from './config'
import type { CapitalId } from './types'
import type { Area, Row } from '../indicators'

export interface NexusResult {
  normalizedValues: Record<string, number | null>
  capitals: Record<CapitalId, number | null>
  capitalScores: ReturnType<typeof capitalScore>[]
  axes: ReturnType<typeof axisScores>
  chain: ReturnType<typeof chainProfile>
  bottlenecks: ReturnType<typeof detectBottlenecks>
  missingData: string[]
  decisionCard: ReturnType<typeof generateDecisionCard>
}

const STAGE_BY_ROLE_PREFIX: Record<string, 'C' | 'A' | 'U' | 'E' | 'O'> = {
  'ظرفیت': 'C',
  'دسترسی': 'A',
  'استفاده': 'U',
  'تجربه': 'E',
  'پیامد': 'O',
}

function stageOf(role: string): 'C' | 'A' | 'U' | 'E' | 'O' | null {
  const first = role.split(' ')[0]
  return STAGE_BY_ROLE_PREFIX[first] ?? null
}

export function computeNexus(area: Area, rows: Row[]): NexusResult {
  const normalizedValues: Record<string, number | null> = {}
  for (const row of rows) {
    if (row.value === null) {
      normalizedValues[row.code] = null
      continue
    }
    normalizedValues[row.code] = normalizeIndicator(row.code, row.value, 0, 100)
  }

  const capitalScores = CAPITALS.map((c) => capitalScore(normalizedValues, c.id))
  const capitals = Object.fromEntries(capitalScores.map((cs) => [cs.capital, cs.score])) as Record<CapitalId, number | null>

  const axes = axisScores(normalizedValues)

  const buckets: Record<'C' | 'A' | 'U' | 'E' | 'O', number[]> = { C: [], A: [], U: [], E: [], O: [] }
  for (const row of rows) {
    const v = normalizedValues[row.code]
    if (v === null) continue
    const stage = stageOf(row.role ?? '')
    if (stage) buckets[stage].push(v)
  }
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
  const C = avg(buckets.C)
  const A = avg(buckets.A)
  const U = avg(buckets.U)
  const E = avg(buckets.E)
  const O = avg(buckets.O)
  const chain = chainProfile(C, A, U, E, O)

  const population = area.geography?.population ?? null
  const allBottlenecks: ReturnType<typeof detectBottlenecks> = []
  for (const cs of capitalScores) {
    if (cs.validIndicators === 0) continue
    const bs = detectBottlenecks(chain, cs.capital, {
      location: area.name,
      group: 'all',
      time: '2025',
    }, {
      affectedPopulation: population,
      dataQuality: cs.status,
      independentSources: 0,
      uncertainty: 0.3,
    })
    allBottlenecks.push(...bs)
  }

  const missingData = rows.filter((r) => r.value === null).map((r) => r.code)
  const coverage = rows.length ? (rows.length - missingData.length) / rows.length : 0

  const dataQuality = coverage >= 0.75 ? 'good' : coverage >= 0.5 ? 'moderate' : 'low'

  const decisionCard = generateDecisionCard({
    axes,
    capitals,
    chain,
    equity: [],
    bottlenecks: allBottlenecks,
    hypotheses: [],
    interventions: [],
    priorities: [],
    indicatorCoverage: coverage,
    dataQuality,
    sources: area.geography?.source ? [area.geography.source] : [],
    uncertainty: 'PROVISIONAL — bounds and normalization are provisional',
    contradictions: [],
    missingData,
    calibration: 'PROVISIONAL',
    protection: { SI: null, GI: null, IRI: null },
    limitations: [
      'نرمال‌سازی و کران‌ها موقت (PROVISIONAL) هستند.',
      'دادهٔ پیمایش برای C/A/U/E/O در دسترس نیست؛ از شاخص‌های موجود برآورد شده است.',
    ],
    managementSummary: `شاخص‌های محاسبه‌شده: ${rows.length - missingData.length}/${rows.length}. گلوگاه اصلی: ${chain.primaryBottleneck ?? 'نامشخص'}.`,
    residentSummary: `وضعیت کلی محله بر اساس شاخص‌های موجود: ${axes.Q !== null ? axes.Q.toFixed(0) : '—'} (Q).`,
  })

  return {
    normalizedValues,
    capitals,
    capitalScores,
    axes,
    chain,
    bottlenecks: allBottlenecks,
    missingData,
    decisionCard,
  }
}