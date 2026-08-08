import createTextMorph from './morphText.js'
import { SCENE } from './modeScene.js'
import { otherProfile } from './profiles.js'

// Wires the "Switch to <mode>" button shown on break windows. The switch is
// only requested here: the main process owns the pending state and tells every
// break window about it, so all monitors stay in step.

async function setupSwitchModeButton ({ document, settings, i18next, breaks }) {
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

  // Sized for its longer label and never resized, so the row cannot shift
  // under the pointer mid-break.
  const fixWidth = () => {
    const style = document.defaultView.getComputedStyle(button)
    const spacing = parseFloat(style.gap) || 0
    const widest = Math.max(morph.widthOf(texts.resting), morph.widthOf(texts.pending))
    button.style.width = `${Math.ceil(widest + spacing + icon.getBoundingClientRect().width)}px`
  }

  const scene = icon.querySelector('.scene')

  const render = (animate) => {
    const diving = (pending || activeProfile) === 'dive'
    button.classList.toggle('requested', pending !== null)
    // The scene's transition is in CSS, so it would also run on the first
    // paint, sliding the icon into position after the window is shown.
    if (!animate && scene) scene.style.transition = 'none'
    icon.classList.toggle('dive', diving)
    if (!animate && scene) {
      flushLayout()
      scene.style.transition = ''
    }
    // textContent, not innerHTML: locale files take contributions
    tip.textContent = pending ? texts.pendingTip : texts.restingTip
    morph.set(pending ? texts.pending : texts.resting, animate)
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
    pending = next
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
  fixWidth()
  render(false)
  button.onclick = () => request()
  return request
}

export { setupSwitchModeButton }
export default setupSwitchModeButton
