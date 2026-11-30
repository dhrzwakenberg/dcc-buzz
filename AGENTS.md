# DCC Buzz agent instructions

## Ecosystem context

Drone Coding Challenge (DCC) teaches beginners to program with the Bitcraze Crazyflie. Buzz is the learning assistant.

| Component | Responsibility |
| --- | --- |
| [DCC Course](https://github.com/dhrzwakenberg/drone-coding-challenge) | Dutch lessons, challenges, examples, illustrations and instructor materials. |
| [DCC Studio](https://github.com/dhrzwakenberg/dcc-studio) | Local learning application, simulator, Python editor and drone services. |
| **DCC Buzz** | Buzz browser character, animation, expressions and Buzz Playground. |
| [DCC Buzz Brain](https://github.com/dhrzwakenberg/dcc-buzz-brain) | Local conversation and coaching, course context and Buzz Brain Lab. |

See the [shared DCC standards](https://github.com/dhrzwakenberg/drone-coding-challenge/blob/main/instructor/DCC-STANDARDS.md) (course repository access required).

Work in the repository assigned to the task. Changes across repositories require explicit approval.

## Repository responsibilities and sources of truth

Develop the Buzz character and Buzz Playground here. The host chooses when Buzz helps learners and when to activate quiet mode. Read the [README](README.md), [public API](docs/api.md), [architecture](docs/architecture.md) and [character design](docs/character-design.md) before touching those areas. Playground controls simulate Studio events. DCC Buzz Brain's standalone Lab uses the public character API from a pinned revision.

## Character

- Preserve the canonical `0 0 360 245` SVG viewBox. The body is a rounded rectangle at (101, 58), 158 × 128, radius 39. The face is at (114, 77), 132 × 90, radius 27.
- Place four rotors at (62, 49), (298, 49), (62, 179) and (298, 179). Outer guard radii are (39, 18), and inner radii are (28, 11). Use approximately 13-unit light-grey mechanical arms.
- Neutral eyes are centered at (148, 113) and (212, 113) with radii (9, 14). Center the mouth near (180, 145) and the LED at (180, 176). Pivot tilt around (180, 120).
- Use Saxion Green `#009C82`, Blue `#85CEE4` and Grey `#C6C5BF`. Reserve Yellow `#FFDD00` and Pink `#DB0651` for functional accents. Character colors are Digital Face `#232936`, Dark Green Outline `#007762` and Light Green Highlight `#A8E7D8`.
- Keep the illustration flat with a transparent background and optional soft shadow. Preserve the silhouette and approved details. Obtain approval for a redesign. Keep the Saxion logo out of the mascot.

## Implementation

- Use vanilla ES modules, Web Components, Shadow DOM, SVG and browser APIs. Keep runtime files local, with zero third-party dependencies and no mandatory build.
- Separate the public element, behavior, expressions, animation, movement, speech, rendering, configuration and events. Keep positioning, hover, tilt and local effects on independent transform layers.
- Use English identifiers and kebab-case event, state and file names. Use Dutch for learner-facing copy by default.
- Keep ambient motion subtle and support interruption, OS reduced motion, quiet mode, and teardown of listeners, timers and animations. Test multiple independent instances.
- Build autonomous scenes from the local scene catalogue. Keep temporary poses, drift, scene flight and effects separate from application state, manual position and the canonical SVG.
- Keep individual eye shapes, eye geometry, mouth poses and accents independently selectable. Use local SVG glyphs and retain the default face when overrides are cleared.
- Keep manual and scripted depth layers independent of XY placement, user scale, hover and ground shadows. Bound effects to the scene area, cap particle counts and keep fictional error cards inside Buzz's display.
- Validate scene JSON and treat imported labels and dialogue as data. Keep imported scenes manual, and accept local adapter cues without requiring audio assets or an external service.
- Keep pointer reactions opt-in. Preserve the existing request-help event and release drag capture and timers when the component becomes inactive.
- Give user and host actions priority over scenes. Stop scene timers during speech, host pauses and background activity. Keep easter eggs infrequent, optional and visual by default.
- Keep demo timing confined to the Playground. Audio starts disabled and requires an explicit adapter. Cancel adapter playback when speech ends or when Buzz enters quiet mode.
- Use semantic controls, keyboard access, visible focus, sufficient contrast and readable status text. Render speech as plain text and avoid obstructing important controls. Keep the component usable on modest DCC laptops.
- Buzz is a curious, patient teammate. Offer questions and small hints that invite learners to reason and experiment. Use wit sparingly and acknowledge uncertainty.
- Keep code execution, editor writes, drone communications, flight control, safety decisions and AI services outside this component. Leave the physical drone-control stack and unrelated repositories alone.

## Development workflow

- Check the branch, working tree and relevant documentation before editing. Preserve existing collaborator changes and work from the agreed base.
- Keep one logical change per task. Use the repository's agreed branch and review workflow and focused English commit messages. Obtain approval before changing architecture, dependencies, public contracts, deployment or another repository.
- Human maintainers decide on integration and releases. Push changes only with authorization.

## Testing and validation

Run the browser suite and review the Playground in both themes and at narrow and wide sizes. Exercise animations, interruption, quiet and reduced-motion behavior, teardown, input safety, SVG export and local-only operation. Report the browser and OS tested and any gaps.

Update the integration API and behavior and animation docs when contracts change. Commit in focused increments. Keep deployment manual and obtain authorization before publishing or changing visibility. Obtain ownership and distribution agreement before adding a license.

## Required handover

Report the scope, files and commits, validation commands and results, known gaps, decisions and any follow-up that needs human review. Review the diff before delivery.
