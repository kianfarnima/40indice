import type { LLMConfig } from './types'

export function loadLLMConfig(env: Record<string, string | undefined> = (typeof process !== 'undefined' ? process.env : {})): LLMConfig {
  return {
    provider: env.LLM_PROVIDER ?? '',
    model: env.LLM_MODEL ?? '',
    baseUrl: env.LLM_BASE_URL ?? '',
    apiKeyEnv: 'LLM_API_KEY',
    timeoutMs: Number(env.MODEL_TIMEOUT ?? '30000'),
    maxTokens: Number(env.MAX_TOKENS ?? '4096'),
    maxRunCost: Number(env.MAX_RUN_COST ?? '1'),
    maxDailyCost: Number(env.MAX_DAILY_COST ?? '10'),
  }
}

export function hasLLM(config: LLMConfig, env: Record<string, string | undefined> = (typeof process !== 'undefined' ? process.env : {})): boolean {
  return Boolean(config.provider && config.model && env[config.apiKeyEnv])
}

export async function callLLM(
  config: LLMConfig,
  env: Record<string, string | undefined>,
  messages: { role: string; content: string }[],
): Promise<{ ok: boolean; text: string; error?: string }> {
  const apiKey = env[config.apiKeyEnv]
  if (!config.provider || !config.model || !apiKey || !config.baseUrl) {
    return { ok: false, text: '', error: 'LLM not configured' }
  }
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: config.model, messages, max_tokens: config.maxTokens }),
    })
    if (!res.ok) return { ok: false, text: '', error: `HTTP ${res.status}` }
    const json = await res.json() as { choices?: { message?: { content?: string } }[] }
    return { ok: true, text: json.choices?.[0]?.message?.content ?? '' }
  } catch (e) {
    return { ok: false, text: '', error: String(e) }
  }
}
