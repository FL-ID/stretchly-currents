import createTextMorph from './morphText.js'
import { SCENE } from './modeScene.js'
import { otherProfile } from './profiles.js'

// Wires the "Switch to <mode>" button shown on break windows. The switch is
// only requested here: the main process owns the pending state and tells every
// break window about it, so all monitors stay in step.

// must match --morph-duration in css/break.css
const MORPH_MS = 420
// How long the resting label holds before the button collapses to its icon, so
// a cancelled switch passes back through the label the icon stands in for
// rather than dropping straight to it. Counted from the morph landing.
const LINGER_MS = 930

async function setupSwitchModeButton ({
  document, settings, i18next, breaks,
  setTimeout: schedule = setTimeout, clearTimeout: cancel = clearTimeout
}) {
  const button = document.querySelector('#switch-mode')
  const label = button.querySelector('.switch-mode-label')
  const icon = button.querySelector('.switch-mode-icon')
  const tip = button.querySelector('.tiptext')
  icon.innerHTML = SCENE

  const activeProfile = await settings.get('activeProfile')
  const target = otherProfile(activeProfile)
  // Up asks for Surface, down for Dive. Each direction has its own whole
  // sentence: a language that inflects or moves the direction word cannot
  // translate it as an interpolated fragment.
  const towards = (profile) => profile === 'dive' ? 'Down' : 'Up'
  // resolved up front so the label and the scene move in the same frame
  const mode = await i18next.t(`currents:main.profiles.${target}`)
  const texts = {
    resting: await i18next.t('currents:break.switchMode', { mode }),
    pending: await i18next.t('currents:break.switchingMode', { mode }),
    restingTip: await i18next.t(`currents:break.switchModeTip${towards(target)}`),
    pendingTip: await i18next.t(`currents:break.switchModeCancelTip${towards(activeProfile)}`)
  }

  // a postponed break brings its pending switch back with it
  let pending = (await breaks.pendingProfile()) || null

  // forced reflow, so a transition starts from the position just set
  const flushLayout = () => label.offsetWidth

  const morph = createTextMorph(label, { flushLayout })

  // Sized for its longer label, so moving between the two cannot shift the row
  // under the pointer mid-break. Collapsed it is the icon alone.
  let fullWidth = null
  let compactWidth = null
  const measure = () => {
    const style = document.defaultView.getComputedStyle(button)
    const spacing = parseFloat(style.gap) || 0
    const widest = Math.max(morph.widthOf(texts.resting), morph.widthOf(texts.pending))
    compactWidth = Math.ceil(icon.getBoundingClientRect().width)
    fullWidth = Math.ceil(widest + spacing + compactWidth)
  }

  const scene = icon.querySelector('.scene')

  // collapsed to the icon once the break is too far along to postpone; a
  // pending switch outranks that and brings the label back
  let compact = false
  // held while the resting label is on its way out, so the collapse waits
  let lingering = false
  let linger = null

  const stopLingering = () => {
    if (linger !== null) cancel(linger)
    linger = null
    lingering = false
  }

  const render = (animate) => {
    const diving = (pending || activeProfile) === 'dive'
    const collapsed = compact && pending === null && !lingering
    // These transitions are in CSS, so they would otherwise also run on the
    // first paint, sliding the icon and the box into place after the window is
    // shown.
    if (!animate) {
      button.style.transition = 'none'
      if (scene) scene.style.transition = 'none'
    }
    button.classList.toggle('requested', pending !== null)
    if (fullWidth !== null) {
      button.style.width = `${collapsed ? compactWidth : fullWidth}px`
    }
    icon.classList.toggle('dive', diving)
    if (!animate) {
      flushLayout()
      button.style.transition = ''
      if (scene) scene.style.transition = ''
    }
    // textContent, not innerHTML: locale files take contributions
    tip.textContent = pending ? texts.pendingTip : texts.restingTip
    morph.set(collapsed ? '' : (pending ? texts.pending : texts.resting), animate)
  }

  // called ten times a second by the break's draw loop, so it has to settle
  const setCompact = (next) => {
    if (next === compact) return
    compact = next
    // the label is staying, so there is nothing left to pause before
    if (!compact) stopLingering()
    render(true)
  }

  // Without `profile` this toggles: asks for the other mode, or cancels one
  // already pending. Asking for the active mode also cancels.
  const request = (profile) => {
    const wanted = profile || (pending ? activeProfile : otherProfile(activeProfile))
    const next = wanted === activeProfile ? null : wanted
    if (next === pending) return
    breaks.switchProfile(next)
  }

  // authoritative even for this window's own request, so monitors agree
  breaks.onProfileSwitchPending((profile) => {
    const next = profile || null
    if (next === pending) return
    // a cancel pauses on the resting label on its way out; asking for another
    // switch during that pause ends it, since the label is staying either way
    const cancelled = next === null && pending !== null
    pending = next
    stopLingering()
    if (cancelled && compact) {
      lingering = true
      linger = schedule(() => {
        linger = null
        lingering = false
        render(true)
      }, MORPH_MS + LINGER_MS)
    }
    render(true)
  })

  // Measured once the real fonts are in, or the button resizes after the
  // window is shown. The break window is not revealed until this returns, so
  // the wait is invisible; the timeout stops a stalled font holding it shut.
  if (document.fonts) {
    await Promise.race([
      document.fonts.ready,
      new Promise(resolve => setTimeout(resolve, 500))
    ])
  }
  measure()
  render(false)
  button.onclick = () => request()
  return { request, setCompact }
}

export { setupSwitchModeButton, LINGER_MS, MORPH_MS }
export default setupSwitchModeButton
