# Notes

## Where the project is

- [x] Stage 1: live screen, built
- [x] Stage 2: guided recorder, built
- [x] First run in Safari on a Mac: the video shows and the sound bar moves
- [x] Quick test: a timed run that records the sound and what the app showed, to compare later
- [ ] Try it all with a real harmonica
- [ ] Stage 3: record every hole on two different days
- [ ] Stage 4: train a small model on day one, and keep it only if it beats the current detector on day two
- [ ] Stage 5: more songs and practice

## 2026-12-24: stages 1 and 2

**Decisions**
- The detector looks for whole mouth positions, not one pitch. A normal pitch finder reads two holes played together as one much lower note.
- A small helper on the Mac serves the page and saves the files. Safari has no way for a page to write into a chosen folder, and may refuse the microphone on a page opened straight from a file.
- The helper answers only this Mac, refuses other websites, and writes only files named like recordings.

**Results, all with computer-made tones, not a real harmonica**

| Sound | Correct |
| --- | --- |
| One hole | 720 of 720 |
| Two holes | 647 of 648 |
| Two holes, the second one faint | 644 of 648 |
| Three holes | 559 of 576 |
| Hiss wrongly heard as a harmonica | 0 of 59 |
| Voice-like tones wrongly heard as a harmonica | 0 of 58 |

- The full app passed in Chrome with a pretend microphone, including an unplugged drive.
- The live screen also ran in WebKit on Linux, the engine Safari is built on, with a made-up note.

**Not known yet**
- How well it hears a real harmonica, or a voice in the same room as the Mac.
- Whether Safari cleans up the microphone sound in a way that hides notes. The app shows a warning when Safari says it is doing so.

## 2026-12-24: do the holes stay dark when people talk?

Yes, almost always. 18 minutes of recorded speech went through the same listening code as the app: 1,000 one-word clips, each from a different speaker (Google's mini speech commands set), and 8 longer recordings.

- Holes lit 3 times, always hole 1 blow, for 0.17 seconds at most.
- A lesson note must be held for at least 0.35 seconds, so none of these would have moved a lesson on.
- Not tested: singing, whistling, music in the background, or talking while playing.
