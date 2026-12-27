// A new screen starts at its top, not wherever the last one was left.
export const toTop = () => {
  document.documentElement.scrollTop = 0
}
