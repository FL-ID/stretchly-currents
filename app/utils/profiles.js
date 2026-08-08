// Break profiles: named sets of existing preference keys that can be swapped
// at runtime. Switching copies the profile's values into the top-level
// preference keys, so the rest of the app keeps reading them as before.

const PROFILE_NAMES = ['dive', 'surface']

const PROFILE_KEYS = [
  'microbreakDuration',
  'microbreakInterval',
  'breakDuration',
  'breakInterval',
  'microbreakStrictMode',
  'breakStrictMode',
  'miniBreakColor',
  'mainColor'
]

const defaultProfiles = {
  // deep work: 20 second Mini break every 22.5 minutes,
  // 15 minute Long break every 90 minutes
  dive: {
    microbreakDuration: 20000,
    microbreakInterval: 1350000,
    breakDuration: 900000,
    breakInterval: 3,
    microbreakStrictMode: false,
    breakStrictMode: false,
    miniBreakColor: '#09204D',
    mainColor: '#09204D'
  },
  // movement: 2 minute Mini break every 20 minutes,
  // 5 minute Long break every 60 minutes
  surface: {
    microbreakDuration: 120000,
    microbreakInterval: 1200000,
    breakDuration: 300000,
    breakInterval: 2,
    microbreakStrictMode: true,
    breakStrictMode: false,
    miniBreakColor: '#69A297',
    mainColor: '#69A297'
  }
}

function isProfile (name) {
  return PROFILE_NAMES.includes(name)
}

// the break screen colour each profile would use, stored or default. The menu
// bar dot needs both, since how far apart they are decides how it draws them.
function profileColors (settings) {
  return Object.fromEntries(PROFILE_NAMES.map(name => [
    name,
    (settings.get(`profiles.${name}`) || {}).mainColor || defaultProfiles[name].mainColor
  ]))
}

function otherProfile (name) {
  return name === 'dive' ? 'surface' : 'dive'
}

// copies the profile's values into the top-level preference keys, falling back
// to the defaults for any key missing from the preferences file.
// Returns false for an unknown profile.
function applyProfile (settings, name) {
  if (!isProfile(name)) return false

  const profile = Object.assign({}, defaultProfiles[name], settings.get(`profiles.${name}`) || {})
  for (const key of PROFILE_KEYS) {
    if (profile[key] !== undefined) settings.set(key, profile[key])
  }
  settings.set('activeProfile', name)
  return true
}

export {
  PROFILE_KEYS,
  PROFILE_NAMES,
  applyProfile,
  defaultProfiles,
  isProfile,
  otherProfile,
  profileColors
}
