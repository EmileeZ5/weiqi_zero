import { render } from '@testing-library/react'
import Board from './Board.jsx'

test('letters run along one edge and numbers up one side', () => {
  const board = Array.from({ length: 9 }, () => Array(9).fill(0))
  const { container } = render(<Board game={{ size: 9, board }} disabled />)
  const labels = [...container.querySelectorAll('.coord text')].map((t) => t.textContent)
  expect(labels.filter((l) => l === 'A')).toHaveLength(1)
  expect(labels.filter((l) => l === '9')).toHaveLength(1)
  expect(labels).toHaveLength(18)
})
