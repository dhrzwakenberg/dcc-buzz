import { ANIMATIONS, BUZZ_EVENTS, EXPRESSIONS, STATES } from '../src/buzz.js';

const fixture = document.getElementById('fixture');
const target = document.getElementById('target');
const results = document.getElementById('results');
const summary = document.getElementById('summary');
const cases = [];
const tick = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const pause = delay => new Promise(resolve => setTimeout(resolve, delay));

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

function check(name, run) {
  cases.push({ name, run });
}

function part(buzz, selector) { return buzz.shadowRoot.querySelector(selector); }

async function create(options = {}) {
  const buzz = document.createElement('buzz-assistant');
  buzz.configure({ blink: false, boundary: fixture, ...options });
  fixture.append(buzz);
  const css = part(buzz, 'link');
  if (!css.sheet) await new Promise((resolve, reject) => {
    css.addEventListener('load', resolve, { once: true });
    css.addEventListener('error', reject, { once: true });
  });
  await tick();
  return buzz;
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
  const styles = () => getComputedStyle(part(buzz, '.ambient')).animationName;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    assert(styles() === 'none' && buzz.hasAttribute('data-buzz-still'), 'OS reduced motion did not take effect');
  } else {
    assert(styles() === 'hover', 'Normal motion should hover');
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' }));
    await tick();
    assert(part(buzz, '.gaze').style.transform !== 'translate(0px, 0px)', 'Cursor gaze did not update');
  }
  assert(buzz.speak('Een moment…', { duration: 0, proactive: true, typing: true }), 'Initial speech did not start');
  buzz.setState('quiet');
  assert(styles() === 'none' && part(buzz, '.bubble').hidden, 'Quiet did not stop hover and proactive speech');
  assert(!buzz.speak('Ongevraagd', { proactive: true }), 'Quiet mode accepted proactive speech');
  assert(buzz.speak('Op verzoek', { duration: 0, typing: true }) && part(buzz, '.message').textContent === 'Op verzoek', 'Explicit speech should render at once');
  buzz.setState('idle');
  buzz.configure({ reducedMotion: true });
  assert(styles() === 'none' && getComputedStyle(part(buzz, '.blades')).animationName === 'none', 'Reduced motion did not stop rotor/hover');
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

let failures = 0;
for (const { name, run } of cases) {
  const entry = document.createElement('li');
  let timeout;
  try {
    await Promise.race([
      run(),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Timed out')), 4000); }),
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
