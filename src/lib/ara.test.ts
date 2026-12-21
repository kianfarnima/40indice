import { describe, expect, it } from 'vitest'
import { ARA, ARA_CORE, araFor, araPercentile, normalizeAraName } from './ara'
import { initial } from './initial'
import { reportFor, sourceFor, type Area } from './indicators'

const vanak: Area = { ...initial }

describe('ARA data pack', () => {
  it('indexes 391 Tehran neighborhoods and the core-40 registry', () => {
    expect(ARA.counts.neighborhoods).toBe(391)
    expect(Object.keys(ARA.neighborhoods).length).toBe(391)
    expect(Object.keys(ARA.reference).length).toBe(12)
    expect(ARA_CORE).toHaveLength(40)
    expect(ARA.catalog.mapFiles).toBeGreaterThan(0)
  })

  it('matches Vanak district to its ARA neighborhood', () => {
    const ara = araFor(vanak)
    expect(ara?.id).toBe('tehran:m309')
    expect(arabicAlias('ونك')).toBe(arabicAlias('ونک'))
  })

  it('feeds H1, H3 and E4 from official Tehran layers', () => {
    const rows = reportFor(vanak, {})
    for (const code of ['H1', 'H3', 'E4']) {
      const row = rows.find((item) => item.code === code)
      expect(row?.value).not.toBeNull()
      expect(row?.ara).not.toBeNull()
      expect(sourceFor(row!)).toContain('آرا')
    }
  })

  it('returns a percentile against the Tehran reference distribution', () => {
    const pct = araPercentile('P4', 90)
    expect(pct).not.toBeNull()
    expect(pct!).toBeGreaterThan(0)
    expect(pct!).toBeLessThanOrEqual(100)
  })

  it('returns null for areas outside Tehran', () => {
    expect(araFor({ city: 'کرج', name: 'ونک' })).toBeNull()
  })
})

function arabicAlias(name: string) {
  return normalizeAraName(name)
}
