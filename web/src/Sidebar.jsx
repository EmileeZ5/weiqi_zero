import Avatar from './Avatar.jsx'
import { useCallback, useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import SettingsDialog from './SettingsDialog.jsx'
import ThemeSwitch from './ThemeSwitch.jsx'
import useNarrow from './useNarrow.js'
import { getSettings, saveSetting } from './settings.js'
import { t } from './i18n.js'

const PAGES = [
  ['play', 'Play'],
  ['puzzles', 'Puzzles'],
  ['games', 'Games'],
  ['learn', 'Learn'],
  ['about', 'About'],
  ['leaderboard', 'Ranked'],
  ['search', 'Search'],
]

// The menu down the side: pages at the top, settings and your profile at the bottom.
export default function Sidebar({ view, user, onNavigate, onProfile }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const narrow = useNarrow()
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  // M mutes from anywhere, except while typing.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key.toLowerCase() !== 'm' || event.metaKey || event.ctrlKey) return
      if (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return
      saveSetting('sound', !getSettings().sound)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const item = (name, label, onClick, active) => (
    <button key={label} className={active ? 'item active' : 'item'} aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon name={name} />
      <span>{t(label)}</span>
      {name === 'leaderboard' && <em className="soon-badge">{t('Soon')}</em>}
    </button>
  )

  const brand = (
    <button className="brand" onClick={() => onNavigate('home')} aria-label={t('weiqi_zero home')}>
      <Logo />
      <h1>weiqi_zero</h1>
    </button>
  )
  // On a phone: the name and quick switches on top, three pages and "More" below.
  if (narrow) {
    const go = (name) => {
      setMoreOpen(false)
      onNavigate(name)
    }
    return (
      <>
        <header className="topbar">
          {brand}
          <div className="quick">
            <ThemeSwitch />
            {user && (
              <button className="item" aria-label={t('View profile')} onClick={onProfile}>
                <Avatar name={user.username} cat={user.avatar} />
              </button>
            )}
          </div>
        </header>
        <nav className="tabbar" aria-label={t('Pages')}>
          {PAGES.slice(0, 3).map(([name, label]) => item(name, label, () => go(name), view === name))}
          <button className={moreOpen ? 'item active' : 'item'} aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>
            <Icon name="more" />
            <span>{t('More')}</span>
          </button>
        </nav>
        {moreOpen && (
          <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              {item('learn', 'Learn', () => go('learn'))}
              {item('about', 'About Go', () => go('about'))}
              {item('leaderboard', 'Ranked', () => go('leaderboard'))}
              {item('search', 'Search', () => go('search'))}
              {item('settings', 'Settings', () => {
                setMoreOpen(false)
                setSettingsOpen(true)
              })}
              {item('user', user ? 'View profile' : 'Profile', () => {
                setMoreOpen(false)
                onProfile()
              })}
              {item('user', user ? 'Account and security' : 'Log in / Register', () => go('account'))}
            </div>
          </div>
        )}
        {settingsOpen && <SettingsDialog onClose={closeSettings} />}
      </>
    )
  }

  return (
    <>
      <header className="sidebar">
        {brand}
        <nav>
          {PAGES.map(([name, label]) => item(name, label, () => onNavigate(name), view === name))}
        </nav>
        <div className="sidebar-foot">
          <ThemeSwitch />
          {item('settings', 'Settings', () => setSettingsOpen(true))}
          {user ? (
            <button
              className={view === 'profile' ? 'item active' : 'item'}
              aria-label={t('View profile')}
              onClick={onProfile}
            >
              <Avatar name={user.username} cat={user.avatar} />
              <span className="who">
                <strong>{user.username}</strong>
              </span>
            </button>
          ) : (
            <>
            <button className={view === 'profile' ? 'item active' : 'item'} aria-label={t('Profile')} onClick={onProfile}>
              <span className="avatar guest" aria-hidden="true">?</span>
              <span>{t('Profile')}</span>
            </button>
            <button
              className={view === 'account' ? 'item active' : 'item'}
              aria-label={t('Log in / Register')}
              onClick={() => onNavigate('account')}
            >
              <Icon name="user" />
              <span>{t('Log in')}</span>
            </button>
            </>
          )}
        </div>
      </header>
      {settingsOpen && <SettingsDialog onClose={closeSettings} />}
    </>
  )
}
