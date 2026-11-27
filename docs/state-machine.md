# State machine

The host sets semantic behavior. Each state supplies a default face on entry. `setMood()` changes that face independently and the current behavior persists.

| State | Entry mood | Behavior |
| --- | --- | --- |
| `idle` | `friendly` | Resting behavior |
| `thinking` | `thinking` | The host is preparing a response or hint |
| `offering-help` | `hint` | The host is offering assistance |
| `guiding` | `focused` | The host is guiding a learner |
| `celebrating` | `proud` | Runs one finite gesture, then restores the previous state and mood |
| `sleeping` | `sleeping` | Pauses ambient motion and cursor-following |
| `hidden` | `friendly` | Keeps layout space and removes Buzz from interaction |
| `quiet` | `friendly` | Pauses motion and cursor-following and suppresses proactive speech |

- Each resting state (`idle`, `thinking`, `offering-help` and `guiding`) becomes the return state for `wakeUp()`.
- `show()` restores the state before hiding. Hiding during a celebration remembers the most recent resting state and cancels the celebration.
- A celebration restores its saved state and mood on completion or cancellation if the host has left Buzz celebrating. An explicit intervening state change takes precedence.
- Quiet mode cancels ongoing gestures and movement and dismisses any proactive bubble. Explicit speech is accepted and appears immediately. Explicit repositioning uses an instant move.
- Sleeping and hiding also cancel ongoing gestures and movement. Hiding dismisses any bubble. `reset()` returns the component to idle and resets configuration, expression, gaze and position.

For activity coordination, the host can save its current resting state, call `setState('quiet')`, then explicitly restore the desired state when the activity ends.
