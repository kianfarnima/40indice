import type { MetacognitiveState, ErrorCategory } from './types'

export function createState(missionId: string, objective: string): MetacognitiveState {
  return {
    missionId,
    objective,
    subObjectives: [],
    constraints: [],
    successCriteria: [],
    unknowns: [],
    plan: [],
    dependencies: {},
    progress: 0,
    quality: 0,
    evidenceSufficiency: 0,
    deviation: 0,
    resourceUse: 0,
    toolStatus: {},
    errors: [],
    corrections: [],
    bestResultId: null,
    cycleCount: 0,
    maxCycles: 3,
    maxTimeMs: 300000,
    maxCost: 10,
    startedAt: Date.now(),
  }
}

export function understandMission(state: MetacognitiveState, sub: string[], constraints: string[], success: string[], unknowns: string[]): MetacognitiveState {
  return { ...state, subObjectives: sub, constraints, successCriteria: success, unknowns }
}

export function plan(state: MetacognitiveState, tasks: string[], deps: Record<string, string[]>): MetacognitiveState {
  return { ...state, plan: tasks, dependencies: deps }
}

export function monitor(state: MetacognitiveState, patch: Partial<Pick<MetacognitiveState, 'progress' | 'quality' | 'evidenceSufficiency' | 'deviation' | 'resourceUse'>>): MetacognitiveState {
  return { ...state, ...patch }
}

export function evaluate(state: MetacognitiveState, acceptance: { progress: number; quality: number; evidence: number }): { ok: boolean; gaps: string[] } {
  const gaps: string[] = []
  if (state.progress < acceptance.progress) gaps.push('progress')
  if (state.quality < acceptance.quality) gaps.push('quality')
  if (state.evidenceSufficiency < acceptance.evidence) gaps.push('evidence')
  return { ok: gaps.length === 0, gaps }
}

export function critique(state: MetacognitiveState): string[] {
  const notes: string[] = []
  if (state.deviation > 0.3) notes.push('انحراف از هدف بالاست')
  if (state.evidenceSufficiency < 0.5) notes.push('کفایت شواهد پایین است')
  if (state.quality < 0.5) notes.push('کیفیت خروجی پایین است')
  if (state.errors.length > 0) notes.push('خطاهای ثبت‌شده وجود دارد')
  return notes
}

export function logError(state: MetacognitiveState, category: ErrorCategory, message: string): MetacognitiveState {
  return {
    ...state,
    errors: [...state.errors, { category, message, timestamp: new Date().toISOString() }],
  }
}

export function correct(state: MetacognitiveState, correction: string, newBestId?: string): MetacognitiveState {
  return {
    ...state,
    corrections: [...state.corrections, correction],
    bestResultId: newBestId ?? state.bestResultId,
    cycleCount: state.cycleCount + 1,
  }
}

export function boundedCheck(state: MetacognitiveState): { stop: boolean; reason: string } {
  if (state.cycleCount >= state.maxCycles) return { stop: true, reason: 'max_cycles' }
  if (Date.now() - state.startedAt > state.maxTimeMs) return { stop: true, reason: 'timeout' }
  if (state.resourceUse > state.maxCost) return { stop: true, reason: 'cost' }
  return { stop: false, reason: '' }
}

export function adaptStrategy(failedApproach: string): string[] {
  const suggestions: string[] = []
  suggestions.push(`بازطراحی عبارت‌های جست‌وجو برای: ${failedApproach}`)
  suggestions.push('تغییر زبان جست‌وجو (fa/en)')
  suggestions.push('تغییر نوع منبع')
  suggestions.push('بازنگری تفکیک مکانی/زمانی')
  return suggestions
}
