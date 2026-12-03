import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import { parseAmount } from '@/domain/money'
import type { Account, CaptureSuggestion, Category } from '@/domain/types'

/**
 * What Claude must return. Kept small and flat: only the fields needed to
 * pre-fill a transaction. Amount is a string so we parse it with our own
 * money parser instead of trusting a float.
 */
export const ClassificationSchema = z.object({
  is_transaction: z.boolean().describe('False for OTPs, promos, balance-only alerts, or anything that is not money moving.'),
  type: z.enum(['income', 'expense', 'transfer']),
  amount: z.string().describe('Amount exactly as written, e.g. "1,234.56". Empty if unknown.'),
  currency: z.string().describe('ISO 4217 code if identifiable, else empty.'),
  payee: z.string().describe('Merchant, sender or recipient. Empty if unknown.'),
  category_id: z.string().describe('One of the provided category ids, or empty.'),
  account_id: z.string().describe('One of the provided account ids if the message clearly names it (e.g. card ending digits), else empty.'),
  date: z.string().describe('ISO 8601 date-time if present in the text, else empty.'),
  confidence: z.number().describe('0 to 1.'),
})

export type Classification = z.infer<typeof ClassificationSchema>

export interface ClassifyContext {
  apiKey: string
  model: string
  categories: readonly Category[]
  accounts: readonly Account[]
  baseCurrency: string
}

const SYSTEM = `You read short texts captured on the user's phone (bank or wallet notifications, SMS, e-mails) and extract a single personal-finance transaction.
Rules:
- Money leaving the user's account is an "expense"; money received is "income"; moving between the user's own accounts is a "transfer".
- Pick category_id only from the provided list; choose the closest match by meaning, in any language.
- Use account_id only when the text identifies the account (bank name, card last digits).
- Do not guess amounts. If no amount is present, set is_transaction to false.`

export class AiNotConfiguredError extends Error {
  constructor() {
    super('Add your Anthropic API key in Settings → AI to enable automatic classification.')
  }
}

export async function classifyText(text: string, ctx: ClassifyContext): Promise<CaptureSuggestion> {
  if (!ctx.apiKey) throw new AiNotConfiguredError()

  const client = new Anthropic({
    apiKey: ctx.apiKey,
    // Personal, single-user app: the key is the user's own and never ships in the bundle.
    dangerouslyAllowBrowser: true,
    maxRetries: 2,
  })

  // Only ids + names leave the device, plus the captured text itself.
  const categoryList = ctx.categories
    .filter((c) => !c.archived)
    .map((c) => `${c.id} | ${c.kind} | ${c.name}`)
    .join('\n')
  const accountList = ctx.accounts
    .filter((a) => !a.archived)
    .map((a) => `${a.id} | ${a.name}${a.mask ? ` (…${a.mask})` : ''}`)
    .join('\n')

  const response = await client.messages.parse({
    model: ctx.model,
    max_tokens: 1024,
    output_config: { effort: 'low', format: zodOutputFormat(ClassificationSchema) },
    system: [
      { type: 'text', text: SYSTEM },
      {
        type: 'text',
        text: `Default currency: ${ctx.baseCurrency}\n\nCategories (id | kind | name):\n${categoryList}\n\nAccounts (id | name):\n${accountList}`,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: `Captured text:\n"""\n${text}\n"""` }],
  })

  if (response.stop_reason === 'refusal') throw new Error('The model declined to classify this text.')
  const out = response.parsed_output
  if (!out) throw new Error('The model returned an unreadable answer.')
  return toSuggestion(out, ctx)
}

/** Validate model output against what actually exists on the device. */
export function toSuggestion(out: Classification, ctx: Pick<ClassifyContext, 'categories' | 'accounts'>): CaptureSuggestion {
  const amount = parseAmount(out.amount)
  const category = ctx.categories.find((c) => c.id === out.category_id)
  const account = ctx.accounts.find((a) => a.id === out.account_id)
  const parsedDate = out.date ? Date.parse(out.date) : Number.NaN
  return {
    isTransaction: out.is_transaction && amount !== null && amount !== 0,
    type: out.type,
    amount: Math.abs(amount ?? 0),
    ...(out.currency ? { currency: out.currency.toUpperCase() } : {}),
    ...(out.payee ? { payee: out.payee } : {}),
    // Drop a category whose kind contradicts the transaction type.
    ...(category && category.kind === out.type ? { categoryId: category.id } : {}),
    ...(account ? { accountId: account.id } : {}),
    ...(Number.isFinite(parsedDate) ? { date: parsedDate } : {}),
    confidence: Math.min(1, Math.max(0, out.confidence)),
  }
}
