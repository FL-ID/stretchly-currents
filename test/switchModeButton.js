// @vitest-environment jsdom
import { vi } from 'vitest'
import { expect } from 'chai'
import { setupSwitchModeButton, LINGER_MS, MORPH_MS } from '../app/utils/switchModeButton'

function build (activeProfile, pendingProfile = null) {
  document.body.innerHTML = `
    <a id="switch-mode">
      <span class="switch-mode-label"></span>
      <span class="switch-mode-icon"></span>
      <span class="tiptext"></span>
    </a>`

  const listeners = []
  const breaks = {
    switchProfile: vi.fn(),
    pendingProfile: async () => pendingProfile,
    onProfileSwitchPending: (callback) => listeners.push(callback)
  }

  // a clock the test drives, so the pause before the label collapses can be
  // asserted on without waiting it out
  const scheduled = new Map()
  let nextId = 1

  return {
    breaks,
    broadcast: (profile) => listeners.forEach(callback => callback(profile)),
    delays: () => [...scheduled.values()].map(timer => timer.ms),
    elapse: () => {
      const due = [...scheduled.values()]
      scheduled.clear()
      due.forEach(timer => timer.fn())
    },
    options: {
      document,
      settings: { get: async () => activeProfile },
      i18next: {
        t: async (key, options) => key === 'currents:main.profiles.dive'
          ? 'Dive'
          : key === 'currents:main.profiles.surface' ? 'Surface' : `${key}:${options?.mode ?? ''}`
      },
      breaks,
      setTimeout: (fn, ms) => {
        const id = nextId++
        scheduled.set(id, { fn, ms })
        return id
      },
      clearTimeout: (id) => scheduled.delete(id)
    }
  }
}

// what is actually readable: the shared head, the incoming run, the shared
// tail. The outgoing run is still in the DOM but fading out.
const label = () => ['.head', '.in', '.tail']
  .map(part => document.querySelector(`.switch-mode-label ${part}`).textContent).join('')
const diving = () => document.querySelector('.switch-mode-icon').classList.contains('dive')
const requested = () => document.querySelector('#switch-mode').classList.contains('requested')

describe('switchModeButton', function () {
  it('offers the other profile when nothing is pending', async function () {
    const { options } = build('surface')
    await setupSwitchModeButton(options)

    expect(label()).to.equal('currents:break.switchMode:Dive')
    expect(diving()).to.equal(false)
    expect(requested()).to.equal(false)
  })

  it('opens showing a switch that a postponed break brought with it', async function () {
    const { options } = build('surface', 'dive')
    await setupSwitchModeButton(options)

    expect(label()).to.contain('break.switchingMode:Dive')
    expect(diving()).to.equal(true)
    expect(requested()).to.equal(true)
  })

  it('asks the main process rather than changing state on its own', async function () {
    const { options, breaks } = build('surface')
    const { request } = await setupSwitchModeButton(options)

    await request('dive')

    expect(breaks.switchProfile).toHaveBeenCalledWith('dive')
    // the window waits to be told, so every monitor changes together
    expect(label()).to.equal('currents:break.switchMode:Dive')
    expect(requested()).to.equal(false)
  })

  it('shows the pending switch when the main process broadcasts it', async function () {
    const { options, broadcast } = build('surface')
    await setupSwitchModeButton(options)

    broadcast('dive')

    expect(label()).to.contain('break.switchingMode:Dive')
    expect(diving()).to.equal(true)
    expect(requested()).to.equal(true)
  })

  it('follows a broadcast that came from another window', async function () {
    const { options, broadcast, breaks } = build('surface')
    await setupSwitchModeButton(options)

    broadcast('dive')
    expect(diving()).to.equal(true)

    broadcast(null)
    expect(diving()).to.equal(false)
    expect(requested()).to.equal(false)
    // it never echoed anything back to the main process
    expect(breaks.switchProfile).not.toHaveBeenCalled()
  })

  it('cancels a pending switch when clicked again', async function () {
    const { options, breaks, broadcast } = build('surface')
    const { request } = await setupSwitchModeButton(options)

    broadcast('dive')
    await request()

    // clicking undoes a click, the same way swiping back undoes a swipe
    expect(breaks.switchProfile).toHaveBeenCalledWith(null)
  })

  it('cancels a pending switch when asked for the profile already active', async function () {
    const { options, breaks, broadcast } = build('surface')
    const { request } = await setupSwitchModeButton(options)

    broadcast('dive')
    await request('surface')

    expect(breaks.switchProfile).toHaveBeenCalledWith(null)
  })

  it('does not ask twice for the same profile', async function () {
    const { options, breaks, broadcast } = build('surface')
    const { request } = await setupSwitchModeButton(options)

    broadcast('dive')
    await request('dive')

    expect(breaks.switchProfile).not.toHaveBeenCalled()
  })

  it('collapses to the icon alone once the break is too far along', async function () {
    const { options } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)

    expect(label()).to.equal('')
    // still the active mode's scene: the icon is all that is left to say it
    expect(diving()).to.equal(false)
  })

  it('brings the label back for a switch asked for after it collapsed', async function () {
    const { options, broadcast } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)
    expect(label()).to.equal('')

    // what happens when the break ends outranks the collapse
    broadcast('dive')

    expect(label()).to.contain('break.switchingMode:Dive')
    expect(requested()).to.equal(true)
  })

  it('stops at the resting label on its way back to the icon', async function () {
    const { options, broadcast, elapse } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)
    broadcast('dive')
    broadcast(null)

    // not straight back to the icon: it passes through the label first
    expect(label()).to.equal('currents:break.switchMode:Dive')
    expect(requested()).to.equal(false)

    elapse()

    expect(label()).to.equal('')
  })

  it('holds that label long enough to read, and no longer', async function () {
    const { options, broadcast, delays } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)
    broadcast('dive')
    broadcast(null)

    // the pause is counted from the morph landing
    expect(delays()).to.deep.equal([MORPH_MS + LINGER_MS])
    expect(LINGER_MS).to.be.greaterThan(MORPH_MS)
    expect(MORPH_MS + LINGER_MS).to.be.lessThan(2000)
  })

  it('ends the pause early for a switch asked for during it', async function () {
    const { options, broadcast, delays, elapse } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)
    broadcast('dive')
    broadcast(null)
    broadcast('dive')

    expect(label()).to.contain('break.switchingMode:Dive')
    // and the collapse it was waiting on is gone, not merely overruled
    expect(delays()).to.deep.equal([])

    elapse()

    expect(label()).to.contain('break.switchingMode:Dive')
  })

  it('collapses without a pause when the threshold is simply crossed', async function () {
    const { options, delays } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    // nothing was cancelled, so there is nothing to explain
    setCompact(true)

    expect(label()).to.equal('')
    expect(delays()).to.deep.equal([])
  })

  it('abandons the pause if the label is wanted again anyway', async function () {
    const { options, broadcast, delays } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    setCompact(true)
    broadcast('dive')
    broadcast(null)
    // a postponed break reopening, say: the label is staying either way
    setCompact(false)

    expect(label()).to.equal('currents:break.switchMode:Dive')
    expect(delays()).to.deep.equal([])
  })

  it('ignores a collapse it is already in, so the draw loop can call it freely', async function () {
    const { options, broadcast } = build('surface')
    const { setCompact } = await setupSwitchModeButton(options)

    broadcast('dive')
    setCompact(true)
    // a pending switch is showing, and repeated calls must not disturb it
    setCompact(true)
    setCompact(true)

    expect(label()).to.contain('break.switchingMode:Dive')
  })
})
