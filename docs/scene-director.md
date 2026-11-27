# Scene Director

The Director runs one scene at a time. A movement path and timed beats share the same clock. At any beat, a scene can change both eyes, the mouth or gaze and start effects, rotor changes, dialogue and optional audio in parallel. Later beats can replace or clear a pose. When playback ends or is interrupted, the component removes temporary layers and restores the host's pose, depth and position.

V1.2 adds Verliefd, Verlegen, Duizelig, Raketlancering, Systeem overbelast, Foutenjager, Missie geslaagd, Te dichtbij, Schermtik, Insectenjager, De tovenaar, Mini-Buzz, Te veel koffie, De hacker and Dagdromen. Slaperig extends the existing nap with a synchronized optional yawn cue. These names label fictional character behavior. Autonomy selects from the weighted catalogue and leaves dialogue for manually triggered scenes.

## Local JSON

Scene Lab exports a selected definition and previews validated JSON from a local file or pasted text. `sceneDefinition(name)` exports a built-in definition. `validateScene(definition)` returns a validated copy. `playSceneDefinition(definition, { speed, signal })` plays a local definition as a manual scene.

```json
{
  "version": 1,
  "name": "sensor-scan",
  "label": "Even kijken",
  "duration": 2400,
  "path": [
    [0, 0, 0, 0],
    [0.35, 12, -5, 4, 0, 0.2, -9],
    [0.7, -6, 0, -3, 0, -0.15, 3],
    [1, 0, 0, 0]
  ],
  "beats": [
    [0, { "face": { "left": { "shape": "scan" }, "right": { "shape": "spinner" } }, "rotors": 1.15 }],
    [0.4, { "face": { "mouth": "smile" }, "fx": [{ "name": "lightbulb", "duration": 900 }], "cue": "chirp" }],
    [0.8, { "face": null, "blink": true }]
  ]
}
```

- `duration` is in milliseconds, from 250 to 9000.
- A path row contains normalized time, X, Y, body lean, optional yaw, Z, pitch and opacity. X and Y are CSS pixels relative to the settled position. Z ranges from −1 to 1. Times go from 0 to 1. Omit `path` for a stationary scene.
- Each beat contains normalized time and an object of cues. Valid fields are `mood`, `gaze`, `lid`, `mouth`, `rotors`, `blink`, `face`, `fx`, `speech` and `cue`. Built-in legacy effects use `effect`. A `face: null` clears the scene face override.
- `fx` contains at most three effect definitions with a `name` and optional [effect parameters](api.md#depth-and-effects). `speech` uses plain `text` with optional `duration` and `typing`. The `cue` string is a short lowercase identifier handled only by a supplied audio adapter.
- Use `linear: true` for linear rather than eased path segments. The optional `mask` is a set of time and right-side inset pairs for the peek divider.

The validator allows at most 72 path keyframes and 48 beats. Importing a definition adds no scripts, URLs, assets or autonomous entries. The Lab limits pasted JSON to 64,000 characters and uses a sequence of up to eight built-in scenes.
