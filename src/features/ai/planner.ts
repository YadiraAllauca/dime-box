import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { PLAN_SYSTEM, PlanOutputSchema, planPrompt, type PlanOutput, type PlanRequest } from '@/domain/budgetPlan'
import { AiNotConfiguredError } from './errors'

/** Ask Claude for next month's plan. Load with `import()` so the SDK stays out of the main bundle. */
export async function requestPlan(request: PlanRequest, opts: { apiKey: string; model: string }): Promise<PlanOutput> {
  if (!opts.apiKey) throw new AiNotConfiguredError()
  const client = new Anthropic({
    apiKey: opts.apiKey,
    // Personal, single-user app: the key is the user's own and never ships in the bundle.
    dangerouslyAllowBrowser: true,
    maxRetries: 2,
  })
  const response = await client.messages.parse({
    model: opts.model,
    max_tokens: 8192,
    output_config: { effort: 'medium', format: zodOutputFormat(PlanOutputSchema) },
    system: PLAN_SYSTEM,
    messages: [{ role: 'user', content: planPrompt(request) }],
  })
  if (response.stop_reason === 'refusal') throw new Error('The model declined to make a plan.')
  if (!response.parsed_output) throw new Error('The model returned an unreadable plan. Try again.')
  return response.parsed_output
}
