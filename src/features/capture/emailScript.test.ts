// The script runs in Google's servers; here it runs against stand-ins for Google's services.
import { buildScript, parseSender, SCRIPT_MANIFEST } from './emailScript'

const KEY = 'secret-key'
const BANK = 'alerts@bank.test'

interface Part {
  mimeType: string
  headers?: { name: string; value: string }[]
  body?: { data?: Uint8Array }
  parts?: Part[]
}
const part = (mimeType: string, text: string): Part => ({ mimeType, headers: [{ name: 'Content-Type', value: `${mimeType}; charset="UTF-8"` }], body: { data: new TextEncoder().encode(text) } })
const mail = (from: string, ...parts: Part[]): Part => ({ mimeType: 'multipart/alternative', headers: [{ name: 'From', value: from }], parts })

function load(mails: Record<string, Part>) {
  const list = vi.fn<(user: string, options: { q: string }) => object>(() => ({ messages: Object.keys(mails).map((id) => ({ id })) }))
  const google = {
    Gmail: { Users: { Messages: { list, get: (_: string, id: string) => ({ id, internalDate: '1780000000000', payload: mails[id] }) } } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => KEY }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text: string) => ({ setMimeType: () => text }) },
    Utilities: { newBlob: (bytes: Uint8Array) => ({ getDataAsString: (charset: string) => new TextDecoder(charset).decode(bytes) }) },
  }
  const code = buildScript([BANK])
  // oxlint-disable-next-line no-new-func, typescript/no-implied-eval
  const doPost = new Function(...Object.keys(google), `${code}\nreturn doPost`)(...Object.values(google)) as (e: object) => string
  const post = (body: object) => JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } })) as { ok: boolean; error?: string; messages?: { id: string; from: string; text: string }[] }
  return { post, list }
}

describe('Apps Script', () => {
  it.each([{}, { key: '' }, { key: 'wrong', since: 1 }])('reads nothing without the right key: %j', (body) => {
    const { post, list } = load({})
    expect(post(body)).toEqual({ ok: false, error: 'bad_key' })
    expect(list).not.toHaveBeenCalled()
  })

  it('returns only exact senders, whatever the request or display name says', () => {
    const { post, list } = load({
      bank: mail(`"Bank" <${BANK}>`, part('text/plain', 'Pagaste $5,00')),
      fake: mail(`"${BANK}" <someone@else.test>`, part('text/plain', 'Pagaste $9,00')),
      similar: mail(`x${BANK}`, part('text/plain', 'Pagaste $8,00')),
    })
    const answer = post({ key: KEY, since: 1_000, q: 'in:anywhere', senders: ['someone@else.test'] })
    expect(answer.messages?.map((m) => m.id)).toEqual(['bank'])
    expect(list.mock.calls[0]![1].q).toBe(`from:(${BANK}) after:1`)
  })

  it('turns an HTML receipt into readable text', () => {
    const html = '<html><head><style>td{width:99px}</style></head><body><h1>Pagaste $5,00 a<br>Tienda&nbsp;Inventada</h1><table><tr><td>Cuenta de origen</td><td>******1234</td></tr><tr><td>N&uacute;mero</td><td>000111</td></tr></table></body></html>'
    const { post } = load({ m: mail(BANK, part('text/plain', 'Open in your browser'), part('text/html', html)) })
    expect(post({ key: KEY, since: 1 }).messages?.[0]?.text).toBe('Pagaste $5,00 a\nTienda Inventada\nCuenta de origen ******1234\nNúmero 000111')
  })
})

describe('buildScript', () => {
  it('writes every sender of the mailbox', () => {
    expect(buildScript(['a@bank.test', 'B@other.test'])).toContain('const SENDERS = ["a@bank.test","b@other.test"]')
  })

  it.each([{ senders: [] }, { senders: ['bank.test'] }, { senders: ['a@b.test"]; evil(); //'] }, { senders: ['a@b.test OR in:anywhere'] }])('refuses $senders', ({ senders }) => {
    expect(() => buildScript(senders)).toThrow('valid sender')
  })

  it('asks only to read Gmail', () => {
    expect((JSON.parse(SCRIPT_MANIFEST) as { oauthScopes: string[] }).oauthScopes).toEqual(['https://www.googleapis.com/auth/gmail.readonly'])
  })

  it('tidies a typed address', () => {
    expect(parseSender(' Pagos@Bank.com ')).toBe('pagos@bank.com')
    expect(parseSender('Bank <pagos@bank.com>')).toBeNull()
  })
})
