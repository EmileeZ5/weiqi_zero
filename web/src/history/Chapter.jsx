// One chapter laid out as an encyclopedia article: the text with its references, key facts beside it,
// words explained on request and games where they belong.
import { useId, useRef } from 'react'
import { TERMS } from './terms.js'
import { GameLink, Openings } from './GameLink.jsx'

function Term({ shown, term }) {
  const id = useId()
  if (!TERMS[term]) return shown
  return (
    <>
      <button type="button" className="term" popoverTarget={id}>{shown}</button>
      <span popover="auto" id={id} className="definition"><strong>{term}</strong>{TERMS[term]}</span>
    </>
  )
}

const marked = (text) => text.split(/(\[\[[^\]]+\]\])/).map((piece, at) => {
  const found = /^\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/.exec(piece)
  return found ? <Term key={at} shown={found[1]} term={found[2] ?? found[1]} /> : piece
})

// A paragraph, with a numbered link for each source named at its end.
function Cited({ text, onCite }) {
  const [, body, numbers] = /^(.*?)(?:\s*\{([\d,]+)\})?$/s.exec(text)
  return (
    <p>
      {marked(body)}
      {numbers && (
        <sup className="cites">
          {numbers.split(',').map((n) => <button key={n} type="button" aria-label={`Reference ${n}`} onClick={() => onCite(Number(n))}>{n}</button>)}
        </sup>
      )}
    </p>
  )
}

function Picture({ picture }) {
  return (
    <figure className={`picture ${picture.file.replace(/(_web)?\.\w+$/, '').replace('.', '-')}`}>
      <img src={`${import.meta.env.BASE_URL}art/${picture.file}`} alt={picture.alt} loading="lazy" />
      <figcaption>{picture.caption} <a href={picture.from} target="_blank" rel="noreferrer">{picture.credit}</a></figcaption>
    </figure>
  )
}

const show = (element, block) => element?.scrollIntoView?.({ behavior: 'smooth', block })

export default function Chapter({ chapter, onOpen, onSearch, previous, next, onChapter }) {
  const references = useRef(null)
  const body = useRef(null)
  const cite = (n) => {
    const entry = references.current.children[n - 1]
    show(entry, 'center')
    entry.focus({ preventScroll: true })
  }
  return (
    <article className="about chapter entry" lang="en">
      <div className="card sheet">
        <header className="opening">
          <p className="eyebrow">{[chapter.group, chapter.years].filter(Boolean).join(' · ') || 'For newcomers and everyone else'}</p>
          <h2>{chapter.title}</h2>
          <p className="lead">{chapter.lede}</p>
        </header>
        <div className="entry-body">
          <aside className="rail">
            <h4>Key facts</h4>
            <dl>{chapter.facts.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
            <h4>In this article</h4>
            <ul>
              {chapter.sections.map((section, at) => (
                <li key={section.heading}><button type="button" onClick={() => show(body.current.querySelectorAll('section.part')[at], 'start')}>{section.heading}</button></li>
              ))}
              <li><button type="button" onClick={() => show(references.current, 'center')}>References</button></li>
            </ul>
          </aside>
          <div className="prose" ref={body}>
            {chapter.sections.map((section) => (
              <section key={section.heading} className="part">
                <h3>{section.heading}</h3>
                {section.picture && <Picture picture={section.picture} />}
                {section.paras.map((paragraph) => <Cited key={paragraph} text={paragraph} onCite={cite} />)}
                {section.pros && <aside className="players"><strong>In depth</strong><Cited text={section.pros} onCite={cite} /></aside>}
                {section.games && <Openings games={section.games} onOpen={onOpen} />}
                {section.game && <GameLink featured={section.game} onOpen={onOpen} />}
                {section.find && (
                  <p className="find">{section.find.map(([label, search]) => <button key={label} className="link" onClick={() => onSearch(search)}>{label} ›</button>)}</p>
                )}
              </section>
            ))}
            <section className="references">
              <h4 id={`references-${chapter.id}`}>References</h4>
              <ol ref={references} aria-labelledby={`references-${chapter.id}`}>
                {chapter.sources.map(([label, url]) => (
                  <li key={label} tabIndex="-1">{url ? <a href={url} target="_blank" rel="noreferrer">{label}</a> : label}</li>
                ))}
              </ol>
              {chapter.reading && (
                <>
                  <h4 id={`reading-${chapter.id}`} className="more">Further reading</h4>
                  <ul aria-labelledby={`reading-${chapter.id}`}>
                    {chapter.reading.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}
                  </ul>
                </>
              )}
            </section>
          </div>
        </div>
      </div>
      <nav className="turn" aria-label="More chapters">
        {previous && <button className="secondary" onClick={() => onChapter(previous)}>‹ {previous.nav}</button>}
        {next && <button onClick={() => onChapter(next)}>{next.nav} ›</button>}
      </nav>
    </article>
  )
}
