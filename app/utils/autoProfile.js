// Picks a break profile from whatever application is in front.

import EventEmitter from 'events'
import log from 'electron-log/main.js'
import { isProfile } from './profiles.js'
import frontmostApp from './frontmostApp.js'

const defaults = {
  mode: 'off', // 'off' leaves every switch to you; 'auto' lets the rules decide
  // each check spawns osascript, at about 130ms; the debounce is what decides
  // how fast a switch happens, so polling faster buys nothing
  pollInterval: 15000,
  // how long a profile must be the one the rules want before it is applied
  debounce: 150000,
  rules: []
}

// a denied Automation prompt fails every poll, so stop rather than log forever
const MAX_FAILURES = 3

// electron-store merges defaults one level deep only, so a preferences file
// containing `autoProfile` at all replaces the whole object.
function autoProfileConfig (settings) {
  const stored = settings.get('autoProfile')
  return Object.assign({}, defaults, (stored && typeof stored === 'object') ? stored : {})
}

// The profile the rules ask for while `app` is frontmost, or null. Compared
// case insensitively; first matching rule wins.
function profileForApp (rules, app) {
  if (!app) return null
  const name = app.toLowerCase()
  for (const rule of Array.isArray(rules) ? rules : []) {
    if (!rule || !isProfile(rule.profile)) continue
    const apps = Array.isArray(rule.apps) ? rule.apps : []
    if (apps.some(candidate => typeof candidate === 'string' && candidate.toLowerCase() === name)) {
      return rule.profile
    }
  }
  return null
}

class AutoProfileManager extends EventEmitter {
  constructor (settings, options = {}) {
    super()
    this.now = options.now || (() => Date.now())
    this.frontmost = options.frontmost || frontmostApp
    this.setInterval = options.setInterval || setInterval
    this.clearInterval = options.clearInterval || clearInterval
    this.platform = options.platform || process.platform
    this.timer = null
    this.pending = null
    this.overridden = false
    this.failures = 0
    // what the last poll saw, so noteManualSwitch can compare without polling
    this.lastSeenApp = null
    this.reinitialize(settings)
  }

  reinitialize (settings) {
    this.settings = settings
    this.stop()
    this.pending = null
    this.failures = 0
    if (autoProfileConfig(settings).mode === 'auto') this.start()
  }

  start () {
    if (this.timer) return
    // System Events is macOS only
    if (this.platform !== 'darwin') {
      log.info('Stretchly: automatic mode switching is macOS only, not starting')
      return
    }
    const { pollInterval } = autoProfileConfig(this.settings)
    this.timer = this.setInterval(() => this.tick(), pollInterval)
    log.info('Stretchly: starting automatic mode switching')
  }

  stop () {
    if (!this.timer) return
    this.clearInterval(this.timer)
    this.timer = null
    log.info('Stretchly: stopping automatic mode switching')
  }

  // A manual switch outranks the rules until the next Long break ends, but
  // only when it contradicts them: choosing the mode they already want, or one
  // they have no opinion on, lifts an override instead of setting one.
  noteManualSwitch (chosen) {
    if (!this.timer) return
    this.pending = null
    const wanted = profileForApp(autoProfileConfig(this.settings).rules, this.lastSeenApp)
    if (wanted === null || wanted === chosen) {
      if (this.overridden) {
        this.overridden = false
        log.info(`Stretchly: manual switch to '${chosen}' agrees with the rules, automatic mode switching resumed`)
      }
      return
    }
    this.overridden = true
    log.info(`Stretchly: manual switch to '${chosen}' overrides the rules (which want '${wanted}' for '${this.lastSeenApp}') until the next Long break ends`)
  }

  clearOverride () {
    if (!this.overridden) return
    this.overridden = false
    this.pending = null
    log.info('Stretchly: automatic mode switching resumed')
  }

  // The profile to switch to now, or null. Separate from tick() so the timing
  // is testable without waiting.
  evaluate (app, at = this.now()) {
    if (this.overridden) return null
    const { rules, debounce } = autoProfileConfig(this.settings)
    const wanted = profileForApp(rules, app)
    // an unmatched app changes nothing, and leaves a pending switch alone
    if (wanted === null) return null
    if (wanted === this.settings.get('activeProfile')) {
      this.pending = null
      return null
    }
    if (!this.pending || this.pending.profile !== wanted) {
      this.pending = { profile: wanted, since: at }
      return null
    }
    if (at - this.pending.since < debounce) return null
    this.pending = null
    return wanted
  }

  async tick () {
    let app
    try {
      app = await this.frontmost()
      this.lastSeenApp = app
      this.failures = 0
    } catch (error) {
      this.failures += 1
      if (this.failures >= MAX_FAILURES) {
        log.warn(`Stretchly: giving up on automatic mode switching after ${this.failures} failed checks (${error.message}). Automation permission may have been denied.`)
        this.stop()
      }
      return
    }
    const profile = this.evaluate(app)
    if (profile) {
      log.info(`Stretchly: '${app}' is frontmost, switching to '${profile}'`)
      this.emit('switchProfile', profile)
    }
  }
}

export { AutoProfileManager, autoProfileConfig, defaults, profileForApp }
export default AutoProfileManager
