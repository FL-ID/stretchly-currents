import { expect } from 'chai'
import { diff } from '../app/utils/morphText'

describe('morphText', function () {
  describe('diff', function () {
    it('keeps everything the two labels share', function () {
      // the pair this exists for: three letters change, fourteen glyphs do not
      expect(diff('Switch to Dive', 'Switching to Dive')).to.deep.equal({
        head: 'Switch',
        tail: ' to Dive',
        from: '',
        to: 'ing'
      })
    })

    it('works the same in reverse', function () {
      expect(diff('Switching to Dive', 'Switch to Dive')).to.deep.equal({
        head: 'Switch',
        tail: ' to Dive',
        from: 'ing',
        to: ''
      })
    })

    it('handles a changed run in the middle', function () {
      expect(diff('Switch to Dive', 'Switch to Surface')).to.deep.equal({
        head: 'Switch to ',
        tail: 'e',
        from: 'Div',
        to: 'Surfac'
      })
    })

    it('falls back to changing everything when nothing is shared', function () {
      // a translation where the two labels have no common run still works,
      // it just becomes an ordinary cross-fade
      expect(diff('abc', 'xyz')).to.deep.equal({
        head: '',
        tail: '',
        from: 'abc',
        to: 'xyz'
      })
    })

    it('handles the first render, from nothing to a label', function () {
      expect(diff('', 'Switch to Dive')).to.deep.equal({
        head: '',
        tail: '',
        from: '',
        to: 'Switch to Dive'
      })
    })

    it('does not double count a run that appears in both the head and tail', function () {
      const result = diff('aa', 'aaa')
      expect(result.head + result.to + result.tail).to.equal('aaa')
      expect(result.head + result.from + result.tail).to.equal('aa')
    })
  })
})
