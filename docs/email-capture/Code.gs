/**
 * Dime Box e-mail capture. Runs in your own Google account and gives Dime Box
 * the text of your banks' e-mails, and nothing else. Setup: README.md.
 */

/** Exact addresses your banks write from. Nothing outside this list is ever returned. */
const SENDERS = ['notificaciones@deunaapp.com']

const PAGE_SIZE = 25
const MAX_TEXT = 4000

/** Run once from the editor, then copy the key from the log into Dime Box. Running it again revokes the old key. */
function createKey() {
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '')
  PropertiesService.getScriptProperties().setProperty('KEY', key)
  console.log('Key for Dime Box: ' + key)
}

/** Run from the editor to check the sender list: logs how many e-mails of the last 30 days match. */
function checkSetup() {
  const page = readPage(Date.now() - 30 * 86400000)
  console.log('Bank e-mails found: ' + page.messages.length + (page.nextPageToken ? ' or more' : ''))
}

/** Dime Box calls this. The key is checked before Gmail is touched. */
function doPost(e) {
  try {
    const request = JSON.parse(e.postData.contents)
    const key = PropertiesService.getScriptProperties().getProperty('KEY')
    if (!key || request.key !== key) return answer({ ok: false, error: 'bad_key' })
    if (typeof request.since !== 'number' || !(request.since > 0)) return answer({ ok: false, error: 'bad_request' })
    const page = readPage(request.since, typeof request.pageToken === 'string' ? request.pageToken : undefined)
    return answer({ ok: true, messages: page.messages, nextPageToken: page.nextPageToken })
  } catch (err) {
    console.error(err)
    return answer({ ok: false, error: 'failed' })
  }
}

function answer(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON)
}

function readPage(since, pageToken) {
  const options = {
    q: 'from:(' + SENDERS.join(' OR ') + ') after:' + Math.floor(since / 1000),
    maxResults: PAGE_SIZE,
  }
  if (pageToken) options.pageToken = pageToken
  const list = Gmail.Users.Messages.list('me', options)
  const messages = (list.messages || [])
    .map((m) => Gmail.Users.Messages.get('me', m.id, { format: 'full' }))
    .map((m) => ({ id: m.id, from: senderOf(m.payload), receivedAt: Number(m.internalDate), payload: m.payload }))
    // Gmail's search also matches similar addresses and display names.
    .filter((m) => SENDERS.some((s) => s.toLowerCase() === m.from))
    .map((m) => ({ id: m.id, from: m.from, receivedAt: m.receivedAt, text: textOf(m.payload) }))
  return { messages: messages, nextPageToken: list.nextPageToken || undefined }
}

function header(part, name) {
  const found = (part.headers || []).find((h) => h.name.toLowerCase() === name)
  return found ? found.value : ''
}

/** The address in `"Any name" <address>`, lower case. */
function senderOf(payload) {
  const from = header(payload, 'from')
  const match = /<([^<>]+)>\s*$/.exec(from)
  return (match ? match[1] : from).trim().toLowerCase()
}

function textOf(payload) {
  const plain = tidy(bodyOf(payload, 'text/plain'))
  // Some banks send an empty or "open in your browser" plain part: without a digit there is no amount.
  const text = /\d/.test(plain) ? plain : tidy(htmlToText(bodyOf(payload, 'text/html')))
  return text.slice(0, MAX_TEXT)
}

function bodyOf(part, mimeType) {
  if (part.mimeType === mimeType && !part.filename && part.body && part.body.data) {
    const data = part.body.data
    const bytes = typeof data === 'string' ? Utilities.base64DecodeWebSafe(data) : data
    const charset = /charset="?([^";\s]+)/i.exec(header(part, 'content-type'))
    return Utilities.newBlob(bytes).getDataAsString(charset ? charset[1] : 'UTF-8')
  }
  for (const child of part.parts || []) {
    const text = bodyOf(child, mimeType)
    if (text) return text
  }
  return ''
}

function htmlToText(html) {
  const named = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ' }
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|style|script|title)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|h[1-6]|li|table)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (all, n) => named[n] || all)
}

function tidy(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[\s​-‍﻿]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}
