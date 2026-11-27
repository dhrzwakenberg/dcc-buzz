# Public API

Import `src/buzz.js` to register `<buzz-assistant>`. The module also exports `BuzzAssistant`, `ANIMATIONS`, `EXPRESSIONS`, `STATES`, `DEFAULTS`, `BUZZ_EVENTS`, `SCENE_CATALOG` and `PERSONALITIES`. Methods operate on each element independently. Wait until it is connected and has layout before issuing visual commands.

## Properties and methods

| API | Result |
| --- | --- |
| `state`, `mood` | Current semantic state and expression |
| `settings` | Copy of the current settings |
| `position` | Last settled stage center as viewport coordinates `{ x, y }` in CSS pixels |
| `face`, `depth` | Copies of the current host face overrides and settled depth pose |
| `personalityStatus` | `{ scene, status, nextAt, progress, blocked }`. `scene` is the active name or `null`. `nextAt` is an epoch timestamp in milliseconds or `null`. `progress` is from 0 to 1. `blocked` is a reason or `null`. |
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
| `playScene(name, options?)` | Plays a scene from `SCENE_CATALOG`. Resolves to `true` on completion and `false` on interruption or when unavailable. |
| `playSceneDefinition(definition, options?)` | Validates and plays a local [JSON scene](scene-director.md). |
| `setFace(patch)` | Updates independent facial overrides and returns a copy. Pass `null` to clear them. |
| `setDepth(patch, options?)` | Sets Z, pitch and roll independently of XY and scale. Resolves to a completion boolean. |
| `playEffect(name, options?)` | Plays an effect from `EFFECT_CATALOG`. Resolves to a completion boolean. |
| `cancelEffects()` | Removes attached and detached emitters immediately. |
| `playRandomScene(options?)` | Previews a weighted regular scene other than the previous scene. Preview ignores cooldowns. |
| `interruptScene()` | Requests cancellation and reports whether a scene was active. |
| `resetScenes()` | Clears the active scene, its cooldown history and pending schedule. Starts a fresh schedule when eligible. |
| `pauseAutonomy(paused = true)` | Blocks autonomous movement and scene playback while Studio handles an event. Pass `false` to resume. |
| `reset()` | Clears transient activity and restores initial state, settings and position. |
| `configure(options)` | Patches settings and returns a copy. Invalid keys or types throw before applying changes. |
| `exportSVG()` | Returns standalone SVG markup for the current facial pose, gaze and configured tilt in canonical dimensions. |

Targets are connected DOM elements or `{ x, y }` objects using viewport coordinates such as `PointerEvent.clientX/clientY`. A DOM target resolves to the center of its current bounding box. Movement changes the visual position while retaining the element's layout space. It clamps the destination to the viewport and an optional boundary. In a space smaller than the character, Buzz settles at the center on that axis. Use an unscaled host container for viewport coordinate mapping and size the element to fit the available stage.

Finite animation options include `duration` in milliseconds and `signal` as an `AbortSignal`. Use `target` for `fly-to` and `look-at`, and `enabled` for `follow-cursor`. Invalid names or targets are reported as errors. Hidden or disconnected Buzz rejects visual commands with `false`. `enter` can reveal a hidden, connected Buzz.

Scene options are `signal` and an optional `speed` multiplier (`0.5–12`, default `1`). A scene requires visible, idle Buzz and pauses for speech or an explicit animation. Quiet mode and the OS reduced-motion preference block scene playback. Preview buttons can play rare scenes while automatic easter eggs are disabled. `mood` and `state` describe the host pose and behavior during temporary scenes. The scene status is `running`, `scheduled`, `paused` or `disabled`.

## Face

`setFace({ left, right, mouth, accent })` accepts an independent eye object for each side. An eye can specify `shape`, `brow`, `x` (−12 to 12), `y` (−9 to 9), `scale` (0.45 to 1.6) and `lid` (0.08 to 1). The previous value persists for omitted fields. Pass `null` for one eye to clear its overrides. The module exports `EYE_SHAPES`, `BROWS`, `FACE_ACCENTS` and `MOUTH_SHAPES`. Use `default` to keep an eye’s original vector shape and mood proportions. Gaze tracking adds its offset to the individual eye positions.

`mouth` and `accent` can be named values or `null`. Mouth overrides yield to active dialogue cues. A temporary scene or interaction leaves `face` unchanged. `exportSVG()` snapshots the displayed face without active emitters or hidden glyphs.

Pass `{ replace: true }` as the second argument to apply a fresh face in one operation.

## Depth and effects

`setDepth()` accepts `z` (−1 to 1), `pitch` and `roll` (−24° to 24°). Positive depth grows toward the viewer when there is room. The projection respects the viewport and the configured boundary at the current XY position. The optional settings are `duration` in milliseconds, `overshoot` (default true), and `signal` as an `AbortSignal`. Reduced motion applies the target immediately. `settings.scale` still controls the base size.

`playEffect()` accepts `duration` (90–4500 ms), `intensity` (0–2), `count` (1–30), `color` as a six-digit hex string, `attach` (`'buzz'` or `'stage'`), `position` as `{ x, y }`, and `signal`. An attached position is an offset relative to the effect’s anchor on Buzz. A detached position uses viewport CSS pixels. The optional `driftX` and `driftY` move an emitter outward from its anchor. The component uses a static preview under reduced motion and stops effects in quiet mode, on hiding or on removal. Fictional error cards always stay on the digital display.

## Reactions

Enable `configure({ reactions: true })` for hover, click, double-click, rapid motion, playful reversal, prolonged proximity, drag-and-drop and tap-to-wake. The original request-help event still fires on ordinary activation. A drag releases on expiry of the pointer, loss of focus or a component pause, and the final position stays within the movement bounds.

## Speech options

`speak()` accepts `duration` (milliseconds, default 7500, 0 persists), `typing` (default false), `proactive` (default false), `avoid` (an element or array of elements), and `signal` (an `AbortSignal`). The timeout includes typing time. Text is read in full by the live region and rendered literally in the bubble. Closing the bubble is available by button, Escape while focused inside it, or `dismissSpeech()`. The renderer chooses the viewport position with the least overlap with the face and supplied controls.

The component ships with silent speech. Hosts can supply `audioAdapter: { play({ text, lang, signal, onMouth }) { … } }` and opt in with `audioEnabled: true`. The adapter can return a promise for playback and should stop its resources when `signal` aborts. It may call `onMouth('narrow' | 'round' | 'wide' | 'yawn' | null)` to override visual mouth cues during playback. `lang` comes from the closest HTML language attribute, with `nl` as the fallback. Dismissal, replacement, page hiding, disconnect and quiet mode stop the adapter. A failed adapter leaves the text bubble readable.

An adapter may also implement `cue({ name, scene, speed, signal })` for synchronized scene audio. Cue-only adapters are supported. Buzz supplies cue identifiers and timings, while the host owns audio assets and respects the abort signal.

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
| `autonomous` | `true` | Enables scheduled scenes and spontaneous glances |
| `personality` | `'balanced'` | `calm`, `balanced` or `playful` |
| `activityLevel` | `1` | `0–2` interval multiplier. Zero disables scheduled scenes. |
| `motionIntensity` | `1` | `0–1.5` scaling before the preset modifier and bounds |
| `sceneInterval` | `null` | Preset timing or `{ min, max }` in milliseconds, from `1000` to `3600000` |
| `sceneWeights` | `{}` | Scene name to weight (`0–100`). Zero excludes a scene from selection. |
| `sceneCooldowns` | `{}` | Scene name to cooldown (`0–3600000` ms) |
| `easterEggs` | `true` | Permits rare autonomous picks |
| `audioEnabled` | `false` | Enables the supplied audio adapter |
| `audioAdapter` | `null` | Object with `play()`, `cue()`, or both |
| `reactions` | `false` | Enables optional pointer reactions and drag |

Numeric values outside the supported ranges are clamped. Set the element's CSS `width` to fit the host layout. CSS custom properties `--buzz-focus`, `--buzz-bubble-bg`, `--buzz-bubble-text` and `--buzz-bubble-border` allow host styling.

Scene weight and cooldown maps replace their previous overrides, so merge entries when updating one key. Unspecified scenes use the catalogue defaults.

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
| `buzz-scenestart` | `{ name, label, source }`, with `manual` or `autonomous` source |
| `buzz-sceneend` | `{ name, label, source, status, reason }`, with `finished` or `cancelled` status |
| `buzz-sceneschedule` | `{ status, nextAt, reason }` when eligibility or the next timestamp changes |
| `buzz-facechange` | Current host face override |
| `buzz-depthchange` | `{ z, pitch, roll }` after a manual depth change settles |
| `buzz-reaction` | `{ trigger }` for a visual interaction reaction |
