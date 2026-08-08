# Automatic mode switching

Stretchly Currents can pick the mode for you, based on which application is in
front. It is off until you turn it on, and it needs rules naming your own
applications before it does anything.

## Turning it on

Open the preferences file — Preferences, then the location shown at the bottom
of the Settings tab — and edit the `autoProfile` block. Quit and reopen the app
afterwards.

```json
"autoProfile": {
  "mode": "auto",
  "debounce": 150000,
  "pollInterval": 15000,
  "rules": [
    { "apps": ["Terminal", "Xcode", "Code"], "profile": "dive" },
    { "apps": ["Mail", "Safari", "Google Chrome", "firefox", "Calendar", "Messages"], "profile": "surface" }
  ]
}
```

Those are starting points chosen because most Macs already have them. Yours
will be your own applications, and the names are rarely the ones the Finder
shows — see below.

**Write the whole block, not just the part you are changing.** Preferences are
merged one level deep, so a file containing `autoProfile` replaces all of it.
Leaving out `mode` does not fall back to the default — it leaves it unset, and
the feature silently does nothing.

| Key | Meaning |
| --- | --- |
| `mode` | `"auto"` to let the rules decide, `"off"` to leave every switch to you |
| `debounce` | How long an application has to stay in front before the mode changes, in milliseconds. Default 150000, or two and a half minutes |
| `pollInterval` | How often to check what is in front, in milliseconds. Default 15000 |
| `rules` | Checked in order, first match wins |

## What the rules do

Each rule names some applications and the profile they imply. Names are matched
case insensitively, and must match in full: `"Safari"` matches Safari, not
Safari Technology Preview.

**An application no rule mentions changes nothing.** It does not switch you and
it does not interrupt a switch already building up, so passing through Finder on
the way back to your editor costs you nothing.

`debounce` exists so that looking something up does not re-plan your breaks.
Alt tabbing to your browser for thirty seconds will not move you to Surface;
settling into it for three minutes will. Note that the debounce follows the
*profile*, not the application — moving between two applications that both mean
Dive keeps the clock running.

## Finding an application's name

The name to use is the one macOS shows in the menu bar when the application is
in front. If a rule is not matching, ask the system directly — bring the
application forward, wait a few seconds, then run:

```bash
sleep 3; osascript -e 'tell application "System Events" to get name of first application process whose frontmost is true'
```

Some names are not what you would guess. Visual Studio Code is `Code`, and
IntelliJ is `idea`.

## Switching by hand while this is on

A switch you make yourself — tray menu, shortcut, break screen button, or the
two finger swipe — outranks the rules **until the end of the next long break**.
The rules take over again once that break finishes.

The long break is the app's own punctuation mark rather than an arbitrary
timer, and it is the moment you would reconsider anyway. If you want to stay in
one mode for the rest of the day, set `mode` back to `"off"`.

Overrides do not survive a restart: reopening the app returns you to the rules.

## Permission

The first time this runs, macOS asks whether Stretchly Currents may control
System Events. It needs that to see which application is in front.

If you deny it, every check fails and the feature switches itself off after
three attempts rather than logging the same error for ever. To grant it later,
open System Settings, then Privacy & Security, then Automation, and enable
System Events under Stretchly Currents. Then restart the app.

## macOS only

This is built on AppleScript and System Events, so it does nothing on Windows
or Linux. It will log that it is not starting and leave every switch to you.
