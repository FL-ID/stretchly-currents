# Stretchly Currents

<img src="stretchly_128x128.png" align="right" alt="Stretchly logo">

> Fluidly switch between two break schedules

**Stretchly Currents**, written *Currently\~*, is a personal fork of
[Stretchly](https://github.com/hovancik/stretchly), the cross platform break
reminder by [Jan Hovancik](https://hovancik.net/) and its contributors. Almost
all of the app is their work. This fork adds two break profiles and a way to
move between them.

## The problem it solves

One break schedule has to serve two quite different kinds of work. Breaks long
enough to get up and move about are worth taking, but they interrupt
concentration. Breaks short enough to leave your focus intact are often too
short to do much for you. A single schedule tends to land somewhere in the
middle and get ignored.

With Currently\~ you get two schedules, and you pick the one that suits what
you are doing.

**Dive** is for concentrated work. Long breaks come further apart and run for
longer, so there is time to leave the desk properly. The mini breaks between
them are short, enough to rest your eyes then get back to it.

**Surface** is for lighter work with natural pauses in it. Breaks come round
more often, and the short ones last long enough to stand up and move.

![Two hours under each profile, drawn to scale](docs/schedules.svg)

![A Dive mini break beside a Surface long break](docs/modes.png)

Both are starting points. Anything you change in Preferences applies to
whichever profile is active at the time.

## Automatic switching

Currently\~ can also choose the profile for you, based on which application is
in front. Your editor means Dive, your mail client means Surface. It is off
until you write rules for your own applications, and a switch you make by hand
takes priority over it.

```json
"autoProfile": {
  "mode": "auto",
  "pollInterval": 15000,
  "debounce": 150000,
  "rules": [
    { "apps": ["Terminal", "Xcode"], "profile": "dive" },
    { "apps": ["Mail", "Safari"], "profile": "surface" }
  ]
}
```

Copy the whole block, not just the rules, and use each application's executable
name rather than the one the Finder shows. See
[docs/auto-switching.md](docs/auto-switching.md).

## Install

There are no releases yet, so build it yourself:

```
npm install
npm run pack
```

The app lands in `dist/`. On macOS, install it with `ditto` rather than `cp`,
which does not preserve the symlinks inside the bundled frameworks:

```
ditto "dist/mac-arm64/Stretchly Currents.app" "/Applications/Stretchly Currents.app"
```

Remove any previous copy first, since copying over the top of one merges the
two builds rather than replacing it.

The build signs the app ad hoc, which is what lets macOS deliver its
notifications; a bundle carrying only the linker's own signature is treated as
invalid and its notifications are quietly dropped. `npm run sign` re-signs a
bundle that already exists, and is not needed after a normal build.

That signature is not a Developer ID, so a build downloaded from anywhere rather
than made here arrives quarantined and macOS refuses to open it. Clear the
quarantine once:

```
sudo xattr -r -d com.apple.quarantine "/Applications/Stretchly Currents.app"
```

## Keeping up to date

```
npm run sync
```

This fetches upstream Stretchly, lists what is new, and replays this fork's
commits on top. It stops if you have uncommitted work, and if a conflict comes
up it tells you which files are affected and how to back out. Rebuild
afterwards.

If you have cloned this fork, update with `git fetch origin` and
`git reset --hard origin/main`. Syncing rewrites commits, so `git pull` will
not work cleanly.

## Development notes

Built with AI assistance. I am not a programmer, and the code was written by
Claude.

The interface strings this fork adds are machine translated into 27 languages,
none of them reviewed by a speaker. Corrections are welcome, and a pull request
touching a locale file is the easiest contribution to make here.

macOS only for now. I would like to get Windows and Linux working.

No automatic updates yet. I would like to get that working too.

Maintenance is casual. This is a personal build that I use daily, so issues may
go unanswered. Please do not report bugs in this fork to the Stretchly project.

## Licence and credit

BSD-2-Clause, unchanged from upstream. Copyright remains with Jan Hovancik; see
[LICENSE](LICENSE). Icon and UI design by
[Colin Shanley](http://www.colinshanley.com/).

If you find this useful, the person to support is the one who wrote the app:
[sponsor Stretchly](https://hovancik.net/stretchly/sponsor).

For anything not covered here, such as how breaks work, the settings, or the
command line interface, see the
[Stretchly documentation](https://hovancik.net/stretchly/), which still applies.
