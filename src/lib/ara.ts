// Integration layer for the ARA data pack (public/ara-data).
// Tehran neighborhood layers, reference distributions and the core-40 registry.
import data from '../data/ara-tehran.json'
import core from '../data/ara-core40.json'
import type { Area } from './indicators'

export interface AraLayerMeta {
  title: string
  source: string
  observedAt: string
  cadence: string
  limits: string[]
  definition: string
}

export interface AraNeighborhood {
  id: string
  name: string
  aliases: string[]
  region: number | null
  areaKm2: number | null
  perimeterKm: number | null
  centroid: [number, number] | null
  population1395: number | null
  lighting: {
    street_light_index?: number
    score_0_100?: number
    lighting_class?: string
    dark_pocket_share_pct?: number
    quality_grade?: string
    index_change_2023_2025_points?: number
  }
  housing: {
    households?: number
    pirResidents?: number
    pirAvgTehranHH?: number
    rentShareResidentsPct?: number
    compositeIndex?: number
    rentLevel?: string
    priceM2MToman?: number
    quality?: string
    rankInCity?: number
    level?: string
  }
  employment: {
    sustainableRatePct?: number
    unemploymentPct?: number
    employmentRatioPct?: number
    participationPct?: number
    compositeIndex?: number
    band?: string
    quality?: string
    rankInCity?: number
    level?: string
  }
  education: {
    universitySharePct?: number
    internetUsePct?: number
    literacy60plusPct?: number
    band?: string
    quality?: string
    rankInCity?: number
    level?: string
  }
}

export interface AraReference {
  unit: string
  lowerIsBetter: boolean
  observedAt: string
  values: number[]
}

export interface AraData {
  version: string
  city: string
  builtAt: string
  counts: { neighborhoods: number; aliases: number; referenceIndicators: number }
  neighborhoods: Record<string, AraNeighborhood>
  aliases: Record<string, string>
  reference: Record<string, AraReference>
  layerMeta: Record<string, AraLayerMeta>
  catalog: {
    mapFiles: number
    mapGenerated: string
    rowGeoFiles: number
    rowGeoGenerated: string
    priority: Record<string, unknown>
    readme: string
  }
}

export interface AraCoreRecord {
  'کد': string
  'سرمایه': string
  'شاخص': string
  'تعریف/فرمول عملیاتی': string
  'صورت': string
  'مخرج': string
  'واحد': string
  'جهت': string
  'نقش سیستم': string
  'منبع اصلی': string
  'جریان شاهد': string
  'تناوب پیشنهادی': string
  'تفکیک عدالت': string
  'کنترل کیفیت': string
  'آستانه/هدف': string
}

export const ARA = data as unknown as AraData
export const ARA_CORE: AraCoreRecord[] = (core as unknown as { records: AraCoreRecord[] }).records
export const ARA_CORE_BY_CODE: Record<string, AraCoreRecord> = Object.fromEntries(
  ARA_CORE.map((record) => [record['کد'], record]),
)

export function normalizeAraName(text: string): string {
  return String(text ?? '')
    .trim()
    .replace(/^محله[ٔ\s‌]+/u, '')
    .replace(/[\s‌ـً-ٰٟ]/gu, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/آ/g, 'ا')
    .replace(/ۀ/g, 'ه')
    .replace(/ئ/g, 'ی')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
}

export function araFor(area: Pick<Area, 'city' | 'name'>): AraNeighborhood | null {
  if (area.city !== ARA.city) return null
  const id = ARA.aliases[normalizeAraName(area.name)]
  return id ? (ARA.neighborhoods[id] ?? null) : null
}

export function araPercentile(code: string, value: number): number | null {
  const reference = ARA.reference[code]
  if (!reference || !Number.isFinite(value) || !reference.values.length) return null
  const values = reference.values
  let lo = 0
  let hi = values.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (values[mid] <= value) lo = mid + 1
    else hi = mid
  }
  const pct = (lo / values.length) * 100
  return reference.lowerIsBetter ? 100 - pct : pct
}

export interface AraIndicatorValue {
  value: number
  label: string
  note: string
  quality: string
  level: string
}

// ARA layers that can feed the 40-indicator engine for Tehran neighborhoods.
export function araIndicator(code: string, neighborhood: AraNeighborhood | null): AraIndicatorValue | null {
  if (!neighborhood) return null
  if (code === 'H3' && neighborhood.employment.sustainableRatePct != null) {
    return {
      value: neighborhood.employment.sustainableRatePct,
      label: 'ARA · اشتغال پایدار',
      note: 'سهم اشتغال پایدار از نیروی کار (برآورد کوچک‌ناحیه‌ای؛ سرشماری ۱۳۹۵ و متغیر کمکی مسکن)',
      quality: neighborhood.employment.quality ?? '',
      level: neighborhood.employment.level ?? '',
    }
  }
  if (code === 'E4' && neighborhood.housing.rentShareResidentsPct != null) {
    return {
      value: neighborhood.housing.rentShareResidentsPct,
      label: 'ARA · استطاعت مسکن',
      note: 'سهم اجاره از درآمد خانوار ساکن (پروکسی برای E4؛ آگهی‌های مهر ۱۴۰۵ و درآمد مدل‌شده)',
      quality: neighborhood.housing.quality ?? '',
      level: neighborhood.housing.level ?? '',
    }
  }
  if (code === 'H1' && neighborhood.education.universitySharePct != null) {
    return {
      value: neighborhood.education.universitySharePct,
      label: 'ARA · سطح تحصیلات',
      note: 'سهم دانش‌آموختگان دانشگاهی از کل جمعیت (پروکسی برای H1؛ تعریف ARA با H1 یکسان نیست)',
      quality: neighborhood.education.quality ?? '',
      level: neighborhood.education.level ?? '',
    }
  }
  return null
}

export const ARA_INDICATOR_CODES = ['H1', 'H3', 'E4'] as const
