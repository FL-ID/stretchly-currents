// Turns a break profile's colour into a menu bar dot. Profile colours are
// picked to fill a break screen and are unreadable at five pixels against an
// unknown background, so the hue is kept - it is what identifies the mode -
// while brightness and saturation move to values that read either way round.

// equally contrasty against black and white: (L + 0.05) / 0.05 === 1.05 / (L + 0.05)
const BALANCED_LUMINANCE = Math.sqrt(0.05 * 1.05) - 0.05
const INDICATOR_SATURATION = 0.72
// how far each colour comes back towards its original. At the identical
// luminance two dots differ only by hue, so trade a little contrast to keep
// them apart.
const CHARACTER = 0.3
// limits on that pull-back. The dim end binds first: a dark colour pulled back
// vanishes into a dark menu bar well before a light one troubles a white bar.
const DIMMEST = 0.15
const BRIGHTEST = 0.28
// below this there is no hue worth keeping, so only brightness is corrected
const GREY = 0.15
// Two dots are never seen side by side - the menu bar shows the active mode
// only - so they are told apart from memory. Hue does most of that work, and
// when two profiles share one, brightness has to do it alone.
const MIN_SEPARATION = 1.3
// degrees of hue that make two dots distinguishable without help
const HUE_ENOUGH = 40
// aim a little past the target, since rendering to 8 bit colour rounds the
// luminance and would otherwise land short of it
const RENDER_MARGIN = 1.04

function channelLuminance (value) {
  const v = value / 255
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function relativeLuminance ([r, g, b]) {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

function contrastRatio (a, b) {
  const [high, low] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

function toRgb (hex) {
  const value = hex.replace('#', '')
  return [0, 2, 4].map(i => parseInt(value.slice(i, i + 2), 16))
}

function toHex ([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
}

function rgbToHsl ([r, g, b]) {
  const [red, green, blue] = [r / 255, g / 255, b / 255]
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  if (max === min) return { hue: 0, saturation: 0, lightness }
  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue
  if (max === red) hue = ((green - blue) / delta + (green < blue ? 6 : 0)) / 6
  else if (max === green) hue = ((blue - red) / delta + 2) / 6
  else hue = ((red - green) / delta + 4) / 6
  return { hue, saturation, lightness }
}

function hslToRgb ({ hue, saturation, lightness }) {
  if (saturation === 0) return [lightness * 255, lightness * 255, lightness * 255]
  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation
  const p = 2 * lightness - q
  const toChannel = (t) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return [toChannel(hue + 1 / 3), toChannel(hue), toChannel(hue - 1 / 3)].map(v => Math.round(v * 255))
}

// the hue and saturation a dot keeps, and the luminance it wants, before any
// separation from a second dot is taken into account
function indicatorTarget (hex, {
  saturation = INDICATOR_SATURATION,
  luminance = BALANCED_LUMINANCE,
  character = CHARACTER
} = {}) {
  const rgb = toRgb(hex)
  const hsl = rgbToHsl(rgb)
  const indicator = hsl.saturation < GREY ? hsl.saturation : Math.max(hsl.saturation, saturation)
  const pulled = luminance + (relativeLuminance(rgb) - luminance) * character
  return {
    hue: hsl.hue,
    saturation: indicator + (hsl.saturation - indicator) * character,
    wanted: clamp(pulled)
  }
}

const clamp = (luminance) => Math.min(Math.max(luminance, DIMMEST), BRIGHTEST)

function atLuminance ({ hue, saturation }, wanted) {
  // luminance rises with lightness at a fixed hue and saturation, so bisect
  let low = 0
  let high = 1
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2
    if (relativeLuminance(hslToRgb({ hue, saturation, lightness: middle })) < wanted) low = middle
    else high = middle
  }
  return toHex(hslToRgb({ hue, saturation, lightness: (low + high) / 2 }))
}

// the indicator form of a colour: same hue, brightness moved to the point that
// reads on a light or a dark background
function indicatorColor (hex, options) {
  const target = indicatorTarget(hex, options)
  return atLuminance(target, target.wanted)
}

// shortest distance between two hues, in degrees
function hueDistance (a, b) {
  const apart = Math.abs(a - b) * 360 % 360
  return apart > 180 ? 360 - apart : apart
}

// Moves two luminances apart until they differ by `ratio`, starting from their
// midpoint so that neither is favoured. Where that would push one past what
// stays visible on a light or a dark background, it is left at the limit and
// the other carries the remaining distance.
function separate (lower, higher, ratio) {
  const midpoint = (lower + higher) / 2 + 0.05
  let low = clamp(2 * midpoint / (1 + ratio) - 0.05)
  let high = clamp(2 * midpoint * ratio / (1 + ratio) - 0.05)
  if ((high + 0.05) / (low + 0.05) < ratio) high = clamp(ratio * (low + 0.05) - 0.05)
  if ((high + 0.05) / (low + 0.05) < ratio) low = clamp((high + 0.05) / ratio - 0.05)
  return [low, high]
}

// The pair of dots for two profiles. Their own colours are used untouched when
// those already tell the modes apart; when they do not, brightness is moved
// and hue is left alone, since hue is what names the mode.
// `lighter` decides which way a tie is broken when the two are identical.
function indicatorColors (colors, { lighter = 'surface', ratio = MIN_SEPARATION, ...options } = {}) {
  const names = Object.keys(colors)
  const targets = names.map(name => indicatorTarget(colors[name], options))
  const [a, b] = targets

  const distinctByHue = hueDistance(a.hue, b.hue) >= HUE_ENOUGH
  const distinctByLuminance =
    (Math.max(a.wanted, b.wanted) + 0.05) / (Math.min(a.wanted, b.wanted) + 0.05) >= ratio
  if (distinctByHue || distinctByLuminance) {
    return Object.fromEntries(names.map((name, i) => [name, atLuminance(targets[i], targets[i].wanted)]))
  }

  // whichever is already lighter stays lighter, so the change is the smallest
  // one that works; only an exact tie needs the caller's preference
  const highIndex = a.wanted === b.wanted
    ? names.indexOf(lighter)
    : (a.wanted > b.wanted ? 0 : 1)
  const lowIndex = highIndex === 0 ? 1 : 0
  const [low, high] = separate(targets[lowIndex].wanted, targets[highIndex].wanted, ratio * RENDER_MARGIN)

  const wanted = []
  wanted[lowIndex] = low
  wanted[highIndex] = high
  return Object.fromEntries(names.map((name, i) => [name, atLuminance(targets[i], wanted[i])]))
}

export { indicatorColor, indicatorColors, contrastRatio, rgbToHsl, toRgb }
export default indicatorColor
