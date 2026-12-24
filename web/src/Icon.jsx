// Line icons, all drawn on the same 24 x 24 grid.
const PATHS = {
  play: <><circle cx="9" cy="12" r="6" fill="currentColor" stroke="none" /><circle cx="16" cy="12" r="5.25" /></>,
  puzzles: <path d="M9 4.5a2 2 0 0 1 4 0V6h4a1 1 0 0 1 1 1v4h1.5a2 2 0 0 1 0 4H18v4a1 1 0 0 1-1 1h-4v-1.5a2 2 0 0 0-4 0V20H5a1 1 0 0 1-1-1v-4h1.5a2 2 0 0 0 0-4H4V7a1 1 0 0 1 1-1h4V4.5Z" />,
  games: <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500Zm0 0v13" />,
  learn: <path d="M12 4 2.500 9 12 14l9.500-5L12 4ZM6 11v5c3.500 2.700 8.500 2.700 12 0v-5M21.500 9v6" />,
  about: <><circle cx="12" cy="12" r="8.500" /><path d="M12 11v5.500M12 7.700h.01" /></>,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  leaderboard: <path d="M5 20v-7h4v7M10 20V4h4v16M15 20V9h4v11M3 20h18" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800" /><circle cx="12" cy="12" r="6.500" /></>,
  sound: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500H4Zm11.500-.5a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />,
  muted: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500H4Zm12 0 5 5m0-5-5 5" />,
  home: <path d="M4 11.500 12 4.500l8 7M6 10v10h4.500v-5.500h3V20H18V10" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  resign: <path d="M6 21V4m0 1h11l-2.500 4 2.500 4H6" />,
  draw: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" /></>,
  user: <><circle cx="12" cy="8.500" r="3.500" /><path d="M5 20c.8-3.700 3.600-5.500 7-5.500s6.200 1.800 7 5.500" /></>,
}

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}
