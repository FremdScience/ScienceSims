# Periodic Table Escape Room

A four-lock chemistry escape room for student iPads. Students use physical clues at their lab station to open the Valence Lock first. That reveals a hidden riddle and unlocks the other three locks, which can be solved in any order.

## Putting it on GitHub Pages

1. Upload `index.html` (and this README if you like) to the repository, either the root folder or the folder Pages publishes from. The whole game is in that one file.
2. In the repository: **Settings → Pages → Build and deployment → Deploy from a branch**, pick the branch and folder, then **Save**.
3. Share the Pages link with students (it looks like `https://<account>.github.io/<repo>/`). Adding it to the iPad home screen from Safari's Share menu works well.

No build step and no accounts are needed. The 3D lock loads Three.js from cdnjs. If the school network blocks that, a flat illustrated lock appears instead and the game still works.

## How a round works

- **40-minute countdown.** The clock starts when the team taps **Begin challenge**. In the last 5 minutes it turns amber.
- **Wrong guesses cost 10 seconds.** Only full-length wrong guesses count. Entering too few digits just shows a reminder.
- **Overtime.** When the clock hits 0, a "Time's up! Keep working" banner appears and the clock counts up in red (`+02:15`). Teams can still finish.
- **Win screen.** It shows the total time, including penalties and the number of wrong guesses.
  - Finished under 40 minutes: the **EXTRA CREDIT** element tiles appear.
  - Finished over 40 minutes: a "great persistence" message appears instead.
  - Either way: confetti, the finish date and time, and "Show this screen to your instructor."
- **Refresh recovery.** An unfinished game survives a refresh for **60 minutes after Begin**. After that, reloading starts fresh. A page that's still open stays playable, so teams in overtime are never cut off.
- **Finished games aren't saved.** Reloading after a win starts a new game, so the next class never sees an old win screen. The finish date and time on the win screen show when it was earned.
- **Clues.** Only your colleague's original Valence clue appears on screen. Locks 2–4 rely on the physical clues.
- **Start over** (bottom of the page) resets immediately. "Play again" asks first so the win screen can't be wiped by accident.

## Teacher settings

Near the top of the `<script id="app-js">` section in `index.html`:

```js
const TIME_LIMIT_MIN = 40;    // countdown length / extra-credit cutoff
const PENALTY_SECONDS = 10;   // per wrong guess
const EXPIRE_MIN = 60;        // refresh recovery window after Begin
```

If you change the time or penalty, also update the matching numbers in the welcome message (search for "40 minutes" and "10 seconds").

## Changing an answer

Answers are stored as scrambled codes (hashes), so they don't appear when someone views the page source. To change one, generate a new code with the `make-hash.cjs` helper from the private tests folder (it is not part of this site). Replace the `hash:` value for that lock in `index.html`. If the length changes, update `len:` and the `help:` text too.

## Limits

This is a classroom game, not a secure test. Hashing stops casual peeking, but a determined student with programming skills could still work out a short numeric code. Timing lives on the iPad, so instructor sign-off is still what counts. No student data is collected or sent anywhere.
