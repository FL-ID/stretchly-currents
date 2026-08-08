// Draws the mode change confirmation. The main process owns when it appears
// and for how long; this only animates what it is told.
//
// It shows the icon travelling from the mode you left to the mode you are in,
// and nothing else. The movement is the message, so there is nothing to read.
// The arriving mode's colour is carried by a ring around the outside, leaving
// the icon itself plain against its background so it stays legible whatever
// colour the profile happens to be.

import { SCENE } from './utils/modeScene.js'

const hud = document.querySelector('#hud')
const icon = document.querySelector('#icon')
icon.innerHTML = SCENE

let leavingTimer = null

window.stretchly.onShowModeHud(({ profile, color, subtle }) => {
  clearTimeout(leavingTimer)
  hud.style.setProperty('--mode-color', color || 'transparent')
  hud.classList.toggle('subtle', Boolean(subtle))

  // start from where the previous mode left the scene, then move: arriving
  // and travelling are one gesture rather than two
  hud.classList.remove('leaving')
  hud.offsetWidth // eslint-disable-line no-unused-expressions
  hud.classList.add('visible')
  hud.classList.toggle('dive', profile === 'dive')
})

window.stretchly.onHideModeHud(() => {
  hud.classList.add('leaving')
  hud.classList.remove('visible')
  leavingTimer = setTimeout(() => hud.classList.remove('leaving'), 420)
})
