// @vitest-environment jsdom
import { vi } from 'vitest'
import { expect } from 'chai'
import { setupBreakActionButton } from '../app/utils/breakActionButton'

async function build () {
  document.body.innerHTML = `
    <div class="breaks">
      <div>
        <a id="postpone" class="tooltip top hidden">
          <span data-i18next="break.postpone"></span>
          <img src="images/breaks/break-postpone.svg" />
          <span class="tiptext">Cmd/Ctrl + X</span>
        </a>
        <a id="close" class="tooltip top hidden">
          <span data-i18next="break.skip"></span>
          <img src="images/breaks/break-skip.svg" />
          <span class="tiptext"></span>
        </a>
      </div>
    </div>`

  const onPostpone = vi.fn()
  const onSkip = vi.fn()
  const i18next = {
    t: async (key) => key === 'break.postpone' ? 'Postpone this break' : 'Skip this break'
  }
  const setAction = await setupBreakActionButton({ document, i18next, onPostpone, onSkip })
  return { setAction, onPostpone, onSkip }
}

// what is actually readable: the shared head, the incoming run, the shared
// tail. The outgoing run is still in the DOM but fading out.
const label = () => ['.head', '.in', '.tail']
  .map(part => document.querySelector(`.break-action-label ${part}`).textContent).join('')
const leaving = () => document.querySelector('.break-action-label .out').textContent
const host = () => document.querySelector('#postpone')
const icons = () => [...document.querySelectorAll('.break-action-icon')]
  .map(icon => icon.style.opacity)

describe('breakActionButton', function () {
  it('starts with nothing offered, so the first draw decides', async function () {
    await build()

    expect(label()).to.equal('')
    expect(host().style.width).to.equal('0px')
  })

  it('leaves the second anchor in the document, hidden', async function () {
    await build()
    const spare = document.querySelector('#close')

    expect(spare).to.not.equal(null)
    expect(spare.classList.contains('hidden')).to.equal(true)
  })

  it('offers postponing', async function () {
    const { setAction } = await build()

    setAction('postpone')

    expect(label()).to.equal('Postpone this break')
    expect(icons()).to.deep.equal(['1', '0'])
  })

  it('has the first action of a break simply there, not arriving', async function () {
    const { setAction } = await build()

    setAction('postpone')

    // the whole string sits in the head, with nothing arriving or leaving
    expect(document.querySelector('.break-action-label .head').textContent)
      .to.equal('Postpone this break')
    expect(document.querySelector('.break-action-label .in').textContent).to.equal('')
    expect(leaving()).to.equal('')
  })

  it('morphs only the word that differs on the way to skipping', async function () {
    const { setAction } = await build()

    setAction('postpone')
    setAction('skip')

    expect(label()).to.equal('Skip this break')
    // " this break" is shared, so it never moves; only the first word changes
    expect(document.querySelector('.break-action-label .tail').textContent).to.equal(' this break')
    expect(leaving()).to.equal('Postpone')
    expect(icons()).to.deep.equal(['0', '1'])
  })

  it('runs the action the label is currently offering', async function () {
    const { setAction, onPostpone, onSkip } = await build()

    setAction('postpone')
    host().onclick()
    expect(onPostpone).toHaveBeenCalledTimes(1)
    expect(onSkip).not.toHaveBeenCalled()

    setAction('skip')
    host().onclick()
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('does nothing when clicked with nothing to offer', async function () {
    const { setAction, onPostpone, onSkip } = await build()

    setAction('postpone')
    setAction(null)
    host().onclick()

    expect(onPostpone).not.toHaveBeenCalled()
    expect(onSkip).not.toHaveBeenCalled()
  })

  it('collapses to nothing, taking the row gap with it', async function () {
    const { setAction } = await build()

    setAction('skip')
    setAction(null)

    expect(label()).to.equal('')
    expect(host().style.width).to.equal('0px')
    expect(host().style.opacity).to.equal('0')
    // the buttons either side close up rather than leaving a hole
    expect(parseFloat(host().style.marginRight)).to.be.at.most(0)
    expect(icons()).to.deep.equal(['0', '0'])
  })

  it('ignores a state it is already in, so the draw loop can call it freely', async function () {
    const { setAction } = await build()

    setAction('postpone')
    setAction('skip')
    setAction('skip')
    setAction('skip')

    // a repeat would restart the morph, leaving the outgoing run empty
    expect(leaving()).to.equal('Postpone')
    expect(label()).to.equal('Skip this break')
  })
})
