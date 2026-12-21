import { createServerFn } from '@tanstack/react-start'
import { nexusBottlenecks, nexusRuns } from '../../db/schema'
import type { CapitalId } from './nexus/types'

interface BottleneckInput {
  capital: CapitalId
  fromStage: string
  toStage: string
  drop: number
  destinationScore: number | null
  address: Record<string, unknown>
  affectedPopulation: number | null
  dataQuality: string
  independentSources: number
  uncertainty: number
  supportingEvidence: string[]
  opposingEvidence: string[]
  confidence: string
  nextDataNeed: string
}

interface SaveInput {
  geographyId: string
  timePeriod: string
  axes: { K: number | null; Q: number | null; T: number | null; R: number | null }
  coverage: number
  calibration: string
  bottlenecks: BottleneckInput[]
}

function validate(input: unknown): SaveInput {
  if (!input || typeof input !== 'object') throw new Error('Invalid input')
  const v = input as Record<string, unknown>
  if (typeof v.geographyId !== 'string' || !v.geographyId) throw new Error('Invalid geography')
  if (typeof v.timePeriod !== 'string' || !v.timePeriod) throw new Error('Invalid timePeriod')
  if (!v.axes || typeof v.axes !== 'object') throw new Error('Invalid axes')
  const axes = v.axes as Record<string, unknown>
  const toNum = (x: unknown) => (x === null ? null : typeof x === 'number' && Number.isFinite(x) ? x : null)
  const a = { K: toNum(axes.K), Q: toNum(axes.Q), T: toNum(axes.T), R: toNum(axes.R) }
  const coverage = typeof v.coverage === 'number' && Number.isFinite(v.coverage) ? v.coverage : 0
  const calibration = typeof v.calibration === 'string' ? v.calibration : 'PROVISIONAL'
  const timePeriod = String(v.timePeriod)
  const bottlenecks = Array.isArray(v.bottlenecks) ? v.bottlenecks : []
  const cleaned: BottleneckInput[] = bottlenecks
    .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
    .map((b) => ({
      capital: (typeof b.capital === 'string' ? b.capital : 'human') as CapitalId,
      fromStage: String(b.fromStage ?? ''),
      toStage: String(b.toStage ?? ''),
      drop: typeof b.drop === 'number' && Number.isFinite(b.drop) ? b.drop : 0,
      destinationScore: b.destinationScore === null ? null : (typeof b.destinationScore === 'number' ? b.destinationScore : null),
      address: (b.address && typeof b.address === 'object' ? b.address : {}) as Record<string, unknown>,
      affectedPopulation: typeof b.affectedPopulation === 'number' ? b.affectedPopulation : null,
      dataQuality: String(b.dataQuality ?? 'unknown'),
      independentSources: typeof b.independentSources === 'number' ? b.independentSources : 0,
      uncertainty: typeof b.uncertainty === 'number' ? b.uncertainty : 0,
      supportingEvidence: Array.isArray(b.supportingEvidence) ? b.supportingEvidence.map(String) : [],
      opposingEvidence: Array.isArray(b.opposingEvidence) ? b.opposingEvidence.map(String) : [],
      confidence: String(b.confidence ?? 'initial_hypothesis'),
      nextDataNeed: String(b.nextDataNeed ?? ''),
    }))
  return { geographyId: v.geographyId, timePeriod, axes: a, coverage, calibration, bottlenecks: cleaned }
}

export const saveNexusRun = createServerFn({ method: 'POST' })
  .validator(validate)
  .handler(async ({ data }) => {
    const { db } = await import('../../db')
    const now = new Date().toISOString()
    const runId = `run-${crypto.randomUUID()}`
    const missionId = `district-${data.geographyId}`
    await db.insert(nexusRuns).values({
      id: runId,
      missionId,
      geographyId: data.geographyId,
      timePeriod: data.timePeriod,
      startedAt: now,
      completedAt: now,
      status: 'completed',
      axes: data.axes,
      coverage: data.coverage,
      calibration: data.calibration,
    })
    if (data.bottlenecks.length) {
      await db.insert(nexusBottlenecks).values(
        data.bottlenecks.map((b) => ({
          id: `bn-${crypto.randomUUID()}`,
          capitalId: b.capital,
          fromStage: b.fromStage,
          toStage: b.toStage,
          drop: b.drop,
          destinationScore: b.destinationScore,
          address: b.address,
          affectedPopulation: b.affectedPopulation,
          dataQuality: b.dataQuality,
          independentSources: b.independentSources,
          uncertainty: b.uncertainty,
          supportingEvidence: b.supportingEvidence,
          opposingEvidence: b.opposingEvidence,
          confidence: b.confidence,
          nextDataNeed: b.nextDataNeed,
          geographyId: data.geographyId,
          timePeriod: data.timePeriod,
        })),
      )
    }
    return { runId, saved: true }
  })