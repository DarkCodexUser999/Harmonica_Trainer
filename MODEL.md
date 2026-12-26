# Is the model overfitting?

**Yes.** The model that scored about 99% had learned one harmonica in one room. It did much worse on harmonicas it had never heard.

Each score is over short windows of sound (85 ms), counted before the app smooths them for the screen. F1 combines precision (when it shows a hole, is it right?) and recall (when a hole is played, does it show it?).

| | Tested on | Precision | Recall | F1 |
| --- | --- | --- | --- | --- |
| Model taught by one player only | The rounds it learned from | 100% | 100% | 100% |
| Same model | That player's round it had not heard | 99.6% | 99.8% | 99.7% |
| Same model | **Other harmonicas** | 80.9% | 53.2% | **64.2%** |
| Model taught with more harmonicas | That player's round it had not heard | 99.2% | 98.7% | 99.0% |
| Same method | A harmonica it had not heard | 95.6% | 89.4% | 92.4% |
| Model taught only by other harmonicas | This player's harmonica | | | 45.4% |
| The app's current detector, no training | This player's harmonica | 99.4% | 95.2% | 97.2% |
| The app's current detector, no training | Other harmonicas | 92.5% | 86.3% | 89.3% |

**What the app uses:** both together, since a second day of recordings settled it. See the next part.

## The second day

On 2026-12-26 the same player recorded two new rounds. The models below never heard them: they learned only from the first day and three free harmonica sets.

| On the new rounds | F1 | False holes in quiet |
| --- | --- | --- |
| Detector alone | 94.8% | 0% |
| Model alone | 99.1% | 0% |
| **Both together** | **98.4%** | **0%** |

| On other harmonicas, never heard | F1 |
| --- | --- |
| Detector alone | 81.9% |
| Model alone | 76.6% to 80.6% |
| **Both together** | **84.2% to 84.5%** |

The second table uses a stricter set of windows than the table at the top, so compare the numbers only within one table.

The model alone wins on this player's harmonica but loses on others, and it misses extra holes that leak in: of 26 "try again" moments the detector judged 22 correctly, the model 19 to 20, both together 23. So the detector decides first, and the model speaks only when the detector is blank and it is at least 90% sure about every hole.

Leaving out each of the five rounds in turn (three on day one, two on day two):

| Round left out | Detector F1 | Together F1 | False holes in quiet, detector | together |
| --- | --- | --- | --- | --- |
| Day 1, round 1 | 99.1% | 99.5% | 0% | 0% |
| Day 1, round 2 | 98.5% | 99.2% | 0.8% | 3.1% |
| Day 1, round 3 | 93.9% | 98.4% | 0.8% | 0.8% |
| Day 2, round 1 | 96.8% | 99.2% | 0% | 0% |
| Day 2, round 2 | 92.8% | 97.9% | 0% | 0% |

On the screen, after smoothing, on the new rounds:

| | Detector | Together |
| --- | --- | --- |
| Single notes shown right | 95.2% | 98.9% |
| Pairs shown right | 96.5% | 97.6% |
| Quiet room stays dark | 100% | 100% |
| Short false lights in 18 minutes of speech | 3 | 7 |

**The cost** is a few more short flickers when someone talks, each a third of a second or less. A note heard only by the model must last a little longer before it shows, which cut these from 19 to 7. That delay was chosen on this same speech, so expect a few more on other voices.

The copy in use learned from all five rounds. No unheard recording is left to score that exact copy, so the numbers above come from its twin that learned from day one only. Its weights come from private recordings and are not in this project.

## Each hole, on this player's harmonica

The model here learned from other rounds and other harmonicas, never the round it is tested on.

| Hole | Windows | Detector precision | recall | F1 | Model precision | recall | F1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 out | 150 | 100% | 66% | 80% | 99% | 97% | 98% |
| 1 in | 150 | 99% | 98% | 98% | 98% | 99% | 98% |
| 2 out | 225 | 99% | 98% | 98% | 98% | 88% | 93% |
| 2 in / 3 out | 450 | 99% | 98% | 99% | 98% | 99% | 98% |
| 3 in | 225 | 99% | 97% | 98% | 97% | 99% | 98% |
| 4 out | 225 | 100% | 100% | 100% | 100% | 100% | 100% |
| 4 in | 225 | 100% | 100% | 100% | 100% | 100% | 100% |
| 5 out | 225 | 99% | 97% | 98% | 99% | 100% | 99% |
| 5 in | 225 | 97% | 100% | 98% | 100% | 100% | 100% |
| 6 out | 225 | 100% | 97% | 98% | 100% | 100% | 100% |
| 6 in | 225 | 100% | 92% | 96% | 100% | 100% | 100% |
| 7 out | 225 | 100% | 95% | 97% | 100% | 100% | 100% |
| 7 in | 225 | 100% | 96% | 98% | 100% | 100% | 100% |
| 8 out | 225 | 100% | 93% | 96% | 100% | 99% | 100% |
| 8 in | 225 | 98% | 95% | 96% | 100% | 97% | 99% |
| 9 out | 225 | 100% | 90% | 95% | 100% | 100% | 100% |
| 9 in | 225 | 100% | 96% | 98% | 100% | 100% | 100% |
| 10 out | 150 | 100% | 91% | 95% | 99% | 97% | 98% |
| 10 in | 150 | 100% | 99% | 100% | 100% | 100% | 100% |

## Each hole, on other harmonicas

The model never heard the harmonica it is tested on. Very few of these recordings have holes 7 to 10 breathing in, so those rows say little.

| Hole | Windows | Detector precision | recall | F1 | Model precision | recall | F1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 out | 269 | 76% | 86% | 81% | 85% | 74% | 79% |
| 1 in | 187 | 87% | 86% | 87% | 89% | 85% | 87% |
| 2 out | 386 | 82% | 87% | 84% | 88% | 87% | 88% |
| 2 in / 3 out | 871 | 91% | 84% | 88% | 96% | 89% | 92% |
| 3 in | 309 | 95% | 72% | 82% | 97% | 91% | 94% |
| 4 out | 470 | 93% | 78% | 85% | 94% | 77% | 85% |
| 4 in | 436 | 92% | 87% | 89% | 92% | 86% | 89% |
| 5 out | 426 | 96% | 73% | 83% | 100% | 91% | 95% |
| 5 in | 75 | 83% | 65% | 73% | 100% | 87% | 93% |
| 6 out | 434 | 99% | 93% | 96% | 100% | 99% | 99% |
| 6 in | 40 | 100% | 88% | 93% | 100% | 90% | 95% |
| 7 out | 243 | 100% | 100% | 100% | 100% | 99% | 99% |
| 7 in | 4 | 100% | 100% | 100% | 0% | 0% | 0% |
| 8 out | 260 | 99% | 100% | 99% | 99% | 100% | 99% |
| 8 in | 24 | 100% | 96% | 98% | 100% | 75% | 86% |
| 9 out | 235 | 100% | 99% | 99% | 100% | 98% | 99% |
| 9 in | 15 | 100% | 100% | 100% | 100% | 100% | 100% |
| 10 out | 223 | 100% | 100% | 100% | 100% | 100% | 100% |
| 10 in | 0 | no data | | | no data | | |

## The sounds

| Collection | What it is | Licence |
| --- | --- | --- |
| Own recordings | 3 rounds, one day, one harmonica in C | Private, not in this repository |
| [filipemlins/harmonica-dataset](https://github.com/filipemlins/harmonica-dataset) | 37 of its 43 solo recordings, on C, G and B flat harmonicas. 6 were left out because their labels did not match the sound. | None stated, so used only for this check and not copied here |
| [simonepiervergili-leeoskar](https://github.com/neosoundfonts/simonepiervergili-leeoskar), [hohnersilverstar](https://github.com/neosoundfonts/simonepiervergili-hohnersilverstar), [unknownharmonica](https://github.com/neosoundfonts/simonepiervergili-unknownharmonica) | Every hole, blowing only, on three harmonicas in C | CC0, free to use |

## What these numbers can't show

- Own takes were saved only when the detector recognised the note, which flatters the detector.
- Bent notes and chords of four or more holes were left out, because neither can show them. That was about a third of the played windows in the first collection.
- The three CC0 harmonicas were recorded by the same person, so they are more alike than three strangers' would be.
- Real playing on a different day is still untested.
