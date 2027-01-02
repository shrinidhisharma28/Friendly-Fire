// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, it, expect, vi } from 'vitest'
import { AvatarPicker } from './setup'
import { Card, avatars } from './common'
import Tic from './games/ttt'
import { Tic as Engine } from '../../backend/src/games/lines'
import { defaults, ids, games, type RoomView } from '@ff/shared'
import { act } from './state'
vi.mock('./state', () => ({ act: vi.fn() }))
afterEach(cleanup)
it('exposes all fifteen game cards as accessible links', () => {
  render(
    <MemoryRouter>
      {ids.map((id) => (
        <Card key={id} id={id} />
      ))}
    </MemoryRouter>,
  )
  expect(screen.getAllByRole('link')).toHaveLength(15)
  for (const id of ids)
    expect(screen.getByText(games[id].name).closest('a')?.getAttribute('href')).toBe('/game/' + id)
})
it('sends intents without changing a square locally', () => {
  const g = new Engine(2, defaults('ttt')),
    r = { players: [{ name: 'A' }, { name: 'B' }] } as RoomView
  const { rerender } = render(<Tic b={g.board()} v={g.view(0)} r={r} i={0} />)
  const cell = screen.getByLabelText('Square 1') as HTMLButtonElement
  fireEvent.click(cell)
  expect(act).toHaveBeenCalledWith({ at: 0 })
  expect(cell.textContent).toBe('')
  g.action(0, { at: 0 })
  rerender(<Tic b={g.board()} v={g.view(0)} r={r} i={0} />)
  expect(cell.textContent).toBe('X')
  expect(cell.disabled).toBe(true)
})

it('preserves all twelve animal IDs and supports arrow-key selection', () => {
  const choose = vi.fn()
  render(<AvatarPicker value={0} choose={choose} />)
  expect(avatars.map((a) => a.id)).toEqual(Array.from({ length: 12 }, (_, i) => i))
  expect(avatars.map((a) => a.name)).toEqual([
    'Moss',
    'Ember',
    'Pip',
    'Luna',
    'Chai',
    'Mango',
    'Pepper',
    'Ruby',
    'Dusk',
    'Kavi',
    'Brook',
    'Tara',
  ])
  const moss = screen.getByRole('button', { name: 'Moss' })
  fireEvent.keyDown(moss, { key: 'ArrowRight' })
  expect(choose).toHaveBeenCalledWith(1)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ember' }))
  fireEvent.keyDown(moss, { key: 'ArrowLeft' })
  expect(choose).toHaveBeenCalledWith(11)
})
