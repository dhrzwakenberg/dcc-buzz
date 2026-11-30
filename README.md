# DCC Buzz

DCC Buzz provides the animated browser character for Buzz, the Drone Coding Challenge learning assistant. The component includes expressions, motion, speech bubbles and a quiet mode. The host chooses how and when Buzz responds.

## Part of Drone Coding Challenge

Drone Coding Challenge (DCC) teaches beginners to program with the Bitcraze Crazyflie. Buzz is the learning assistant.

| Component | Responsibility |
| --- | --- |
| [DCC Course](https://github.com/dhrzwakenberg/drone-coding-challenge) | Dutch lessons, challenges, examples, illustrations and instructor materials. |
| [DCC Studio](https://github.com/dhrzwakenberg/dcc-studio) | Local learning application, simulator, Python editor and drone services. |
| **DCC Buzz** | Buzz browser character, animation, expressions and Buzz Playground. |
| [DCC Buzz Brain](https://github.com/dhrzwakenberg/dcc-buzz-brain) | Local conversation and coaching, course context and Buzz Brain Lab. |

See the [shared DCC standards](https://github.com/dhrzwakenberg/drone-coding-challenge/blob/main/instructor/DCC-STANDARDS.md) (course repository access required).

Buzz Playground and the standalone integration example are available in this repository. The Playground simulates Studio events. Buzz Brain Lab embeds a pinned copy of the character.

## Getting started

From the repository root, serve the files with a local HTTP server. On Windows PowerShell:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

On Linux:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Buzz Playground](http://127.0.0.1:8000/playground/) in a modern browser. Keep the local server running for the module and stylesheet requests. The Playground has no installation or build step and works without internet access.

Choose a face or state under **Karakter**, try gestures and tune motion under **Beweging**, or send a custom message under **Spraak**. Click the preview or focus it and press the arrow keys to move Buzz. The DCC Studio controls simulate events that a host could send. **Exporteer SVG** downloads the current static face and tilt.

Open **Personality Lab** to play any of the 14 scenes, select a personality or adjust timing, weights and cooldowns. Use **Demomodus** for 3–7 second intervals at the default activity level. Normal Balanced timing is 20–60 seconds before cooldowns.

Open **Studio Labs** to style each eye and mouth, try 2.5D movement, preview any of the 20 effects, or play any of the 29 scenes. Scene Lab can run a sequence or preview locally pasted scene JSON. Enable **Speelse reacties en slepen** in **Karakter** to try hover, drag and wake reactions.

## Embed Buzz

Serve `src/` beside your page, preserving its file structure. Import the module after the element or use a deferred module script.

```html
<buzz-assistant id="buzz"></buzz-assistant>
<script type="module">
  import './src/buzz.js';

  const buzz = document.querySelector('#buzz');
  buzz.addEventListener('buzz-interact', () => {
    buzz.speak('Ik ben er als je me nodig hebt. Welke stap wil je samen bekijken?');
  });
</script>
```

See the [integration example](examples/index.html) and the [public API](docs/api.md). A host can call `buzz.pauseAutonomy()` during a lesson event, then `buzz.pauseAutonomy(false)`. It can use `buzz.setState('quiet')` to suppress motion, proactive speech and audio. Buzz is independently usable with host-authored hints.

## Development

- [Character design](docs/character-design.md)
- [Personality and coaching](docs/personality.md)
- [Architecture](docs/architecture.md)
- [State machine](docs/state-machine.md)
- [Animation library](docs/animation-library.md)
- [Scene Director and JSON format](docs/scene-director.md)
- [Development instructions](AGENTS.md)
- [Changelog](CHANGELOG.md)

Open the [browser suite](http://127.0.0.1:8000/tests/) with the local server running. It exercises the scene catalogue, scheduler, interruptions, visibility, motion settings, speech and the optional adapter contract alongside the V1 checks. Repeat with the browser’s OS-motion emulation set to reduce. Review the Playground in both themes and at a narrow width, and use the Network panel to confirm same-origin requests. Keep the server running when testing with internet access disabled.

### GitHub Pages

The [manual workflow](.github/workflows/pages.yml) stages the root entry point, Playground, module and example. After publishing is authorized, configure **Settings → Pages → Source → GitHub Actions** on a repository eligible for Pages and run **Deploy Buzz Playground** manually. The workflow preserves relative asset paths on project Pages URLs. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
