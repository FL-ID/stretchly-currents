import { vi } from 'vitest'
import { expect } from 'chai'

vi.mock('electron', () => ({
  BrowserWindow: vi.fn(),
  screen: {
    getDisplayNearestPoint: vi.fn(() => ({ id: 0, workArea: { x: 0, y: 25, width: 1440, height: 875 } })),
    getCursorScreenPoint: vi.fn(() => ({ x: 720, y: 500 }))
  }
}))

const { ModeHud, VISIBLE_MS, shouldSuppress } = await import('../app/utils/modeHud.js')

function build () {
  const hud = new ModeHud({})
  hud._create = vi.fn(() => { throw new Error('should not have created a window') })
  return hud
}

describe('ModeHud', function () {
  it('shows nothing when suppressed, and creates no window to do it', async function () {
    const hud = build()
    await hud.show({ profile: 'dive', suppressed: true })

    expect(hud._create).not.toHaveBeenCalled()
    expect(hud.window).to.equal(null)
  })

  it('a shortcut gets longer than anything else', function () {
    expect(VISIBLE_MS.loud).to.be.greaterThan(VISIBLE_MS.quiet)
  })

  it('outlasts the icon travelling between modes', function () {
    // the scene takes 620ms to move; cutting it off mid-travel would lose the
    // only thing this window says
    expect(VISIBLE_MS.quiet).to.be.greaterThan(620)
  })
})

describe('shouldSuppress', function () {
  it('says nothing a break screen has already said', function () {
    expect(shouldSuppress({ source: 'break' })).to.equal(true)
    // and still not, once those windows have closed under it
    expect(shouldSuppress({ source: 'break', breakOnScreen: false })).to.equal(true)
  })

  it('leaves the menu to the dot when the dot is being drawn', function () {
    expect(shouldSuppress({ source: 'menu', trayModeIndicator: true })).to.equal(true)
  })

  it('confirms a menu switch when there is no dot to confirm it', function () {
    // the menu has already closed, so without this the switch passes unseen
    expect(shouldSuppress({ source: 'menu', trayModeIndicator: false })).to.equal(false)
  })

  it('always confirms a shortcut, which leaves nothing on screen', function () {
    expect(shouldSuppress({ source: 'shortcut', trayModeIndicator: true })).to.equal(false)
  })

  it('stays out of the way while a break is on screen', function () {
    expect(shouldSuppress({ source: 'auto', breakOnScreen: true })).to.equal(true)
    expect(shouldSuppress({ source: 'shortcut', breakOnScreen: true })).to.equal(true)
  })
})
