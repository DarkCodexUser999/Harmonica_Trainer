# Notes

## Where the project is

- [x] Stage 1: live screen, built
- [x] Stage 2: guided recorder, built
- [x] First run in Safari on a Mac: the video shows and the sound bar moves
- [x] First try with a real harmonica: found and fixed three problems, below
- [x] Three full rounds of Test my notes: 114 notes and 9 room sounds
- [x] Stage 3, day one: every hole recorded, three rounds
- [ ] Stage 3, day two: one more round on another day
- [x] Check the model for overfitting on other harmonicas: it was, see [MODEL.md](MODEL.md)
- [x] Stage 4: test the model on a second day. It now helps the detector instead of replacing it, see [MODEL.md](MODEL.md)
- [x] Stage 5: seven songs, five practices and a Hear it button, built
- [ ] Play the songs with a real harmonica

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

## 2026-12-24: three full rounds with a real harmonica

Every recording was checked a second way, with a slower and finer look at the pitches than the app uses live.

- **Saved notes:** in all 114, the holes asked for were the ones sounding.
- **"Try again" moments:** 35 were saved. In 34, a wrong hole or breath really was sounding. In the other, hole 2 was faintly there beside hole 1 and the app showed only hole 1.
- **Played back through the app:** the right holes showed 98% of the time for single notes and 97% for two holes together. Most of the rest was a brief blank, not a wrong hole.

The app only saves a note once it has recognised it, so the 98% leaves out notes it never recognised.

**A first look at a trained model.** (Later found to be overfitting, see [MODEL.md](MODEL.md).) A small neural network learned from two rounds and was tested on the third, three times over. This is how often the screen would have shown the right holes, for single notes and pairs together:

| Tested on | Current detector | Trained model |
| --- | --- | --- |
| Round 1 | 99.0% | 98.8% |
| Round 2 | 98.1% | 99.4% |
| Round 3 | 95.9% | 99.0% |

The model is slightly ahead, mostly because it goes blank less often. Neither lit up often on speech. But it learned and was tested on the same day, in the same room, so the app keeps the current detector until the model also wins on another day.

**Hole 2 breathing in or hole 3 blowing out?** On this harmonica the two differ slightly in tuning: about 40 hundredths of a semitone sharp for hole 3, and 25 or less for hole 2. If day two shows the same gap, the app can tell them apart.

## 2026-12-24: songs and practice

- **Songs:** Mary Had a Little Lamb, Ode to Joy, Jingle Bells, Twinkle Twinkle, When the Saints, Frère Jacques and Happy Birthday. All are old tunes that anyone may use, and none needs bent notes. They show one line at a time.
- **Hear it** plays the current line through the speakers and lights up each hole. The app stops listening meanwhile, so it never marks its own sound.
- **My tricky notes** is a practice built from the single notes that took more than one try in Test my notes.
- The tunes are checked note by note against their written letters. The songs have been tried only with computer-made notes so far.

## 2026-12-24: whole songs, your own songs, and the overfitting check

- **Play song** plays from start to finish. Notes flow down onto the holes, with a longer block for a longer note. Turn the sound off to play along yourself: notes caught in time turn green and are counted at the end. Slow, Normal and Fast change the speed.
- While its own sound is on, the app does not listen, so it can't count itself.
- **+ Add a song** in the song list takes hole numbers, sargam or letters. Sargam and letters are moved to where the harmonica has all the notes. Bent notes in hole numbers are refused with a message, because the app can't hear bends. Songs are saved in `My songs` beside Start Harmonica, and stay out of this repository.
- Newer songs are still under copyright, so their notes are not in this repository.
- **The model was overfitting.** F1 was 99.7% on the harmonica it learned from and 64.2% on others. With more harmonicas in the training it reached 92.4% on ones it had not heard. All numbers are in [MODEL.md](MODEL.md).
- Playing along was tested only with computer-made notes.
- **Test my notes** now stops after each round and offers another, up to nine in one day. Every round is kept.

## 2026-12-24: the practice path

| Level | Steps | Hold each note |
| --- | --- | --- |
| Beginner | In and out on one hole, find hole 1, low holes, middle holes, first scale, Hot Cross Buns | 1 second |
| Intermediate | Two holes together, the train, skip a hole, zigzag scale, high holes, Lightly Row in time | half a second |
| Advanced | Broken chords, big jumps, second position, a blues riff, Ode to Joy in pairs, the long run in time | a moment |

- The order follows what beginner courses teach: [single notes and the train](https://harmonicatime.com/content/step-1/), [chords, then single notes, then harder skips](https://www.harmonica.com/lessons-overview/), and [positions last](https://www.learntheharmonica.com/post/how-to-play-harmonica-7-step-beginner-plan). The exercises were written for this app.
- Any step can be opened at any time. The next one is marked. A step counts as finished when every note was played, or, for the two timed steps, when 70% were caught in time.
- Bending is what those courses teach next. It is left out because the app can't hear bends yet.
- Songs now have London Bridge, Oh! Susanna, Yankee Doodle and Silent Night, picked from beginner song lists and free for anyone to use. Amazing Grace is gone.
- The practice steps were tested with computer-made notes, not yet with a real harmonica.

## 2026-12-26: a second day of recordings, whole songs and a coach

- **Recordings:** two full rounds. All 76 saved notes were the right holes, 61 on the first try. Of 26 "try again" moments, 24 were clearly right, one was wrong (holes 1 and 2 breathing in were played, only 1 was heard) and one was too close to call.
- **Hard spots for the player:** holes 1 and 2 together breathing in, 9 and 10 together blowing out, and hole 5 breathing in, which slips to 5 and 6.
- **Model:** the app now uses the detector and the model together. Numbers are in [MODEL.md](MODEL.md).
- **Songs:** every song is now written out whole. Added the full Jingle Bells (its easy chorus stays too), the second half of Yankee Doodle and Lightly Row, and the repeats of Oh! Susanna. One wrong length in Silent Night is fixed.
- **Checked against:** public copies in ABC notation of old songbooks and traditional tunes, compared note by note by a script: [baojie/violin](https://github.com/baojie/violin) (Golden Book of Favorite Songs 1923, Heart Songs 1909), [adamborecki/duets](https://github.com/adamborecki/duets) and [sburrell23/sheets](https://github.com/sburrell23/sheets). Differences left on purpose: Ode to Joy leaves out one tie across the bar, Yankee Doodle follows the 1923 book in bar 4, and When the Saints is sung slightly differently in every source.
- **Whole song view:** press the line number to see every line and jump to one.
- **Lessons:** Previous and Next buttons.
- **Coach:** waits a third of a second before it corrects, so sliding past a hole isn't a mistake. It says the same thing in other words the second time, and plays the note after three misses. The app ignores the microphone while it speaks or plays. Tested with computer-made notes, not yet with a real player.
- **Documentation:** a full [guide](docs/GUIDE.md) was added. Its set-up steps were tried from a fresh download of this project. Building again no longer deletes recordings or songs kept in `release`.
