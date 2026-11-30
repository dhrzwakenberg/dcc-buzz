# Architecture

`src/buzz.js` registers the custom element and coordinates controllers in its Shadow DOM. Hosts decide when to call the API and receive bubbling, composed DOM events. No controller relies on the Playground or DCC Studio.

| Module | Responsibility |
| --- | --- |
| `behavior.js` | Semantic state and temporary-state restoration |
| `expressions.js` | Face poses and gaze within the canonical artwork |
| `face-art.js` | Local SVG glyphs, brows and animated accents |
| `animations.js` | Named gestures, browser animation lifecycles and cancellation |
| `movement.js` | Viewport coordinates, bounds and flight interruption |
| `depth.js` | Independent manual Z, pitch, roll and ground projection |
| `effects.js` | Bounded emitters, attached and detached effects, and frame cleanup |
| `idle-motion.js` | Drift, lean, blink and glance cadence, and per-rotor rates |
| `personality.js` | Weighted selection, timers, cooldowns and scene cancellation |
| `scenes.js`, `scene-player.js` | Scene Director, catalogue and synchronized tracks |
| `scene-definition.js` | Strict validation and portable JSON scene definitions |
| `reactions.js` | Opt-in pointer timing, proximity and bounded drag |
| `speech.js` | Plain-text rendering, punctuation timing, mouth cues, placement and optional audio lifecycle |
| `renderer.js` | SVG parts, component DOM and standalone static export |
| `config.js`, `events.js` | Settings, validation and event dispatch |

Manual position, scale, gestures, scene flight, scene orientation and idle drift use independent layers. Scene displacement is relative to the last settled position and is clamped against the viewport and host bounds. The temporary peek mask and divider live on scene-specific layers. Inside the SVG, base tilt, gaze, blink, lids and individual rotors use dedicated groups.

The component arbitrates between temporary poses and the public V1 behavior state. A scene can look sleepy without entering the host’s sleeping state. Cursor input takes priority over temporary gaze, while host commands, clicks and speech cancel a running scene. A single abort signal tears down its timelines, expressions, temporary effects and rotor modulation. The scheduler only runs while Buzz is visible, idle and eligible. Moving the viewport or resizing the bounds interrupts a scene so its precomputed path stays meaningful.

2.5D uses CSS perspective and scaling on dedicated body layers. The movement controller derives a scale cap from the scene bounds and settled XY position. Scene motion takes a separate track within the manual depth layer. The ground shadow uses its own projection so Buzz can grow while its shadow shrinks and shifts.

The effects controller draws local SVG primitives with one frame loop per active instance. It caps the instance at three emitters and 30 particles per emitter. Attached effects follow Buzz while detached effects use a viewport origin. Fictional error cards stay inside the digital display area, have a visible simulation label and leave host UI untouched.

Use CSS for expression transitions and rotor rotation. Use the Web Animations API for finite gestures, irregular drift segments and scene paths. Speech derives the text and SVG mouth cues from one grapheme timeline and announces the complete message once. Audio stays behind an opt-in host adapter with its own abort lifecycle.

The component loads its local stylesheet through a Shadow DOM stylesheet link. Serve the whole `src/` directory, preserving relative paths. The optional speech popover uses the browser top layer to escape overflow clipping. The fallback uses fixed positioning.

[DCC Course](https://github.com/dhrzwakenberg/drone-coding-challenge) owns lesson material. A host controls lesson state, hint timing, opt-outs and cooldowns. [Buzz Brain Lab](https://github.com/dhrzwakenberg/dcc-buzz-brain) maps coaching responses to the pinned character API. A future [DCC Studio](https://github.com/dhrzwakenberg/dcc-studio) host can translate its own events into calls such as `setState('quiet')` during flight. The character API exposes animation and speech; editor actions and drone commands remain the host's responsibility.
