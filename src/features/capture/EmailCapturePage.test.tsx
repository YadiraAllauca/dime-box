import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/db/db'
import { EmailCapturePage } from './EmailCapturePage'

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(() => vi.unstubAllGlobals())

it('sets up two Gmail accounts, each with its own senders, script and connection', async () => {
  const user = userEvent.setup()
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response('{"ok":true,"messages":[]}'))
  vi.stubGlobal('fetch', fetchMock)
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)

  await user.click(await screen.findByRole('button', { name: 'Add a Gmail account' }))
  const first = within(await screen.findByRole('article', { name: 'E-mail 1' }))
  await user.click(screen.getByRole('button', { name: 'Add a Gmail account' }))
  const second = within(await screen.findByRole('article', { name: 'E-mail 2' }))

  await user.click(first.getByRole('button', { name: 'Deuna' }))
  // Named after the bank that was picked.
  expect(await screen.findByRole('article', { name: 'Deuna' })).toBeInTheDocument()

  expect(second.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await user.type(second.getByLabelText("Bank's address"), 'Alerts@Bank.test{Enter}')
  await waitFor(() => expect(second.getByRole('button', { name: 'Continue' })).toBeEnabled())
  await user.click(second.getByRole('button', { name: 'Continue' }))
  await user.click(second.getByRole('button', { name: 'Copy Code.gs' }))
  expect(await second.findByText('Copied')).toBeInTheDocument()
  expect(await navigator.clipboard.readText()).toContain('const SENDERS = ["alerts@bank.test"]')

  await user.click(second.getByRole('button', { name: 'I have the URL and key' }))
  await user.type(second.getByLabelText('Script URL'), 'https://script.google.com/macros/s/two/exec')
  await user.type(second.getByLabelText('Script key'), 'k'.repeat(64))
  await user.click(second.getByRole('button', { name: 'Connect' }))
  // Folds once it works.
  expect(await second.findByRole('button', { name: 'Edit' })).toHaveAttribute('aria-expanded', 'false')
  expect(first.getByText('Not connected yet')).toBeInTheDocument()
  const boxes = await db.emailBoxes.orderBy('id').toArray()
  expect(boxes.find((b) => b.name === 'Deuna')).toMatchObject({ senders: ['notificaciones@deunaapp.com'] })
  expect(boxes.find((b) => b.name === 'E-mail 2')).toMatchObject({ senders: ['alerts@bank.test'], url: 'https://script.google.com/macros/s/two/exec' })
})

it('shows the script to copy by hand when the clipboard is refused', async () => {
  const user = userEvent.setup()
  await db.emailBoxes.add({ id: 'b', name: 'Bank', senders: ['a@bank.test'], createdAt: 1 })
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'))
  await user.click(await screen.findByRole('button', { name: 'Copy Code.gs' }))
  expect((await screen.findByLabelText<HTMLTextAreaElement>('Text of Code.gs')).value).toContain('a@bank.test')
})

it('explains the steps from the info button', async () => {
  const user = userEvent.setup()
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)
  await user.click(screen.getByRole('button', { name: 'How it works' }))
  const help = within(screen.getByRole('dialog'))
  for (const step of ['Paste Code.gs', 'Paste appsscript.json', 'Run checkSetup', 'Run createKey, once', 'Deploy it as a web app']) expect(help.getByText(step)).toBeVisible()
})
