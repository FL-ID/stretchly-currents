// A brief on screen confirmation that the mode changed.
//
// Not a system notification: macOS suppresses those during Do Not Disturb and
// Focus, which is when someone is most likely to be switching modes.

import { BrowserWindow, screen } from 'electron'
import log from 'electron-log/main.js'
import { join } from 'node:path'

// The disc matches the battery ring in the system's Bluetooth popup: 36pt
// across, 4pt thick, framed by one ring's width of background. The padding
// around it is room for the shadow, which is drawn outside the element and so
// would be clipped by the window edge.
const DISC = 44
const PAD = 16
const WIDTH = DISC + PAD * 2
const HEIGHT = DISC + PAD * 2
// puts the disc 40pt from the top of the screen, where system popovers sit
const GAP = 10
const MARGIN = 16
// A shortcut leaves nothing on screen to confirm itself; a menu or an
// automatic switch does. Both must outlast the 620ms the icon takes to travel.
const VISIBLE_MS = { loud: 1500, quiet: 1100 }
// must match the leaving transition in css/mode-hud.css
const FADE_MS = 420

// Whether the change has already shown itself, and so needs no confirmation.
// A break screen carries its own switch control, and 'break' is the switch it
// asked for, applied once those windows have closed. The menu bar dot answers
// for a switch made from the menu, but only when it is being drawn at all.
function shouldSuppress ({ source, trayModeIndicator = false, breakOnScreen = false }) {
  if (source === 'break') return true
  if (source === 'menu') return trayModeIndicator
  return breakOnScreen
}

class ModeHud {
  constructor ({ preload, page } = {}) {
    this.preload = preload
    this.page = page
    this.window = null
    this.timer = null
  }

  // Destroyed between appearances rather than hidden. An always-on-top window
  // belonging to the app interferes with macOS moving a kiosk break window
  // into a Space of its own, and a hidden window still exists.
  _create () {
    this.window = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      // Not `vibrancy`, which would give the real system material: an
      // NSVisualEffectView fills the window's rectangle and sits behind the
      // web contents, so it cannot be masked into a circle. The CSS
      // approximates it instead.
      type: 'panel',
      webPreferences: { preload: this.preload, sandbox: false }
    })
    this.window.setAlwaysOnTop(true, 'floating')
    // Deliberately not setVisibleOnAllWorkspaces: a CanJoinAllSpaces window
    // ejects a kiosk break window from its Space. See the same warning in
    // main.js where break windows are created.
    this.window.setIgnoreMouseEvents(true)
    // a window shown before its page loads is placed by the system and then
    // has to be moved, which shows as a flash on the wrong screen
    this.ready = new Promise(resolve => {
      this.window.webContents.once('did-finish-load', resolve)
    })
    this.window.loadURL(`file://${this.page}`)
    this.window.on('closed', () => { this.window = null })
  }

  // Hung beneath the menu bar icon, which shows the active mode the rest of
  // the time. Falls back to the top corner of the cursor's display when there
  // is no tray icon to hang from.
  _position (anchor) {
    const anchored = anchor && anchor.width > 0
    const display = anchored
      ? screen.getDisplayNearestPoint({
        x: Math.round(anchor.x + anchor.width / 2),
        y: Math.round(anchor.y + anchor.height / 2)
      })
      : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const area = display.workArea

    let x, y
    if (anchored) {
      x = Math.round(anchor.x + anchor.width / 2 - WIDTH / 2)
      y = Math.round(anchor.y + anchor.height + GAP - PAD)
    } else {
      x = Math.round(area.x + area.width - WIDTH - MARGIN + PAD)
      y = Math.round(area.y + MARGIN - PAD)
    }
    // clamps the disc rather than the window: the padding is transparent and
    // may overlap the menu bar
    const edge = 4 - PAD
    x = Math.min(Math.max(x, area.x + edge), area.x + area.width - WIDTH - edge)
    y = Math.min(Math.max(y, area.y + edge), area.y + area.height - HEIGHT - edge)

    this.window.setBounds({ x, y, width: WIDTH, height: HEIGHT })
    return display.id
  }

  // `suppressed` when a break is on screen: it carries its own switch control,
  // and nothing belongs over a kiosk window.
  async show ({ profile, color, source = 'shortcut', suppressed = false, anchor = null }) {
    if (suppressed) return
    if (!this.window || this.window.isDestroyed()) this._create()
    const subtle = source !== 'shortcut'
    const window = this.window
    await this.ready
    // a break may have started, or the app quit, while the page loaded
    if (window !== this.window || window.isDestroyed()) return

    const displayId = this._position(anchor)
    window.webContents.send('show-mode-hud', { profile, color, subtle })
    window.showInactive()
    // placed again once shown, which is when a window manager decides where it
    // belongs
    this._position(anchor)
    const bounds = window.getBounds()
    log.info(`Stretchly: showing mode HUD for '${profile}' on display ${displayId}, disc top ${bounds.y + PAD}pt`)

    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.hide(), VISIBLE_MS[subtle ? 'quiet' : 'loud'])
  }

  hide () {
    clearTimeout(this.timer)
    this.timer = null
    if (!this.window || this.window.isDestroyed()) return
    this.window.webContents.send('hide-mode-hud')
    this.timer = setTimeout(() => this.destroy(), FADE_MS)
  }

  destroy () {
    clearTimeout(this.timer)
    this.timer = null
    if (this.window && !this.window.isDestroyed()) this.window.destroy()
    this.window = null
    this.ready = null
  }
}

function createModeHud (dirname) {
  return new ModeHud({
    preload: join(dirname, './mode-hud-preload.mjs'),
    page: join(dirname, '/mode-hud.html')
  })
}

export { ModeHud, VISIBLE_MS, createModeHud, shouldSuppress }
export default createModeHud
