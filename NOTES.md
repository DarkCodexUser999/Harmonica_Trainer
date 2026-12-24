# Notes

## Where the project is

- [x] Stage 1: live screen, built
- [x] Stage 2: guided recorder, built
- [ ] Try both with a real harmonica in Safari on a Mac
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
- The live screen also ran in WebKit on Linux, the engine Safari is built on, with a made-up note. It has not been tried in Safari itself.

**Not known yet**
- How well it hears a real harmonica, a real room or a real voice.
- Whether Safari cleans up the microphone sound in a way that hides notes. The app shows a warning when Safari says it is doing so.
