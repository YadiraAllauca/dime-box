import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addMonths, format, startOfMonth } from 'date-fns'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { saveAccount } from '@/db/repo'
import { monthKey } from '@/domain/monthNav'
import { HomePage } from './HomePage'

const now = new Date()
const last = addMonths(startOfMonth(now), -1)
const label = (d: Date) => format(d, 'MMMM yyyy')

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  const bank = await saveAccount({ currency: 'USD', initialBalance: 0, archived: false, kind: 'bank', name: 'Bank' })
  const tx = { type: 'expense', accountId: bank, source: 'manual', createdAt: 0, updatedAt: 0 } as const
  await db.transactions.bulkAdd([
    { ...tx, id: 'new', amount: 1_000, date: now.getTime(), payee: 'Bakery' },
    { ...tx, id: 'old', amount: 2_500, date: last.getTime() + 3_600_000, payee: 'Garage' },
  ])
})

function open(path = '/') {
  const router = createMemoryRouter([{ path: '/', element: <HomePage /> }], { initialEntries: [path] })
  const { container } = render(<RouterProvider router={router} />)
  return { router, page: container.firstElementChild as HTMLElement }
}

function swipe(el: Element, dx: number, dy = 0) {
  fireEvent.touchStart(el, { touches: [{ clientX: 200, clientY: 300 }] })
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
}

describe('month on Home', () => {
  it('shows this month and its transactions', async () => {
    open()
    expect(await screen.findByText('Bakery')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `${label(now)}, change month` })).toBeInTheDocument()
    expect(screen.queryByText('Garage')).not.toBeInTheDocument()
  })

  it('goes to the previous month on a swipe to the right and back on one to the left', async () => {
    const { router } = open()
    const row = await screen.findByText('Bakery')
    swipe(row, 120)
    expect(await screen.findByText('Garage')).toBeInTheDocument()
    expect(screen.queryByText('Bakery')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `${label(last)}, change month` })).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?month=${monthKey(last)}`)

    swipe(screen.getByText('Garage'), -120)
    expect(await screen.findByText('Bakery')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
  })

  it('stays put on a scroll and at both ends of the history', async () => {
    const { router } = open()
    const row = await screen.findByText('Bakery')
    swipe(row, 80, 240)
    swipe(row, -120)
    expect(router.state.location.search).toBe('')
    swipe(row, 120)
    swipe(await screen.findByText('Garage'), 120)
    expect(router.state.location.search).toBe(`?month=${monthKey(last)}`)
  })

  it('picks a month from the sheet', async () => {
    open()
    await screen.findByText('Bakery')
    await userEvent.click(screen.getByRole('button', { name: `${label(now)}, change month` }))
    const sheet = screen.getByRole('dialog', { name: 'Choose a month' })
    await userEvent.click(within(sheet).getByRole('button', { name: label(last) }))
    expect(await screen.findByText('Garage')).toBeInTheDocument()
  })

  it('opens on the month in the address and searches every month', async () => {
    open(`/?month=${monthKey(last)}`)
    expect(await screen.findByText('Garage')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Search and filter' }))
    expect(await screen.findByText('Bakery')).toBeInTheDocument()
    expect(screen.getByText('Garage')).toBeInTheDocument()
  })
})
