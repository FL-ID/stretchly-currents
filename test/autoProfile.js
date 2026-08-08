import { vi } from 'vitest'
import { expect } from 'chai'
import { AutoProfileManager, autoProfileConfig, profileForApp } from '../app/utils/autoProfile'

const RULES = [
  { apps: ['Terminal', 'Xcode'], profile: 'dive' },
  { apps: ['Mail', 'Safari'], profile: 'surface' }
]

// a stand in for electron-store, with the same shallow merge of defaults
function fakeSettings (autoProfile, activeProfile = 'surface') {
  const store = { autoProfile, activeProfile }
  return { get: (key) => store[key], set: (key, value) => { store[key] = value } }
}

function build (overrides = {}, activeProfile = 'surface') {
  const settings = fakeSettings(
    Object.assign({ mode: 'off', debounce: 1000, rules: RULES }, overrides),
    activeProfile
  )
  return new AutoProfileManager(settings, {
    platform: 'darwin',
    setInterval: () => 'timer',
    clearInterval: () => {},
    frontmost: async () => null
  })
}

describe('profileForApp', function () {
  it('matches an app named in a rule', function () {
    expect(profileForApp(RULES, 'Terminal')).to.equal('dive')
    expect(profileForApp(RULES, 'Safari')).to.equal('surface')
  })

  it('ignores case, since the name comes back however macOS spells it', function () {
    expect(profileForApp(RULES, 'terminal')).to.equal('dive')
  })

  it('returns null for an app no rule mentions', function () {
    expect(profileForApp(RULES, 'Finder')).to.equal(null)
    expect(profileForApp(RULES, null)).to.equal(null)
  })

  it('survives a hand edited rules list', function () {
    expect(profileForApp('not an array', 'Terminal')).to.equal(null)
    expect(profileForApp([null, { profile: 'nonsense', apps: ['Terminal'] }], 'Terminal')).to.equal(null)
    expect(profileForApp([{ profile: 'dive' }], 'Terminal')).to.equal(null)
  })

  it('takes the first rule when two name the same app', function () {
    const rules = [{ apps: ['Code'], profile: 'dive' }, { apps: ['Code'], profile: 'surface' }]
    expect(profileForApp(rules, 'Code')).to.equal('dive')
  })
})

describe('autoProfileConfig', function () {
  // electron-store merges defaults at the top level only, so a preferences
  // file naming autoProfile at all replaces the whole object
  it('fills in keys the preferences file left out', function () {
    const settings = fakeSettings({ rules: RULES })
    const config = autoProfileConfig(settings)

    expect(config.mode).to.equal('off')
    expect(config.debounce).to.equal(150000)
    expect(config.pollInterval).to.equal(15000)
    expect(config.rules).to.deep.equal(RULES)
  })

  it('falls back entirely when the key is missing or not an object', function () {
    expect(autoProfileConfig(fakeSettings(undefined)).mode).to.equal('off')
    expect(autoProfileConfig(fakeSettings('auto')).mode).to.equal('off')
  })
})

describe('AutoProfileManager', function () {
  it('does not switch until the profile has been wanted for the whole debounce', function () {
    const manager = build()

    expect(manager.evaluate('Terminal', 0)).to.equal(null)
    expect(manager.evaluate('Terminal', 999)).to.equal(null)
    expect(manager.evaluate('Terminal', 1000)).to.equal('dive')
  })

  it('starts the clock again when the wanted profile changes', function () {
    const manager = build()

    manager.evaluate('Terminal', 0)
    // back to something asking for the profile already active
    expect(manager.evaluate('Mail', 500)).to.equal(null)
    expect(manager.evaluate('Terminal', 1000)).to.equal(null)
    expect(manager.evaluate('Terminal', 2000)).to.equal('dive')
  })

  it('leaves a switch in progress alone when an unmatched app comes forward', function () {
    const manager = build()

    manager.evaluate('Terminal', 0)
    // a glance at Finder should not cost you your place
    expect(manager.evaluate('Finder', 500)).to.equal(null)
    expect(manager.evaluate('Terminal', 1000)).to.equal('dive')
  })

  it('does nothing when the rules ask for the profile already active', function () {
    const manager = build({}, 'dive')

    expect(manager.evaluate('Terminal', 0)).to.equal(null)
    expect(manager.evaluate('Terminal', 5000)).to.equal(null)
  })

  it('stays quiet while a manual switch is overriding it', function () {
    const manager = build({ mode: 'auto' })
    manager.lastSeenApp = 'Terminal'
    // the rules want dive for Terminal, so choosing surface contradicts them
    manager.noteManualSwitch('surface')

    expect(manager.overridden).to.equal(true)
    expect(manager.evaluate('Terminal', 0)).to.equal(null)
    expect(manager.evaluate('Terminal', 10000)).to.equal(null)
  })

  // agreement, not an override: the rules already want dive for Terminal
  it('does not override when the choice agrees with the rules', function () {
    const manager = build({ mode: 'auto' })
    manager.lastSeenApp = 'Terminal'
    manager.noteManualSwitch('dive')

    expect(manager.overridden).to.equal(false)
  })

  it('does not override when no rule mentions what is in front', function () {
    const manager = build({ mode: 'auto' })
    manager.lastSeenApp = 'Finder'
    manager.noteManualSwitch('dive')

    expect(manager.overridden).to.equal(false)
  })

  it('lifts an existing override when the choice comes back to the rules', function () {
    const manager = build({ mode: 'auto' })
    manager.lastSeenApp = 'Terminal'
    manager.noteManualSwitch('surface')
    expect(manager.overridden).to.equal(true)

    manager.noteManualSwitch('dive')
    expect(manager.overridden).to.equal(false)
  })

  it('takes over again once the Long break has cleared the override', function () {
    const manager = build({ mode: 'auto' })
    manager.lastSeenApp = 'Terminal'
    manager.noteManualSwitch('surface')
    manager.evaluate('Terminal', 0)
    manager.clearOverride()

    expect(manager.overridden).to.equal(false)
    // the override cleared the pending switch too, so the debounce starts over
    expect(manager.evaluate('Terminal', 1000)).to.equal(null)
    expect(manager.evaluate('Terminal', 2000)).to.equal('dive')
  })

  it('does not treat a manual switch as an override while it is not running', function () {
    const manager = build()
    manager.lastSeenApp = 'Terminal'
    manager.noteManualSwitch('surface')

    expect(manager.overridden).to.equal(false)
  })

  it('emits the profile once the debounce has passed', async function () {
    let at = 0
    const settings = fakeSettings({ mode: 'auto', debounce: 1000, rules: RULES })
    const manager = new AutoProfileManager(settings, {
      platform: 'darwin',
      setInterval: () => 'timer',
      clearInterval: () => {},
      now: () => at,
      frontmost: async () => 'Terminal'
    })
    const switched = vi.fn()
    manager.on('switchProfile', switched)

    await manager.tick()
    expect(switched).not.toHaveBeenCalled()

    at = 1000
    await manager.tick()
    expect(switched).toHaveBeenCalledWith('dive')
  })

  it('gives up rather than logging a denied permission for ever', async function () {
    const settings = fakeSettings({ mode: 'auto', rules: RULES })
    const manager = new AutoProfileManager(settings, {
      platform: 'darwin',
      setInterval: () => 'timer',
      clearInterval: () => {},
      frontmost: async () => { throw new Error('not authorised') }
    })

    await manager.tick()
    await manager.tick()
    expect(manager.timer).to.not.equal(null)
    await manager.tick()
    expect(manager.timer).to.equal(null)
  })

  it('is not started anywhere but macOS', function () {
    const settings = fakeSettings({ mode: 'auto', rules: RULES })
    const manager = new AutoProfileManager(settings, {
      platform: 'win32',
      setInterval: () => 'timer',
      clearInterval: () => {},
      frontmost: async () => 'Terminal'
    })

    expect(manager.timer).to.equal(null)
  })

  it('is not started when the mode is off', function () {
    expect(build().timer).to.equal(null)
    expect(build({ mode: 'auto' }).timer).to.not.equal(null)
  })
})
