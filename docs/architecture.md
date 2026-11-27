# Architecture

`src/buzz.js` registers the custom element and coordinates controllers in its Shadow DOM. Hosts decide when to call the API and receive bubbling, composed DOM events. No controller relies on the Playground or DCC Studio.

| Module | Responsibility |
| --- | --- |
| `behavior.js` | Semantic state and temporary-state restoration |
| `expressions.js` | Face poses and gaze within the canonical artwork |
| `animations.js` | Named gestures, browser animation lifecycles and cancellation |
| `movement.js` | Viewport coordinates, bounds and flight interruption |
| `speech.js` | Plain-text rendering, announcement, lifetime and placement |
| `renderer.js` | SVG parts, component DOM and standalone static export |
| `config.js`, `events.js` | Settings, validation and event dispatch |

Movement, scale, gestures and CSS hover use independent HTML layers. Tilt, eyes, blink, gaze and rotors use independent SVG groups with explicit pivots. This lets a blink finish while a flight is replaced. Ambient motion and expression transitions live in CSS. The Web Animations API gives finite gestures and movement a shared completion and cancellation contract.

The component loads its local stylesheet through a Shadow DOM stylesheet link. Serve the whole `src/` directory, preserving relative paths. The optional speech popover uses the browser top layer to escape overflow clipping. The fallback uses fixed positioning.

Studio owns the learning engine, lesson and hint content, opt-outs, cooldowns and timing. It can translate its events into component calls, including `setState('quiet')` during flight. Buzz receives no editor or drone-control capabilities.
