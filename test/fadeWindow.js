import { vi } from 'vitest'
import { expect } from 'chai'
import { fadeWindowIn } from '../app/utils/fadeWindow'

// a stand-in for a BrowserWindow that records every opacity it is given
function fakeWindow (destroyed = false) {
  const opacities = []
  return {
    opacities,
    isDestroyed: () => destroyed,
    setOpacity: (value) => opacities.push(value)
  }
}

// runs the scheduled callback on demand, with a clock we control
function fakeClock () {
  let at = 0
  let tick = null
  return {
    now: () => at,
    advance: (ms) => { at += ms },
    run: () => tick && tick(),
    setInterval: (fn) => { tick = fn; return 'timer' },
    clearInterval: () => { tick = null },
    get cancelled () { return tick === null }
  }
}

describe('fadeWindowIn', function () {
  it('rises to full opacity over the duration', function () {
    const window = fakeWindow()
    const clock = fakeClock()
    fadeWindowIn(window, { duration: 200, now: clock.now, setInterval: clock.setInterval, clearInterval: clock.clearInterval })

    for (const ms of [50, 50, 50, 50]) {
      clock.advance(ms)
      clock.run()
    }

    expect(window.opacities[window.opacities.length - 1]).to.equal(1)
    expect(clock.cancelled).to.equal(true)
  })

  it('eases, so it settles rather than arriving at a constant rate', function () {
    const window = fakeWindow()
    const clock = fakeClock()
    fadeWindowIn(window, { duration: 200, now: clock.now, setInterval: clock.setInterval, clearInterval: clock.clearInterval })

    clock.advance(100)
    clock.run()

    // halfway through the time, but already three quarters of the way up
    expect(window.opacities[0]).to.equal(0.75)
  })

  it('never overshoots when a tick lands late', function () {
    const window = fakeWindow()
    const clock = fakeClock()
    fadeWindowIn(window, { duration: 200, now: clock.now, setInterval: clock.setInterval, clearInterval: clock.clearInterval })

    clock.advance(5000)
    clock.run()

    expect(window.opacities).to.deep.equal([1])
  })

  it('stops if the window goes away mid-fade', function () {
    const window = fakeWindow()
    const clock = fakeClock()
    fadeWindowIn(window, { duration: 200, now: clock.now, setInterval: clock.setInterval, clearInterval: clock.clearInterval })

    window.isDestroyed = () => true
    clock.advance(50)
    clock.run()

    expect(window.opacities).to.deep.equal([])
    expect(clock.cancelled).to.equal(true)
  })

  it('does nothing with a window that is already gone', function () {
    const window = fakeWindow(true)
    const started = vi.fn()
    const result = fadeWindowIn(window, { setInterval: started })

    expect(result).to.equal(null)
    expect(started).not.toHaveBeenCalled()
  })
})
