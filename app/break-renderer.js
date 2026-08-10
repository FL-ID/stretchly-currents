import HtmlTranslate from './utils/htmlTranslate.js'
import applyBreakHealthEffect from './utils/breakHealthEffect.js'
import createRunOnce from './utils/runOnce.js'
import setupSwitchModeButton from './utils/switchModeButton.js'
import setupBreakActionButton from './utils/breakActionButton.js'
import setupSwitchModeGesture from './utils/switchModeGesture.js'
import './platform.js'

window.onload = async (event) => {
  const [idea, started, duration, strictMode, postpone,
    postponePercent, backgroundColor, danger, breakHealthMode] = await window.breaks.sendBreakData()

  document.ondragover = event =>
    event.preventDefault()

  document.ondrop = event =>
    event.preventDefault()

  if (new URLSearchParams(window.location.search).get('blank') === '1') {
    document.body.style.backgroundColor = backgroundColor
    document.querySelector('.breaks').style.display = 'none'
    await window.breaks.signalLoaded()
    return
  }

  const mainColor = await window.settings.get('mainColor')

  new HtmlTranslate(document).translate()
  applyBreakHealthEffect(danger, breakHealthMode, mainColor)

  const runOnce = createRunOnce()

  // not a runOnce action: it takes effect once the break ends, and leaves the
  // window open in the meantime
  const { request: requestSwitchMode, setCompact } = await setupSwitchModeButton({
    document,
    settings: window.settings,
    i18next: window.i18next,
    breaks: window.breaks
  })

  // after the switch mode button, which waits for the real fonts: both measure
  // their labels, and one measured in a fallback face comes out the wrong width
  const setBreakAction = await setupBreakActionButton({
    document,
    i18next: window.i18next,
    onPostpone: runOnce(() => window.breaks.postponeBreak()),
    onSkip: runOnce(() => window.breaks.finishBreak(manualAwaiting))
  })

  setupSwitchModeGesture({
    target: window,
    onSwipe: requestSwitchMode,
    reverseSwipeDirection: await window.settings.get('reverseSwipeDirection')
  })

  document.querySelector('.break-idea').innerHTML = window.breaks.sanitizeIdea(idea[0])
  document.querySelector('.break-text').innerHTML = window.breaks.sanitizeIdea(idea[1])

  document.querySelectorAll('.break-idea a, .break-text a').forEach(a => {
    a.onclick = (event) => {
      event.preventDefault()
      window.electronApi.openExternal(a.href)
    }
  })

  document.querySelectorAll('.break-idea img, .break-text img').forEach(async img => {
    const src = img.getAttribute('src') || ''
    const resolved = await window.electronApi.resolveLocalImage(src)
    if (resolved) {
      img.src = resolved
    } else {
      img.remove()
    }
  })

  const progress = document.querySelector('#progress')
  const progressTime = document.querySelector('#progress-time')
  const manualFinishElement = document.querySelector('#finish')
  document.body.classList.add(mainColor.substring(1))
  document.body.style.backgroundColor = backgroundColor

  document.querySelectorAll('a:not(#switch-mode) .tiptext').forEach(async tt => {
    const keyboardShortcut = await window.settings.get('endBreakShortcut')
    tt.innerHTML = window.utils.formatKeyboardShortcut(keyboardShortcut)
  })

  let manualAwaiting = false

  const locale = await window.settings.get('language')
  const showCurrentTime = await window.settings.get('currentTimeInBreaks')
  const currentTimeElement = showCurrentTime ? document.querySelector('.breaks > :last-child') : null

  manualFinishElement.onclick = runOnce(() => window.breaks.finishBreak(manualAwaiting))

  let lastShownSecond = null

  // The bar is its own job, because it is the only thing here that changes
  // continuously. Everything else — the remaining time, which buttons are
  // shown — changes once a second at most, so the loop below runs ten times a
  // second and this runs every frame. At ten times a second a tick moves the
  // bar half a percent on a 20 second Mini break, which reads as stepping.
  const drawProgress = () => {
    const passed = Date.now() - started
    if (passed < duration) {
      progress.value = (100 - passed / duration * 100) * progress.max / 100
    }
  }

  const animateProgress = () => {
    // manual await zeroes the bar and holds it there
    if (!manualAwaiting) drawProgress()
    window.requestAnimationFrame(animateProgress)
  }

  // Called once before the window is allowed to show, so the progress bar, its
  // remaining time and the buttons are all in place when it appears rather
  // than arriving on the first tick.
  const draw = async () => {
    if (showCurrentTime) {
      currentTimeElement.innerHTML = (new Date()).toLocaleTimeString()
    }
    const now = Date.now()
    const passed = now - started
    const currentSecond = Math.floor(passed / 1000)
    const secondChanged = currentSecond !== lastShownSecond
    lastShownSecond = currentSecond
    if (!manualAwaiting) {
      if (passed < duration) {
        const passedPercent = passed / duration * 100
        if (window.utils.canPostpone(postpone, passedPercent, postponePercent)) {
          setBreakAction('postpone')
        } else if (window.utils.canSkip(strictMode, postpone, passedPercent, postponePercent)) {
          setBreakAction('skip')
        } else {
          setBreakAction(null)
        }
        // read from the clock rather than canPostpone, which is false for the
        // whole of a break that cannot be postponed at all
        setCompact(passedPercent > postponePercent)
        drawProgress()
        if (secondChanged) {
          progressTime.innerHTML = await window.utils.formatTimeRemaining(duration - passed, locale)
        }
      }
    } else {
      if (secondChanged) {
        progressTime.innerHTML = await window.utils.formatElapsedDuration(passed, locale)
      }
    }
  }

  await draw()
  setInterval(draw, 100)
  animateProgress()

  window.breaks.onEnterManualAwait(async (which) => {
    if (which !== 'break' || manualAwaiting) return
    manualAwaiting = true
    progress.value = 0
    progressTime.classList.remove('hidden')
    setBreakAction(null)
    manualFinishElement.classList.remove('hidden')
    progressTime.innerHTML = await window.utils.formatElapsedDuration(Date.now() - started, locale)
  })

  await window.breaks.signalLoaded()
}
