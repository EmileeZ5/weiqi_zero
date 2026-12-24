// The choices offered when starting a game, shared by the home and Play screens.

import { t } from './i18n.js'
export const SIZES = [
  [9, '9 × 9'],
  [13, '13 × 13'],
  [19, '19 × 19'],
]
export const COLOURS = [
  ['black', 'Black'],
  ['white', 'White'],
]

// A row of choices where one is picked, like the switches on a phone.
export function Segmented({ name, legend, options, value, onChange, notes }) {
  return (
    <fieldset className="segmented">
      <legend>{t(legend)}</legend>
      <div>
        {options.map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>
              {t(label)}
              {notes?.[option] && <small aria-hidden="true">{t(notes[option])}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Simple line drawings, all in one style.
export const ICONS = {
  local: (
    <>
      <circle cx="9" cy="12" r="6" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="5.25" />
    </>
  ),
  online: (
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  ),
  ai: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="3" />
      <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
    </>
  ),
}
