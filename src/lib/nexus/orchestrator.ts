import type { AgentSpec } from './types'

export const AGENTS: AgentSpec[] = [
  { code: 'A01', name: 'Master Orchestrator', responsibility: 'مدیریت کل مأموریت', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'mission completion', validation: 'review', errorPolicy: 'retry', stopCondition: 'done', dependencies: [] },
  { code: 'A02', name: 'Metacognitive Supervisor', responsibility: 'نظارت فراشناختی', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'quality', validation: 'review', errorPolicy: 'correct', stopCondition: 'done', dependencies: [] },
  { code: 'A03', name: 'Strategic Planner', responsibility: 'برنامه‌ریزی و تجزیه اهداف', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'plan coverage', validation: 'review', errorPolicy: 'replan', stopCondition: 'done', dependencies: [] },
  { code: 'A04', name: 'Resource Manager', responsibility: 'مدیریت ابزار، هزینه و منابع', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'cost', validation: 'review', errorPolicy: 'throttle', stopCondition: 'budget', dependencies: [] },
  { code: 'A05', name: 'Critical Reviewer', responsibility: 'نقد و شناسایی نقاط ضعف', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'issues found', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'A06', name: 'Scientific Validator', responsibility: 'اعتبارسنجی علمی', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'validation', validation: 'review', errorPolicy: 'reject', stopCondition: 'done', dependencies: [] },
  { code: 'A07', name: 'Learning Manager', responsibility: 'مدیریت یادگیری و حافظه', domain: 'management', inputs: [], outputs: [], tools: [], successMetric: 'lessons', validation: 'review', errorPolicy: 'store', stopCondition: 'done', dependencies: [] },
  { code: 'D01', name: 'Data Discovery Agent', responsibility: 'کشف منابع داده', domain: 'data', inputs: [], outputs: [], tools: [], successMetric: 'sources', validation: 'review', errorPolicy: 'retry', stopCondition: 'done', dependencies: [] },
  { code: 'D02', name: 'Web Research Agent', responsibility: 'جست‌وجوی وب و منابع عمومی', domain: 'data', inputs: [], outputs: [], tools: ['web_search'], successMetric: 'results', validation: 'review', errorPolicy: 'retry', stopCondition: 'done', dependencies: [] },
  { code: 'D05', name: 'Data Engineering Agent', responsibility: 'پاک‌سازی و یکپارچه‌سازی', domain: 'data', inputs: [], outputs: [], tools: [], successMetric: 'quality', validation: 'review', errorPolicy: 'quarantine', stopCondition: 'done', dependencies: [] },
  { code: 'D06', name: 'Data Quality Agent', responsibility: 'کنترل کیفیت داده', domain: 'data', inputs: [], outputs: [], tools: [], successMetric: 'flags', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'S01', name: 'GIS Intelligence', responsibility: 'تحلیل اطلاعات جغرافیایی', domain: 'scientific', inputs: [], outputs: [], tools: [], successMetric: 'maps', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'S04', name: 'Statistical Analysis', responsibility: 'تحلیل آماری', domain: 'scientific', inputs: [], outputs: [], tools: [], successMetric: 'stats', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'S06', name: 'Causal Inference', responsibility: 'تحلیل علّی', domain: 'scientific', inputs: [], outputs: [], tools: [], successMetric: 'hypotheses', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'S07', name: 'Equity Analysis', responsibility: 'عدالت اجتماعی و فضایی', domain: 'scientific', inputs: [], outputs: [], tools: [], successMetric: 'gaps', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'S09', name: 'Uncertainty Analysis', responsibility: 'سنجش عدم قطعیت', domain: 'scientific', inputs: [], outputs: [], tools: [], successMetric: 'uncertainty', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'I01', name: 'Bottleneck Detection', responsibility: 'شناسایی گلوگاه', domain: 'decision', inputs: [], outputs: [], tools: [], successMetric: 'bottlenecks', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'I04', name: 'Intervention Design', responsibility: 'طراحی مداخله', domain: 'decision', inputs: [], outputs: [], tools: [], successMetric: 'interventions', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'I05', name: 'Portfolio Optimization', responsibility: 'بهینه‌سازی سبد مداخله', domain: 'decision', inputs: [], outputs: [], tools: [], successMetric: 'portfolio', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
  { code: 'I09', name: 'Decision Card Generator', responsibility: 'تولید کارت تصمیم', domain: 'decision', inputs: [], outputs: [], tools: [], successMetric: 'card', validation: 'review', errorPolicy: 'flag', stopCondition: 'done', dependencies: [] },
]

export function agentByCode(code: string): AgentSpec | undefined {
  return AGENTS.find((a) => a.code === code)
}

export function agentsByDomain(domain: AgentSpec['domain']): AgentSpec[] {
  return AGENTS.filter((a) => a.domain === domain)
}

export function activateAgents(needed: string[]): AgentSpec[] {
  return needed.map((c) => agentByCode(c)).filter((a): a is AgentSpec => Boolean(a))
}
