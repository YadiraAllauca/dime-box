import manifest from '../../../docs/email-capture/appsscript.json?raw'
import template from '../../../docs/email-capture/Code.gs?raw'

/** Banks whose address is known, offered as one-tap suggestions. */
export const KNOWN_SENDERS = [{ name: 'Deuna', address: 'notificaciones@deunaapp.com' }] as const

/** Gmail accounts that can be added, and bank addresses in each. */
export const MAX_EMAIL_BOXES = 3
export const MAX_SENDERS = 3

/** Asks for read-only access to Gmail and nothing else. */
export const SCRIPT_MANIFEST = manifest

/** A plain e-mail address in lower case, or null. Strict, because it ends up in code and in a Gmail search. */
export function parseSender(input: string): string | null {
  const address = input.trim().toLowerCase()
  return address.length <= 200 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(address) ? address : null
}

/** The Apps Script code for one mailbox, limited to these senders. */
export function buildScript(senders: readonly string[]): string {
  const valid = senders.map(parseSender)
  if (valid.length === 0 || valid.includes(null)) throw new Error('Add at least one valid sender address.')
  const line = /^const SENDERS = .*$/m
  if (!line.test(template)) throw new Error('The script template has no sender list.')
  return template.replace(line, () => `const SENDERS = ${JSON.stringify(valid)}`)
}

/** Both files, to send to a computer. As .txt: browsers refuse to share .gs and .json, and any computer opens it. */
export function scriptFiles(senders: readonly string[]): File[] {
  return [
    new File([buildScript(senders)], 'Code.gs.txt', { type: 'text/plain' }),
    new File([SCRIPT_MANIFEST], 'appsscript.json.txt', { type: 'text/plain' }),
  ]
}
