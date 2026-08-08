# Configuration

Everything *Stretchly Currents* adds to the preferences file, and which of it
you are expected to edit by hand.

Most settings have a control in Preferences and need nothing from you here.
Two do not, following upstream's habit of keeping the settings window
uncluttered by putting rarely-changed things in the file instead:
[`autoProfile`](#autoprofile) and [`switchProfileShortcut`](#switchprofileshortcut).

## The file

    ~/Library/Application Support/stretchly-currents/config.json

The path is also shown at the bottom of the Settings tab in Preferences.

**Quit the app before editing it.** It rewrites the whole file when it closes,
so an edit made while it is running will be thrown away.

Nushell reads it directly, which is a quick way to check an edit took:

```
open `~/Library/Application Support/stretchly-currents/config.json` | get autoProfile
```

## Write whole blocks, not parts of them

Defaults fill in **whole top-level keys, not the settings inside them.** If the
file contains `autoProfile` at all, whatever you wrote is used as-is, and any
key you left out reads back as missing rather than falling back to its default.

So this looks reasonable and quietly disables the feature, because `mode` is
now absent:

```json
"autoProfile": { "rules": [ ... ] }
```

Copy the entire block from below and change what you need inside it.

## autoProfile

Picks the mode from whichever application is in front. Off until you turn it
on. Full explanation in [auto-switching.md](auto-switching.md) — this is just
the shape of it.

```json
"autoProfile": {
  "mode": "off",
  "pollInterval": 15000,
  "debounce": 150000,
  "rules": []
}
```

| Key | Default | Meaning |
| --- | --- | --- |
| `mode` | `"off"` | `"auto"` lets the rules decide; `"off"` leaves every switch to you |
| `pollInterval` | `15000` | How often to check what is in front, in milliseconds |
| `debounce` | `150000` | How long an application must stay in front before the mode changes. Two and a half minutes |
| `rules` | `[]` | Checked in order, first match wins |

A working example, with rules to edit:

```json
"autoProfile": {
  "mode": "auto",
  "pollInterval": 15000,
  "debounce": 150000,
  "rules": [
    { "apps": ["Terminal", "Xcode", "Code"], "profile": "dive" },
    { "apps": ["Mail", "Safari", "Google Chrome", "firefox"], "profile": "surface" }
  ]
}
```

Names are matched case insensitively and must match in full. They are the
application's **executable** name, which is often not what the Finder shows —
`Firefox` is `firefox` and `Visual Studio Code` is `Code`. Ask the system
rather than guessing:

```bash
sleep 3; osascript -e 'tell application "System Events" to get name of first application process whose frontmost is true'
```

In nushell that is `sleep 3sec; osascript ...`.

An application no rule mentions changes nothing.

## switchProfileShortcut

A global shortcut to swap modes. Empty by default, like upstream's other
shortcut settings, none of which have a control in Preferences either.

```json
"switchProfileShortcut": "Command+Control+M"
```

Uses [Electron's accelerator syntax](https://www.electronjs.org/docs/latest/api/accelerator).
An unavailable combination is logged and ignored, so check the log if one does
nothing.

## Settings with a control in Preferences

Listed for completeness. Edit these in the app rather than the file.

| Key | Default | Where |
| --- | --- | --- |
| `profiles` | Dive and Surface | Schedule and Theme tabs, which write to whichever mode is active |
| `activeProfile` | `"surface"` | Changes whenever you switch modes |
| `reverseSwipeDirection` | `false` | Settings tab. Turn on if the two finger swipe on a break screen goes the wrong way — which it will if you have reversed your trackpad, in macOS or with a third-party scrolling utility |
| `trayModeIndicator` | `false` | Theme tab. The coloured dot beside the menu bar icon. macOS only |
| `trayIconThemeSource` | `"system"` | Theme tab. Only worth touching if the menu bar logo comes out the wrong shade |
| `breakCover` | `"cover"` | No control, macOS only. How a break covers the screen. `"cover"` uses simple fullscreen, which covers the menu bar without giving the window its own Space, so the break appears in place. `"kiosk"` is upstream's native fullscreen, which slides in and takes the menu bar with it |

## Keys beginning with an underscore

`_migratedOpenAtLogin`, `_migratedSwipeDirection` and anything else starting
with `_` are the app's own bookkeeping, recording one-time migrations it has
already done. Leave them alone. Deleting one makes the app run that migration
again on next start.
