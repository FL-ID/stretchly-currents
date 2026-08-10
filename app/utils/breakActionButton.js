// Presents the break screen's Postpone and Skip controls as one button whose
// label morphs between them.
//
// Upstream ships them as two anchors, never both useful: Postpone while the
// break is young enough to defer, Skip once it is not, and in strict mode
// neither. The two labels differ by a word, so morphing between them reads as
// one label changing, and morphText works on a single element. Both therefore
// live in the first anchor, leaving the second in the document unused, rather
// than editing markup upstream also maintains.

import createTextMorph from './morphText.js'

// what the button can offer; a third state, null, offers neither
const ACTIONS = ['postpone', 'skip']

async function setupBreakActionButton ({ document, i18next, onPostpone, onSkip }) {
  const host = document.querySelector('#postpone')
  const spare = document.querySelector('#close')
  const handlers = { postpone: onPostpone, skip: onSkip }

  // Resolved rather than read back from the markup: HtmlTranslate fills those
  // spans from async callbacks it does not wait for, so they may still be
  // empty, and these are read once.
  const texts = {
    postpone: await i18next.t('break.postpone'),
    skip: await i18next.t('break.skip')
  }
  const sources = {
    postpone: host.querySelector('img').getAttribute('src'),
    skip: spare.querySelector('img').getAttribute('src')
  }

  // kept, so the shortcut hint the renderer fills in later still has a home
  const tip = host.querySelector('.tiptext')

  const label = document.createElement('span')
  label.className = 'break-action-label'
  const iconBox = document.createElement('span')
  iconBox.className = 'break-action-icons'
  const icons = {}
  for (const action of ACTIONS) {
    const icon = document.createElement('img')
    icon.className = 'break-action-icon'
    icon.setAttribute('src', sources[action])
    iconBox.appendChild(icon)
    icons[action] = icon
  }
  host.replaceChildren(label, iconBox, tip)

  // shown and hidden by width from here on, not by display
  host.classList.remove('hidden')
  spare.classList.add('hidden')

  const flushLayout = () => label.offsetWidth
  const morph = createTextMorph(label, { flushLayout })

  // Sized for its wider label, so moving between the two cannot take the
  // button out from under a pointer on its way to being clicked.
  const spacing = parseFloat(document.defaultView.getComputedStyle(host).gap) || 0
  const widest = Math.max(morph.widthOf(texts.postpone), morph.widthOf(texts.skip))
  const fullWidth = Math.ceil(widest + spacing + iconBox.getBoundingClientRect().width)

  // Collapsing has to take the row's gap with it, or the space the button
  // occupied stays behind as a hole between the buttons either side.
  const rowGap = parseFloat(document.defaultView.getComputedStyle(host.parentElement).gap) || 0

  let current = null

  // The box and the icons carry their own transitions, on separate elements,
  // so both have to be held off for a change that should simply be there.
  const apply = (action, animate) => {
    const collapsed = action === null
    const elements = [host, ...ACTIONS.map(name => icons[name])]
    if (!animate) elements.forEach(element => { element.style.transition = 'none' })
    host.style.width = collapsed ? '0px' : `${fullWidth}px`
    host.style.marginRight = collapsed ? `${-rowGap}px` : '0px'
    host.style.opacity = collapsed ? '0' : '1'
    for (const name of ACTIONS) {
      icons[name].style.opacity = name === action ? '1' : '0'
    }
    if (!animate) {
      flushLayout()
      elements.forEach(element => { element.style.transition = '' })
    }
    morph.set(collapsed ? '' : texts[action], animate)
  }

  // called ten times a second by the break's draw loop, so it has to settle.
  // The first action is already on screen when the break opens; only what
  // changes after that is worth animating.
  let appeared = false
  const setAction = (action) => {
    if (action === current) return
    current = action
    apply(action, appeared)
    appeared = true
  }

  host.onclick = () => {
    if (current === null) return
    handlers[current]()
  }

  apply(null, false)
  return setAction
}

export { setupBreakActionButton }
export default setupBreakActionButton
