// Fades a window in from nothing.
//
// Only needed when a break covers the screen without taking a Space of its
// own: setKiosk is animated by macOS, setSimpleFullScreen is not.

const DURATION = 220
const STEP = 16

// The window must already be at zero opacity, or it flashes solid first.
function fadeWindowIn (window, { duration = DURATION, step = STEP, now = () => Date.now(), setInterval: schedule = setInterval, clearInterval: cancel = clearInterval } = {}) {
  if (!window || window.isDestroyed()) return null
  const started = now()
  const timer = schedule(() => {
    if (!window || window.isDestroyed()) {
      cancel(timer)
      return
    }
    const t = Math.min(1, (now() - started) / duration)
    window.setOpacity(1 - (1 - t) * (1 - t))
    if (t >= 1) cancel(timer)
  }, step)
  return timer
}

export { fadeWindowIn, DURATION }
export default fadeWindowIn
