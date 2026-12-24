import { useEffect, useState } from 'react'
import Board from './Board.jsx'
import { afterMove } from './board.js'
import { t } from './i18n.js'

const SIZE = 9

// A 9x9 board with the listed points filled. 1 is black, -1 white.
const position = (black = [], white = []) => {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0))
  for (const [r, c] of black) board[r][c] = 1
  for (const [r, c] of white) board[r][c] = -1
  return board
}
const oneOf = (...points) => (row, col) => points.some(([r, c]) => r === row && c === col)

const around = (r, c) =>
  [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < SIZE && x >= 0 && x < SIZE)

// The breaths of the groups holding these stones: every empty point touching them.
const breathsOf = (board, stones) => {
  const seen = new Set()
  const breaths = new Map()
  const queue = stones.filter(([r, c]) => board[r][c] !== 0)
  for (const [r, c] of queue) seen.add(`${r},${c}`)
  while (queue.length) {
    const [r, c] = queue.pop()
    for (const [y, x] of around(r, c)) {
      if (board[y][x] === 0) breaths.set(`${y},${x}`, [y, x])
      else if (board[y][x] === board[r][c] && !seen.has(`${y},${x}`)) {
        seen.add(`${y},${x}`)
        queue.push([y, x])
      }
    }
  }
  return [...breaths.values()]
}

// Where a stone sits decides how many breaths it has.
const kindOf = ([r, c]) => ['middle', 'side', 'corner'][[r, c].filter((i) => i === 0 || i === SIZE - 1).length]
const EXAMPLES = {
  middle: [[4, 4], [2, 2], [6, 6], [2, 6], [6, 2]],
  side: [[4, 8], [4, 0], [8, 4], [0, 4]],
  corner: [[0, 0], [0, 8], [8, 8], [8, 0]],
}
const NAMES = { middle: 'Middle: {n} breaths', side: 'Side: {n} breaths', corner: 'Corner: {n} breaths' }

// A label goes two lines below its stone (above, near the bottom), clear of the breaths.
const labelAt = ([r, c]) => [r < 6 ? r + 1.6 : r - 1.6, c]

// Your stone, plus one of each other kind of place, far enough apart to read.
const threeKinds = (first) => {
  const stones = [first]
  for (const kind of Object.keys(EXAMPLES).filter((k) => k !== kindOf(first))) {
    const clear = (point) =>
      stones.every((other) => {
        const [r, c] = labelAt(point)
        const [y, x] = labelAt(other)
        const apart = Math.abs(point[0] - other[0]) + Math.abs(point[1] - other[1])
        return apart >= 4 && (Math.abs(r - y) >= 1 || Math.abs(c - x) >= 3)
      })
    stones.push(EXAMPLES[kind].find(clear) ?? EXAMPLES[kind][0])
  }
  return stones
}

// The ko: where you lost the stone, where Black took it from, and Black's replies.
const KO = { point: [4, 4], taker: [4, 5], replies: [[2, 2], [6, 6], [2, 6], [6, 2]] }
const isAt = ([r, c], row, col) => r === row && c === col

// Black groups that are alive, one in each kind of place, each with two eyes.
const row = (r, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [r, from + i])
const EYE_SHAPES = [
  { name: 'Corner', stones: [[0, 1], [0, 3], ...row(1, 0, 3)], eyes: [[0, 0], [0, 2]] },
  { name: 'Side', stones: [...row(7, 2, 6), [8, 2], [8, 4], [8, 6]], eyes: [[8, 3], [8, 5]] },
  { name: 'Middle', stones: [...row(3, 2, 6), [4, 2], [4, 4], [4, 6], ...row(5, 2, 6)], eyes: [[4, 3], [4, 5]] },
]

// The same eye with three Black diagonals, then two, then one on the side.
const RING = [[3, 4], [5, 4], [4, 3], [4, 5], [3, 3], [3, 5]]
const DIAGONALS = [
  { name: 'Real', stones: [...RING, [5, 3]], white: [[5, 5], [6, 4]], eyes: [[4, 4]], caption: 'White has 1 diagonal. Every Black stone is still joined, so the eye is real.' },
  { name: 'Fake', stones: RING, white: [[5, 3], [5, 5], [6, 4]], eyes: [[4, 4]], caption: 'White has 2 diagonals. The bottom stone is cut off, and White can capture it by playing in the eye. So the eye is fake.' },
  { name: 'Side', stones: [[0, 3], [0, 5], [1, 4], [1, 3]], white: [[1, 5], [0, 6]], eyes: [[0, 4]], caption: 'On the side there are only 2 diagonals, so White needs just 1 to cut off the stone beside the eye. The eye is fake. A corner works the same way.' },
]

// A finished game: Black holds the left, White the right.
const ENDING = [
  '..BW.....',
  '..BWW....',
  '..BBWWW..',
  '...BBBWW.',
  '.....BBW.',
  '....BBBW.',
  '...BBWWW.',
  '...BWW...',
  '...BW....',
].map((line) => [...line].map((mark) => ({ B: 1, W: -1, '.': 0 })[mark]))
// An empty point belongs to whoever's wall is on its side of the board.
const ENDING_GROUND = ENDING.map((line) => line.map((value, c) => (value ? 0 : c < line.findIndex(Boolean) ? 1 : -1)))

// White groups of different shapes. `fill` is the order Black covers their
// breaths in; the last one is left for you.
const SHAPES = [
  { stones: [[4, 4], [4, 5]], fill: [[3, 4], [3, 5], [4, 3], [5, 4], [5, 5], [4, 6]] },
  { stones: [[3, 3], [4, 3], [4, 4]], fill: [[2, 3], [3, 2], [4, 2], [5, 3], [5, 4], [3, 4], [4, 5]] },
  { stones: [[3, 3], [3, 4], [4, 3], [4, 4]], fill: [[2, 3], [2, 4], [3, 2], [4, 2], [5, 3], [5, 4], [4, 5], [3, 5]] },
]

// Each lesson: a position, whose stone you place, and which points are right.
// `watch` lists the stones whose breaths are highlighted.
export const LESSONS = [
  {
    title: 'Placing stones',
    text: 'Black and White take turns putting a stone where two lines cross. A stone never moves once it is down. Tap any crossing.',
    board: position(),
    colour: 1,
    goal: () => true,
    done: 'That is a move. Now White would play.',
  },
  {
    title: 'Breaths',
    text: 'The highlighted points right next to a stone are its breaths, also called liberties. A stone on the side or in a corner has fewer. You are White: tap any highlighted point.',
    examples: true, // the board is built around the stone you placed first
    colour: -1,
    goal: (row, col, breaths) => breaths.some(([r, c]) => r === row && c === col),
    done: 'That breath is gone: the stone has one fewer.',
    wrong: 'That point does not touch a black stone. Diagonals do not count.',
  },
  {
    title: 'Capturing',
    text: 'A stone with no breaths left is captured and taken off the board. The white stone has one breath. Take it.',
    board: position([[3, 4], [5, 4], [4, 3]], [[4, 4]]),
    watch: [[4, 4]],
    colour: 1,
    goal: oneOf([4, 5]),
    done: 'Captured.',
    wrong: 'White can still breathe. Look for the last empty point beside it.',
  },
  {
    title: 'Groups',
    text: 'Stones joined along the lines are one group and share their breaths. Cover every one of them and the whole group comes off together.',
    board: position([], SHAPES[0].stones),
    shapes: SHAPES, // Black fills the breaths, and you take the last one
    colour: 1,
    done: 'The whole group came off together.',
    wrong: 'The group still has a breath. Find it.',
  },
  {
    title: 'Ko',
    text: 'You are White. Try taking straight back, then play somewhere else.',
    ko: true, // played out in steps, see `KO` below
    board: position([[3, 4], [4, 3], [5, 4]], [[3, 5], [4, 6], [5, 5], [4, 4]]),
    colour: -1,
    done: 'Black played elsewhere, so the ko is open again. Take it back.',
    wrong: 'That is ko: you may not take straight back, or the game could repeat for ever. Play elsewhere first.',
  },
  {
    title: 'Eyes',
    text: 'An eye is an empty point shut in by your own stones. White cannot play inside one, because that stone would have no breaths. With two eyes, White would have to fill both at the same time, but only places one stone a turn. So the group can never be captured.',
    look: true, // nothing to tap
    board: position(EYE_SHAPES[0].stones),
    eyes: EYE_SHAPES, // one at a time, chosen below
  },
  {
    title: 'Two eyes',
    text: 'Now you try. This group has room for two eyes, but not yet two separate ones. Make them for Black.',
    board: position(
      [[1, 0], [1, 1], [1, 2], [1, 3], [0, 3]],
      [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [1, 4], [0, 4]],
    ),
    colour: 1,
    goal: oneOf([0, 1]),
    done: 'Alive for good: White cannot fill both eyes at once.',
    wrong: 'That leaves only one eye. Split the space in two.',
  },
  {
    title: 'Diagonals',
    text: 'The four points touching the eye only at its corners are its diagonals. They are what join the Black stones around it. Give White enough of them and a stone is cut off, which makes the eye fake.',
    look: true,
    board: position(DIAGONALS[0].stones, DIAGONALS[0].white),
    eyes: DIAGONALS,
  },
  {
    title: 'Fake eyes',
    text: 'Black seems to have two eyes. But White holds a diagonal of the right one, so the stone beside it is cut off. You are White: play into that fake eye.',
    fake: [[0, 2], [0, 0]], // where White plays, in order
    reply: [6, 6], // Black's turn in between
    board: position([[0, 1], [0, 3], [1, 0], [1, 1], [1, 2]], [[0, 4], [1, 3], [2, 0], [2, 1], [2, 2]]),
    colour: -1,
    note: '',
    done: 'The whole group is captured. One real eye is not enough.',
    wrong: 'You cannot play there yet: your stone would have no breaths. Try the other one.',
  },
  {
    title: 'Winning',
    text: 'The game ends when both players pass. Your score is your stones plus the empty points you surround. White gets extra points, called komi, for moving second. The higher score wins.',
    look: true,
    board: ENDING,
    ground: ENDING_GROUND,
    note: 'Here Black has 43. White has 38, plus 7.5 komi, making 45.5. White wins.',
  },
  // Not a lesson: the send-off after the last one.
  {
    title: 'That’s it!',
    text: 'The rules are pretty easy. Getting good comes with experience.',
    end: true,
    board: position(),
  },
]
const COUNT = LESSONS.filter((each) => !each.end).length

// Short lessons where you play the move yourself.
export default function Learn({ onPlay, onAbout }) {
  const [at, setAt] = useState(0)
  const [board, setBoard] = useState(LESSONS[0].board)
  const [result, setResult] = useState(null) // 'done', 'wrong' or nothing yet
  const [first, setFirst] = useState([4, 4]) // the stone you placed in lesson 1
  const [ko, setKo] = useState('waiting') // waiting, taken, answering, answered, retaken
  const [lastMove, setLastMove] = useState(null)
  const [shape, setShape] = useState(0) // which group, in the groups and eyes lessons
  const lesson = LESSONS[at]
  const group = lesson.shapes?.[shape]
  const watched = lesson.examples ? threeKinds(first) : (group?.stones ?? lesson.watch)
  const breaths = (result !== 'done' && lesson.fake?.filter(([r, c]) => board[r][c] === 0)) || lesson.eyes?.[shape].eyes || (watched && breathsOf(board, watched))
  const left = group ? breaths.length : 0
  const labels = group
    ? left > 0 && [{ row: 6.6, col: 4, text: left === 1 ? t('1 breath') : t('{n} breaths', { n: left }) }]
    : lesson.examples &&
    watched.map((stone) => {
      const [row, col] = labelAt(stone)
      return { row, col, text: t(NAMES[kindOf(stone)], { n: breathsOf(board, [stone]).length }) }
    })

  const move = (row, col, colour) => {
    setBoard((now) => afterMove(now, row, col, colour))
    setLastMove({ row, col })
  }

  // Black's moves in the ko lesson, a moment apart so you can see them.
  useEffect(() => {
    if (!lesson.ko || (ko !== 'waiting' && ko !== 'answering')) return
    const timer = setTimeout(
      () => {
        if (ko === 'waiting') {
          move(...KO.taker, 1)
          setKo('taken')
        } else {
          move(...KO.replies.find(([r, c]) => board[r][c] === 0), 1)
          setKo('answered')
          setResult('done')
        }
      },
      ko === 'waiting' ? 1200 : 900,
    )
    return () => clearTimeout(timer)
  }, [lesson, ko, board])

  // In the groups lesson Black covers one breath at a time, until one is left.
  useEffect(() => {
    if (!group || left < 2) return
    const timer = setTimeout(
      () => move(...group.fill.find(([r, c]) => board[r][c] === 0), 1),
      left === group.fill.length ? 1600 : 700,
    )
    return () => clearTimeout(timer)
  }, [group, left, board])

  // In the fake eye lesson Black takes a turn too, so the colours alternate.
  const owed = Boolean(lesson.reply) && board[0][2] !== 0 && board[6][6] === 0 && result !== 'done'
  useEffect(() => {
    if (!owed) return
    const timer = setTimeout(() => move(...lesson.reply, 1), 1100)
    return () => clearTimeout(timer)
  }, [owed, lesson])

  const another = () => {
    const next = (shape + 1) % SHAPES.length
    setShape(next)
    setBoard(position([], SHAPES[next].stones))
    setLastMove(null)
    setResult(null)
  }

  const look = (index) => {
    setShape(index)
    setBoard(position(lesson.eyes[index].stones, lesson.eyes[index].white))
  }

  const show = (index) => {
    setShape(0)
    setKo('waiting')
    setLastMove(null)
    setAt(index)
    setBoard(LESSONS[index].examples ? position(threeKinds(first)) : LESSONS[index].board)
    setResult(null)
  }

  const playKo = (row, col) => {
    const retake = isAt(KO.point, row, col)
    if (ko === 'taken') {
      if (retake) return setResult('wrong')
      move(row, col, -1)
      setResult(null)
      setKo('answering')
    } else if (ko === 'answered' && retake) {
      move(row, col, -1)
      setKo('retaken')
    }
  }

  // The fake eye first; only then can the real one be filled.
  const playFake = (row, col) => {
    const [fakeEye, realEye] = lesson.fake
    const broken = board[fakeEye[0]][fakeEye[1]] !== 0
    if (!isAt(broken ? realEye : fakeEye, row, col)) return setResult('wrong')
    move(row, col, -1)
    setResult(broken ? 'done' : null)
  }

  const play = (row, col) => {
    if (lesson.ko) return playKo(row, col)
    if (lesson.fake) return playFake(row, col)
    if (group && !breaths.some((point) => isAt(point, row, col))) return setResult('wrong')
    if (lesson.goal && !lesson.goal(row, col, breaths)) return setResult('wrong')
    if (at === 0) setFirst([row, col])
    setBoard(afterMove(board, row, col, lesson.colour))
    setResult('done')
  }

  // Whether the board takes a tap now.
  const waiting = lesson.ko
    ? !['taken', 'answered'].includes(ko)
    : lesson.fake
      ? result === 'done' || owed
      : group
      ? left !== 1
      : !lesson.goal || result === 'done'
  let message = result ? lesson[result] : (lesson.note ?? lesson.eyes?.[shape].caption)
  if (lesson.fake && !result && board[0][2] !== 0) message = owed ? 'The loose stone is gone. Black’s turn.' : 'Black cannot take straight back, because of ko, and plays elsewhere. Now fill the last eye.'
  if (group && !result) message = left > 1 ? 'Watch Black cover up the highlighted squares.' : 'One breath left. Take it.'
  if (ko === 'taken' && !result) message = 'Black just took your stone.'
  if (ko === 'retaken') message = 'Taken back. Now it is Black who must play somewhere else first.'

  if (lesson.end) {
    return (
      <div className="learn">
        <div className="learn-board">
          <Board key="end" game={{ size: SIZE, board: lesson.board, last_move: null }} disabled />
        </div>
        <section className="card learn-panel learn-end">
          <h2>{t(lesson.title)}</h2>
          <p>{t(lesson.text)}</p>
          <button onClick={() => onPlay('ai')}>{t('Play')}</button>
          <button className="secondary" onClick={onAbout}>{t('Learn more about Go')}</button>
        </section>
      </div>
    )
  }

  return (
    <div className="learn">
      <div className="learn-board">
        {/* A new board per lesson, so stones do not animate across lessons. */}
        <Board
          key={at}
          game={{ size: SIZE, board, last_move: lastMove }}
          onPlay={play}
          disabled={waiting}
          ghost={lesson.colour === -1 ? 'white' : 'black'}
          breaths={breaths}
          labels={labels || undefined}
          territory={lesson.ground}
        />
      </div>
      <section className="card learn-panel">
        {/* How far you are; any part of the bar jumps to that lesson. */}
        <div className="learn-steps" role="group" aria-label={t('Lessons')}>
          {LESSONS.slice(0, COUNT).map((each, i) => (
            <button key={each.title} className={i <= at ? 'reached' : ''} aria-label={t(each.title)} title={t(each.title)} aria-current={i === at ? 'step' : undefined} onClick={() => show(i)} />
          ))}
        </div>
        <p className="eyebrow">{t('Lesson {n} of {total}', { n: at + 1, total: COUNT })}</p>
        <h2>{t(lesson.title)}</h2>
        <p>{t(lesson.text)}</p>
        <p role="status" className={result === 'wrong' ? 'error' : 'learn-done'}>
          {message && t(message)}
        </p>
        {lesson.eyes && (
          <div className="learn-choice" role="group" aria-label={t('Eyes')}>
            {lesson.eyes.map(({ name }, i) => (
              <button key={name} aria-pressed={i === shape} onClick={() => look(i)}>{t(name)}</button>
            ))}
          </div>
        )}
        <div className="learn-actions">
          {group && result === 'done' && <button className="secondary" onClick={another}>{t('Show another shape')}</button>}
          {/* Back and Next never move; Next lights up when the lesson is done. */}
          <div className="learn-move">
            <button className="secondary" disabled={at === 0} onClick={() => show(at - 1)}>{t('Back')}</button>
            <button disabled={!(result === 'done' || lesson.look || (group && shape > 0))} onClick={() => show(at + 1)}>{t(at === COUNT - 1 ? 'Finish' : 'Next')}</button>
          </div>
        </div>
      </section>
    </div>
  )
}
