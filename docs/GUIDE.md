# How to use Harmonica Trainer

Everything you need to set it up, use it, and avoid common mistakes. No experience needed.

1. [What you need](#what-you-need)
2. [Set it up](#set-it-up)
3. [Your first five minutes](#your-first-five-minutes)
4. [What's on the screen](#whats-on-the-screen)
5. [Lessons](#lessons)
6. [The coach](#the-coach)
7. [Songs](#songs)
8. [Add your own song](#add-your-own-song)
9. [Test my notes](#test-my-notes)
10. [What not to do](#what-not-to-do)
11. [When something goes wrong](#when-something-goes-wrong)
12. [Your files and privacy](#your-files-and-privacy)
13. [Update, move or remove it](#update-move-or-remove-it)

## What you need

- A Mac with Safari, a microphone and, if you want to see yourself, a camera.
- A **10-hole harmonica in C**. It usually has a C stamped on it. Other keys and chromatic harmonicas show the wrong holes.
- [Node.js](https://nodejs.org), version 20 or newer. It is free.

## Set it up

You do this once.

1. Install Node.js.
2. On this project's GitHub page press **Code**, then **Download ZIP**, and open the ZIP.
3. Open Terminal, type `cd ` with a space after it, drag the unzipped folder into the window, and press Return.
4. Run these two lines, one at a time:
   ```
   npm install
   npm run build
   ```
5. Copy the folder `release/Harmonica Trainer` to where you want to keep it, such as an external drive. That copy is your app.
6. Double-click **Start Harmonica** in your copy. A small Terminal window opens, then Safari.
7. Press **Turn on camera and mic** and choose Allow.

If macOS blocks Start Harmonica the first time, open System Settings > Privacy & Security and choose Open Anyway.

**Every time after that:** double-click **Start Harmonica**. To stop, close the Safari page. The Terminal window stops its work by itself about two minutes later, or you can close it.

## Your first five minutes

1. Turn on the camera and mic, then **stay quiet for a moment**. The app is learning what your room sounds like.
2. Hold the harmonica with the numbers facing up and hole 1 on your left.
3. Breathe gently through any hole. The holes you are really playing light up.
4. Under **Practice**, press **1** in the Beginner row, then **Start**.
5. Play the big note on the screen and hold it until the bar fills. The next note comes by itself.

## What's on the screen

![A lesson with the coach correcting a wrong hole](screen.png)

| Part | What it tells you |
| --- | --- |
| Left | You, live. Nothing is recorded from the camera. |
| Top harmonica | The holes you are **really** playing. A white outline shows the hole you should play. |
| **Blue**, arrow up | Blow out |
| **Orange**, arrow down | Breathe in |
| Message box | What it heard, and what to change |
| Bottom harmonica | The hole to play **next** |
| Row of notes at the bottom | The line you are on. Press a note to start from it. |
| Bar beside "Harmonica only" | How loud the microphone hears you |
| **Re-check room noise** | Press it, then stay quiet, when the room has changed, such as after a fan is turned on |

Hole 2 breathing in and hole 3 blowing out are the same note. No microphone can tell them apart, so the app follows your lesson, or lights both when you play freely.

## Lessons

![The path of lessons](lessons.png)

There are 18, six in each level. Do them in order if you are new, but any of them can be opened at any time.

| Level | You learn | Hold each note |
| --- | --- | --- |
| Beginner | One clean hole at a time, a first scale, a first tune | 1 second |
| Intermediate | Two holes together, skipping holes, high holes, playing in time | about half a second |
| Advanced | Broken chords, big jumps, blues notes, a long run | a moment |

- **Previous** and **Next** move between lessons. The button with three lines goes back to all lessons.
- **Hear line** plays the line for you. **Play all** plays the whole lesson.
- A lesson gets its tick when you have played every note without jumping over any. The two "In time" lessons need 70% of the notes caught in time.
- After you use Test my notes, a star appears with a lesson made from the notes that were hard for you.

**A good routine:** ten minutes a day, one new lesson, one old lesson again, then a song.

## The coach

The coach listens during lessons and songs. **Coach on** at the top right turns it off and on.

| What it notices | What it asks you to do |
| --- | --- |
| Right hole, wrong breath | Blow out instead of breathing in, or the other way round |
| Too far left or right | Which way to move the harmonica |
| Two holes at once | Make your lips smaller |
| Only one hole of a pair | Open your lips a little |
| Let go too early | Hold until the bar fills |
| Nothing for a while | A reminder of what to play |

- If the same mistake comes back, it explains it in other words. After three tries it plays the note for you.
- At the end it says what to work on. **Practise the hard notes** makes a short lesson from them.
- Press **Voice** to hear the advice spoken. Wait until it stops before you play, because the app doesn't listen while it speaks.
- It can't see your hands, lips or posture. It only knows what it hears.

## Songs

All the songs that come with the app are old tunes that anyone may use, written out whole.

1. Open **Songs** and choose one from the list.
2. The app shows one line at a time and waits for you at every note.
3. Press the line number, such as **Line 1/14**, to see the whole song or jump to another line.

![Every line of a song at once](whole-song.png)

**Play song** lets the notes flow down onto the holes. It counts you in for three seconds.

<img src="play-song.png" width="560" alt="Notes flowing down onto the harmonica">

- With **Sound on** the app plays and you listen.
- With **Sound off** you play, and it counts the notes you catch.
- Choose **Slow** until it feels easy.

## Add your own song

Choose **+ Add a song** in the song list. Put one line of the song on each row.

| You type | It means |
| --- | --- |
| `4` | Blow out on hole 4 |
| `-4` | Breathe in on hole 4 |
| `4+5` | Two holes together |
| `4:2` | Hold for 2 beats. `4:.5` is half a beat. No number means 1 beat. |
| `S R G M P D N` | Sargam. Small `r g d n` are the flat notes and `M#` is the sharp Ma. Put `.` before a low note and `'` after a high one. |
| `C D E F G A B` | Letters. `C5` or `F#` also work. |

Example, the start of Mary Had a Little Lamb:

```
5 -4 4 -4 5 5 5:2
-4 -4 -4:2 5 6 6:2
```

- Use one style per song. Don't mix hole numbers with sargam or letters.
- Sargam and letters are moved to where the harmonica has the notes. If a note doesn't exist on it, the closest one is used and the app tells you.
- **Most tabs on the web have no lengths.** Without them every note lasts one beat and the song sounds wrong. Listen to the song and add the lengths yourself.
- Bent notes, such as `-3'`, are refused because the app can't hear bends yet.
- Songs are saved as text files in `My songs`. To change one, edit its file and reload the page. To remove one, move its file out of that folder.

## Test my notes

<img src="test-my-notes.png" width="560" alt="Test my notes asking for a note again">

This goes through every single hole, every pair of holes, and three room sounds. It takes about seven minutes.

1. Press **Test my notes** in Practice.
2. Play the note it shows and hold it. If it's right, it is saved and the next one comes.
3. If it's wrong, it tells you what it heard and waits for another try. **Back** repeats a note and **Next** skips one.
4. For the room sounds, press **Start** and do what it says.

You can stop at any time and carry on later the same day. **Make one zip** puts all your recordings in one file. The recordings stay on your drive.

## What not to do

**While playing**

- **Don't blow hard.** Breathe as if you were fogging a window. Hard breath bends the note, sounds two holes, and wears out the harmonica.
- **Don't play during "Stay quiet for a moment".** The app would learn your harmonica as background noise and then miss it. If it happened, press **Re-check room noise** and stay quiet.
- **Don't use headphones or earbuds as the microphone.** They are made for voices and remove music. Choose the Mac's own microphone.
- **Don't play music or the TV nearby.** The app can light up holes for it. Talking can also cause short flickers.
- **Don't trust it for bends, overblows or tongue tricks.** It can't hear them.

**With your files**

- **Don't unplug the drive while the app is open.** Close Safari and the Terminal window, then eject the drive in Finder.
- **Don't rename or move files inside `app` or `Recordings`.** The app finds them by name.
- **Don't keep your only copy inside `release`.** That folder is for building. Use the copy you made in step 5.
- **Don't upload `Recordings` anywhere public** unless you are happy for others to hear it. It includes your voice.

**With this project**

- **Don't add songs that are under copyright to this repository.** Put them in your own `My songs` folder.
- **Don't add recordings, `model.json` or personal details to it.** The `.gitignore` file already leaves them out, so don't force them in.
- **Don't open `index.html` by double-clicking.** The app can't work that way. Always use Start Harmonica.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| "This needs Node.js" | Install it from [nodejs.org](https://nodejs.org), then double-click Start Harmonica again. |
| "Another program is using address 4747" | Close other Terminal windows, or restart the Mac. |
| Safari can't open the page | The helper has stopped. Double-click **Start Harmonica**. |
| "Safari was not allowed to use the microphone" | In Safari's Settings, open Websites, then Microphone, and choose Allow for localhost. Do the same under Camera. In System Settings > Privacy & Security > Microphone, switch on Safari if it is listed. |
| "Another app is using the microphone" | Close Zoom, FaceTime and similar apps, then try again. |
| "The camera is off, but listening works" | You can keep playing. To see yourself, allow the camera and reload. |
| The bar doesn't move when you play | Choose another microphone in the list beside it. |
| The bar moves but no hole lights up | Press **Re-check room noise** and stay quiet. Then play one steady, gentle note closer to the Mac. |
| Two holes light when you want one | They are probably both sounding. Make your lips smaller. |
| Always the wrong holes | Check that your harmonica is in C and that hole 1 is on your left. |
| "It could not be saved" | Check that the drive is plugged in and has space. |
| A new version doesn't show | Reload the page. If it still looks old, close Safari and the Terminal window, then open Start Harmonica again. |

## Your files and privacy

Everything is in the `Harmonica Trainer` folder you copied.

| Name | What it is |
| --- | --- |
| `Start Harmonica.command` | Opens the app |
| `app` | The app itself |
| `Recordings` | Sounds from Test my notes. Wrong tries are in `misses`. |
| `My songs` | Songs you added |
| `practice-progress.json` | Your ticks |

- Sound and video never leave your Mac. The app works without the internet, except for links to web lessons.
- The camera is only shown, never recorded.
- Sound is saved only in Test my notes.
- Only your own Mac can open the app's address.

### The trained model

The app has two listeners. The **detector** is in this project and works for everyone. A small **trained model** can help it with notes it misses, but that one learned from its owner's private recordings, so it is **not** included here.

Without it, everything in this guide still works, and some quiet or low notes may take a second try. On one player's harmonica, the detector alone scored 94.8% and both together 98.4%. [MODEL.md](../MODEL.md) has all the numbers. The scripts used for training are not in this project either. If you train your own, `src/model.ts` shows the format, and the file goes in `app/web/model.json`.

## Update, move or remove it

- **Update:** download the project again and repeat steps 3 and 4 of [Set it up](#set-it-up). Then replace only the `app` folder in your copy with the new one. Your recordings, songs and ticks are kept. If you have a `model.json`, copy it across first.
- **Move:** close the app, then move the whole `Harmonica Trainer` folder.
- **Remove:** close the app and delete the folder. In Safari's Settings, under Websites, you can also remove localhost.
