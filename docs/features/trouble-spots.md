# Trouble spots

When a Learn or Perform run ends, the app shows where the user went wrong, and points out the **trouble spot**: the short stretch of the run where most of their mistakes gathered. It offers to practice that stretch on its own, slowly and with one hand at a time if only one hand stumbled, and then to put it back into the section it came from. A run over a trouble spot can point out a smaller trouble spot within it in the same way, down to a single measure, and mastering the smaller spot leads back up to the larger one.

A **mistake** is a wrong note played, or in Perform mode also a note missed, whether it was not played at all or played too early or too late to count.

## Reviewing mistakes after a run

A user,

- when a Learn or Perform run ends with mistakes,
  - [x] sees the summary name the measures they made them in, as in "Mistakes in measures 5, 12, and 13", with three or more measures in a row named as a range, as in "Mistakes in measures 5–7 and 12".
  - [x] sees the summary at the bottom of the window, and the score scrolled so that the first of those measures is in view above it, with its count of mistakes.
  - [x] sees the score scrolled to the trouble spot instead, when the summary offers one.
  - [x] sees each of those measures outlined on the score, with the number of mistakes above it.
  - [x] sees "Wrong notes" in the summary count only keys that were not one of the run's notes played too early or too late, since those count as missed.
  - [x] sees each wrong note they played drawn where they played it, and each note they missed marked as missed, as during the run.
  - [x] sees the notes they played right left unmarked, so that the mistakes stand out.
- when a run ends without mistakes,
  - [x] sees no measures outlined and nothing marked.
- when they stop a run early,
  - [x] sees the mistakes they made so far marked in the same way, without a summary, counting only the music they reached.
- when they close the summary,
  - [x] still sees the mistakes marked, so that they can look them over.
  - [x] sees the score scrolled so that the first marked measure is in view below the section bar, or the trouble spot when one is offered, with the count of mistakes above it clear of the bar.
  - [x] can scroll to any marked measure and tap it to move the cursor there, as usual.
- when they start another run, select another section, or leave the piece,
  - [x] sees the marks cleared, except when the run is one over a trouble spot they just accepted (see below).
- when they open a section's details and choose an attempt in its history,
  - [x] tells the attempts of one day apart by their time of day, given to the second when two began in the same minute, which each "Show mistakes" button names to a screen reader too.
  - [x] sees that attempt's mistakes marked on the score in the same way, scrolled so that the first marked measure is in view, even when they chose it while practicing a trouble spot.
- when an attempt was recorded before mistakes were kept,
  - [x] finds no way to show its mistakes.

## Offering a trouble spot

When a run ends, the app can offer to practice the **trouble spot**: the few measures where the mistakes gathered, together with the measure played before them, so that practice leads into the spot from the music before it. During a Learn run, the app can also make a **stumble offer** right after several mistakes close together, without waiting for the run to end.

A user,

- when a run ends and its mistakes gather in a few measures,
  - [x] is offered to practice the measures with the mistakes together with the measure played before them, as in "Practice measures 11–13" for mistakes in measures 12 and 13.
- when a run ends and its mistakes gather in a few measures, the first of which is the measure the run began at,
  - [x] is offered to practice only the measures with the mistakes, so that practice never starts before where the run started.
- when a run ends and the mistakes gathered in a few measures were all made with one hand, and the measures have music for both hands,
  - [x] sees the offer to practice the trouble spot name the hand, as in "Practice measures 11–13 with the right hand".
- when a run ends and its mistakes gather in two places,
  - [x] is offered the trouble spot at the place with the most mistakes.
- when a run ends and its mistakes gather in two places with as many mistakes in each,
  - [x] is offered the trouble spot at the earlier place.
- when a run that scored below Gold ends with a trouble spot offered,
  - [x] sees the offer to practice the trouble spot as the main action.
- when a run that scored Gold or better ends with a trouble spot offered,
  - [x] sees the offer to practice the trouble spot beside the offer of the next section.
- when a run over a trouble spot ends and its mistakes gather in a smaller stretch within the trouble spot,
  - [x] is offered the smaller stretch as a trouble spot, counting only mistakes within the larger trouble spot itself and not in the measure played before it.
- when the score shows mistakes that gather in a few measures, after the summary is closed or for an attempt chosen in the history,
  - [x] finds the offer to practice the trouble spot under the section bar, as in "Practice measures 11–13".
- when a run's mistakes are spread across it, so that no few measures hold at least a third of them, or when the trouble spot would cover most of the run,
  - [x] is not offered a trouble spot, and sees the summary's usual actions.
- when they stumble during a Learn run, making three or more mistakes within one measure or two measures side by side,
  - [x] sees a stumble offer appear beside the notes to play, as in "Stuck? Practice measures 11–13", without the run pausing or the score moving.
  - [x] sees the stumble offer take in the measures just before the stumble too, as long as each of them has a mistake, up to four measures and the one before them, as in "Stuck? Practice measures 9–13" for mistakes in each of measures 10 to 13.
- when they stumble during a Learn run, and the stumble offer would practice only one hand,
  - [x] sees the stumble offer name the hand, as in "Stuck? Practice measures 11–13 with the right hand", shortened on a narrow screen to "Stuck? Measures 11–13, right hand" so that it stays on one row.
- when they have played through the measure after a stumble in a Learn run,
  - [x] sees the stumble offer go away, and not come back for the same measures in the run.
- when they stumble again just after an earlier stumble in a Learn run,
  - [x] sees the stumble offer widen to cover both stumbles.
- when they stumble during a Perform run,
  - [x] sees no stumble offer until the run ends, so that they can practice keeping going through mistakes.

## Practicing a trouble spot

A user,

- when they take a stumble offer,
  - [x] sees the run stop, with the mistakes made so far marked, and a run over the stumbled measures start, as when accepting the offer after a run.
- when they accept an offer to practice a trouble spot,
  - [x] sees the trouble spot's measures selected as a temporary section and the cursor at its start, so that they come into the trouble spot from the music before it.
  - [x] sees a Learn run start over the trouble spot at once, so that the app is already waiting for the first note, without their pressing play.
  - [x] still sees the mistakes within the trouble spot's measures marked until they play the first note, so that they can look them over before they start.
- when they accept an offer to practice a trouble spot whose mistakes were all made with one hand, and its measures have music for both hands,
  - [x] sees only the hand that made the mistakes chosen.
- when they run a trouble spot,
  - [x] plays on into the first notes of their hands in the measure after it before the run ends, so that the spot joins the music that follows.
- when a run over a trouble spot ends,
  - [x] sees the run's score and medal, without any claim of a new best or a new medal, since the run is not recorded.
- when a run over a trouble spot scores below Gold,
  - [x] is offered to go again as the main action.
- when a run over a trouble spot scores below Gold and a smaller trouble spot within it is offered,
  - [x] is offered the smaller trouble spot as the main action instead of going again.
- when a run over a trouble spot with one hand scores Gold or better,
  - [x] is offered to play the trouble spot with both hands as the main action, which starts the run at once.
- when a run over a trouble spot with both hands scores Gold or better,
  - [x] is offered to go back to the section they came from as the main action, as in "Back to Part A", which starts the run at once.
- when a run over a trouble spot with both hands scores Gold or better, and they came to it from a larger trouble spot,
  - [x] is offered to go back to the larger trouble spot instead, named by its measures, as in "Back to measures 11–13".
- when they go back to the section or the larger trouble spot they came from,
  - [x] sees the section or larger trouble spot selected again, with the mode, hands, and tempo of the run that found the trouble spot.
  - [x] sees the cursor one measure before where they started practicing the trouble spot, or at the start of the section or larger trouble spot when that measure lies before it, and carries on to its end.
  - [x] sees the mistakes they make in the measure the run starts in marked, but not counted toward a new trouble spot, since they start there without the music before it to lead them in.
- when a run back in the section or the larger trouble spot ends,
  - [x] is offered to go again as the main action, even when the run scored Gold or better, with any next section offered beside it.
  - [x] goes again from the start of the section or larger trouble spot, whether with "Go again", Space, or the play button.
- when a run back in a larger trouble spot ends,
  - [x] is offered to go on from the larger trouble spot beside the offer to go again.
- when they save a trouble spot,
  - [x] sees it become an ordinary section, named after its measures, keeping the mode and hands chosen for it.
- when they clear a trouble spot from the section bar,
  - [x] sees the section or larger trouble spot they came from selected again.
  - [x] still sees the mistakes of the run that found the trouble spot marked, and the offer to practice the trouble spot under the section bar.
- when they leave a trouble spot in any way other than saving it, by clearing it, choosing another section, or showing an attempt's mistakes,
  - [x] finds the mode, hands, and tempo of the run that found the trouble spot chosen again.
