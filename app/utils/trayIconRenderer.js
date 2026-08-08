// Draws the tray icon with a coloured dot beside it, showing which break
// profile is active. macOS gives no way to put a separate dot next to a status
// item, so the dot is composited into the icon itself on a wider canvas.
//
// The result cannot be a template image, since macOS discards their colours,
// so the logo's shade is ours to pick rather than the system's - hence
// `glyphColor`.

const ICON = 16
const GAP = 3
const DOT = 5
const SCALE = 2 // drawn at twice the size, so the dot is crisp on a retina display

// where everything sits, in icon points rather than pixels
function trayIconLayout ({ icon = ICON, gap = GAP, dot = DOT } = {}) {
  return {
    width: icon + gap + dot,
    height: icon,
    icon: { x: 0, y: 0, size: icon },
    dot: { x: icon + gap + dot / 2, y: icon / 2, radius: dot / 2 }
  }
}

function loadImage (document, source) {
  return new Promise((resolve, reject) => {
    const image = new document.defaultView.Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`could not load ${source}`))
    image.src = source
  })
}

// Electron resolves @2x artwork itself when handed a path, but not when the
// icon is drawn here, so the retina file has to be asked for by name.
async function loadBestImage (document, sources) {
  for (const source of sources.filter(Boolean)) {
    try {
      return await loadImage(document, source)
    } catch {}
  }
  throw new Error('no tray icon could be loaded')
}

// `glyphColor` recolours a monochrome icon, which arrives as a black
// silhouette; a colour icon is drawn as it is
async function renderTrayIcon (document, { source, sourceHiDpi, dotColor, glyphColor }) {
  const layout = trayIconLayout()
  const image = await loadBestImage(document, [sourceHiDpi, source])

  const canvas = document.createElement('canvas')
  canvas.width = layout.width * SCALE
  canvas.height = layout.height * SCALE
  const context = canvas.getContext('2d')
  context.scale(SCALE, SCALE)

  context.drawImage(image, layout.icon.x, layout.icon.y, layout.icon.size, layout.icon.size)

  if (glyphColor) {
    // recolour the silhouette. This clears everything outside it, so the dot
    // has to be drawn after.
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = glyphColor
    context.fillRect(layout.icon.x, layout.icon.y, layout.icon.size, layout.icon.size)
    context.globalCompositeOperation = 'source-over'
  }

  context.beginPath()
  context.arc(layout.dot.x, layout.dot.y, layout.dot.radius, 0, Math.PI * 2)
  context.fillStyle = dotColor
  context.fill()

  return { dataURL: canvas.toDataURL('image/png'), scaleFactor: SCALE, ...layout }
}

export { renderTrayIcon, trayIconLayout }
export default renderTrayIcon
