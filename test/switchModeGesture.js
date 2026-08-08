import { expect } from 'chai'
import { createSwipeDetector } from '../app/utils/switchModeGesture'

// A real swipe measured on a trackpad: a burst of small deltas over about a
// second, summing well past the threshold, followed by momentum events.
function swipe (detect, { total, events = 20, step = 10, clock }) {
  const delta = total / events
  const results = []
  for (let i = 0; i < events; i++) {
    results.push(detect(delta))
    clock.advance(step)
  }
  return results.filter(profile => profile !== null)
}

function fakeClock (start = 1000) {
  let time = start
  return {
    now: () => time,
    advance: (ms) => { time += ms }
  }
}

describe('switchModeGesture', function () {
  let clock = null
  let detect = null

  beforeEach(function () {
    clock = fakeClock()
    detect = createSwipeDetector({ now: clock.now })
  })

  it('asks for Surface when swiping up', function () {
    // up is a positive deltaY on macOS with natural scrolling
    expect(swipe(detect, { total: 2183, clock })).to.deep.equal(['surface'])
  })

  it('asks for Dive when swiping down', function () {
    expect(swipe(detect, { total: -1258, clock })).to.deep.equal(['dive'])
  })

  it('ignores movement that never adds up to a swipe', function () {
    expect(swipe(detect, { total: 400, clock })).to.deep.equal([])
  })

  it('does not count momentum after the fingers lift as a second swipe', function () {
    const first = swipe(detect, { total: 2183, events: 10, clock })
    expect(first).to.deep.equal(['surface'])
    // momentum keeps arriving in the same direction
    expect(swipe(detect, { total: 1500, events: 10, clock })).to.deep.equal([])
  })

  it('accepts a fresh swipe once the cooldown has passed', function () {
    expect(swipe(detect, { total: 2183, events: 10, clock })).to.deep.equal(['surface'])
    clock.advance(800)
    expect(swipe(detect, { total: -1258, events: 10, clock })).to.deep.equal(['dive'])
  })

  it('does not let two idle-separated nudges add up', function () {
    expect(swipe(detect, { total: 400, events: 5, clock })).to.deep.equal([])
    clock.advance(1000)
    expect(swipe(detect, { total: 400, events: 5, clock })).to.deep.equal([])
  })

  it('ignores mostly horizontal movement', function () {
    let result = null
    for (let i = 0; i < 20; i++) {
      result = result || detect(50, 120)
      clock.advance(10)
    }
    expect(result).to.equal(null)
  })

  describe('with the swipe direction reversed', function () {
    beforeEach(function () {
      detect = createSwipeDetector({ now: clock.now, reverseSwipeDirection: true })
    })

    // whichever way the trackpad is set up, the same fingers reach the same
    // profile: this is the setting that makes that true
    it('reads a negative delta as fingers moving up', function () {
      expect(swipe(detect, { total: -1200, clock })).to.deep.equal(['surface'])
    })

    it('reads a positive delta as fingers moving down', function () {
      expect(swipe(detect, { total: 1200, clock })).to.deep.equal(['dive'])
    })

    it('still needs the threshold to be passed', function () {
      expect(swipe(detect, { total: -400, events: 5, clock })).to.deep.equal([])
    })
  })
})
