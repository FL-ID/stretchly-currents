import { expect } from 'chai'
import { trayIconLayout } from '../app/utils/trayIconRenderer'

describe('trayIconRenderer', function () {
  describe('trayIconLayout', function () {
    it('makes room for the dot beside the icon', function () {
      const layout = trayIconLayout()
      // the icon keeps its own 16 points and is pushed to the left
      expect(layout.icon).to.deep.equal({ x: 0, y: 0, size: 16 })
      expect(layout.width).to.equal(24)
      expect(layout.height).to.equal(16)
    })

    it('centres the dot in the space it added', function () {
      const layout = trayIconLayout()
      expect(layout.dot.y).to.equal(layout.height / 2)
      // clear of the icon, and fully inside the canvas
      expect(layout.dot.x - layout.dot.radius).to.be.at.least(layout.icon.size)
      expect(layout.dot.x + layout.dot.radius).to.equal(layout.width)
    })
  })
})
