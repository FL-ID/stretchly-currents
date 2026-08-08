// Transitions between two strings by animating only what differs. Glyphs the
// two strings share stay where they are, the changed run cross-fades while its
// width animates, and whatever follows slides across to make room.

// the shared head and tail of two strings, and the run between them that differs
function diff (from, to) {
  let head = 0
  while (head < from.length && head < to.length && from[head] === to[head]) head++
  let tail = 0
  while (tail < from.length - head && tail < to.length - head &&
    from[from.length - 1 - tail] === to[to.length - 1 - tail]) tail++
  return {
    head: to.slice(0, head),
    tail: to.slice(to.length - tail),
    from: from.slice(head, from.length - tail),
    to: to.slice(head, to.length - tail)
  }
}

// how far the changed run travels in and out, so leaving mirrors arriving
const SLIDE = 8

function createTextMorph (container, { flushLayout }) {
  container.innerHTML =
    '<span class="head"></span>' +
    '<span class="changed"><span class="out"></span><span class="in"></span></span>' +
    '<span class="tail"></span>' +
    '<span class="measure" aria-hidden="true"></span>'

  const head = container.querySelector('.head')
  const tail = container.querySelector('.tail')
  const changed = container.querySelector('.changed')
  const out = container.querySelector('.out')
  const incoming = container.querySelector('.in')
  const measure = container.querySelector('.measure')
  let text = ''

  const widthOf = (value) => {
    measure.textContent = value
    const width = measure.getBoundingClientRect().width
    measure.textContent = ''
    return width
  }

  // at rest a run sits in place; it tucks back towards the head to leave
  const place = (run, offset, opacity, animate) => {
    run.style.transition = animate ? '' : 'none'
    run.style.transform = `translate(${offset}px, -50%)`
    run.style.opacity = `${opacity}`
  }

  const set = (next, animate) => {
    const parts = diff(text, next)
    text = next

    if (!animate) {
      head.textContent = next
      tail.textContent = ''
      out.textContent = ''
      incoming.textContent = ''
      changed.style.width = '0px'
      place(incoming, 0, 1, false)
      return
    }

    head.textContent = parts.head
    tail.textContent = parts.tail
    out.textContent = parts.from
    incoming.textContent = parts.to

    changed.style.transition = 'none'
    changed.style.width = `${widthOf(parts.from)}px`
    place(out, 0, 1, false)
    place(incoming, -SLIDE, 0, false)
    flushLayout()

    changed.style.transition = ''
    changed.style.width = `${widthOf(parts.to)}px`
    place(out, -SLIDE, 0, true)
    place(incoming, 0, 1, true)
  }

  return { set, widthOf }
}

export { diff }
export default createTextMorph
