import { describe, it, expect } from 'vitest'
import {
  normalizePositive, normalizeNegative, normalizeIndicator,
  reverseLikert, likertTo100, chainProfile, equityGap, priorityScore,
  safeguardStatus, surveyScore, dataGapReport, learningGate, learningStatus,
  detectBottlenecks, capitalScore, axisScores, statusBand,
} from './scientific'
import type { Intervention, LearningComponent } from './types'

describe('Nexus scientific engine', () => {
  it('normalizes positive indicator', () => {
    expect(normalizePositive(70, 20, 100)).toBe(62.5)
  })
  it('normalizes negative indicator', () => {
    expect(normalizeNegative(70, 20, 100)).toBe(37.5)
  })
  it('returns null when L equals U', () => {
    expect(normalizePositive(70, 50, 50)).toBeNull()
    expect(normalizeNegative(70, 50, 50)).toBeNull()
  })
  it('normalizeIndicator respects direction', () => {
    expect(normalizeIndicator('P1', 30, 0, 100)).toBe(70) // negative
  })
  it('reverse likert', () => {
    expect(reverseLikert(5)).toBe(1)
    expect(likertTo100(1)).toBe(0)
  })
  it('chain profile scenario 01', () => {
    const cp = chainProfile(80, 75, 42, 38, 35)
    expect(cp.gaps.CA).toBe(5)
    expect(cp.gaps.AU).toBe(33)
    expect(cp.gaps.UE).toBe(4)
    expect(cp.gaps.EO).toBe(3)
    expect(cp.primaryBottleneck).toBe('A→U')
  })
  it('equity gap scenario 02', () => {
    const eg = equityGap('X', { g1: 91, g2: 52 }, 'income')
    expect(eg.gap).toBe(39)
    expect(eg.status).toBe('UNEQUAL_MEAN_OK')
  })
  it('equity insufficient evidence', () => {
    const eg = equityGap('X', { g1: 80 }, 'income')
    expect(eg.status).toBe('INSUFFICIENT_EVIDENCE')
  })
  it('survey reverse scoring', () => {
    const s = surveyScore({ C1: 3, C2: 3, C3: 5, A1: 2, A2: 3, A3: 3, U1: 3, U2: 2, U3: 2, E1: 2, E2: 3, E3: 3, O1: 3, O2: 4, O3: 2 })
    expect(s.triggers).toContain('C3')
    expect(s.triggers).toContain('O2')
  })
  it('priority score', () => {
    const p = priorityScore({ interventionId: 'i1', severity: 80, population: 70, leverage: 60, feasibility: 50, equity: 90 })
    expect(p.priority).toBeGreaterThan(0)
    expect(p.provisional).toBe(true)
  })
  it('safeguard status needs data without baseline', () => {
    const iv: Intervention = {
      id: 'i', title: 't', problem: 'p', bottleneckId: 'b', capital: 'human',
      location: 'l', targetGroup: 'g', affectedPopulation: 10, causalHypothesis: 'h',
      theoryOfChange: 't', mechanism: 'm', responsible: 'r', partners: [], authority: [],
      financialSource: 'f', humanResources: 'hr', legalNeeds: 'ln', capitalCost: 1, maintenanceCost: 1,
      durationMonths: 1, dependencies: [], baseline: '', outputIndicator: 'o', outcomeIndicator: 'oc',
      impactIndicator: 'im', targetDate: 'd', risks: [], sideEffects: [], stopRule: 's',
      successCriteria: '', scaleRule: 'sc', adjustRule: 'a', endRule: 'e', lesson: 'l',
      status: 'ELIGIBLE', effects: { human: 'positive', social: 'negative', economic: 'negative', physical: 'neutral', natural: 'neutral', cultural: 'neutral', governance: 'neutral', connectivity: 'neutral' },
    }
    expect(safeguardStatus(iv)).toBe('REJECTED')
  })
  it('data gap report', () => {
    const g = dataGapReport('H1', 'no source')
    expect(g.indicator).toBe('H1')
    expect(g.partialAnalysisPossible).toBe(true)
  })
  it('learning gate', () => {
    const comps: LearningComponent[] = [{ capital: 'human', sensing: 30, interpretation: 80, feedback: 80, adaptation: 80, memory: 80 }]
    expect(learningGate(comps)).toBe('LEARNING_LOCK')
  })
  it('learning status imbalance', () => {
    const comps: LearningComponent[] = [{ capital: 'human', sensing: 80, interpretation: 80, feedback: 80, adaptation: 80, memory: 80 }]
    const ls = learningStatus(comps, { generation: 5, resolution: 3 })
    expect(ls.imbalance).toBe(2)
    expect(ls.gate).toBe('OK')
  })
  it('detect bottlenecks', () => {
    const cp = chainProfile(80, 75, 42, 38, 35)
    const bs = detectBottlenecks(cp, 'human', { location: 'Tehran', group: 'all', time: '2025' })
    expect(bs.length).toBeGreaterThan(0)
  })
  it('capital score coverage', () => {
    const cs = capitalScore({ H1: 70, H2: null, H3: null, H4: null, H5: null }, 'human')
    expect(cs.validIndicators).toBe(1)
    expect(cs.status).toBe('INSUFFICIENT_COVERAGE')
  })
  it('axis scores', async () => {
    const { AXIS_INDICATORS } = await import('./config')
    const vals: Record<string, number | null> = {}
    for (const c of AXIS_INDICATORS.K) vals[c] = 60
    const a = axisScores(vals)
    expect(a.K).not.toBeNull()
  })
  it('status band', () => {
    expect(statusBand(78)).toBe('خوب')
    expect(statusBand(null)).toBe('نامشخص')
  })
})
