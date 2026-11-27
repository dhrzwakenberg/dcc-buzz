# Animation library

Idle motion uses short, randomly timed horizontal and vertical drift segments. Tilt follows direction, and rotor speed varies slightly as Buzz rises and settles. While ambient motion is active, the time to the next blink varies between roughly 2.7 and 7.9 seconds. Some blinks come in pairs. Autonomous glances and brief expressions yield to active cursor gaze. The animation methods below use kebab-case names.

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

## Scenes

Play scenes with `playScene(name)` or preview them in the Personality Lab. They run for roughly two to four and a half seconds. Each returns to the host’s pose and position. The base behavior stays idle during scenes.

| Scene | Action |
| --- | --- |
| `curious` | Glances left, right and up with a small lean and blink |
| `flight-practice` | Makes a small bounded orbit and returns |
| `system-check` | Looks at each rotor and varies its speed |
| `sleepy` | Droops, yawns, settles to sleep and smoothly wakes |
| `oops` | Wobbles briefly, recovers and looks relieved |
| `little-dance` | Bobs to a short rhythm with a smile |
| `peekaboo` | Moves behind a temporary visual divider, peeks and returns |
| `eureka` | Thinks, brightens and shows a brief lightbulb |
| `gravity-glitch` | Drops slightly and corrects with a rotor surge |
| `full-flip` | Does one 360-degree flip around its vertical axis |
| `low-battery` | Slows down as a visual battery indicator recharges |
| `digital-bug` | Follows a tiny digital bug with its eyes |
| `paperclip-tribute` | Spots a temporary paperclip outline |
| `welcome-back` | Gives a brief visual greeting |

Studio Labs also includes fifteen [cinematic scenes](scene-director.md). The original scenes and `playAnimation()` names remain available.
