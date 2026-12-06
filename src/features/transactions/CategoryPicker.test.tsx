import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/db'
import { saveCategory } from '@/db/repo'
import { CategoryPicker } from './CategoryPicker'

const add = (name: string) => saveCategory({ name, kind: 'expense', icon: 'circle-ellipsis', archived: false })

function show(props: Partial<Parameters<typeof CategoryPicker>[0]> = {}) {
  const onChange = vi.fn<(id: string | undefined) => void>()
  render(
    <MemoryRouter>
      <CategoryPicker kind="expense" value={undefined} onChange={onChange} {...props} />
    </MemoryRouter>,
  )
  return onChange
}

async function openSheet() {
  await userEvent.click(screen.getByRole('button', { name: 'All' }))
  return screen.getByRole('dialog', { name: 'All categories' })
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  // Start without the default categories, so the tests own the whole list.
  await db.categories.clear()
})

describe('CategoryPicker', () => {
  it('has no control to remove a category', async () => {
    await add('Travel')
    show()
    expect(await screen.findByRole('button', { name: 'Travel' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()
  })

  it('picks a category found by search in the sheet', async () => {
    const cafe = await add('Café')
    await add('Travel')
    const onChange = show()
    await screen.findByRole('button', { name: 'Travel' })
    const sheet = await openSheet()
    await userEvent.type(within(sheet).getByRole('searchbox'), 'cafe')
    expect(within(sheet).queryByRole('button', { name: 'Travel' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /Create/ })).not.toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Café' }))
    expect(onChange).toHaveBeenCalledWith(cafe)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('creates the typed name and selects it', async () => {
    await add('Travel')
    const onChange = show()
    await screen.findByRole('button', { name: 'Travel' })
    const sheet = await openSheet()
    await userEvent.type(within(sheet).getByRole('searchbox'), 'Parking')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Create «Parking»' }))
    const created = (await db.categories.toArray()).find((c) => c.name === 'Parking')
    expect(created).toMatchObject({ kind: 'expense', archived: false })
    expect(onChange).toHaveBeenCalledWith(created!.id)
  })

  it('keeps the selection when the sheet is closed', async () => {
    const travel = await add('Travel')
    const onChange = show({ value: travel })
    await screen.findByRole('button', { name: 'Travel' })
    const sheet = await openSheet()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('neither lists nor offers to create an excluded category', async () => {
    const groceries = await add('Groceries')
    await add('Travel')
    show({ excludeIds: new Set([groceries]) })
    await screen.findByRole('button', { name: 'Travel' })
    const sheet = await openSheet()
    await userEvent.type(within(sheet).getByRole('searchbox'), 'groceries')
    expect(within(sheet).queryByRole('button', { name: 'Groceries' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /Create/ })).not.toBeInTheDocument()
  })
})
