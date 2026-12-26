# Harmonica Trainer

A practice screen for complete beginners with a 10-hole harmonica in C. It shows your camera on one side, and on the other a harmonica that lights up the holes you are **really** playing, so you can see when you meant hole 1 but hit 2 and 3.

![The practice screen, with the camera off](docs/screen.png)

- **You're playing:** the holes it hears, blow out or breathe in, and a tip when you miss.
- **Practice:** a path of 18 short lessons, from Beginner 1 to Advanced 6, with **Previous** and **Next** buttons. Your ticks are saved.
- **Coach:** listens while you play a lesson or song and tells you what to change: wrong breath, too far left or right, two holes at once, or let go too early. After three misses it plays the note for you, and at the end it sums up what to work on. Turn **Voice** on to hear the advice spoken.
- **Songs:** a second harmonica shows the next note and waits until you play it cleanly. Press **Hear line** to listen to the line first, or the line number to see the whole song.
- **Play song:** the whole song, with notes flowing down onto the holes. Turn the sound off to play along and see how many notes you catch.
- **Add a song:** type or paste hole numbers, sargam or letters. Songs are saved in `My songs` on your own drive.
- **Test my notes:** one note at a time. It listens until you play, moves on by itself when the note is right, and asks you to try again when it isn't. The sounds are saved to teach the app your own harmonica.

It runs on your own Mac, in Safari. Video and sound are never uploaded, and your camera is never recorded.

## Start it

1. Install [Node.js](https://nodejs.org) (version 20 or newer).
2. Download this project, open Terminal in its folder and run:
   ```
   npm install
   npm run build
   ```
3. Copy `release/Harmonica Trainer` wherever you like, such as an external drive. Double-click **Start Harmonica** inside it.
4. Safari opens. Press the start button and allow the camera and microphone.

If macOS blocks Start Harmonica the first time, open System Settings > Privacy & Security and choose Open Anyway.

Your recordings are saved in a `Recordings` folder next to Start Harmonica. This project ignores them, so they are not added to GitHub.

## How it works

To read the code, start with `src/practice.ts` and `src/songs.ts`, then `src/main.ts`, then `src/detect.ts`.

| Part | What it does |
| --- | --- |
| `helper/` | Start Harmonica, and a small helper that only this Mac can reach. It opens Safari and saves recordings. |
| `src/audio.ts` | Listens to the microphone and learns the sound of the quiet room. |
| `src/detect.ts` | Compares the sound with every place your mouth can cover: 1 to 3 holes side by side, blowing or drawing. |
| `src/model.ts` | Runs the optional trained model, which fills in notes the detector goes blank on. Its file is made from private recordings, so it is not in this project. The app works without it. |
| `src/coach.ts` | What the coach notices and says. |
| `src/practice.ts` | The practice path: every step, its notes and its advice. |
| `src/songs.ts` | The songs, and reading the ones you add. |
| `src/lesson.ts` | The rules for moving to the next note. |
| `src/player.ts`, `src/flow.ts` | Plays a line or a whole song, and draws the flowing notes. |
| `src/recorder.ts`, `src/recordings.ts` | Test my notes, and saving its sounds. |
| `src/main.ts`, `src/style.css` | The screen. |

Hole 2 breathing in and hole 3 blowing out are the same note (G), so sound alone can't tell them apart. The app follows the lesson, or lights both.

## Checks

```
npm test        # the detector, lessons, recorder and helper
npm run check   # plays the whole app in Chrome with a pretend microphone (build first)
```

Results are in [NOTES.md](NOTES.md). How the trained model did, hole by hole, is in [MODEL.md](MODEL.md).
