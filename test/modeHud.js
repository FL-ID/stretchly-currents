import { vi } from 'vitest'
import { expect } from 'chai'

vi.mock('electron', () => ({
  BrowserWindow: vi.fn(),
  screen: {
    getDisplayNearestPoint: vi.fn(() => ({ id: 0, workArea: { x: 0, y: 25, width: 1440, height: 875 } })),
    getCursorScreenPoint: vi.fn(() => ({ x: 720, y: 500 }))
  }
}))

const { ModeHud, VISIBLE_MS } = await import('../app/utils/modeHud.js')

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
