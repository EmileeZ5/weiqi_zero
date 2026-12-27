import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { t } from './i18n.js'
import MiniBoard from './MiniBoard.jsx'
import Story from './Story.jsx'
import Chapter from './history/Chapter.jsx'
import Shusaku, { useShusaku } from './history/Shusaku.jsx'
import GameScreen from './history/GameScreen.jsx'
import { toTop } from './scroll.js'
import { CHAPTERS } from './history/chapters.js'
import { CHAPTERS as STORIES } from './stories.js'
import './history/history.css'

// The game's name in the three countries where it grew up.
const NAMES = [
  ['zh', '围棋', 'Weiqi', 'China'],
  ['ja', '囲碁', 'Igo', 'Japan'],
  ['ko', '바둑', 'Baduk', 'Korea'],
]

// Titles are left as they are; the line under each is translated.
const CULTURE = [
  ['The Glory', 'TV drama', '2022', 'Moon Dong-eun learns the game as part of her plan for revenge.'],
  ['A Beautiful Mind', 'Film', '2001', 'The young John Nash is shown playing Go on the lawns of Princeton.'],
  ['Hikaru no Go', 'Manga and anime', '1998', 'A boy finds an old Go board haunted by a master from long ago. It set off a wave of young players.'],
  ['Knives Out', 'Film', '2019', 'The games between Harlan and Marta are part of the mystery.'],
  ['Reply 1988', 'TV drama', '2015', 'Choi Taek, one of the friends on the street, is a professional player.'],
  ['Love O2O', 'TV drama', '2016', 'A game of Go turns up in this campus romance.'],
  ['Pi', 'Film', '1998', 'A mathematician and his old teacher talk over their problems across a Go board.'],
  ['The Match', 'Film', '2025', 'The true story of the Korean master Cho Hun-hyun and his pupil Lee Chang-ho.'],
  ['The Master of Go', 'Novel', '1954', 'Yasunari Kawabata, who later won the Nobel Prize, tells the story of a great player’s final match.'],
]

// Mainstream films and shows where Go turns up in a scene.
const CAMEOS = [
  ['Orange Is the New Black', '2013', 'A tiny board flashes past for a few seconds.'],
  ['Tron: Legacy', '2010', 'A game is waiting on a board in Quorra’s room.'],
  ['Criminal Minds', '2005', 'In the first episode, a board in a suspect’s attic becomes a clue.'],
  ['24', '2003', 'Season 3 takes a trip to a Go club.'],
  ['Teenage Mutant Ninja Turtles III', '1993', 'The turtles’ master plays a short game.'],
  ['Star Trek: Enterprise', '2003', 'Trip teaches the game to an alien, without ever naming it.'],
  ['Billions', '2017', 'A lawyer plays Go in a conference room.'],
  ['Heathers', '1989', 'A board sits on a table in Veronica’s room.'],
  ['The International', '2009', 'The villain plays a game with his son.'],
  ['Devs', '2020', 'A childhood memory: Lily playing with her father.'],
]

// A picture for each card, drawn in stones on a small board: # is black, o white.
const DRAWN = {
  'The Glory': '...###... ..#ooo#.. .#oo#oo#. .#o###o#. .#oo#oo#. ..#ooo#.. ...###... ....#.... ...##....',
  'A Beautiful Mind': '....#.... ..##.##.. .#.....#. .#..o..#. .#.ooo.#. .#..o..#. .#.....#. ..##.##.. ....#....',
  'Hikaru no Go': '...ooo... ..ooooo.. .ooooooo. .oo#o#oo. .ooooooo. .ooooooo. .ooooooo. .ooooooo. .o.o.o.o.',
  'Knives Out': '........o .......oo ......oo. .....oo.. ....oo... .#.oo.... ..##..... .##.#.... ##.......',
  'Reply 1988': '..#...#.. ...#.#... ....#.... ######### #ooooo#o# #ooooo### #ooooo#o# ######### .#.....#.',
  'Love O2O': '......... .##...oo. ####.oooo ####ooooo ####ooooo .###oooo. ..##ooo.. ...#oo... ....o....',
  'Pi': '......... .######## #..#..#.. ...#..#.. ...#..#.. ...#..#.. ..#...#.. ..#...#.# .#.....#.',
  'The Match': '..#####.. .####ooo. ####o#ooo ####ooooo #####oooo ####ooooo ###o#oooo .###oooo. ..ooooo..',
  'The Master of Go': '...ooo... ..ooooo.. ..ooooo.. .#######. ######### ######### ######### .#######. ..#####..',
}

// A picture saved in posters/ (see its README) takes the drawing's place.
const POSTERS = import.meta.glob('./posters/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const posterFor = (title) => {
  const name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return Object.entries(POSTERS).find(([path]) => path.split('/').at(-1).split('.')[0] === name)?.[1]
}

const toBoard = (rows) => rows.split(' ').map((row) => [...row].map((point) => (point === '#' ? 1 : point === 'o' ? -1 : 0)))

const GROUPS = [...new Set(CHAPTERS.map((each) => each.group))]
// Games the site has commentary for.
const ANNOTATED = STORIES.flatMap((chapter) => chapter.games ?? [])

// The side list: the introduction, then the chapters by period. On a phone it is a menu.
function Contents({ chapter, onChapter }) {
  return (
    <nav className="card history-nav" aria-label={t('History')}>
      <select aria-label="Chapter" value={chapter?.id ?? ''} onChange={(event) => onChapter(CHAPTERS.find((each) => each.id === event.target.value) ?? null)}>
        <option value="">{t('Introduction')}</option>
        {GROUPS.map((group) => (
          <optgroup key={group} label={group || t('Introduction')}>
            {CHAPTERS.filter((each) => each.group === group).map((each) => <option key={each.id} value={each.id}>{each.nav}</option>)}
          </optgroup>
        ))}
      </select>
      <div>
        <button aria-current={chapter ? undefined : 'true'} onClick={() => onChapter(null)}>{t('Introduction')}</button>
      </div>
      {GROUPS.map((group) => (
        <div key={group} lang="en">
          {group && <p>{group}</p>}
          {CHAPTERS.filter((each) => each.group === group).map((each) => (
            <button key={each.id} aria-current={chapter === each ? 'true' : undefined} onClick={() => onChapter(each)}>{each.nav}</button>
          ))}
        </div>
      ))}
    </nav>
  )
}

// The History tab: where the game comes from, the people who played it, and their games.
export default function About({ onSearch }) {
  const [chapter, setChapter] = useState(null)
  const [open, setOpen] = useState(null) // the game being looked at
  // Shusaku's place is kept here, so it survives a look at another chapter.
  const [view, setView] = useState('life')
  const [filter, setFilter] = useState({})
  const shusaku = useShusaku(chapter?.id === 'shusaku')
  const left = useRef(null) // where the reader was, to put them back after a game

  useEffect(toTop, [chapter])
  // The chapter stays in place behind the game, so coming back lands on the same line.
  useLayoutEffect(() => {
    if (!open && left.current !== null) document.documentElement.scrollTop = left.current
  }, [open])

  const study = (what) => {
    if (!open) left.current = document.documentElement.scrollTop
    setOpen(what)
    toTop()
  }
  const read = (next) => {
    left.current = null
    setOpen(null)
    setChapter(next)
  }
  const annotated = open && ANNOTATED.find((each) => each.record === open.record)
  const at = CHAPTERS.indexOf(chapter)

  return (
    <>
    {open && (
      <div className="history history-page">
        {annotated
          ? <article className="about"><Story game={annotated} start={open.at} onBack={() => setOpen(null)} /></article>
          : <GameScreen key={open.library ?? open.record} open={open} onOpen={study} onBack={() => setOpen(null)} />}
      </div>
    )}
    <div className="history history-page" hidden={Boolean(open)}>
      <Contents chapter={chapter} onChapter={read} />
      {chapter?.id === 'shusaku' && (
        <Shusaku data={shusaku} view={view} setView={setView} filter={filter} setFilter={setFilter} onOpen={study} />
      )}
      {chapter?.sections && (
        <Chapter key={chapter.id} chapter={chapter} onOpen={study} onSearch={onSearch} onChapter={read} previous={CHAPTERS[at - 1]} next={CHAPTERS[at + 1]} />
      )}
      {!chapter && (
      <article className="card about intro">
      <section className="about-hero">
        <div>
          <h2>{t('About Go')}</h2>
          <p className="lead">{t('The Chinese name means “the surrounding game”, which is the whole idea: surround more of the board than your opponent.')}</p>
          <ul className="about-names">
            {NAMES.map(([lang, script, name, country]) => (
              <li key={name}>
                <span lang={lang}>{script}</span>
                <strong>{name}</strong>
                <small>{t(country)}</small>
              </li>
            ))}
          </ul>
          <button className="start-reading" lang="en" onClick={() => read(CHAPTERS[0])}>Start reading</button>
        </div>
        <figure className="one-picture">
          <a href="https://clevelandart.org/art/1991.125.k" target="_blank" rel="noreferrer">
            <img src={`${import.meta.env.BASE_URL}art/1991.125.k_web.jpg`} alt="Farting Upsets a Game of Go" />
          </a>
          <figcaption>
            <strong>Farting Upsets a Game of Go</strong>, 1800s. {t('Images: Cleveland Museum of Art, public domain.')}
          </figcaption>
        </figure>
      </section>

      <section lang="en">
        <h3>The story</h3>
        <ol className="chapter-cards">
          {CHAPTERS.map((each) => (
            <li key={each.id}>
              <button aria-label={`Read: ${each.title}`} onClick={() => read(each)}>
                <small>{each.years}</small>
                <strong>{each.title}</strong>
                <span>{each.lede}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3>{t('Go in popular culture')}</h3>
        <ul className="about-culture">
          {CULTURE.map(([title, kind, year, line]) => (
            <li key={title}>
              {posterFor(title) ? (
                <img className="poster" src={posterFor(title)} alt={title} />
              ) : (
                <MiniBoard board={toBoard(DRAWN[title])} />
              )}
              <small>{t(kind)} · {year}</small>
              <h4>{title}</h4>
              <p>{t(line)}</p>
            </li>
          ))}
        </ul>
        <p className="hint" lang="en">Card photos from <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a>. They are not from the works themselves.</p>
        <h4 className="cameo-head">{t('Blink and you’ll miss it')}</h4>
        <ul className="about-cameos">
          {CAMEOS.map(([title, year, line]) => (
            <li key={title}>
              <time>{year}</time>
              <strong>{title}</strong>
              <span>{t(line)}</span>
            </li>
          ))}
        </ul>
      </section>
      </article>
      )}
    </div>
    </>
  )
}
