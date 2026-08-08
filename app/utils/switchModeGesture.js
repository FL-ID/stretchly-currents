// Two finger swipe on a break window to pick a profile: up for Surface, down
// for Dive. macOS delivers this as scrolling rather than as a swipe gesture,
// and keeps sending momentum events after the fingers lift, so the movement is
// accumulated and then ignored for a moment once a swipe has counted.

// a deliberate swipe accumulates well past this
const THRESHOLD = 600
const IDLE_RESET = 200
const COOLDOWN = 700

// Up asks for Surface and down for Dive. Which sign of deltaY means "up"
// depends on how the trackpad is set up, and the system preference cannot be
// trusted to answer that: third-party utilities flip the events after
// macOS has had its say, and can treat a trackpad and a mouse differently. So
// this is the user's call, not something to detect.
function createSwipeDetector ({
  now = () => Date.now(),
  threshold = THRESHOLD,
  idleReset = IDLE_RESET,
  cooldown = COOLDOWN,
  reverseSwipeDirection = false
} = {}) {
  let accumulated = 0
  let lastEventAt = null
  let triggeredAt = null

  // returns the profile a completed swipe asks for, or null
  return (deltaY, deltaX = 0) => {
    const at = now()
    const idle = lastEventAt === null || at - lastEventAt > idleReset
    lastEventAt = at
    if (idle) accumulated = 0
    if (triggeredAt !== null && at - triggeredAt < cooldown) return null
    if (Math.abs(deltaX) >= Math.abs(deltaY)) return null

    accumulated += deltaY
    if (Math.abs(accumulated) < threshold) return null

    const profile = (accumulated > 0) !== reverseSwipeDirection ? 'surface' : 'dive'
    accumulated = 0
    triggeredAt = at
    return profile
  }
}

function setupSwitchModeGesture ({ target, onSwipe, ...options }) {
  const detect = createSwipeDetector(options)
  target.addEventListener('wheel', (event) => {
    const profile = detect(event.deltaY, event.deltaX)
    if (profile) onSwipe(profile)
  }, { passive: true })
}

export { createSwipeDetector }
export default setupSwitchModeGesture
