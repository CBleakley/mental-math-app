# M1-06 AudioCues web adapter

- **Status:** done
- **Wave:** 3
- **Depends on:** M1-02
- **Unblocks:** M1-11

## Goal

A short, pleasant chime for a correct answer.

## Scope

- Web Audio synthesised chime behind the AudioCues interface (no audio file needed).
- Unlock the audio context on the Start tap.

## Done when

- [x] The chime adapter is merged with passing unit tests.

Not yet heard on the iPhone: the Safari and silent-switch checks moved to [M1-12](M1-12-iphone-test.md), because they need M1-11 deployed.

## Notes

- Adapter: `src/adapters/web/web-audio-cues.ts` (`WebAudioCues`). The "correct" chime is two soft sine bell tones, E6 then A6, about half a second in all. Pitch, length and volume are constants at the top of the file, easy to tune after hearing it on the iPhone.
- `unlock()` must be called synchronously from the Start tap handler (M1-11): it creates and resumes the `AudioContext` and plays a one-sample silent buffer, the usual iOS unlock.
- `play()` resumes the context if iOS has suspended or interrupted it, resolves when the chime ends (with a timer fallback), and never rejects; if Web Audio is missing or fails, the chime is skipped and the session carries on.
- The iPhone check needs a Start tap wired to `unlock()`, so it happens in M1-12, once M1-11 is deployed.

### Silent switch (to confirm on the iPhone)

- Expected: by default Safari treats Web Audio as "ambient", so with the silent switch **on** the chime is muted, while `speechSynthesis` may still be heard. With the switch **off** the chime plays at media volume.
- If that split is a problem, Safari 16.4+ offers `navigator.audioSession.type = 'playback'`, which makes Web Audio ignore the silent switch (and may pause other audio, such as music). Not set yet, because it changes how the app sounds; a decision for Conor after the iPhone test.
- Observed on iPhone: _to fill in_ (switch on: ?, switch off: ?).
