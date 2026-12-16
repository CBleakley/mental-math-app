# M1-11 Wire-up

- **Status:** done
- **Wave:** 4 (critical path)
- **Depends on:** M1-03, M1-04, M1-05, M1-06, M1-07, M1-08, M1-09, M1-10
- **Unblocks:** M1-12

## Goal

One tap starts a real voice session on the deployed site.

## Scope

- Composition root: plug the web adapters, parser and generator into the controller, and the controller into the screens.
- The Start tap unlocks audio and asks for the microphone.
- Screen wake lock during a session.
- Remember the chosen voice in browser storage on the device; nothing leaves the device.
- A hidden debug view or download of the session event log.

## Done when

- [x] A full 5-minute session runs in Chrome on the Mac with no taps after Start.

## Notes

- Composition root: `src/app/trainer.ts`, with the web adapters plugged in by `src/app/web-platform.ts`.
- Checked in Chrome on the Mac with real browser speech (muted) and a simulated user answering, on the built site. Real spoken answers are still to be checked by Conor.
- Event log: open the site with `?dev=log`. A Log button on the home and summary screens opens every session since the page loaded, with Copy and Download (JSON). The log is in memory only, so save it before reloading.
- The fake-state preview from M1-10 is now at `?dev=preview` (or `?state=<name>`).
