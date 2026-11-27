import { ANIMATIONS, BUZZ_EVENTS, DEFAULTS, EFFECT_CATALOG, EXPRESSIONS, EYE_SHAPES, SCENE_CATALOG, STATES,
  sceneDefinition, validateScene } from '../src/buzz.js';
import { Personality } from '../src/personality.js';

const fixture = document.getElementById('fixture');
const target = document.getElementById('target');
const results = document.getElementById('results');
const summary = document.getElementById('summary');
const cases = [];
const tick = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const pause = delay => new Promise(resolve => setTimeout(resolve, delay));
const osReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

function check(name, run, timeout = 4000) {
  cases.push({ name, run, timeout });
}

function part(buzz, selector) { return buzz.shadowRoot.querySelector(selector); }

async function create(options = {}) {
  const buzz = document.createElement('buzz-assistant');
  buzz.configure({ blink: false, boundary: fixture, ...options });
  fixture.append(buzz);
  fixture.scrollIntoView({ block: 'center', behavior: 'instant' });
  const css = part(buzz, 'link');
  if (!css.sheet) await new Promise((resolve, reject) => {
    css.addEventListener('load', resolve, { once: true });
    css.addEventListener('error', reject, { once: true });
  });
  await tick();
  await until(() => buzz.personalityStatus.blocked !== 'not-visible');
  return buzz;
}

async function until(predicate, timeout = 1250) {
  const deadline = performance.now() + timeout;
  while (performance.now() < deadline) {
    const result = predicate();
    if (result) return result;
    await pause(12);
  }
  throw new Error('Expected condition did not occur');
}

check('Canonical viewport, four rotors and nine distinct expressions', async () => {
  const buzz = await create();
  assert(part(buzz, 'svg').getAttribute('viewBox') === '0 0 360 245', 'Wrong viewBox');
  for (const kind of ['rotor', 'rotor-guard']) {
    assert(buzz.shadowRoot.querySelectorAll('[data-part="' + kind + '"]').length === 4, 'Wrong part count: ' + kind);
  }
  const signatures = new Set();
  for (const mood of EXPRESSIONS) {
    buzz.setMood(mood);
    await tick();
    const poses = [...buzz.shadowRoot.querySelectorAll('.eye-pose')].map(eye => eye.style.transform);
    signatures.add([...poses, part(buzz, '[data-part="mouth"]').getAttribute('d')].join('|'));
    assert(buzz.mood === mood && buzz.state === 'idle', 'Mood must be independent from state');
  }
  assert(signatures.size === 9, 'All nine expressions must differ');
});

check('All named animations settle and emit completion', async () => {
  const buzz = await create();
  const events = [];
  buzz.addEventListener(BUZZ_EVENTS.animationEnd, event => events.push(event.detail));
  for (const name of ANIMATIONS) {
    const result = await buzz.playAnimation(name, { target, duration: 35 });
    assert(result, name + ' did not finish');
    assert(events.some(detail => detail.name === name && detail.status === 'finished'), name + ' did not emit completion');
  }
  assert(buzz.state === 'hidden', 'Exit should hide');
  assert(await buzz.playAnimation('enter', { duration: 20 }) && buzz.state === 'idle', 'Enter should reveal');
});

check('Same-channel interruption, aborts and explicit cancellation settle', async () => {
  const buzz = await create();
  const starts = [];
  const ends = [];
  buzz.addEventListener(BUZZ_EVENTS.animationStart, event => starts.push(event.detail.name));
  buzz.addEventListener(BUZZ_EVENTS.animationEnd, event => ends.push(event.detail));
  const flight = buzz.flyTo(target, { duration: 600 });
  const blink = buzz.playAnimation('blink', { duration: 35 });
  const next = buzz.flyTo({ x: 0, y: 0 }, { duration: 35 });
  assert(!(await flight) && await next && await blink, 'Flight replacement should preserve an independent blink');
  const controller = new AbortController();
  const gesture = buzz.playAnimation('think', { signal: controller.signal });
  controller.abort();
  assert(!(await gesture), 'AbortSignal should cancel the gesture');
  const exit = buzz.playAnimation('exit');
  buzz.cancelAnimations();
  assert(!(await exit) && buzz.state !== 'hidden', 'Cancel should preserve visibility');
  assert(starts.length === ends.length && ends.filter(result => result.status === 'cancelled').length === 3, 'Unbalanced cancellation events');
});

check('State defaults and restoration are deterministic', async () => {
  const buzz = await create({ reducedMotion: true });
  for (const [state, mood] of Object.entries(STATES)) {
    buzz.setState(state);
    assert(buzz.state === state, 'Unexpected state for ' + state);
    assert(buzz.mood === mood, 'Unexpected default mood for ' + state);
    if (state === 'celebrating') await tick();
  }
  buzz.setState('guiding');
  buzz.setMood('hint');
  await buzz.celebrate();
  assert(buzz.state === 'guiding' && buzz.mood === 'hint', 'Celebration must restore prior behavior and expression');
  buzz.sleep();
  assert(buzz.state === 'sleeping' && buzz.mood === 'sleeping', 'Sleep should change state and mood');
  buzz.hide();
  buzz.show();
  assert(buzz.state === 'sleeping', 'Show should restore sleeping state');
  buzz.wakeUp();
  assert(buzz.state === 'guiding', 'Wake should restore base state');
  buzz.setState('quiet');
  buzz.hide();
  buzz.show();
  assert(buzz.state === 'quiet' && !(await buzz.celebrate()), 'Visibility must preserve quiet mode');
  buzz.reset();
  assert(buzz.state === 'idle' && buzz.mood === 'friendly' && !buzz.settings.reducedMotion, 'Reset should restore defaults');
});

check('Extreme flight targets and full tilt stay inside the stage', async () => {
  const buzz = await create({ reducedMotion: true, tilt: 14, scale: 1.25 });
  function inside() {
    const box = part(buzz, '[data-part="tilt"]').getBoundingClientRect();
    const field = fixture.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    assert(box.left >= field.left - 1 && box.top >= field.top - 1 &&
      box.right <= Math.min(field.right, width) + 1 && box.bottom <= Math.min(field.bottom, height) + 1,
    'Character extended beyond boundary ' + JSON.stringify({ box: box.toJSON(), field: field.toJSON(), width, height }));
  }
  fixture.scrollIntoView({ block: 'center', behavior: 'instant' });
  await buzz.flyTo({ x: -10000, y: -10000 });
  inside();
  await buzz.flyTo({ x: 10000, y: 10000 });
  inside();
  await buzz.flyTo({ x: 10000, y: -10000 }, { duration: 0 });
  await buzz.setDepth({ z: .8, pitch: -24, roll: 24 }, { duration: 0 });
  inside();
});

check('Instances keep independent settings, state, SVG definitions and input', async () => {
  const first = await create();
  const second = await create({ reducedMotion: true });
  let interacted = 0;
  fixture.addEventListener(BUZZ_EVENTS.interact, () => { interacted++; }, { once: true });
  part(first, '.character').click();
  first.setMood('thinking');
  second.setState('quiet');
  assert(first.mood === 'thinking' && first.state === 'idle' && second.mood === 'friendly', 'Instance state leaked');
  assert(part(first, 'radialGradient').id !== part(second, 'radialGradient').id, 'Duplicate SVG ID');
  assert(interacted === 1, 'Expected one bubbling interaction');
});

check('Quiet and reduced motion stop ambient motion and proactive speech', async () => {
  const buzz = await create({ followCursor: true });
  const hovering = () => part(buzz, '.ambient').getAnimations().length > 0;
  if (osReduced) {
    assert(!hovering() && buzz.hasAttribute('data-buzz-still'), 'OS reduced motion did not take effect');
  } else {
    assert(hovering(), 'Normal motion should hover');
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' }));
    await tick();
    assert(part(buzz, '.gaze').style.transform !== 'translate(0px, 0px)', 'Cursor gaze did not update');
  }
  assert(buzz.speak('Een moment…', { duration: 0, proactive: true, typing: true }), 'Initial speech did not start');
  buzz.setState('quiet');
  assert(!hovering() && part(buzz, '.bubble').hidden, 'Quiet did not stop hover and proactive speech');
  assert(!buzz.speak('Ongevraagd', { proactive: true }), 'Quiet mode accepted proactive speech');
  assert(buzz.speak('Op verzoek', { duration: 0, typing: true }) && part(buzz, '.message').textContent === 'Op verzoek', 'Explicit speech should render at once');
  buzz.setState('idle');
  buzz.configure({ reducedMotion: true });
  assert(!hovering() && getComputedStyle(part(buzz, '.blades')).animationName === 'none', 'Reduced motion did not stop rotor/hover');
  assert(await buzz.playAnimation('blink', { duration: 60000 }), 'Reduced-motion blink should settle immediately');
});

check('Speech is plain text, bounded, accessible, dismissible and timed', async () => {
  const buzz = await create({ reducedMotion: true });
  const text = '<img src=x onerror="globalThis.buzzInjected = true">';
  const endings = [];
  buzz.addEventListener(BUZZ_EVENTS.speechEnd, event => endings.push(event.detail.reason));
  buzz.speak(text, { duration: 0, typing: true, avoid: target });
  const bubble = part(buzz, '.bubble');
  assert(part(buzz, '.message').textContent === text && !part(buzz, '.message img') && !globalThis.buzzInjected, 'Speech was interpreted as HTML');
  assert(part(buzz, '[role="status"]').textContent === text, 'Live region missing text');
  const rect = bubble.getBoundingClientRect();
  const avoid = target.getBoundingClientRect();
  assert(rect.left >= 0 && rect.top >= 0 && rect.right <= document.documentElement.clientWidth &&
    rect.bottom <= document.documentElement.clientHeight, 'Speech overflowed viewport');
  assert(rect.right <= avoid.left || rect.left >= avoid.right || rect.bottom <= avoid.top || rect.top >= avoid.bottom, 'Speech covered avoidable controls');
  part(buzz, '.dismiss').click();
  buzz.speak('Tijdelijk', { duration: 30 });
  await pause(65);
  assert(bubble.hidden && endings.join(',') === 'dismissed,timeout', 'Expected dismissal and timeout');
});

check('Removal cancels animations, speech, timers and interaction listeners', async () => {
  const buzz = await create({ followCursor: true, blink: true });
  let interactions = 0;
  const endings = [];
  buzz.addEventListener(BUZZ_EVENTS.interact, () => { interactions++; });
  buzz.addEventListener(BUZZ_EVENTS.speechEnd, event => endings.push(event.detail.reason));
  buzz.speak('Blijft even staan', { duration: 50, typing: true });
  const pending = buzz.flyTo(target, { duration: 10000 });
  buzz.remove();
  part(buzz, '.character').click();
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' }));
  assert(!(await pending), 'Pending flight was not cancelled');
  await pause(80);
  assert(interactions === 0 && endings.join(',') === 'disconnected', 'Listener or speech timer survived removal');
  fixture.append(buzz);
  part(buzz, '.character').click();
  assert(interactions === 1 && buzz.speak('Terug', { duration: 0 }), 'Reconnection should attach listeners once');
});

check('Static SVG parses and decodes without CSS or external assets', async () => {
  const buzz = await create({ reducedMotion: true, tilt: -8 });
  buzz.setMood('excited');
  buzz.lookAt(target);
  const exportText = buzz.exportSVG();
  const parsed = new DOMParser().parseFromString(exportText, 'image/svg+xml');
  assert(parsed.documentElement.localName === 'svg' && !parsed.querySelector('parsererror'), 'Invalid SVG');
  assert(!parsed.querySelector('script, style, link, [href], [class], [style]'), 'Export requires external styles or assets');
  assert(parsed.querySelector('[data-part="tilt"]').getAttribute('transform') === 'rotate(-8 180 120)', 'Tilt was not baked in');
  const url = URL.createObjectURL(new Blob([exportText], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    assert(image.naturalWidth === 360 && image.naturalHeight === 245, 'Export decoded with unexpected dimensions');
  } finally {
    URL.revokeObjectURL(url);
  }
});

check('All 14 scenes return to the same host pose, position and semantic state', async () => {
  const buzz = await create({ autonomous: false, hoverSpeed: 0, tilt: 14, scale: 1.25 });
  const keys = Object.keys(SCENE_CATALOG).filter(name => !SCENE_CATALOG[name].cinematic);
  assert(keys.length === 14 && keys.filter(key => SCENE_CATALOG[key].rare).length === 6, 'Scene catalogue is incomplete');
  if (osReduced) {
    for (const name of keys) assert(!(await buzz.playScene(name)), 'OS reduced motion allowed ' + name);
    return;
  }
  buzz.setMood('focused');
  await buzz.flyTo({ x: 10000, y: -10000 }, { duration: 0 });
  const home = buzz.position;
  const finished = [];
  buzz.addEventListener(BUZZ_EVENTS.sceneEnd, event => finished.push(event.detail));
  for (const name of keys) {
    const scene = buzz.playScene(name, { speed: 8 });
    assert(buzz.personalityStatus.scene === name && buzz.personalityStatus.status === 'running', 'Missing current scene ' + name);
    await pause(110);
    const box = part(buzz, '[data-part="tilt"]').getBoundingClientRect();
    const field = fixture.getBoundingClientRect();
    assert(box.left >= field.left - 1 && box.right <= field.right + 1 && box.top >= field.top - 1 &&
      box.bottom <= field.bottom + 1, 'Scene exceeded its boundary: ' + name);
    assert(await scene, 'Scene did not finish: ' + name);
    assert(buzz.state === 'idle' && buzz.mood === 'focused' && buzz.personalityStatus.scene === null, 'Scene overwrote base state');
    assert(buzz.position.x === home.x && buzz.position.y === home.y, 'Scene displaced the resting position');
    assert(!part(buzz, '[data-effect]:not([hidden])') && part(buzz, '.scene-flight').getAnimations().length === 0 &&
      part(buzz, '.scene-mask').getAnimations().length === 0, 'Scene left an effect or transform running');
  }
  assert(finished.length === 14 && finished.every(event => event.status === 'finished'), 'Not all scenes emitted a single ending');
}, 7500);

check('Organic motion moves off center and can blink twice without leaking timers', async () => {
  const random = Math.random;
  try {
    Math.random = () => 0;
    const buzz = await create({ autonomous: false, blink: true });
    const ambient = part(buzz, '.ambient');
    let blinks = 0;
    buzz.addEventListener(BUZZ_EVENTS.animationStart, event => { if (event.detail.name === 'blink') blinks++; });
    if (osReduced) {
      assert(!ambient.getAnimations().length, 'Motion preference permitted a drift segment');
      return;
    }
    const early = ambient.getBoundingClientRect();
    await pause(240);
    const later = ambient.getBoundingClientRect();
    assert(early.y !== later.y && early.x !== later.x, 'Idle did not drift on both axes');
    await until(() => blinks === 2, 3400);
    buzz.remove();
    await pause(2800);
    assert(blinks === 2 && !ambient.getAnimations().length, 'Ambient blink or drift survived teardown');
  } finally {
    Math.random = random;
  }
}, 7500);

check('The component starts a scheduled scene and clears it on reset', async () => {
  const buzz = await create({ sceneInterval: { min: 1000, max: 1000 }, easterEggs: false });
  if (osReduced) {
    assert(!buzz.personalityStatus.nextAt, 'Reduced motion scheduled a scene');
    return;
  }
  let source;
  buzz.addEventListener(BUZZ_EVENTS.sceneStart, event => { source = event.detail.source; }, { once: true });
  await until(() => buzz.personalityStatus.scene, 1900);
  assert(source === 'autonomous', 'Scheduler did not trigger a real scene');
  buzz.resetScenes();
  assert(!buzz.personalityStatus.scene && buzz.personalityStatus.nextAt > Date.now(), 'Reset did not renew the schedule');
});

check('User input, speech, host pauses, quiet mode and reduced motion take priority', async () => {
  const buzz = await create();
  if (osReduced) {
    assert(buzz.personalityStatus.blocked === 'reduced-motion' && buzz.personalityStatus.nextAt === null, 'OS motion preference allowed scheduling');
    return;
  }
  const endings = [];
  buzz.addEventListener(BUZZ_EVENTS.sceneEnd, event => endings.push(event.detail.reason));
  const click = buzz.playScene('eureka');
  part(buzz, '.character').click();
  assert(!(await click) && !buzz.personalityStatus.scene, 'Mascot interaction failed to interrupt the scene');
  const speak = buzz.playScene('digital-bug');
  buzz.speak('Een belangrijk bericht!', { duration: 0, typing: true });
  assert(!(await speak) && buzz.personalityStatus.nextAt === null && !(await buzz.playScene('curious')), 'Speech and scene overlapped');
  buzz.dismissSpeech();
  buzz.cancelAnimations();
  const host = buzz.playScene('flight-practice');
  buzz.pauseAutonomy();
  assert(!(await host) && buzz.personalityStatus.blocked === 'host-paused', 'Host pause failed');
  buzz.pauseAutonomy(false);
  const quiet = buzz.playScene('sleepy');
  buzz.setState('quiet');
  assert(!(await quiet) && buzz.personalityStatus.nextAt === null && !(await buzz.playRandomScene()), 'Quiet accepted a scene');
  buzz.setState('idle');
  const reduced = buzz.playScene('oops');
  buzz.configure({ reducedMotion: true });
  assert(!(await reduced) && buzz.personalityStatus.nextAt === null, 'Reduced motion did not cancel the scene');
  assert(endings.join(',') === 'interaction,speaking,host-paused,quiet,reduced-motion', 'Wrong interruption events: ' + endings.join(','));
});

check('Scene replacement, AbortSignal, page hiding and removal clean up resources', async () => {
  const buzz = await create();
  if (osReduced) return;
  const endings = [];
  buzz.addEventListener(BUZZ_EVENTS.sceneEnd, event => endings.push(event.detail.reason));
  const first = buzz.playScene('digital-bug');
  assert(part(buzz, '[data-effect="bug"]:not([hidden])'), 'Bug effect was not shown');
  const abort = new AbortController();
  const second = buzz.playScene('full-flip', { signal: abort.signal });
  abort.abort();
  assert(!(await first) && !(await second) && !part(buzz, '[data-effect]:not([hidden])'), 'Replacement or abort leaked effects');
  const hidden = buzz.playScene('flight-practice');
  try {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    assert(!(await hidden) && !buzz.personalityStatus.nextAt && !part(buzz, '.blades').getAnimations().length, 'Background page still runs animations');
  } finally {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  }
  const remove = buzz.playScene('low-battery');
  buzz.remove();
  assert(!(await remove) && !buzz.personalityStatus.nextAt && !part(buzz, '[data-effect]:not([hidden])'), 'Removed instance retained scene resources');
  assert(endings.join(',') === 'replaced,aborted,not-visible,disconnected', 'Wrong cleanup events: ' + endings.join(','));
});

check('A running scene preserves active cursor tracking and stays isolated per instance', async () => {
  const first = await create({ followCursor: true });
  const second = await create({ autonomous: false });
  if (osReduced) return;
  const play = first.playScene('curious', { speed: 2 });
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: 40, clientY: 40, pointerType: 'mouse' }));
  await tick();
  const style = part(first, '.gaze').style.transform;
  assert(style.startsWith('translate(') && style !== 'translate(0px, 0px)', 'Cursor has no gaze pose');
  await pause(490);
  assert(part(first, '.gaze').style.transform === style, 'A scene overrode the active cursor');
  assert(!second.personalityStatus.scene && !part(second, '.scene-flight').getAnimations().length, 'Scene leaked to another component');
  first.interruptScene();
  assert(!(await play), 'Scene should resolve false when interrupted');
});

check('Scheduler uses interval, weight, cooldown, non-repetition and rare-return rules', async () => {
  const starts = [];
  const engine = new Personality({ play: async () => true }, (event, detail) => {
    if (event === 'start') starts.push(detail.name);
  });
  const lastRandom = Math.random;
  try {
    Math.random = () => 0;
    engine.update(DEFAULTS, null);
    assert(engine.nextAt - Date.now() >= 19900 && engine.nextAt - Date.now() <= 60000, 'Balanced interval is not 20–60 seconds');
    const sceneWeights = Object.fromEntries(Object.keys(SCENE_CATALOG).map(name => [name, 0]));
    Object.assign(sceneWeights, { curious: 5, eureka: 3, 'welcome-back': 1 });
    const settings = { ...DEFAULTS, sceneInterval: { min: 1000, max: 1000 }, sceneWeights,
      sceneCooldowns: { curious: 60000, eureka: 60000 }, easterEggs: false };
    engine.update(settings, null, true);
    await until(() => starts.length === 2, 2800);
    assert(starts.join(',') === 'curious,eureka' && engine.nextAt - Date.now() > 56000, 'Cooldown or non-repetition failed');
    engine.update({ ...settings, easterEggs: true, sceneCooldowns: { curious: 0, eureka: 0 } }, null, true);
    await until(() => starts.length === 3, 1600);
    assert(starts.at(-1) === 'curious', 'Return scene ran before a return');
    engine.returned();
    await until(() => starts.length === 5, 2800);
    assert(starts[3] === 'welcome-back' && starts[4] === 'curious', 'Return eligibility or rare cooldown failed');
  } finally {
    Math.random = lastRandom;
    engine.reset();
  }
}, 8000);

check('Typing and mouth cues pause at punctuation and restore the expression', async () => {
  const buzz = await create({ autonomous: false });
  const text = 'Oooh! Alles klaar?';
  const mouth = part(buzz, '[data-part="mouth"]');
  const message = part(buzz, '.message');
  const resting = mouth.getAttribute('d');
  buzz.speak(text, { duration: 0, typing: true });
  if (osReduced) {
    assert(message.textContent === text && mouth.getAttribute('d') === resting, 'Reduced motion animated speech');
  } else {
    assert(message.textContent === '', 'Typing did not start empty');
    await until(() => mouth.getAttribute('d') !== resting);
    await until(() => message.textContent === 'Oooh!');
    await pause(80);
    assert(message.textContent === 'Oooh!', 'Sentence punctuation did not pause the reveal');
    await until(() => message.textContent === text);
    await until(() => mouth.getAttribute('d') === resting);
  }
  buzz.dismissSpeech();
  assert(mouth.getAttribute('d') === resting, 'Speech left a mouth cue active');
});

check('Optional audio stays off by default and receives an abort on quiet mode', async () => {
  const seen = [];
  const adapter = {
    play(params) {
      seen.push(params);
      params.onMouth('round');
      return new Promise(resolve => params.signal.addEventListener('abort', resolve, { once: true }));
    },
  };
  const buzz = await create({ audioAdapter: adapter });
  buzz.speak('Stil', { duration: 0 });
  await tick();
  assert(seen.length === 0, 'Default speech invoked audio');
  buzz.configure({ audioEnabled: true });
  buzz.speak('Hoi', { duration: 0 });
  await until(() => seen.length === 1);
  assert(seen[0].text === 'Hoi' && seen[0].lang === 'en' && !seen[0].signal.aborted, 'Wrong audio adapter contract');
  buzz.setState('quiet');
  assert(seen[0].signal.aborted && buzz.speak('Nog stil', { duration: 0 }), 'Quiet did not mute the optional audio');
  await tick();
  assert(seen.length === 1, 'Quiet unexpectedly invoked audio');
});

check('Every vector glyph can be selected independently and exports without hidden artwork', async () => {
  const buzz = await create({ autonomous: false, hoverSpeed: 0 });
  const find = side => part(buzz, '[data-part="' + side + '-eye"] [data-glyph]:not([hidden])');
  for (const [i, name] of EYE_SHAPES.entries()) {
    const other = EYE_SHAPES[(i + 1) % EYE_SHAPES.length];
    buzz.setFace({ left: { shape: name }, right: { shape: other } });
    assert(find('left').dataset.glyph === name && find('right').dataset.glyph === other, 'Wrong glyph ' + name);
  }
  buzz.setFace({ left: { shape: 'spinner', x: 5, y: -3, scale: 1.2, lid: .6, brow: 'raised' },
    right: { shape: 'pixel', x: -4, scale: .8 }, mouth: 'yawn', accent: 'tears' });
  await tick();
  assert(find('left').querySelector('.eye-spin').getAnimations().length === (osReduced ? 0 : 1), 'Spinner motion preference was ignored');
  assert(part(buzz, '[data-part="left-eye"] .gaze').style.transform !== part(buzz, '[data-part="right-eye"] .gaze').style.transform,
    'Eye positions are not independent');
  const svg = new DOMParser().parseFromString(buzz.exportSVG(), 'image/svg+xml');
  assert([...svg.querySelectorAll('[data-glyph]')].map(item => item.dataset.glyph).join(',') === 'spinner,pixel' &&
    svg.querySelector('[data-accent="tears"]') && !svg.querySelector('[data-accent="blush"]'), 'SVG export included hidden glyphs');
  buzz.setFace(null);
  assert(find('left').dataset.glyph === 'default' && find('right').dataset.glyph === 'default', 'Default face was not restored');
});

check('Perspective changes visual size and shadow while retaining XY and manual scale', async () => {
  const buzz = await create({ autonomous: false, hoverSpeed: 0 });
  const original = buzz.position;
  const display = part(buzz, '[data-part="face"] > rect');
  const baseline = display.getBoundingClientRect().width;
  assert(await buzz.setDepth({ z: -.8, pitch: 7, roll: 0 }, { duration: 78 }), 'Retreat did not settle');
  assert(display.getBoundingClientRect().width < baseline * .73, 'Depth did not shrink Buzz');
  assert(buzz.position.x === original.x && buzz.position.y === original.y && buzz.settings.scale === 1, 'Depth overwrote XY or scale');
  const retreat = part(buzz, '.depth-shadow').style.transform;
  assert(await buzz.setDepth({ z: .64, pitch: -6, roll: 2 }, { duration: 90 }), 'Approach did not settle');
  assert(display.getBoundingClientRect().width > baseline * 1.18 &&
    part(buzz, '.depth-shadow').style.transform !== retreat, 'Approach did not enlarge Buzz and update its shadow');
  if (!osReduced) {
    const controller = new AbortController();
    const pending = buzz.setDepth({ z: -.9 }, { duration: 900, signal: controller.signal });
    controller.abort();
    assert(!(await pending) && buzz.depth.z === .64 && !part(buzz, '.depth').getAnimations().length, 'Aborted depth transition leaked');
  }
  buzz.reset();
  assert(buzz.depth.z === 0 && buzz.depth.pitch === 0 && buzz.depth.roll === 0, 'Depth reset left an old pose');
});

check('All effects have bounded lifetimes, and fictional windows stay on the display', async () => {
  const buzz = await create({ autonomous: false, hoverSpeed: 0 });
  for (const name of Object.keys(EFFECT_CATALOG)) {
    const effect = buzz.playEffect(name, { duration: 100, count: 5, color: '#a8e7d8' });
    const group = part(buzz, '[data-effect-run="' + name + '"]');
    assert(group?.children.length === (osReduced || name === 'fictional-error' ? 1 : 5), 'Wrong particle count for ' + name);
    if (name === 'fictional-error') {
      assert(group.textContent.includes('SIMULATIE') && group.textContent.includes('Fictieve fout'), 'Fictional error is not marked');
      await tick();
      const visual = group.getBoundingClientRect();
      const display = part(buzz, '[data-part="face"] > rect').getBoundingClientRect();
      assert(visual.left >= display.left - 1 && visual.right <= display.right + 1, 'Fictional popup escaped the display');
    }
    assert(await effect && part(buzz, '.fx-field').hidden, 'Effect did not clean up: ' + name);
  }
  const pending = buzz.playEffect('hearts', { duration: 4000, attach: 'stage', position: { x: -400, y: -400 } });
  await tick();
  const area = fixture.getBoundingClientRect();
  const field = part(buzz, '.fx-field').getBoundingClientRect();
  assert(field.left >= area.left - 1 && field.top >= area.top - 1, 'Detached effect lost its boundary');
  buzz.setState('quiet');
  assert(!(await pending) && !(await buzz.playEffect('glitch')) && part(buzz, '.fx-field').hidden, 'Quiet did not stop effects');
}, 5500);

check('All 15 cinematic scenes restore pose, position, shadow, speech and effects', async () => {
  const buzz = await create({ autonomous: false, hoverSpeed: 0 });
  const names = Object.keys(SCENE_CATALOG).filter(id => SCENE_CATALOG[id].cinematic);
  assert(names.length === 15, 'Cinematic catalogue is incomplete');
  buzz.setFace({ left: { shape: 'pixel' }, right: { shape: 'star' } });
  const face = JSON.stringify(buzz.face);
  const home = buzz.position;
  for (const name of names) {
    const promise = buzz.playScene(name, { speed: 12 });
    if (osReduced) {
      assert(!(await promise), 'Reduced motion played cinematic scene ' + name);
      continue;
    }
    assert(buzz.personalityStatus.scene === name && part(buzz, '.scene-depth').getAnimations().length, 'No depth track for ' + name);
    if (name === 'mission-accomplished') {
      assert(!part(buzz, '.bubble').hidden && part(buzz, '[data-effect-run="confetti"]'), 'Parallel scene cues did not start together');
    }
    await pause(70);
    assert(buzz.personalityStatus.progress > 0 && buzz.personalityStatus.progress <= 1, 'Progress unavailable for ' + name);
    assert(await promise, 'Cinematic scene did not finish ' + name);
    assert(buzz.state === 'idle' && JSON.stringify(buzz.face) === face && buzz.position.x === home.x && buzz.position.y === home.y,
      'Scene left a persistent change ' + name);
    assert(!part(buzz, '.scene-depth').getAnimations().length && !part(buzz, '.scene-shadow').getAnimations().length &&
      part(buzz, '.fx-field').hidden && part(buzz, '.bubble').hidden, 'Temporary cue outlived scene ' + name);
  }
}, 6500);

check('Scene JSON validates built-ins, rejects invalid payloads and plays plain-text cues', async () => {
  for (const name of Object.keys(SCENE_CATALOG)) {
    const exported = sceneDefinition(name);
    assert(validateScene(JSON.parse(JSON.stringify(exported))).name === name, 'Failed scene round-trip ' + name);
  }
  const definition = { version: 1, label: 'Lokale test', name: 'local-test', duration: 400, beats: [
    [0, { face: { left: { shape: 'heart' }, right: { shape: 'count-8' } }, fx: [{ name: 'thought' }],
      speech: { text: '<img src="invalid" onerror="alert(1)">', typing: false, duration: 300 } }],
  ] };
  for (const bad of [{ ...definition, script: 'alert(1)' }, { ...definition, path: [[1, 0, 0, 0], [0, 0, 0, 0]] },
    { ...definition, beats: [[0, { fx: [{ name: 'hearts', color: 'url(external)' }] }]] }]) {
    let refused = false;
    try { validateScene(bad); } catch { refused = true; }
    assert(refused, 'Invalid scene was accepted');
  }
  const buzz = await create({ autonomous: false });
  const pending = buzz.playSceneDefinition(definition);
  if (osReduced) {
    assert(!(await pending), 'Reduced motion accepted an imported scene');
    return;
  }
  assert(part(buzz, '.message').textContent === definition.beats[0][1].speech.text && !part(buzz, '.message img'), 'Imported speech was interpreted as markup');
  assert(await pending && part(buzz, '.fx-field').hidden, 'Imported scene did not finish or clean up');
});

check('Opt-in click, double-click, drag and wake preserve the original help event', async () => {
  const buzz = await create({ autonomous: false });
  const character = part(buzz, '.character');
  const reactions = [];
  let help = 0;
  buzz.addEventListener(BUZZ_EVENTS.reaction, ({ detail }) => reactions.push(detail.trigger));
  buzz.addEventListener(BUZZ_EVENTS.interact, () => { help++; });
  character.click();
  assert(help === 1 && !reactions.length, 'Default click changed or triggered an opt-in reaction');
  buzz.configure({ reactions: true });
  character.click();
  if (osReduced) {
    assert(help === 2 && !reactions.length, 'Reduced motion enabled reactions');
    return;
  }
  character.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  buzz.sleep();
  character.click();
  assert(buzz.state === 'idle' && help === 3, 'Clicking sleeping Buzz did not wake it');
  const before = buzz.position;
  character.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, button: 0, clientX: before.x, clientY: before.y }));
  window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 5, clientX: before.x + 50, clientY: before.y + 18 }));
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5 }));
  character.click();
  assert(buzz.position.x > before.x && help === 3 && reactions.join(',') === 'click,double-click,wake,drop',
    'Drag, click suppression or wake reaction failed: ' + reactions.join(','));
});

check('Hover, rapid motion, playful motion and prolonged proximity are distinct opt-in reactions', async () => {
  if (osReduced) return;
  for (const name of ['hover', 'rapid', 'playful', 'nearby']) {
    const buzz = await create({ autonomous: false, reactions: true, hoverSpeed: 0 });
    const { x, y } = buzz.position;
    const found = [];
    buzz.addEventListener(BUZZ_EVENTS.reaction, ({ detail }) => found.push(detail.trigger));
    const move = shift => window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: x + shift, clientY: y }));
    if (name === 'hover') part(buzz, '.character').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    else {
      move(0);
      if (name === 'rapid') { await pause(45); move(88); }
      if (name === 'playful') {
        for (const shift of [20, -20, 20, -20]) { await pause(95); move(shift); }
      }
    }
    await until(() => found.includes(name), 1950);
    buzz.remove();
  }
}, 5000);

check('Scene audio cues are opt-in, synchronized and abortable without a speech adapter', async () => {
  const buzz = await create({ autonomous: false });
  if (osReduced) return;
  const cues = [];
  buzz.configure({ audioAdapter: { cue: event => cues.push(event) } });
  await buzz.playScene('falling-in-love', { speed: 12 });
  assert(!cues.length, 'Sound cue played with audio disabled');
  buzz.configure({ audioEnabled: true });
  const pending = buzz.playScene('falling-in-love');
  await until(() => cues.length === 1);
  assert(cues[0].name === 'chirp' && cues[0].scene === 'falling-in-love', 'Wrong audio cue');
  buzz.interruptScene();
  assert(!(await pending) && cues[0].signal.aborted, 'Interrupt did not abort the cue');
});

let failures = 0;
for (const { name, run, timeout: limit } of cases) {
  const entry = document.createElement('li');
  let timeout;
  try {
    await Promise.race([
      run(),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Timed out')), limit); }),
    ]);
    entry.textContent = 'PASS — ' + name;
  } catch (error) {
    failures++;
    entry.dataset.result = 'failed';
    entry.textContent = 'FAIL — ' + name + ' (' + error.message + ')';
  } finally {
    clearTimeout(timeout);
    for (const buzz of fixture.querySelectorAll('buzz-assistant')) buzz.remove();
    results.append(entry);
  }
}
summary.textContent = (cases.length - failures) + '/' + cases.length + ' passed';
document.documentElement.dataset.result = failures ? 'failed' : 'passed';
