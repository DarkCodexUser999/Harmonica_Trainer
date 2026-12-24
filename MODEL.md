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

**What the app uses:** still the current detector. The model with more data scores higher on notes, but in quiet moments it lights a hole 6.7% of the time, against 0.5% for the detector. A round of Test my notes on another day decides between them.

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
