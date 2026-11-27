# Animation library

Automatic hover uses a gentle CSS bob and the rotors counter-rotate. Blinks are sampled every 3.3–7.5 seconds while automatic motion is enabled. Cursor-following is opt-in. The animation methods below use kebab-case names.

| Name | Effect | Default duration |
| --- | --- | --- |
| `hover` | Preview one hover gesture | 1000 ms |
| `blink` | Close and reopen both eyes | 165 ms |
| `look-at` | Change gaze toward `options.target` or center it | 170 ms |
| `follow-cursor` | Toggle mouse and pen gaze with `options.enabled` | Immediate |
| `think` | Small tilt gesture | 850 ms |
| `speak` | Brief nod, usable separately from a bubble | 420 ms |
| `celebrate` | Brief rise and tilt with a proud face | 850 ms |
| `fly-to` | Translate toward `options.target`, clamped to bounds | 560 ms |
| `sleep` | Set sleeping state and ease down | 850 ms |
| `wake-up` | Wake and ease up | 480 ms |
| `enter` | Show and ease into view | 460 ms |
| `exit` | Ease out, then hide after completion | 380 ms |

Finite animations return a promise. New gestures replace previous gestures, while blink and flight run on independent layers. Replacing a flight starts from its currently rendered position. Aborting an exit leaves Buzz visible. Entry, sleep and wake apply their state transition as the gesture begins. Once applied, those transitions persist if the gesture is cancelled.

Reduced motion removes automatic movement and resolves finite gestures without visual travel. Quiet mode suppresses automatic motion, and direct requests use static changes. A direct `playAnimation('sleep')` can change the state to sleeping. The host controls when to make that transition.
