import { checklist } from '../checklist'
import { ARA_CORE_BY_CODE } from '../ara'
import type { IndicatorDef, CapitalId, AxisId, CalibrationStatus } from './types'

export const CAPITALS: { id: CapitalId; nameFa: string; nameEn: string }[] = [
  { id: 'human', nameFa: 'سرمایه انسانی', nameEn: 'Human Capital' },
  { id: 'social', nameFa: 'سرمایه اجتماعی', nameEn: 'Social Capital' },
  { id: 'economic', nameFa: 'سرمایه اقتصادی', nameEn: 'Economic Capital' },
  { id: 'physical', nameFa: 'سرمایه کالبدی', nameEn: 'Physical Capital' },
  { id: 'natural', nameFa: 'سرمایه طبیعی', nameEn: 'Natural Capital' },
  { id: 'cultural', nameFa: 'سرمایه فرهنگی', nameEn: 'Cultural Capital' },
  { id: 'governance', nameFa: 'سرمایه نهادی', nameEn: 'Governance Capital' },
  { id: 'connectivity', nameFa: 'سرمایه شبکه‌ای', nameEn: 'Connectivity Capital' },
]

export const CAPITAL_BY_CODE: Record<string, CapitalId> = {
  H: 'human', S: 'social', E: 'economic', P: 'physical',
  N: 'natural', C: 'cultural', G: 'governance', R: 'connectivity',
}

export const STATUS_BANDS = [
  { label: 'بحرانی', lower: 0, upper: 40, exclusive: true },
  { label: 'ضعیف', lower: 40, upper: 60, exclusive: true },
  { label: 'متوسط', lower: 60, upper: 75, exclusive: true },
  { label: 'خوب', lower: 75, upper: 90, exclusive: true },
  { label: 'ممتاز', lower: 90, upper: 100, exclusive: false },
] as const

export const NEGATIVE_INDICATORS = new Set(['P1', 'N3', 'N4', 'E4', 'R1', 'R3'])

export const AXIS_BY_ROLE: Record<string, AxisId | null> = {}

function axisFromRole(role: string): AxisId | null {
  if (role.includes('(در K)')) return 'K'
  if (role.includes('(در Q)')) return 'Q'
  if (role.includes('(در T)')) return 'T'
  if (role.includes('(در R)')) return 'R'
  return null
}

function buildIndicatorDef(item: (typeof checklist)[number]): IndicatorDef {
  const code = item.code
  const capital = CAPITAL_BY_CODE[code[0]] ?? 'human'
  const core = ARA_CORE_BY_CODE[code]
  const direction: 'positive' | 'negative' = NEGATIVE_INDICATORS.has(code)
    ? 'negative'
    : core
      ? core['جهت'].includes('کمتر')
        ? 'negative'
        : 'positive'
      : 'positive'
  return {
    code,
    capital,
    nameFa: core?.['شاخص'] ?? item.title,
    nameEn: code,
    definition: core?.['تعریف/فرمول عملیاتی'] ?? item.formula,
    operationalDefinition: core?.['تعریف/فرمول عملیاتی'] ?? item.formula,
    role: item.role,
    unit: core?.['واحد'] ?? 'percent',
    numerator: core?.['صورت'] ?? item.formula,
    denominator: core?.['مخرج'] ?? '',
    population: '',
    direction,
    formula: item.formula,
    normalization: 'minmax',
    lower: 0,
    upper: 100,
    source: core?.['منبع اصلی'] ?? item.source,
    alternateSources: [],
    frequency: core?.['تناوب پیشنهادی'] ?? item.frequency,
    spatialResolution: '',
    temporalResolution: '',
    groupResolution: core?.['تفکیک عدالت'] ?? item.equity,
    validation: core?.['کنترل کیفیت'] ? [core['کنترل کیفیت']] : [],
    missingPolicy: 'INSUFFICIENT_EVIDENCE',
    evidenceLevel: 'initial_hypothesis',
    uncertainty: 0.3,
    weight: 1,
    version: '1.0.0',
    calibration: 'PROVISIONAL',
  }
}

export const INDICATORS: IndicatorDef[] = checklist.map(buildIndicatorDef)

export const INDICATOR_BY_CODE: Record<string, IndicatorDef> =
  Object.fromEntries(INDICATORS.map((d) => [d.code, d]))

export const INDICATORS_BY_CAPITAL: Record<CapitalId, string[]> = INDICATORS.reduce(
  (acc, d) => {
    (acc[d.capital] ??= []).push(d.code)
    return acc
  },
  {} as Record<CapitalId, string[]>,
)

export const AXIS_INDICATORS: Record<AxisId, string[]> = INDICATORS.reduce(
  (acc, d) => {
    const axis = axisFromRole(d.role)
    if (axis) (acc[axis] ??= []).push(d.code)
    return acc
  },
  { K: [], Q: [], T: [], R: [] } as Record<AxisId, string[]>,
)

// Survey: 15 items, 5 layers, reverse C3, O2
export const SURVEY_ITEMS: { code: string; layer: 'capacity' | 'access' | 'use' | 'experience' | 'outcome'; reverse: boolean; text: string }[] = [
  { code: 'C1', layer: 'capacity', reverse: false, text: 'ظرفیت اول' },
  { code: 'C2', layer: 'capacity', reverse: false, text: 'ظرفیت دوم' },
  { code: 'C3', layer: 'capacity', reverse: true, text: 'ظرفیت سوم (معکوس)' },
  { code: 'A1', layer: 'access', reverse: false, text: 'دسترسی اول' },
  { code: 'A2', layer: 'access', reverse: false, text: 'دسترسی دوم' },
  { code: 'A3', layer: 'access', reverse: false, text: 'دسترسی سوم' },
  { code: 'U1', layer: 'use', reverse: false, text: 'استفاده اول' },
  { code: 'U2', layer: 'use', reverse: false, text: 'استفاده دوم' },
  { code: 'U3', layer: 'use', reverse: false, text: 'استفاده سوم' },
  { code: 'E1', layer: 'experience', reverse: false, text: 'تجربه اول' },
  { code: 'E2', layer: 'experience', reverse: false, text: 'تجربه دوم' },
  { code: 'E3', layer: 'experience', reverse: false, text: 'تجربه سوم' },
  { code: 'O1', layer: 'outcome', reverse: false, text: 'پیامد اول' },
  { code: 'O2', layer: 'outcome', reverse: true, text: 'پیامد دوم (معکوس، مکمل)' },
  { code: 'O3', layer: 'outcome', reverse: false, text: 'پیامد سوم' },
]

export const SURVEY_TRIGGERS = {
  E1: 2, U3: 2, U2: 2, A1: 2, C3: 4, O3: 2, O2: 4,
} as const

export const PROTECTION_INDICATORS = ['SI', 'GI', 'IRI'] as const

export const LEARNING_COMPONENTS = ['sensing', 'interpretation', 'feedback', 'adaptation', 'memory'] as const

export const ERROR_CATEGORIES: string[] = [
  'Data', 'Source', 'Extraction', 'Calculation', 'Spatial',
  'Statistical', 'Interpretation', 'Causal', 'Model',
  'Tool', 'Permission', 'Configuration', 'Methodological',
]

export const DEFAULT_WEIGHTS: Record<string, number> = {}

export const CALIBRATION_DEFAULT: CalibrationStatus = 'PROVISIONAL'
