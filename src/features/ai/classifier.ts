import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { format } from 'date-fns'
import { z } from 'zod'
import { parseAmount } from '@/domain/money'
import type { Account, CaptureImage, CaptureSuggestion, Category } from '@/domain/types'

/**
 * What Claude must return. Kept small and flat: only the fields needed to
 * pre-fill a transaction. Amount is a string so we parse it with our own
 * money parser instead of trusting a float.
 */
export const ClassificationSchema = z.object({
  is_transaction: z.boolean().describe('False for OTPs, promos, balance-only alerts, or anything that is not money moving.'),
  type: z.enum(['income', 'expense', 'transfer']),
  amount: z.string().describe('Amount in digits as written, e.g. "1,234.56" or "25". Convert spoken numbers to digits. Empty if unknown.'),
  currency: z.string().describe('ISO 4217 code if identifiable, else empty.'),
  payee: z.string().describe('Merchant, sender or recipient. Empty if unknown.'),
  category_id: z.string().describe('One of the provided category ids, or empty.'),
  account_id: z.string().describe('One of the provided account ids if the message clearly names it (e.g. card ending digits), else empty.'),
  date: z.string().describe('ISO 8601 date (YYYY-MM-DD) or date-time if the text gives or implies one ("yesterday"), else empty.'),
  confidence: z.number().describe('0 to 1.'),
})

export type Classification = z.infer<typeof ClassificationSchema>

/** Screenshots can show many movements (e.g. a bank app's list). */
export const ExtractionSchema = z.object({
  transactions: z
    .array(
      ClassificationSchema.extend({
        line: z.string().describe('The text of this movement as seen in the image, one line.'),
      }),
    )
    .describe('Every money movement visible in the image, top to bottom. Empty if there are none.'),
})

export type Extraction = z.infer<typeof ExtractionSchema>
export const MAX_PER_IMAGE = 25

export interface ClassifyContext {
  apiKey: string
  model: string
  categories: readonly Category[]
  accounts: readonly Account[]
  baseCurrency: string
  now?: number
}

const SYSTEM = `You read what the user captured on their phone (bank or wallet notifications, SMS, e-mails, sentences they dictated such as "spent 25 on lunch with the visa", or screenshots) and extract personal-finance transactions.
Rules:
- Money leaving the user's account is an "expense"; money received is "income"; moving between the user's own accounts is a "transfer".
- Pick category_id only from the provided list; choose the closest match by meaning, in any language.
- Use account_id only when the text identifies the account (bank name, card last digits).
- Do not guess amounts. If no amount is present, set is_transaction to false.
- Resolve relative dates ("yesterday", "on Monday") and dates without a year against today's date.`

export class AiNotConfiguredError extends Error {
  constructor() {
    super('Add your Anthropic API key in Settings → AI to enable automatic classification.')
  }
}

function setup(ctx: ClassifyContext) {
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

  const system = [
    { type: 'text' as const, text: SYSTEM },
    {
      type: 'text' as const,
      text: `Default currency: ${ctx.baseCurrency}\n\nCategories (id | kind | name):\n${categoryList}\n\nAccounts (id | name):\n${accountList}`,
      cache_control: { type: 'ephemeral' as const },
    },
  ]
  // Outside the cached prefix: it changes daily.
  const today = `Today is ${format(ctx.now ?? Date.now(), 'yyyy-MM-dd (EEEE)')}.`
  return { client, system, today }
}

export async function classifyText(text: string, ctx: ClassifyContext): Promise<CaptureSuggestion> {
  const { client, system, today } = setup(ctx)
  const response = await client.messages.parse({
    model: ctx.model,
    max_tokens: 1024,
    output_config: { effort: 'low', format: zodOutputFormat(ClassificationSchema) },
    system,
    messages: [{ role: 'user', content: `${today}\nCaptured text:\n"""\n${text}\n"""` }],
  })

  if (response.stop_reason === 'refusal') throw new Error('The model declined to classify this text.')
  const out = response.parsed_output
  if (!out) throw new Error('The model returned an unreadable answer.')
  return toSuggestion(out, ctx)
}

/** Extract every transaction visible in a screenshot. */
export async function extractFromImage(
  image: CaptureImage,
  ctx: ClassifyContext,
): Promise<Array<{ line: string; suggestion: CaptureSuggestion }>> {
  const { client, system, today } = setup(ctx)
  const response = await client.messages.parse({
    model: ctx.model,
    max_tokens: 8192,
    output_config: { effort: 'low', format: zodOutputFormat(ExtractionSchema) },
    system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
          { type: 'text', text: `${today}\nThis is a screenshot the user captured. Extract every transaction in it.` },
        ],
      },
    ],
  })

  if (response.stop_reason === 'refusal') throw new Error('The model declined to read this image.')
  const out = response.parsed_output
  if (!out) throw new Error('The model returned an unreadable answer.')
  return out.transactions.slice(0, MAX_PER_IMAGE).map(({ line, ...t }) => ({
    line: line.trim() || t.payee || 'Transaction from screenshot',
    suggestion: toSuggestion(t, ctx),
  }))
}

/** Validate model output against what actually exists on the device. */
export function toSuggestion(out: Classification, ctx: Pick<ClassifyContext, 'categories' | 'accounts'>): CaptureSuggestion {
  const amount = parseAmount(out.amount)
  const category = ctx.categories.find((c) => c.id === out.category_id)
  const account = ctx.accounts.find((a) => a.id === out.account_id)
  const parsedDate = parseModelDate(out.date)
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

/** Date-only values are local calendar days (noon avoids DST edges); date-times are taken as given. */
export function parseModelDate(value: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime()
  return value ? Date.parse(value) : Number.NaN
}
