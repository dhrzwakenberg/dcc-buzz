# Character design

Buzz is a compact green X-configuration quadcopter. The four green oval guards surround light-grey rotors on mechanical supports. A dark rounded display holds two light-blue eyes and a small digital mouth. A short highlight and a centered status LED frame the face.

V1 uses the written canonical geometry as its design reference. The art remains flat with a transparent background and a soft, optional-looking ground shadow. [DCC Visual Style Guide](https://github.com/dhrzwakenberg/drone-coding-challenge/blob/main/instructor/Visual%20Style%20Guide.md)

| Part | Geometry in the `0 0 360 245` viewBox |
| --- | --- |
| Body | `x=101 y=58 width=158 height=128 rx=39` |
| Digital face | `x=114 y=77 width=132 height=90 rx=27` |
| Rotors | `(62,49) (298,49) (62,179) (298,179)` |
| Guard and inner rim | Outer radii `39/18`, inner radii `28/11` |
| Mechanical arms | Approximately 13 units wide including the outline |
| Neutral eyes | `(148,113)` and `(212,113)`, radii `9/14` |
| Mouth and LED | Near `(180,145)` and `(180,176)` |
| Tilt | Pivot at `(180,120)` |

| Color | Use |
| --- | --- |
| Saxion Green `#009C82` | Body and guards |
| Saxion Blue `#85CEE4` | Digital face details and focus LED |
| Saxion Grey `#C6C5BF` | Mechanical parts and sleep LED |
| Saxion Yellow `#FFDD00` | Concern and confusion LED |
| Saxion Pink `#DB0651` | Reserved for functional accents |
| Digital Face `#232936` | Display and dark rotor recess |
| Dark Green Outline `#007762` | Body and guard outlines |
| Light Green Highlight `#A8E7D8` | Highlight and default LED |

The renderer exposes independent SVG groups for the body, arms, guards, rotors, digital face, eyes, brows, mouth, LED, effects and shadow. The live SVG can overflow its viewBox to give tilted artwork room. The standalone export embeds the current pose colors, geometry and shadow gradient and uses the canonical viewBox.
