# Guidance for AI Agents

This file is for AI coding agents asked to contribute to *Stretchly Currents*,
a personal fork of [Stretchly](https://github.com/hovancik/stretchly) that adds
two switchable break profiles, Dive and Surface.

## This is a fork, and it stays one

Changes here are **not** submitted upstream. Do not open Issues or Pull
Requests against `hovancik/stretchly` on the user's behalf, and do not offer
to. If a change would genuinely benefit the original project, say so and leave
the decision to the user.

The upstream project's contribution rules still apply to upstream. They are in
[CONTRIBUTING.md](CONTRIBUTING.md), which is kept for reference.

## Keep upstream merges cheap

This fork intends to track upstream. Every line changed in a file the original
also maintains is a future merge conflict, so:

- Put new behaviour in new files under `app/utils/` where it is practical.
- Prefer repointing a value over deleting a block of upstream code.
- Leave unreachable upstream code alone rather than tidying it away.

## What the fork adds

- `app/utils/profiles.js` — the two profiles and how one is applied
- `app/utils/switchModeButton.js` — the break screen's switch control
- `app/utils/switchModeGesture.js` — the two finger swipe
- `app/utils/morphText.js` — the label transition, shared by both buttons below
- `app/utils/breakActionButton.js` — presents upstream's Postpone and Skip
  anchors as one button whose label morphs between them
- `app/utils/indicatorColor.js` — the menu bar dot's colour
- `app/utils/trayIconRenderer.js` — compositing that dot into the tray icon
- `app/utils/modeScene.js` — the Dive/Surface icon, shared by both drawers
- `app/utils/modeHud.js` — the confirmation shown when the mode changes
- `app/utils/autoProfile.js` — the rules that pick a mode from the frontmost
  application, and `app/utils/frontmostApp.js`, which reads it
- `app/utils/fadeWindow.js` — fades a break window in
- `switchProfileTiming` in `app/breaksPlanner.js` — carries elapsed time across
  a profile switch, so switching never resets the timer or fires a break
- `app/locales-currents/` — this fork's strings, in their own i18next namespace
  so `app/locales/` stays byte identical to upstream

## House rules

- Explain what a file does and what you intend to change before editing it,
  and give exact paths and line numbers for anything to be done by hand.
- Preserve the standardjs style. Run `npm run lint` and `npm test` before
  reporting that you are done, and never claim verification you did not perform.
- Do not rename existing preference keys without a migration; existing
  preferences files must keep working.
- Favour the smallest change that works over the most elegant refactor.

## Building on macOS

The build signs the bundle ad hoc, which macOS requires before it will deliver
notifications. That comes from `identity` and `hardenedRuntime` in the `mac`
build config: ad hoc signing with the hardened runtime on would fail library
validation against Electron's own frameworks, so it is off. `npm run sign`
re-signs an existing bundle and is not part of a normal build.

Install with `ditto`, not `cp`, which does not preserve the symlinks inside the
bundled frameworks.

The Node version is pinned in `.nvmrc`.
