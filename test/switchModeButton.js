// @vitest-environment jsdom
import { vi } from 'vitest'
import { expect } from 'chai'
import { setupSwitchModeButton } from '../app/utils/switchModeButton'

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

  return {
    breaks,
    broadcast: (profile) => listeners.forEach(callback => callback(profile)),
    options: {
      document,
      settings: { get: async () => activeProfile },
      i18next: {
        t: async (key, options) => key === 'currents:main.profiles.dive'
          ? 'Dive'
          : key === 'currents:main.profiles.surface' ? 'Surface' : `${key}:${options?.mode ?? ''}`
      },
      breaks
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
    const request = await setupSwitchModeButton(options)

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
    const request = await setupSwitchModeButton(options)

    broadcast('dive')
    await request()

    // clicking undoes a click, the same way swiping back undoes a swipe
    expect(breaks.switchProfile).toHaveBeenCalledWith(null)
  })

  it('cancels a pending switch when asked for the profile already active', async function () {
    const { options, breaks, broadcast } = build('surface')
    const request = await setupSwitchModeButton(options)

    broadcast('dive')
    await request('surface')

    expect(breaks.switchProfile).toHaveBeenCalledWith(null)
  })

  it('does not ask twice for the same profile', async function () {
    const { options, breaks, broadcast } = build('surface')
    const request = await setupSwitchModeButton(options)

    broadcast('dive')
    await request('dive')

    expect(breaks.switchProfile).not.toHaveBeenCalled()
  })
})
