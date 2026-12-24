# Notes

## Where the project is

- [x] Stage 1: live screen, built
- [x] Stage 2: guided recorder, built
- [x] First run in Safari on a Mac: the video shows and the sound bar moves
- [x] First try with a real harmonica: found and fixed three problems, below
- [ ] Finish one full round of Test my notes
- [ ] Stage 3: record every hole, three rounds, on two different days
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

## 2026-12-24: first real harmonica

The test did not react to notes that the top half of the screen could hear. Five short real recordings (holes 1 and 2) showed why:

1. **It waited for a loud sound.** A real room hums at low pitches, so "three times louder than the room" was louder than the harmonica itself. The test now waits for a note, not for loudness.
2. **It checked the finished recording without removing the room's sound**, so it could reject a note that the screen had just shown. There is now one listener for both.
3. **Hole 1 blowing out was often missed.** Its lowest tone is very faint on a real harmonica and the hum covers it. The next two tones can now stand in for it.

| Real recording | Shown correctly before | Now |
| --- | --- | --- |
| Hole 1, blow (first) | 32% of the time | 97% |
| Hole 1, blow (second) | 56% | 97% |
| Hole 1, draw | 97% | 97% |
| Hole 2, blow (first) | 97% | 97% |
| Hole 2, blow (second) | 59% | 97% |

These are the same recordings the fix was built from, and only three different notes, so the other holes are still unproven. The speech check gave the same 3 brief false lights in 18 minutes.

The timed quick test and the recorder are now one thing, **Test my notes**: no timer, moves on when the note is right, asks again when it is wrong, and has a Next button.
