import manifest from '../../../docs/email-capture/appsscript.json?raw'
import template from '../../../docs/email-capture/Code.gs?raw'

/** Banks whose address is known, offered as one-tap suggestions. */
export const KNOWN_SENDERS = [{ name: 'Deuna', address: 'notificaciones@deunaapp.com' }] as const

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
