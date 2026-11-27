import { BUZZ_EVENTS, DEFAULTS, PERSONALITIES, SCENE_CATALOG } from '../src/buzz.js';

const names = { calm: 'Rustig', balanced: 'Gebalanceerd', playful: 'Speels' };
const reasons = {
  'not-visible': 'Buiten beeld', 'reduced-motion': 'Minder beweging', 'host-paused': 'Gepauzeerd',
  speaking: 'Aan het praten', animating: 'Even wachten', quiet: 'Stille modus',
};
const demoInterval = { min: 3000, max: 7000 };
const normalCooldown = 12000;

export function installPersonalityLab(buzz, stage, states) {
  const field = id => document.getElementById('lab-' + id);
  const history = field('history');
  const scenePicker = field('scene-select');
  const weight = field('weight');
  const cooldown = field('cooldown');
  const min = field('min');
  const max = field('max');
  const presets = new Map();
  const scenes = new Map();
  const formatter = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
  const time = new Intl.DateTimeFormat('nl-NL', { timeStyle: 'medium' });
  let demo = false;
  let interval = null;
  let weights = {};
  let cooldowns = {};
  let visible = false;
  let timer;
  let intervalKey;

  function addButton(container, text, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', action);
    field(container).append(button);
    return button;
  }

  function effectiveCooldowns() {
    if (!demo) return cooldowns;
    return Object.fromEntries(Object.entries(SCENE_CATALOG).map(([id, details]) => {
      const millis = cooldowns[id] ?? details.cooldown;
      return [id, details.rare ? millis : Math.min(millis, normalCooldown)];
    }));
  }

  function apply(patch = {}) {
    buzz.configure({ ...patch, sceneInterval: demo ? demoInterval : interval,
      sceneWeights: weights, sceneCooldowns: effectiveCooldowns() });
    sync();
  }

  async function play(name) {
    if (buzz.personalityStatus.blocked === 'not-visible') {
      stage.scrollIntoView({ block: 'center', behavior: 'instant' });
      stage.focus({ preventScroll: true });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    if (name) await buzz.playScene(name);
    else await buzz.playRandomScene();
  }

  for (const [id, label] of Object.entries(names)) {
    presets.set(id, addButton('presets', label, () => apply({ personality: id })));
  }
  for (const [id, scene] of Object.entries(SCENE_CATALOG)) {
    if (!scene.cinematic) {
      const button = addButton(scene.rare ? 'rare' : 'scenes', scene.label, () => void play(id));
      button.dataset.scene = id;
      scenes.set(id, button);
    }
    scenePicker.add(new Option(scene.label, id));
  }

  function updateCountdown() {
    const { nextAt, status, blocked } = buzz.personalityStatus;
    field('countdown').textContent = nextAt
      ? Math.max(0, Math.ceil((nextAt - Date.now()) / 1000)) + ' s'
      : status === 'disabled' ? 'Uit'
        : status === 'running' ? 'Bezig' : reasons[blocked] ?? 'Gepauzeerd';
  }

  function refreshClock() {
    clearTimeout(timer);
    updateCountdown();
    if (visible && !document.hidden) timer = setTimeout(refreshClock, 250);
  }

  function editScene() {
    const id = scenePicker.value;
    weight.value = weights[id] ?? SCENE_CATALOG[id].weight;
    cooldown.value = (cooldowns[id] ?? SCENE_CATALOG[id].cooldown) / 1000;
  }

  function sync() {
    const settings = buzz.settings;
    const { scene, blocked } = buzz.personalityStatus;
    for (const [id, button] of presets) button.setAttribute('aria-pressed', String(id === settings.personality));
    for (const [id, button] of scenes) {
      button.toggleAttribute('data-playing', scene === id);
      button.disabled = Boolean(blocked && blocked !== 'not-visible');
    }
    field('current').textContent = scene ? SCENE_CATALOG[scene]?.label ?? scene : 'In rust';
    field('state').textContent = states[buzz.state];
    field('random').disabled = Boolean(blocked && blocked !== 'not-visible');
    field('stop').disabled = !scene;
    field('auto').checked = settings.autonomous;
    field('demo').checked = demo;
    field('eggs').checked = settings.easterEggs;
    field('quiet').checked = buzz.state === 'quiet';
    field('reduce').checked = settings.reducedMotion;
    field('activity').value = settings.activityLevel;
    field('intensity').value = settings.motionIntensity;
    field('activity-value').value = formatter.format(settings.activityLevel) + '×';
    field('intensity-value').value = formatter.format(settings.motionIntensity) + '×';
    const bounds = settings.sceneInterval ?? PERSONALITIES[settings.personality];
    const key = [bounds.min, bounds.max, demo].join(':');
    if (key !== intervalKey) {
      intervalKey = key;
      min.value = bounds.min / 1000;
      max.value = bounds.max / 1000;
    }
    for (const element of [min, max, field('apply-interval'), field('default-interval')]) element.disabled = demo;
    updateCountdown();
  }

  field('auto').addEventListener('change', event => { buzz.configure({ autonomous: event.target.checked }); sync(); });
  field('demo').addEventListener('change', event => { demo = event.target.checked; apply(); });
  field('eggs').addEventListener('change', event => { buzz.configure({ easterEggs: event.target.checked }); sync(); });
  field('quiet').addEventListener('change', event => { buzz.setState(event.target.checked ? 'quiet' : 'idle'); sync(); });
  field('reduce').addEventListener('change', event => { buzz.configure({ reducedMotion: event.target.checked }); sync(); });
  field('activity').addEventListener('input', event => { buzz.configure({ activityLevel: event.target.valueAsNumber }); sync(); });
  field('intensity').addEventListener('input', event => { buzz.configure({ motionIntensity: event.target.valueAsNumber }); sync(); });
  field('random').addEventListener('click', () => void play());
  field('stop').addEventListener('click', () => buzz.interruptScene());
  field('interval').addEventListener('submit', event => {
    event.preventDefault();
    if (min.valueAsNumber > max.valueAsNumber) {
      max.setCustomValidity('Kies een maximum dat minstens even groot is als het minimum.');
      max.reportValidity();
      max.setCustomValidity('');
      return;
    }
    interval = { min: min.valueAsNumber * 1000, max: max.valueAsNumber * 1000 };
    apply();
  });
  field('default-interval').addEventListener('click', () => { interval = null; intervalKey = null; apply(); });
  field('scene-options').addEventListener('submit', event => {
    event.preventDefault();
    weights[scenePicker.value] = weight.valueAsNumber;
    cooldowns[scenePicker.value] = cooldown.valueAsNumber * 1000;
    apply();
  });
  scenePicker.addEventListener('change', editScene);
  document.addEventListener('visibilitychange', refreshClock);

  function saveHistory({ name, source, status, label = name }) {
    const entry = document.createElement('li');
    const outcome = status === 'finished' ? 'afgerond' : status === 'cancelled' ? 'onderbroken' : 'gestart';
    entry.textContent = time.format(new Date()) + ' · ' + label + ' · ' + outcome +
      (source === 'autonomous' ? ' · automatisch' : '');
    history.prepend(entry);
    if (history.childElementCount > 16) history.lastElementChild.remove();
    field('empty').hidden = true;
    sync();
  }
  buzz.addEventListener(BUZZ_EVENTS.sceneStart, event => saveHistory(event.detail));
  buzz.addEventListener(BUZZ_EVENTS.sceneEnd, event => saveHistory(event.detail));
  buzz.addEventListener(BUZZ_EVENTS.sceneSchedule, sync);
  buzz.addEventListener(BUZZ_EVENTS.state, sync);

  function reset() {
    buzz.resetScenes();
    demo = false;
    interval = null;
    weights = {};
    cooldowns = {};
    intervalKey = null;
    scenePicker.selectedIndex = 0;
    history.replaceChildren();
    field('empty').hidden = false;
    apply({
      autonomous: DEFAULTS.autonomous, personality: DEFAULTS.personality, easterEggs: DEFAULTS.easterEggs,
      motionIntensity: DEFAULTS.motionIntensity, activityLevel: DEFAULTS.activityLevel,
    });
    editScene();
  }
  field('reset').addEventListener('click', reset);
  editScene();
  sync();
  return { sync, reset, setVisible(value) { visible = value; refreshClock(); } };
}
