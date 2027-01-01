// @vitest-environment jsdom
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, it, expect, vi } from 'vitest'
import { Card } from './common'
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
