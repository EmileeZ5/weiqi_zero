// Home screen cards lean towards the mouse. One handler on the page does it for
// every element with the class "tilt"; CSS reads the two angles.
const MAX = 7 // degrees

const card = (event) => event.target.closest?.('.tilt')

export function tiltMove(event) {
  const el = card(event)
  if (!el || event.pointerType === 'touch') return
  const box = el.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width - 0.5
  const y = (event.clientY - box.top) / box.height - 0.5
  el.style.setProperty('--ry', `${(x * MAX * 2).toFixed(2)}deg`)
  el.style.setProperty('--rx', `${(-y * MAX * 2).toFixed(2)}deg`)
  el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`)
  el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`)
}

export function tiltLeave(event) {
  const el = card(event)
  if (!el || el.contains(event.relatedTarget)) return
  for (const name of ['--rx', '--ry', '--mx', '--my']) el.style.removeProperty(name)
}
