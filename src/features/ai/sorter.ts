import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { SORT_SYSTEM, SortOutputSchema, sortPrompt, type SortOutput, type SortRequest } from '@/domain/categorySort'
import { AiNotConfiguredError } from './errors'

/** Ask Claude where each catch-all group belongs. Load with `import()` so the SDK stays out of the main bundle. */
export async function requestSort(request: SortRequest, opts: { apiKey: string; model: string }): Promise<SortOutput> {
  if (!opts.apiKey) throw new AiNotConfiguredError()
  const client = new Anthropic({
    apiKey: opts.apiKey,
    // Personal, single-user app: the key is the user's own and never ships in the bundle.
    dangerouslyAllowBrowser: true,
    maxRetries: 2,
  })
  const response = await client.messages.parse({
    model: opts.model,
    max_tokens: 16384,
    output_config: { effort: 'low', format: zodOutputFormat(SortOutputSchema) },
    system: SORT_SYSTEM,
    messages: [{ role: 'user', content: sortPrompt(request) }],
  })
  if (response.stop_reason === 'refusal') throw new Error('The model declined to sort these.')
  if (!response.parsed_output) throw new Error('The model returned an unreadable answer. Try again.')
  return response.parsed_output
}
