import {
  BROWS, BUZZ_EVENTS, EFFECT_CATALOG, EYE_SHAPES, MOUTH_SHAPES, SCENE_CATALOG, sceneDefinition, validateScene,
} from '../src/buzz.js';

const labels = {
  default: 'Standaard', heart: 'Hart', spiral: 'Spiraal', star: 'Ster', shock: 'Geschrokken',
  error: 'Foutkruis', spinner: 'Laden', scan: 'Scan', suspicious: 'Achterdochtig', laugh: 'Lach',
  wink: 'Knipoog', sleepy: 'Slaperig', angry: 'Boos', pixel: 'Pixels', question: 'Vraagteken',
  exclamation: 'Uitroepteken', sunglasses: 'Zonnebril', battery: 'Batterij',
  none: 'Geen', raised: 'Verbaasd', 'inner-up': 'Bezorgd', 'inner-down': 'Gefronst',
  smile: 'Glimlach', narrow: 'Smal', round: 'Rond', wide: 'Breed', yawn: 'Geeuw',
  surprise: 'Verrast', frown: 'Frons', flat: 'Strak',
};

const examples = {
  Hartjes: { left: { shape: 'heart' }, right: { shape: 'heart' }, accent: 'blush', mouth: 'smile' },
  Sterren: { left: { shape: 'star' }, right: { shape: 'star' }, mouth: 'laugh' },
  Scanner: { left: { shape: 'scan' }, right: { shape: 'spinner' }, mouth: 'flat' },
  Verdacht: { left: { shape: 'suspicious', brow: 'raised' }, right: { shape: 'question' }, mouth: 'narrow' },
  Opladen: { left: { shape: 'battery' }, right: { shape: 'battery' }, mouth: 'smile' },
  Lach: { left: { shape: 'laugh' }, right: { shape: 'wink' }, mouth: 'laugh', accent: 'tears' },
};

const formatter = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
const setOptions = (select, values, label) => {
  for (const value of values) select.add(new Option(label(value), value));
};

export function installStudioLabs(buzz, stage) {
  const byId = id => document.getElementById('studio-' + id);
  const actions = [...document.querySelectorAll('[data-lab]')];
  const controllers = {};
  let room = 'expression';
  let shown = false;
  let frame = 0;
  let playController;
  let depthController;
  let sequence = [];
  let alternate = false;
  const viewport = () => stage.getBoundingClientRect();
  const effects = byId('effect');
  const picker = byId('scene-pick');
  const json = byId('json');
  const jsonStatus = byId('json-status');
  const speedInput = byId('speed');
  const effectStatus = byId('effect-status');
  let currentLabel = '';

  async function seeStage() {
    if (buzz.personalityStatus.blocked !== 'not-visible') return;
    stage.scrollIntoView({ block: 'center', behavior: 'instant' });
    stage.focus({ preventScroll: true });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  for (const side of ['left', 'right']) {
    const copy = byId('eye-template').content.cloneNode(true);
    copy.querySelector('legend').textContent = side === 'left' ? 'Linkeroog' : 'Rechteroog';
    byId(side).append(copy);
    const inputs = Object.fromEntries([...byId(side).querySelectorAll('[name]')].map(input => [input.name, input]));
    controllers[side] = inputs;
    setOptions(inputs.shape, EYE_SHAPES, name => labels[name] ?? name.slice(6));
    setOptions(inputs.brow, BROWS, name => labels[name]);
    byId(side).addEventListener('change', () => {
      if (!Object.values(inputs).every(input => input.checkValidity())) return;
      // The neutral brow follows the selected legacy mood.
      const eye = { shape: inputs.shape.value, x: inputs.x.valueAsNumber, y: inputs.y.valueAsNumber,
        scale: inputs.scale.valueAsNumber, lid: inputs.lid.valueAsNumber };
      if (inputs.brow.value) eye.brow = inputs.brow.value;
      const face = { ...buzz.face, [side]: eye };
      buzz.setFace(face, { replace: true });
    });
  }

  setOptions(byId('mouth'), Object.keys(MOUTH_SHAPES), name => labels[name]);
  for (const part of ['mouth', 'accent']) {
    byId(part).addEventListener('change', event => buzz.setFace({ [part]: event.target.value || null }));
  }
  function previewFace(face) {
    buzz.setFace(face, { replace: true });
  }
  for (const [name, pose] of Object.entries(examples)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button secondary';
    button.textContent = name;
    button.addEventListener('click', () => previewFace(pose));
    byId('presets').append(button);
  }
  byId('transition').addEventListener('click', () => {
    alternate = !alternate;
    previewFace(alternate ? { left: { shape: 'star', x: 4, y: -2, scale: 1.28 },
      right: { shape: 'heart', x: -4, y: 2, scale: .85 }, mouth: 'laugh' } : examples.Verdacht);
  });
  byId('face-reset').addEventListener('click', () => buzz.setFace(null));

  function syncFace() {
    const { left, right, mouth, accent } = buzz.face;
    for (const [side, eye] of Object.entries({ left, right })) {
      const values = { shape: 'default', x: 0, y: 0, scale: 1, lid: 1, brow: '', ...eye };
      for (const [key, value] of Object.entries(values)) controllers[side][key].value = value;
    }
    byId('mouth').value = mouth ?? '';
    byId('accent').value = accent ?? '';
  }

  function writeSlider(key, value) {
    const input = byId(key);
    input.value = value;
    input.parentElement.querySelector('output').textContent = formatter.format(value);
  }
  function syncMotion() {
    const { left, top, width, height } = viewport();
    const { x, y } = buzz.position;
    for (const [key, value] of Object.entries({ x: Math.round(x - left - width / 2), y: Math.round(y - top - height / 2),
      z: buzz.depth.z, pitch: buzz.depth.pitch, roll: buzz.depth.roll, tilt: buzz.settings.tilt, scale: buzz.settings.scale })) {
      writeSlider(key, value);
    }
  }
  for (const key of ['x', 'y', 'z', 'pitch', 'roll', 'tilt', 'scale']) {
    byId(key).addEventListener('input', event => {
      const value = event.target.valueAsNumber;
      writeSlider(key, value);
      depthController?.abort();
      if (key === 'x' || key === 'y') {
        const { left, top, width, height } = viewport();
        void buzz.flyTo({ x: left + width / 2 + byId('x').valueAsNumber,
          y: top + height / 2 + byId('y').valueAsNumber }, { duration: 0 });
      } else if (key === 'tilt' || key === 'scale') {
        buzz.configure({ [key]: value });
      } else void buzz.setDepth({ [key]: value }, { duration: 0 });
    });
  }
  byId('depth-preview').addEventListener('click', async () => {
    depthController?.abort();
    const controller = new AbortController();
    depthController = controller;
    const { signal } = controller;
    await seeStage();
    const original = buzz.depth;
    const approached = await buzz.setDepth({ z: .78, pitch: -12, roll: 4 }, { duration: 760, signal });
    if (approached) await buzz.setDepth(original, { duration: 820, signal });
  });
  byId('motion-reset').addEventListener('click', () => {
    depthController?.abort();
    buzz.configure({ scale: 1, tilt: 0 });
    void buzz.setDepth({ z: 0, pitch: 0, roll: 0 }, { duration: 0 });
    void buzz.flyTo(stage, { duration: 0 });
    syncMotion();
  });

  setOptions(effects, Object.keys(EFFECT_CATALOG), name => EFFECT_CATALOG[name]);
  byId('effect-custom-color').addEventListener('change', event => { byId('effect-color').disabled = !event.target.checked; });
  byId('effect-play').addEventListener('click', async () => {
    if (![byId('effect-duration'), byId('effect-count')].every(input => input.reportValidity())) return;
    await seeStage();
    const name = effects.value;
    const attach = byId('effect-attach').value;
    const color = byId('effect-custom-color').checked ? byId('effect-color').value : undefined;
    effectStatus.textContent = EFFECT_CATALOG[name] + ' · bezig';
    const completed = await buzz.playEffect(name, { attach, color,
      count: byId('effect-count').valueAsNumber, duration: byId('effect-duration').valueAsNumber * 1000,
      intensity: Number(byId('effect-intensity').value),
    });
    effectStatus.textContent = completed ? 'Effect afgerond' : 'Effect gestopt of niet beschikbaar';
  });
  byId('effect-clear').addEventListener('click', () => { buzz.cancelEffects(); effectStatus.textContent = 'Effecten gestopt'; });

  const groups = [['Filmische scènes', scene => scene.cinematic], ['Personality Lab', scene => !scene.cinematic && !scene.rare],
    ['Zeldzame verrassingen', scene => scene.rare]];
  for (const [label, include] of groups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const [name, scene] of Object.entries(SCENE_CATALOG)) {
      if (include(scene)) group.append(new Option(scene.label, name));
    }
    picker.append(group);
  }
  speedInput.addEventListener('input', () => writeSlider('speed', speedInput.valueAsNumber));

  function stopScenes() {
    playController?.abort();
    playController = undefined;
    buzz.interruptScene();
  }
  async function playScenes(items) {
    stopScenes();
    const controller = new AbortController();
    const { signal } = controller;
    playController = controller;
    await seeStage();
    const speed = speedInput.valueAsNumber;
    for (const item of items) {
      if (signal.aborted) break;
      const options = { signal, speed };
      const completed = item === null ? await buzz.playRandomScene(options)
        : typeof item === 'string' ? await buzz.playScene(item, options)
          : await buzz.playSceneDefinition(item, options);
      if (!completed) {
        if (!signal.aborted && !buzz.personalityStatus.scene) {
          byId('scene-status').textContent = 'Scène niet beschikbaar of onderbroken';
        }
        break;
      }
    }
    if (playController === controller) playController = undefined;
  }
  byId('scene-play').addEventListener('click', () => void playScenes([picker.value]));
  byId('scene-random').addEventListener('click', () => void playScenes([null]));
  byId('scene-stop').addEventListener('click', stopScenes);
  byId('sequence-play').addEventListener('click', () => void playScenes(sequence.slice()));
  byId('sequence-add').addEventListener('click', () => {
    if (sequence.length >= 8) return;
    sequence.push(picker.value);
    syncSequence();
  });
  byId('sequence-clear').addEventListener('click', () => { sequence = []; syncSequence(); });
  function syncSequence() {
    const entries = sequence.map(id => {
      const item = document.createElement('li');
      item.textContent = SCENE_CATALOG[id].label;
      return item;
    });
    byId('sequence').replaceChildren(...entries);
    byId('sequence-play').disabled = !sequence.length;
    byId('sequence-clear').disabled = !sequence.length;
    byId('sequence-add').disabled = sequence.length >= 8;
  }

  function readJson() {
    if (json.value.length > 64000) throw new RangeError('Gebruik maximaal 64.000 tekens.');
    return validateScene(JSON.parse(json.value));
  }
  byId('json-export').addEventListener('click', () => {
    json.value = JSON.stringify(sceneDefinition(picker.value), null, 2);
    jsonStatus.textContent = 'Definitie geladen';
  });
  byId('json-file').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 64000) throw new RangeError('Gebruik een JSON-bestand van maximaal 64 kB.');
      const definition = validateScene(JSON.parse(await file.text()));
      json.value = JSON.stringify(definition, null, 2);
      jsonStatus.textContent = 'Definitie geladen · ' + definition.label;
    } catch (error) { jsonStatus.textContent = error.message; }
    event.target.value = '';
  });
  byId('json-import').addEventListener('click', () => {
    try {
      const definition = readJson();
      jsonStatus.textContent = 'Geldige scène · ' + definition.label;
      void playScenes([definition]);
    } catch (error) { jsonStatus.textContent = error.message; }
  });
  byId('json-download').addEventListener('click', () => {
    try {
      const definition = json.value.trim() ? readJson() : sceneDefinition(picker.value);
      const url = URL.createObjectURL(new Blob([JSON.stringify(definition, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'buzz-' + definition.name + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { jsonStatus.textContent = error.message; }
  });

  function progress() {
    cancelAnimationFrame(frame);
    frame = 0;
    const { scene, progress: fraction } = buzz.personalityStatus;
    byId('scene-progress').value = fraction;
    if (shown && room === 'scene' && scene && !document.hidden) frame = requestAnimationFrame(progress);
  }
  buzz.addEventListener(BUZZ_EVENTS.sceneStart, ({ detail }) => {
    currentLabel = detail.label ?? detail.name;
    byId('scene-status').textContent = currentLabel + ' · bezig';
    progress();
  });
  buzz.addEventListener(BUZZ_EVENTS.sceneEnd, ({ detail }) => {
    byId('scene-status').textContent = (detail.label ?? currentLabel) +
      (detail.status === 'finished' ? ' · afgerond' : ' · onderbroken');
    progress();
  });
  buzz.addEventListener(BUZZ_EVENTS.face, syncFace);
  buzz.addEventListener(BUZZ_EVENTS.depth, syncMotion);
  buzz.addEventListener(BUZZ_EVENTS.position, syncMotion);
  document.addEventListener('visibilitychange', progress);
  function selectRoom(value) {
    room = value;
    for (const action of actions) {
      const active = action.dataset.lab === value;
      action.setAttribute('aria-pressed', String(active));
      byId(action.dataset.lab).hidden = !active;
    }
    syncMotion();
    progress();
  }
  for (const action of actions) action.addEventListener('click', () => selectRoom(action.dataset.lab));

  function resetScenes() {
    stopScenes();
    buzz.resetScenes();
    sequence = [];
    syncSequence();
    writeSlider('speed', 1);
    picker.selectedIndex = 0;
    json.value = '';
    jsonStatus.textContent = '';
    byId('scene-status').textContent = 'In rust';
    progress();
  }
  byId('scene-reset').addEventListener('click', resetScenes);
  writeSlider('speed', 1);
  syncFace();
  return {
    syncMotion,
    setVisible(value) { shown = value; if (value) syncMotion(); progress(); },
    reset() {
      depthController?.abort();
      buzz.cancelEffects();
      effectStatus.textContent = '';
      resetScenes();
      syncFace();
      selectRoom('expression');
    },
  };
}
