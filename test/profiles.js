import { expect } from 'chai'
import {
  PROFILE_KEYS, PROFILE_NAMES, applyProfile, defaultProfiles,
  isProfile, otherProfile, profileColors
} from '../app/utils/profiles'

// a stand in for the preferences store, with dot notation lookup
function fakeSettings (initial = {}) {
  const store = { ...initial }
  return {
    store,
    get: (key) => key.split('.').reduce((o, p) => (o === undefined ? o : o[p]), store),
    set: (key, value) => { store[key] = value }
  }
}

describe('profiles', function () {
  describe('isProfile', function () {
    it('accepts the profiles that exist', function () {
      for (const name of PROFILE_NAMES) expect(isProfile(name)).to.equal(true)
    })

    it('rejects anything else', function () {
      for (const name of ['', 'Dive', 'deep', null, undefined]) {
        expect(isProfile(name)).to.equal(false)
      }
    })
  })

  describe('otherProfile', function () {
    it('swaps one for the other', function () {
      expect(otherProfile('dive')).to.equal('surface')
      expect(otherProfile('surface')).to.equal('dive')
    })
  })

  describe('applyProfile', function () {
    it('copies every profile key into the top level preferences', function () {
      const settings = fakeSettings()
      expect(applyProfile(settings, 'dive')).to.equal(true)
      for (const key of PROFILE_KEYS) {
        expect(settings.store[key]).to.equal(defaultProfiles.dive[key])
      }
    })

    it('records which profile is now active', function () {
      const settings = fakeSettings()
      applyProfile(settings, 'surface')
      expect(settings.store.activeProfile).to.equal('surface')
    })

    it('prefers a stored value over the default', function () {
      const settings = fakeSettings({ profiles: { dive: { microbreakDuration: 45000 } } })
      applyProfile(settings, 'dive')
      expect(settings.store.microbreakDuration).to.equal(45000)
      // the keys it did not override still come from the defaults
      expect(settings.store.breakDuration).to.equal(defaultProfiles.dive.breakDuration)
    })

    it('keeps a stored value that is falsy', function () {
      // false is a real setting, not a missing one
      const settings = fakeSettings({ profiles: { surface: { microbreakStrictMode: false } } })
      applyProfile(settings, 'surface')
      expect(settings.store.microbreakStrictMode).to.equal(false)
    })

    it('changes nothing for an unknown profile', function () {
      const settings = fakeSettings()
      expect(applyProfile(settings, 'nonsense')).to.equal(false)
      expect(Object.keys(settings.store)).to.have.lengthOf(0)
    })

    it('leaves preferences that are not part of a profile alone', function () {
      const settings = fakeSettings({ language: 'nl', switchProfileShortcut: 'Command+Control+M' })
      applyProfile(settings, 'dive')
      expect(settings.store.language).to.equal('nl')
      expect(settings.store.switchProfileShortcut).to.equal('Command+Control+M')
    })

    it('can be applied twice without drifting', function () {
      const settings = fakeSettings()
      applyProfile(settings, 'dive')
      const first = { ...settings.store }
      applyProfile(settings, 'dive')
      expect(settings.store).to.deep.equal(first)
    })
  })

  describe('profileColors', function () {
    it('falls back to the defaults when nothing is stored', function () {
      expect(profileColors(fakeSettings())).to.deep.equal({
        dive: defaultProfiles.dive.mainColor,
        surface: defaultProfiles.surface.mainColor
      })
    })

    it('uses a stored colour when there is one', function () {
      const settings = fakeSettings({ profiles: { dive: { mainColor: '#123456' } } })
      expect(profileColors(settings).dive).to.equal('#123456')
      expect(profileColors(settings).surface).to.equal(defaultProfiles.surface.mainColor)
    })
  })
})
