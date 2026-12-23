const REPO = 'https://github.com/EmileeZ5/weiqi_zero'

function Out({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

function Column({ title, children }) {
  return (
    <nav aria-label={title}>
      <h2>{title}</h2>
      {children}
    </nav>
  )
}

// The bottom of every page. `onNavigate(view)` switches page without reloading.
export default function Footer({ onNavigate }) {
  const page = (view, label) => (
    <a
      href={`#${view}`}
      onClick={(event) => {
        event.preventDefault()
        onNavigate?.(view)
      }}
    >
      {label}
    </a>
  )

  return (
    <footer className="card site-footer">
      <div className="footer-inner">
        <div className="footer-about">
          <p className="footer-name">weiqi_zero</p>
          <p>The ancient game of Go, with friends near or far.</p>
        </div>
        <Column title="Play">
          {page('play', 'New game')}
          {page('leaderboard', 'Leaderboard')}
          {page('account', 'Account')}
        </Column>
        <Column title="Learn">
          <Out href="https://en.wikipedia.org/wiki/Rules_of_Go">Rules</Out>
          <Out href="https://en.wikipedia.org/wiki/Go_(game)#History">History</Out>
        </Column>
        <Column title="Project">
          <Out href={REPO}>GitHub</Out>
          <Out href={`${REPO}/issues`}>Report a problem</Out>
        </Column>
        <p className="footer-legal">© 2026 Emilee Zhang</p>
      </div>
    </footer>
  )
}
