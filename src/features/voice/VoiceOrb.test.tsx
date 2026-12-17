import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/db'
import type { Recognition } from './speech'
import { VoiceOrb } from './VoiceOrb'

const speech = vi.hoisted(() => ({ supported: true, sessions: [] as Recognition[] }))
vi.mock('./speech', async (original) => ({
  ...(await original<typeof import('./speech')>()),
  speechSupported: () => speech.supported,
  speechRecognition: (lang: string) => {
    const r = {
      lang,
      start: () => r.onstart?.(),
      stop: () => r.onend?.(),
      abort: () => r.onend?.(),
      onstart: null,
      onresult: null,
      onerror: null,
      onend: null,
    } as unknown as Recognition
    speech.sessions.push(r)
    return r
  },
}))

function open(onClose = vi.fn<() => void>()) {
  const router = createMemoryRouter([{ path: '/', element: <VoiceOrb onClose={onClose} /> }])
  render(<RouterProvider router={router} />)
  return onClose
}

const say = (r: Recognition, transcript: string) =>
  r.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal: true })] })

beforeEach(async () => {
  await db.delete()
  await db.open()
  speech.supported = true
  speech.sessions.length = 0
})

describe('VoiceOrb', () => {
  it('listens as soon as it opens and shows the outcome in place', async () => {
    open()
    const stop = await screen.findByRole('button', { name: 'Stop listening' })
    say(speech.sessions[0]!, 'spent 25 on lunch')
    expect(await screen.findByText('spent 25 on lunch')).toBeInTheDocument()

    await userEvent.click(stop)
    // No API key in this test: the capture waits in the inbox.
    expect(await screen.findByText(/Saved to your inbox/)).toBeInTheDocument()
    expect(await db.captures.count()).toBe(1)
    expect(screen.getByRole('button', { name: /Say another/ })).toBeInTheDocument()
  })

  it('closes without recording when dismissed mid-sentence', async () => {
    const onClose = open()
    await screen.findByRole('button', { name: 'Stop listening' })
    say(speech.sessions[0]!, 'spent 25 on lunch')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('restarts in the other language', async () => {
    open()
    await screen.findByRole('button', { name: 'Stop listening' })
    await userEvent.click(screen.getByRole('button', { name: 'English' }))
    await waitFor(() => expect(speech.sessions.at(-1)!.lang).toBe('en-US'))
    await userEvent.click(screen.getByRole('button', { name: 'Spanish' }))
    await waitFor(() => expect(speech.sessions.at(-1)!.lang).toBe('es-419'))
    expect(screen.getByRole('button', { name: 'Stop listening' })).toBeInTheDocument()
  })

  it('offers a text box without speech recognition', async () => {
    speech.supported = false
    open()
    await userEvent.type(await screen.findByPlaceholderText(/spent 25/), 'spent 12 on coffee')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText(/Saved to your inbox/)).toBeInTheDocument()
  })
})
