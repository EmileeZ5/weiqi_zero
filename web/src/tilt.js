// Makes a card lean toward the pointer, as if it were a solid object.
// Spread onto an element: <section {...tilt}>. The CSS turns --rx and --ry
// into a 3D rotation, and --gx and --gy place a highlight under the pointer.

const DEGREES = 7
const NAMES = ['--rx', '--ry', '--gx', '--gy']

export const tilt = {
  onPointerMove(event) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const card = event.currentTarget
    const box = card.getBoundingClientRect()
    // Where the pointer is inside the card, from 0 to 1.
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    card.style.setProperty('--ry', `${((x - 0.5) * DEGREES * 2).toFixed(2)}deg`)
    card.style.setProperty('--rx', `${((0.5 - y) * DEGREES * 2).toFixed(2)}deg`)
    card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`)
    card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`)
  },
  onPointerLeave(event) {
    NAMES.forEach((name) => event.currentTarget.style.removeProperty(name))
  },
}
