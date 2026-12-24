import { starPoints } from './board.js'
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
  ['Hikaru no Go', 'Manga and anime', '1998', 'A boy finds an old Go board haunted by a master from long ago. It set off a wave of young players.'],
  ['The Master of Go', 'Novel', '1954', 'Yasunari Kawabata, who later won the Nobel Prize, tells the story of a great player’s final match.'],
  ['Pi', 'Film', '1998', 'A mathematician and his old teacher talk over their problems across a Go board.'],
  ['A Beautiful Mind', 'Film', '2001', 'The young John Nash is shown playing Go on the lawns of Princeton.'],
  ['Knives Out', 'Film', '2019', 'The games between Harlan and Marta are part of the mystery.'],
  ['The Match', 'Film', '2025', 'The true story of the Korean master Cho Hun-hyun and his pupil Lee Chang-ho.'],
]

// Mainstream films and shows where Go turns up in a scene.
const CAMEOS = [
  ['Heathers', '1989', 'A board sits on a table in Veronica’s room.'],
  ['Teenage Mutant Ninja Turtles III', '1993', 'The turtles’ master plays a short game.'],
  ['24', '2003', 'Season 3 takes a trip to a Go club.'],
  ['Star Trek: Enterprise', '2003', 'Trip teaches the game to an alien, without ever naming it.'],
  ['Criminal Minds', '2005', 'In the first episode, a board in a suspect’s attic becomes a clue.'],
  ['The International', '2009', 'The villain plays a game with his son.'],
  ['Tron: Legacy', '2010', 'A game is waiting on a board in Quorra’s room.'],
  ['Orange Is the New Black', '2013', 'A tiny board flashes past for a few seconds.'],
  ['Billions', '2017', 'A lawyer plays Go in a conference room.'],
  ['Devs', '2020', 'A childhood memory: Lily playing with her father.'],
]

// Public domain works from the Cleveland Museum of Art: see public/art/CREDITS.txt.
const ART = [
  ['1979.46.1', 'wide', 'The Four Accomplishments', 'late 1500s', 'Painted screen. Scholars bend over a board under the pines.'],
  ['1985.269', 'tall', 'The Four Accomplishments', 'c. 1620–50', 'Music, Go, painting and calligraphy, the arts of a cultured person.'],
  ['1964.260', '', 'Dish with Two Men Playing Go', '1700s', 'A game in a garden, painted on a small dish.'],
  ['1991.125.k', '', 'Farting Upsets a Game of Go', '1800s', 'A sketch showing that not every game ends politely.'],
]

// A bare grid with its star points, to compare board sizes.
function Grid({ size }) {
  const lines = [...Array(size).keys()]
  return (
    <svg className="size-grid" viewBox={`-1 -1 ${size + 1} ${size + 1}`} aria-hidden="true">
      <rect x="-1" y="-1" width={size + 1} height={size + 1} rx="0.6" />
      {lines.map((i) => (
        <path key={i} d={`M0 ${i}H${size - 1}M${i} 0V${size - 1}`} />
      ))}
      {starPoints(size).map(([r, c]) => (
        <circle key={`${r},${c}`} cx={c} cy={r} r="0.18" />
      ))}
    </svg>
  )
}

// Where the game comes from, and where you might have seen it.
export default function About() {
  return (
    <article className="about">
      <section className="card">
        <p className="eyebrow" lang="zh">圍棋</p>
        <h2>{t('About Go')}</h2>
        <p>{t('The Chinese name means “the surrounding game”, which is the whole idea: surround more of the board than your opponent.')}</p>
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
              <h4>{t(title)}</h4>
              <p>{t(text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h3>{t('Board sizes')}</h3>
        <p>{t('Beginners usually start on a small board. The full game is played on 19 × 19.')}</p>
        <ul className="about-sizes">
          {[9, 13, 19].map((size) => (
            <li key={size}>
              <Grid size={size} />
              <span>{size} × {size}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3>{t('Go in art')}</h3>
        <div className="about-art">
          {ART.map(([id, shape, title, year, line]) => (
            <figure key={id} className={shape}>
              <a href={`https://clevelandart.org/art/${id}`} target="_blank" rel="noreferrer">
                <img src={`${import.meta.env.BASE_URL}art/${id}_web.jpg`} alt={title} loading="lazy" />
              </a>
              <figcaption>
                <strong>{title}</strong>, {year}. {t(line)}
              </figcaption>
            </figure>
          ))}
        </div>
        <small className="about-credit">{t('Images: Cleveland Museum of Art, public domain.')}</small>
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
