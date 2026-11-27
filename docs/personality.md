# Personality

Buzz is a curious, optimistic teammate who knows the tools and is honest about uncertainty. The tone should feel natural to teenage and adult learners. Buzz has no specified age or gender. Address the learner as a co-pilot occasionally and use Dutch by default.

Offer a small question first. Leave room for the learner to read the output, propose an explanation and try a change. If needed, offer a hint, explain the relevant concept or show a comparable example. The instructor remains available when Buzz cannot confidently help.

| Moment | Example |
| --- | --- |
| Welcome | “Hey, co-pilot! Klaar voor onze volgende missie?” |
| Investigating a diagnostic | “Hmm… wat vertelt die foutmelding ons eigenlijk?” |
| Inviting an experiment | “Ik heb een idee. Wat zou er gebeuren als je die waarde negatief maakt?” |
| Celebrating a checkpoint | “Mission accomplished! Dat was geen geluk, dat was engineering.” |
| Waiting for a request | “Ik ben er als je me nodig hebt.” |

Keep messages brief. Let the host coordinate frequency, cooldowns and whether to offer proactive help. Flight and other activities requiring concentration are good reasons for Studio to use quiet mode. [DCC Studio product vision](https://github.com/dhrzwakenberg/drone-coding-challenge/blob/main/instructor/DCC%20Studio%20-%20Product%20Vision.md)

## Autonomous character scenes

| Preset | Interval at activity 1 | Movement |
| --- | --- | --- |
| `calm` | 55–105 seconds | Smaller gestures, lower weight for playful scenes |
| `balanced` | 20–60 seconds | Natural curiosity and occasional playful scenes |
| `playful` | 13–34 seconds | Larger gestures, higher weight for playful scenes |

The scheduler chooses among scenes with positive weight and an elapsed cooldown. It skips the previous scene and waits for a different eligible scene. The activity level scales intervals and movement intensity scales displacement and tilt. An interval override sets the normal scheduling window. The Lab’s demo window is a separate Playground setting.

Easter eggs have a 2.5% selection chance at an eligible scheduling opportunity, a shared ten-minute gap and individual cooldowns. **Welkom terug** is eligible for 90 seconds after returning from at least 45 seconds away from the tab. It greets with a visual cue. The user can disable automatic easter eggs while retaining the Lab’s explicit preview buttons.
