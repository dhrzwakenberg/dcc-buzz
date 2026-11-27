# Public API

Import `src/buzz.js` to register `<buzz-assistant>`. The module also exports `BuzzAssistant`, `ANIMATIONS`, `EXPRESSIONS`, `STATES`, `DEFAULTS` and `BUZZ_EVENTS`. Methods operate on each element independently. Wait until it is connected and has layout before issuing visual commands.

## Properties and methods

| API | Result |
| --- | --- |
| `state`, `mood` | Current semantic state and expression |
| `settings` | Copy of the current settings |
| `position` | Last settled stage center as viewport coordinates `{ x, y }` in CSS pixels |
| `setState(state)` | Sets behavior and its entry mood. Returns the current state. `celebrating` starts a finite celebration. |
| `setMood(mood)` | Changes the expression. Returns the current mood. |
| `playAnimation(name, options?)` | Starts a [named animation](animation-library.md). Resolves to `true` on completion or `false` on cancellation or when unavailable. |
| `lookAt(target)` | Changes gaze. Pass `null` to center it. Returns whether the request was accepted. |
| `flyTo(target, options?)` | Moves the visual element. Resolves to `true` on arrival or `false` on cancellation or when unavailable. |
| `speak(text, options?)` | Displays plain text and announces it to assistive technology. Returns whether the message was accepted. |
| `dismissSpeech()` | Closes the current bubble and reports whether it was open. |
| `celebrate(options?)` | Plays a celebration and restores the previous behavior when appropriate. Resolves like `playAnimation()`. |
| `sleep()`, `wakeUp()` | Enter sleeping or restore the last resting state. Return the resulting state. |
| `show()`, `hide()` | Change visibility immediately. Return the resulting state. |
| `cancelAnimations()` | Cancels active finite animations, leaving ambient settings in place. |
| `reset()` | Clears transient activity and restores initial state, settings and position. |
| `configure(options)` | Patches settings and returns a copy. Invalid keys or types throw before applying changes. |
| `exportSVG()` | Returns standalone SVG markup for the current facial pose, gaze and configured tilt in canonical dimensions. |

Targets are connected DOM elements or `{ x, y }` objects using viewport coordinates such as `PointerEvent.clientX/clientY`. A DOM target resolves to the center of its current bounding box. Movement changes the visual position while retaining the element's layout space. It clamps the destination to the viewport and an optional boundary. In a space smaller than the character, Buzz settles at the center on that axis. Use an unscaled host container for viewport coordinate mapping and size the element to fit the available stage.

Finite animation options include `duration` in milliseconds and `signal` as an `AbortSignal`. Use `target` for `fly-to` and `look-at`, and `enabled` for `follow-cursor`. Invalid names or targets are reported as errors. Hidden or disconnected Buzz rejects visual commands with `false`. `enter` can reveal a hidden, connected Buzz.

## Speech options

`speak()` accepts `duration` (milliseconds, default 7500, 0 persists), `typing` (default false), `proactive` (default false), `avoid` (an element or array of elements), and `signal` (an `AbortSignal`). The timeout includes typing time. Text is read in full by the live region and rendered literally in the bubble. Closing the bubble is available by button, Escape while focused inside it, or `dismissSpeech()`. The renderer chooses the viewport position with the least overlap with the face and supplied controls.

## Configuration

| Key | Default | Values |
| --- | --- | --- |
| `hoverSpeed` | `1` | `0–3` multiplier |
| `hoverAmplitude` | `4` | `0–12` CSS px before scaling |
| `rotorSpeed` | `1.15` | `0–5` rotations per second |
| `tilt` | `0` | `-14–14` degrees |
| `scale` | `1` | `0.4–1.25` multiplier |
| `followCursor` | `false` | Boolean |
| `reducedMotion` | `false` | `true` forces reduced motion. `false` follows the OS. |
| `blink` | `true` | Boolean for automatic blinking |
| `boundary` | `null` | Element or the viewport when null |

Numeric values outside the supported ranges are clamped. Set the element's CSS `width` to fit the host layout. CSS custom properties `--buzz-focus`, `--buzz-bubble-bg`, `--buzz-bubble-text` and `--buzz-bubble-border` allow host styling.

## Events

These are bubbling, composed `CustomEvent`s with a frozen `detail` object. Speech events leave the message content with the caller.

| Event | Detail |
| --- | --- |
| `buzz-statechange` | `{ state, previous }` |
| `buzz-moodchange` | `{ mood, previous }` |
| `buzz-animationstart` | `{ name }` |
| `buzz-animationend` | `{ name, status }` where status is `finished` or `cancelled` |
| `buzz-positionchange` | `{ x, y }` after flight settlement, bounds adjustment or reset |
| `buzz-speechstart` | `{ proactive }` |
| `buzz-speechend` | `{ reason }`, including `dismissed`, `timeout`, `replaced`, `cancelled`, `quiet`, `hidden`, `reset` or `disconnected` |
| `buzz-interact` | `{ action: 'request-help' }` on clicking Buzz or activating the focused character with the keyboard |
