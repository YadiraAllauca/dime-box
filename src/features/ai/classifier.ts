import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { format } from 'date-fns'
import { z } from 'zod'
import { parseAmount } from '@/domain/money'
import type { Account, CaptureImage, CaptureSuggestion, Category } from '@/domain/types'
import { AiNotConfiguredError } from './errors'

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
  account_id: z.string().describe('One of the provided account ids if the text names it (bank, card digits, "cash", "visa"), else empty. For transfers: the source account.'),
  to_account_id: z.string().describe('Transfers only: the destination account id, else empty.'),
  date: z.string().describe('ISO 8601 date (YYYY-MM-DD) or date-time if the text gives or implies one ("yesterday"), else empty.'),
  confidence: z.number().describe('0 to 1.'),
})

export type Classification = z.infer<typeof ClassificationSchema>

/** A capture can hold several movements: a bank app's list, or "25 on lunch and 10 on a taxi". */
export const ExtractionSchema = z.object({
  transactions: z
    .array(
      ClassificationSchema.extend({
        line: z.string().describe('The part of the input this movement comes from, as one short line (under 100 characters): no greetings, disclaimers or footers.'),
      }),
    )
    .describe('Every money movement in the input, in order. Empty if there are none (OTPs, promos, balance-only alerts).'),
})

export type Extraction = z.infer<typeof ExtractionSchema>
export const MAX_PER_CAPTURE = 25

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
- Use account_id only when the text or its sender identifies the account (bank name, card last digits).
- A bank message often shows two accounts. The user's own is the origin when they paid or sent money ("Pagaste", "You sent") and the destination when they received it ("Recibiste", "You received"). Match its last digits first; masks may show only two or three.
- When no digits match, the bank or wallet that sent the message identifies the account if exactly one account is named after it, ignoring spaces, case and punctuation ("alerts@mybankapp.com" and "My Bank").
- One input may contain several movements, possibly on different accounts ("25 on lunch with the visa, 10 on a taxi in cash and I got paid 500"): return each one as its own item.
- Screenshots of a bank or wallet app often show a list of movements: return one item per row, every row that is visible, even if there are many. Never return only the first or the most recent, and never merge rows into a total. Skip balances, totals and pending holds that are not movements.
- A photo of a purchase receipt, ticket or invoice is ONE movement: use the total paid (after discounts and tax), the merchant and the receipt date. Never return one item per product line.
- Do not guess amounts. A movement without an amount is not a transaction.
- Resolve relative dates ("yesterday", "on Monday") and dates without a year against today's date.`

export { AiNotConfiguredError }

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

/** `sender`: the app or e-mail address the text came from, when known. */
export type ExtractionInput = { text: string; sender?: string } | { image: CaptureImage }

export function textPrompt({ text, sender }: { text: string; sender?: string }, today: string): string {
  return `${today}\n${sender ? `Sent by: ${sender}\n` : ''}Captured text:\n"""\n${text}\n"""`
}

/** Extract every transaction in captured text or a screenshot. */
export async function extractTransactions(
  input: ExtractionInput,
  ctx: ClassifyContext,
): Promise<Array<{ line: string; suggestion: CaptureSuggestion }>> {
  const { client, system, today } = setup(ctx)
  const content: Anthropic.ContentBlockParam[] =
    'image' in input
      ? [
          { type: 'image', source: { type: 'base64', media_type: input.image.mediaType, data: input.image.data } },
          {
            type: 'text',
            text: `${today}\nThis is a screenshot or photo the user captured. If it is a list of movements, return one item per row, top to bottom, using each row's own date. If it is a receipt or invoice, return one item with its total.`,
          },
        ]
      : [{ type: 'text', text: textPrompt(input, today) }]

  const response = await client.messages.parse({
    model: ctx.model,
    max_tokens: 8192,
    // Lists in screenshots need a careful row-by-row read; short texts don't.
    output_config: { effort: 'image' in input ? 'medium' : 'low', format: zodOutputFormat(ExtractionSchema) },
    system,
    messages: [{ role: 'user', content }],
  })

  if (response.stop_reason === 'refusal') throw new Error('The model declined to read this capture.')
  const out = response.parsed_output
  if (!out) throw new Error('The model returned an unreadable answer.')
  return out.transactions.slice(0, MAX_PER_CAPTURE).map(({ line, ...t }) => ({
    line: line.trim() || t.payee || 'Transaction',
    suggestion: toSuggestion(t, ctx),
  }))
}

/** Validate model output against what actually exists on the device. */
export function toSuggestion(out: Classification, ctx: Pick<ClassifyContext, 'categories' | 'accounts'>): CaptureSuggestion {
  const amount = parseAmount(out.amount)
  const category = ctx.categories.find((c) => c.id === out.category_id)
  const account = ctx.accounts.find((a) => a.id === out.account_id)
  const toAccount = out.type === 'transfer' ? ctx.accounts.find((a) => a.id === out.to_account_id && a.id !== account?.id) : undefined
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
    ...(toAccount ? { toAccountId: toAccount.id } : {}),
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
