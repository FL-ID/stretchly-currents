import { expect } from 'chai'
import { indicatorColor, indicatorColors, contrastRatio, rgbToHsl, toRgb } from '../app/utils/indicatorColor'
import { defaultProfiles } from '../app/utils/profiles'

// the real profile colours, so that changing one is covered here rather than
// leaving these tests measuring a colour the app no longer uses
const DIVE = defaultProfiles.dive.mainColor
const SURFACE = defaultProfiles.surface.mainColor

const WHITE = [255, 255, 255]
const BLACK = [0, 0, 0]
// the menu bar in the screenshot this was measured against
const MENU_BAR = [43, 43, 46]

const hueOf = (hex) => Math.round(rgbToHsl(toRgb(hex)).hue * 360)

describe('indicatorColor', function () {
  it('reads on a light and a dark background alike', function () {
    for (const profile of [DIVE, SURFACE]) {
      const dot = toRgb(indicatorColor(profile))
      expect(contrastRatio(dot, WHITE)).to.be.at.least(3)
      expect(contrastRatio(dot, BLACK)).to.be.at.least(3)
    }
  })

  it('holds up against a real menu bar', function () {
    // Apple's purple dot measured 2.70:1 there and is clearly legible; ours
    // give up a little of that to keep their own character
    for (const profile of [DIVE, SURFACE]) {
      expect(contrastRatio(toRgb(indicatorColor(profile)), MENU_BAR)).to.be.at.least(2.3)
    }
  })

  it('keeps the two modes telling themselves apart', function () {
    // taking both to the same luminance left only hue to distinguish them
    const dive = toRgb(indicatorColor(DIVE))
    const surface = toRgb(indicatorColor(SURFACE))
    expect(contrastRatio(dive, surface)).to.be.at.least(1.3)
  })

  it('moves each colour towards where it started', function () {
    // Surface starts light and ends lighter than Dive, which starts dark
    const dive = toRgb(indicatorColor(DIVE))
    const surface = toRgb(indicatorColor(SURFACE))
    expect(contrastRatio(surface, BLACK)).to.be.above(contrastRatio(dive, BLACK))
  })

  it('keeps the hue, which is what says which mode this is', function () {
    // within a degree or so: the round trip through 8 bit colour cannot land
    // exactly, and a degree of hue is not a visible difference
    expect(hueOf(indicatorColor(DIVE))).to.be.closeTo(hueOf(DIVE), 2)
    expect(hueOf(indicatorColor(SURFACE))).to.be.closeTo(hueOf(SURFACE), 2)
  })

  it('lifts a colour that is too dark and lowers one that is too light', function () {
    const dark = toRgb(indicatorColor(DIVE))
    const light = toRgb(indicatorColor('#EAF7FF'))
    // neither is left at an extreme, even though they started at opposite ones
    for (const dot of [dark, light]) {
      expect(contrastRatio(dot, WHITE)).to.be.at.least(3)
      expect(contrastRatio(dot, BLACK)).to.be.at.least(3)
    }
  })

  it('does not invent a hue for a colour that has none', function () {
    // white and grey are offered as break colours; saturating them would make
    // the dot red rather than neutral
    for (const grey of ['#ffffff', '#1D1F21', '#A49898']) {
      const dot = indicatorColor(grey)
      expect(rgbToHsl(toRgb(dot)).saturation).to.be.below(0.2)
      expect(contrastRatio(toRgb(dot), WHITE)).to.be.at.least(3)
      expect(contrastRatio(toRgb(dot), BLACK)).to.be.at.least(3)
    }
  })

  it('leaves a colour that is already balanced roughly where it is', function () {
    // macOS's own indicator purple
    const dot = toRgb(indicatorColor('#6861e9'))
    expect(contrastRatio(dot, [0x68, 0x61, 0xe9])).to.be.below(1.15)
  })

  describe('a pair of dots', function () {
    const sepOf = (pair) => contrastRatio(toRgb(pair.dive), toRgb(pair.surface))
    const lightnessOf = (hex) => rgbToHsl(toRgb(hex)).lightness

    it('leaves colours alone when they already tell the modes apart', function () {
      const pair = indicatorColors({ dive: DIVE, surface: SURFACE })
      expect(pair.dive).to.equal(indicatorColor(DIVE))
      expect(pair.surface).to.equal(indicatorColor(SURFACE))
    })

    it('separates two identical colours', function () {
      const pair = indicatorColors({ dive: '#478484', surface: '#478484' })
      expect(sepOf(pair)).to.be.at.least(1.3)
    })

    it('puts Surface lighter when there is no order to preserve', function () {
      const pair = indicatorColors({ dive: '#478484', surface: '#478484' })
      expect(lightnessOf(pair.surface)).to.be.above(lightnessOf(pair.dive))
    })

    it('breaks that tie the other way when asked', function () {
      const pair = indicatorColors({ dive: '#478484', surface: '#478484' }, { lighter: 'dive' })
      expect(lightnessOf(pair.dive)).to.be.above(lightnessOf(pair.surface))
    })

    it('keeps whichever was already lighter lighter', function () {
      const pair = indicatorColors({ dive: '#7FB4C9', surface: '#0A2036' })
      // Dive started light here, so it stays the lighter of the two
      expect(lightnessOf(pair.dive)).to.be.above(lightnessOf(pair.surface))
    })

    it('separates colours too close to tell apart', function () {
      const pair = indicatorColors({ dive: '#478484', surface: '#4A8887' })
      expect(sepOf(pair)).to.be.at.least(1.3)
    })

    it('separates greys, which have no hue to fall back on', function () {
      for (const grey of ['#ffffff', '#808080', '#1D1F21']) {
        expect(sepOf(indicatorColors({ dive: grey, surface: grey }))).to.be.at.least(1.3)
      }
    })

    it('leaves both dots readable on a light and a dark background', function () {
      const pair = indicatorColors({ dive: '#ffffff', surface: '#ffffff' })
      for (const dot of [toRgb(pair.dive), toRgb(pair.surface)]) {
        expect(contrastRatio(dot, MENU_BAR)).to.be.at.least(1.6)
        expect(Math.max(contrastRatio(dot, WHITE), contrastRatio(dot, BLACK))).to.be.at.least(3)
      }
    })

    it('does not push apart colours that differ by hue alone', function () {
      // opposite hues at one luminance are already distinct, and moving them
      // would cost contrast against the menu bar for nothing
      const pair = indicatorColors({ dive: '#478484', surface: '#844747' })
      expect(pair.dive).to.equal(indicatorColor('#478484'))
      expect(pair.surface).to.equal(indicatorColor('#844747'))
    })
  })
})
