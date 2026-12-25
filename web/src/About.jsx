import { useEffect, useState } from 'react'
import { t } from './i18n.js'

// The game's name in the three countries where it grew up.
const NAMES = [
  ['zh', '围棋', 'Weiqi', 'China'],
  ['ja', '囲碁', 'Igo', 'Japan'],
  ['ko', '바둑', 'Baduk', 'Korea'],
]

const HISTORY = [
  ['Before 300 BC', 'Ancient China', 'Go began in China more than 2,500 years ago, and early written mentions of it date from before 300 BC. Legend says Emperor Yao made it to teach his son. It became one of the four arts of a scholar, beside music, calligraphy and painting.'],
  ['Over 1,000 years ago', 'Across East Asia', 'The game reached Korea and Japan well over a thousand years ago. The board also grew: old boards of 17 × 17 lines survive, while today’s standard is 19 × 19.'],
  ['1600s', 'Japan’s great houses', 'From the early 1600s the Japanese government paid four Go houses to study and teach the game. Their rivalry produced famous players such as Honinbo Shusaku, whose games you can replay here.'],
  ['1900s', 'The modern game', 'In the twentieth century, players such as Go Seigen rethought how to open a game. Professional Go spread through newspapers and television, and China, Korea and Japan became fierce rivals.'],
  ['2016', 'People and machines', 'Go was long thought too deep for computers. In 2016 AlphaGo beat Lee Sedol, one of the best players in the world, four games to one. Its successor AlphaZero learned by playing only against itself, the same idea behind weiqi_zero.'],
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

// Public domain works from the Cleveland Museum of Art: see public/art/CREDITS.txt.
const ART = [
  ['1979.46.1', 'The Four Accomplishments', 'late 1500s', 'Painted screen. Scholars bend over a board under the pines.'],
  ['1985.269', 'The Four Accomplishments', 'c. 1620–50', 'Music, Go, painting and calligraphy, the arts of a cultured person.'],
  ['1964.260', 'Dish with Two Men Playing Go', '1700s', 'A game in a garden, painted on a small dish.'],
  ['1991.125.k', 'Farting Upsets a Game of Go', '1800s', 'A sketch showing that not every game ends politely.'],
]

// Only the folding screen is wide enough to fill the frame on its own; the others
// sit beside their captions.
const WIDE = '1979.46.1'

// The artworks one at a time, moving on by itself until you look closer.
function Slideshow() {
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  const [id, title, year, line] = ART[at]
  const step = (by) => setAt((now) => (now + by + ART.length) % ART.length)

  useEffect(() => {
    if (held || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => step(1), 6000)
    return () => clearTimeout(timer)
  }, [at, held])

  return (
    <figure className={id === WIDE ? 'slideshow' : 'slideshow beside'} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      <div className="slide">
        <a href={`https://clevelandart.org/art/${id}`} target="_blank" rel="noreferrer">
          <img key={id} src={`${import.meta.env.BASE_URL}art/${id}_web.jpg`} alt={title} />
        </a>
        <button className="previous" aria-label={t('Previous picture')} onClick={() => step(-1)}>‹</button>
        <button className="following" aria-label={t('Next picture')} onClick={() => step(1)}>›</button>
      </div>
      <figcaption>
        <strong>{title}</strong>
        {id === WIDE ? ', ' : ''}{year}. {t(line)}
        <small>{t('Images: Cleveland Museum of Art, public domain.')}</small>
      </figcaption>
    </figure>
  )
}

// Where the game comes from, and where you might have seen it.
export default function About() {
  return (
    <article className="about">
      <section className="card about-top">
        <h2>{t('About Go')}</h2>
        <p className="lead">{t('The Chinese name means “the surrounding game”, which is the whole idea: surround more of the board than your opponent.')}</p>
        <Slideshow />
        <ul className="about-names">
          {NAMES.map(([lang, script, name, country]) => (
            <li key={name}>
              <span lang={lang}>{script}</span>
              <strong>{name}</strong>
              <small>{t(country)}</small>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3>{t('History')}</h3>
        <ol className="timeline">
          {HISTORY.map(([when, title, text]) => (
            <li key={title}>
              <time>{t(when)}</time>
              <div>
                <h4>{t(title)}</h4>
                <p>{t(text)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h3>{t('Go in popular culture')}</h3>
        <ul className="about-culture">
          {CULTURE.map(([title, kind, year, line]) => (
            <li key={title}>
              <small>{t(kind)} · {year}</small>
              <h4>{title}</h4>
              <p>{t(line)}</p>
            </li>
          ))}
        </ul>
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
  )
}
