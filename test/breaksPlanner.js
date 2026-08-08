import { vi } from 'vitest'
import { expect } from 'chai'
import BreaksPlanner from '../app/breaksPlanner'
import { defaultProfiles } from '../app/utils/profiles'

const minutes = (count) => count * 60 * 1000

// Only the keys the planner reads, no electron-store needed
function fakeSettings (profile) {
  const values = Object.assign({
    break: true,
    microbreak: true,
    breakNotification: false,
    microbreakNotification: false,
    breakNotificationInterval: 30000,
    microbreakNotificationInterval: 10000,
    naturalBreaks: false,
    monitorDnd: false,
    appExclusions: []
  }, defaultProfiles[profile])

  return {
    values,
    get (key) {
      return this.values[key]
    },
    applyProfile (name) {
      Object.assign(this.values, defaultProfiles[name])
    }
  }
}

describe('breaksPlanner', function () {
  let settings = null
  let planner = null

  beforeEach(function () {
    vi.useFakeTimers()
    settings = fakeSettings('surface')
    planner = new BreaksPlanner(settings)
  })

  afterEach(function () {
    if (planner.scheduler) planner.scheduler.cancel()
    planner.naturalBreaksManager.stop()
    planner.dndManager.stop()
    planner.appExclusionsManager.stop()
    vi.useRealTimers()
  })

  describe('switchProfileTiming', function () {
    it('carries elapsed time over instead of restarting the interval', function () {
      // Surface: Mini break every 20 minutes
      planner.nextBreak()
      expect(planner.scheduler.delay).to.equal(minutes(20))

      vi.advanceTimersByTime(minutes(19))
      settings.applyProfile('dive')
      planner.switchProfileTiming()

      // Dive: Mini break every 22.5 minutes, so ~3.5 minutes from the switch
      expect(planner.scheduler.reference).to.equal('startMicrobreak')
      expect(planner.scheduler.delay).to.equal(minutes(3.5))
      expect(planner.timeToNextBreak).to.equal(minutes(3.5))
    })

    it('does not fire a break immediately when the new interval already passed', function () {
      // Dive: Mini break every 22.5 minutes
      settings.applyProfile('dive')
      planner.nextBreak()

      vi.advanceTimersByTime(minutes(21))
      settings.applyProfile('surface')
      planner.switchProfileTiming()

      // 21 minutes is past Surface's 20 minute interval
      expect(planner.scheduler.reference).to.equal('startMicrobreak')
      expect(planner.scheduler.delay).to.equal(minutes(1))
    })

    it('plans a Long break when the elapsed time reaches the new Long break cycle', function () {
      // Surface: Mini break every 20 minutes, Long break every 20 * 3 = 60 minutes
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(19))
      planner.emit('microbreakStarted', false)
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(41))
      // 60 minutes into the cycle, Surface's Long break is due

      // Dive's Long break cycle is 22.5 * 4 = 90 minutes, so it is not due yet
      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.scheduler.reference).to.equal('startMicrobreak')
      expect(planner._scheduledBreakType).to.equal('microbreak')

      // and back to Surface, where it is due right now
      settings.applyProfile('surface')
      planner.switchProfileTiming()
      expect(planner.scheduler.reference).to.equal('startBreak')
      expect(planner.scheduler.delay).to.equal(minutes(1))
      expect(planner._scheduledBreakType).to.equal('break')
    })

    it('keeps the Mini break count in step with what is left of the cycle', function () {
      planner.nextBreak()
      // 45 minutes into the cycle, three quarters through Surface's 60 minutes
      vi.advanceTimersByTime(minutes(45))

      settings.applyProfile('dive')
      planner.switchProfileTiming()

      // 45 of Dive's 90 minutes are left, which is two more Mini breaks
      // (Dive's cycle is three Mini breaks and a Long break)
      expect(planner.breakNumber).to.equal(2)
      expect(planner._scheduledBreakType).to.equal('microbreak')
      planner.nextBreak()
      expect(planner.scheduler.reference).to.equal('startMicrobreak')
      planner.nextBreak()
      expect(planner.scheduler.reference).to.equal('startBreak')
    })

    it('does not hand out a fresh interval when switching twice in a row', function () {
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(19))

      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.scheduler.delay).to.equal(minutes(3.5))

      // still 19 minutes into the interval, Surface's 20 minutes are nearly up
      settings.applyProfile('surface')
      planner.switchProfileTiming()
      expect(planner.scheduler.delay).to.equal(minutes(1))
    })

    it('measures elapsed time from the last Long break, not from the switch', function () {
      planner.nextBreak()
      const cycleStartedAt = planner.cycleStartedAt
      vi.advanceTimersByTime(minutes(19))

      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.cycleStartedAt).to.equal(cycleStartedAt)

      // a new cycle starts once the Long break has been taken
      planner.breakNumber = settings.get('breakInterval') + 1
      planner.nextBreak()
      expect(planner.cycleStartedAt).to.equal(Date.now())
    })

    it('starts the cycle clock again when a skip restarts the cycle', function () {
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(19))
      // sitting on the Long break slot, then skipping past it to a Mini break
      planner.breakNumber = settings.get('breakInterval') + 1
      planner.skipToMicrobreak()

      expect(planner.breakNumber).to.equal(1)
      expect(planner.cycleStartedAt).to.equal(Date.now())
    })

    it('plans the notification instead of the break when notifications are on', function () {
      settings.values.microbreakNotification = true
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(19))

      settings.applyProfile('dive')
      planner.switchProfileTiming()

      expect(planner.scheduler.reference).to.equal('startMicrobreakNotification')
      expect(planner.scheduler.delay).to.equal(minutes(3.5) - 10000)
      expect(planner.timeToNextBreak).to.equal(minutes(3.5))
    })

    it('does not re-plan while a break is running', function () {
      planner.nextBreak()
      planner.emit('microbreakStarted', false)
      expect(planner.scheduler.reference).to.equal('finishMicrobreak')

      settings.applyProfile('dive')
      planner.switchProfileTiming()

      expect(planner.scheduler.reference).to.equal('finishMicrobreak')
    })

    it('does not re-plan while breaks are paused', function () {
      planner.nextBreak()
      planner.pause(1)

      settings.applyProfile('dive')
      planner.switchProfileTiming()

      expect(planner.scheduler.reference).to.equal(null)
    })
  })

  describe('progressPercentage across a profile switch', function () {
    it('reflects progress through the interval, not the shortened wait', function () {
      // Surface: Mini break every 20 minutes
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(15))
      expect(planner.progressPercentage).to.equal(75)

      // Dive counts 22.5 minutes, so 15 minutes in is two thirds through
      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.progressPercentage).to.equal(67)
    })

    it('does not restart at nothing', function () {
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(10))
      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.progressPercentage).to.be.above(0)
    })

    it('keeps counting up after the switch', function () {
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(10))
      settings.applyProfile('dive')
      planner.switchProfileTiming()
      const before = planner.progressPercentage
      vi.advanceTimersByTime(minutes(5))
      expect(planner.progressPercentage).to.be.above(before)
    })

    it('shows a break the switch left overdue as nearly there', function () {
      // 19 minutes into Surface, Dive's Mini interval is 22.5, so still ahead;
      // switching the other way leaves it overdue and planned a minute out
      settings = fakeSettings('dive')
      planner = new BreaksPlanner(settings)
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(21))
      settings.applyProfile('surface')
      planner.switchProfileTiming()
      expect(planner.progressPercentage).to.equal(95)
    })

    it('starts from nothing again on the next ordinary break', function () {
      planner.nextBreak()
      vi.advanceTimersByTime(minutes(10))
      settings.applyProfile('dive')
      planner.switchProfileTiming()
      expect(planner.progressPercentage).to.be.above(0)

      planner.nextBreak()
      expect(planner.progressPercentage).to.equal(0)
    })
  })
})
