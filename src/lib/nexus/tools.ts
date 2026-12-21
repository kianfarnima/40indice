import type { ToolSpec } from './types'

export const TOOLS: ToolSpec[] = [
  { id: 'web_search', name: 'Web Search', description: 'جست‌وجوی وب', capabilities: ['search'], inputSchema: '{}', outputSchema: '{}', auth: 'api_key', scope: 'read', availability: 'UNCONFIGURED', rateLimit: 'n/a', cost: 'n/a', timeoutMs: 30000, reliability: 0.9, lastCheck: '' },
  { id: 'db_query', name: 'SQL Database', description: 'دسترسی پایگاه داده', capabilities: ['read', 'write'], inputSchema: '{}', outputSchema: '{}', auth: 'env', scope: 'read', availability: 'UNCONFIGURED', rateLimit: 'n/a', cost: 'n/a', timeoutMs: 30000, reliability: 0.95, lastCheck: '' },
  { id: 'gis', name: 'GIS Engine', description: 'تحلیل مکانی', capabilities: ['spatial'], inputSchema: '{}', outputSchema: '{}', auth: 'none', scope: 'read', availability: 'AVAILABLE', rateLimit: 'n/a', cost: 'n/a', timeoutMs: 60000, reliability: 0.9, lastCheck: '' },
  { id: 'stats', name: 'Statistical Engine', description: 'محاسبات آماری', capabilities: ['stats'], inputSchema: '{}', outputSchema: '{}', auth: 'none', scope: 'read', availability: 'AVAILABLE', rateLimit: 'n/a', cost: 'n/a', timeoutMs: 30000, reliability: 0.99, lastCheck: '' },
]

export function toolById(id: string): ToolSpec | undefined {
  return TOOLS.find((t) => t.id === id)
}

export function availableTools(): ToolSpec[] {
  return TOOLS.filter((t) => t.availability === 'AVAILABLE')
}
