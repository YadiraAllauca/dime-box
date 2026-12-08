import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { db } from '@/db/db'
import { EmailCapturePage } from './EmailCapturePage'
import { buildScript, SCRIPT_MANIFEST } from './emailScript'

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

it('on a phone, sends both files and can still copy them there', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new DOMException('', 'AbortError')).mockRejectedValueOnce(new Error('no'))
  Object.assign(navigator, { canShare: () => true, share })
  try {
    await db.emailBoxes.add({ id: 'b', name: 'Bank', senders: ['a@bank.test'], createdAt: 1 })
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)
    const send = await screen.findByRole('button', { name: 'Send the two files' })
    await user.click(send)
    const { files, ...rest } = share.mock.calls[0]![0]
    expect(rest).toEqual({})
    expect(files?.map((f) => f.name)).toEqual(['Code.gs.txt', 'appsscript.json.txt'])
    expect(files?.map((f) => f.size)).toEqual([new Blob([buildScript(['a@bank.test'])]).size, new Blob([SCRIPT_MANIFEST]).size])

    await user.click(send)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(send)
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be sent')
    await user.click(screen.getByRole('button', { name: 'Copy them on this phone instead' }))
    expect(screen.getByRole('button', { name: 'Copy Code.gs' })).toBeVisible()
  } finally {
    Reflect.deleteProperty(navigator, 'canShare')
    Reflect.deleteProperty(navigator, 'share')
  }
})

it('offers no way to add more than three accounts or three senders', async () => {
  for (const id of ['1', '2', '3']) await db.emailBoxes.add({ id, name: `Bank ${id}`, senders: id === '1' ? ['a@x.test', 'b@x.test', 'c@x.test'] : [], createdAt: Number(id) })
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)
  expect(await screen.findByText(/maximum of 3 Gmail accounts/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add a Gmail account' })).not.toBeInTheDocument()
  const first = within(screen.getByRole('article', { name: 'Bank 1' }))
  await userEvent.click(first.getByRole('button', { name: /Who writes to this Gmail/ }))
  expect(first.getByText(/maximum of 3 addresses/)).toBeVisible()
  expect(first.getByLabelText("Bank's address")).not.toBeVisible()
  expect(first.queryByRole('button', { name: 'Deuna' })).not.toBeInTheDocument()
})

it('walks through the setup one drawing at a time, and keeps the place when closed', async () => {
  const user = userEvent.setup()
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <EmailCapturePage /> }])} />)
  await user.click(screen.getByRole('button', { name: 'How it works' }))
  const guide = within(screen.getByRole('dialog'))
  const title = () => guide.getByRole('heading').textContent
  const seen = [title()]
  for (let i = 0; i < 7; i++) {
    await user.click(guide.getByRole('button', { name: 'Next' }))
    seen.push(title())
  }
  expect(guide.getByText(/If it asks to send or delete, stop/)).toBeVisible()
  await user.click(guide.getByRole('button', { name: 'Close' }))
  await user.click(screen.getByRole('button', { name: 'How it works' }))
  expect(title()).toBe('Allow only "view"')
  while (guide.queryByRole('button', { name: 'Next' })) {
    await user.click(guide.getByRole('button', { name: 'Next' }))
    seen.push(title())
  }
  expect(seen).toEqual(["Find your bank's address", 'Create a project', 'Paste Code.gs', 'Show the second file', 'Paste appsscript.json', 'Save, then run checkSetup', 'Get past the warning', 'Allow only "view"', 'Run createKey, once', 'Deploy as a web app', 'Connect it here'])
  await user.click(guide.getByRole('button', { name: 'Got it' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
