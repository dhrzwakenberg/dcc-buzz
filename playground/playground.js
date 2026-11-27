import { ANIMATIONS, BUZZ_EVENTS, EXPRESSIONS, STATES } from '../src/buzz.js';
import { installPersonalityLab } from './personality-lab.js';
import { installStudioLabs } from './studio-labs.js';

const byId = id => document.getElementById(id);
const buzz = byId('buzz');
const stage = byId('stage');
const marker = byId('target-marker');
const state = byId('state');
const status = byId('current-state');
const follow = byId('follow-cursor');
const reduce = byId('reduced-motion');
const reactions = byId('buzz-reactions');
const speechForm = byId('panel-speech');
const log = byId('event-log');
const placeholder = byId('log-empty');
const ranges = [...document.querySelectorAll('[data-option]')];
const themeButtons = [...document.querySelectorAll('[data-theme-option]')];
const tabs = [...document.querySelectorAll('[role="tab"]')];
const formatter = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
const time = new Intl.DateTimeFormat('nl-NL', { timeStyle: 'medium' });

const moodNames = {
  friendly: 'Vriendelijk', thinking: 'Denkend', excited: 'Enthousiast',
  confused: 'Verward', concerned: 'Bezorgd', proud: 'Trots',
  hint: 'Hint', focused: 'Gefocust', sleeping: 'Slapend',
};
const stateNames = {
  idle: 'In rust', thinking: 'Nadenken', 'offering-help': 'Hulp aanbieden',
  guiding: 'Begeleiden', celebrating: 'Vieren', sleeping: 'Slapen',
  hidden: 'Verborgen', quiet: 'Stille modus',
};
const lab = installPersonalityLab(buzz, stage, stateNames);
const studio = installStudioLabs(buzz, stage);
const animationNames = {
  hover: 'Zweef', blink: 'Knipper', 'look-at': 'Kijk naar doel', 'follow-cursor': 'Volg cursor',
  think: 'Denk', speak: 'Spreek', celebrate: 'Vier', 'fly-to': 'Vlieg naar doel',
  sleep: 'Slaap', 'wake-up': 'Ontwaak', enter: 'Kom in beeld', exit: 'Ga uit beeld',
};
const units = { hoverSpeed: '×', hoverAmplitude: ' px', rotorSpeed: ' omw/s', tilt: '°', scale: '×' };
const messages = {
  help: 'Ik ben er als je me nodig hebt. Welke stap wil je samen bekijken?',
  diagnostic: 'Hmm… wat vertelt die foutmelding ons eigenlijk? Op welke regel zou je beginnen?',
  checkpoint: 'Mission accomplished! Dat was geen geluk, dat was engineering.',
};

function actionButton(container, label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', action);
  container.append(button);
  return button;
}

const sample = document.createElement('buzz-assistant');
const parser = new DOMParser();
const moodButtons = Object.fromEntries(EXPRESSIONS.map(mood => {
  sample.setMood(mood);
  const picture = parser.parseFromString(sample.exportSVG(), 'image/svg+xml').documentElement;
  picture.replaceChildren(picture.querySelector('[data-part="face"]'));
  picture.setAttribute('viewBox', '112 75 136 94');
  picture.classList.add('face-icon');
  picture.setAttribute('aria-hidden', 'true');
  const button = actionButton(byId('moods'), moodNames[mood], () => buzz.setMood(mood));
  button.prepend(picture);
  return [mood, button];
}));

for (const value of Object.keys(STATES)) {
  state.add(new Option(stateNames[value], value));
}
state.addEventListener('change', () => buzz.setState(state.value));

function showTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#111a18' : '#f9fcfa';
  for (const button of themeButtons) button.setAttribute('aria-pressed', String(button.dataset.themeOption === theme));
}
for (const button of themeButtons) button.addEventListener('click', () => showTheme(button.dataset.themeOption));

function selectTab(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !selected;
  }
  lab.setVisible(active.id === 'tab-personality');
  studio.setVisible(active.id === 'tab-studio');
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    const next = {
      ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
      ArrowRight: tabs[(index + 1) % tabs.length],
      Home: tabs[0],
      End: tabs.at(-1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    selectTab(next);
    next.focus();
  });
}

function syncControls() {
  for (const [mood, button] of Object.entries(moodButtons)) {
    button.setAttribute('aria-pressed', String(mood === buzz.mood));
  }
  state.value = buzz.state;
  status.textContent = stateNames[buzz.state];
  status.dataset.state = buzz.state;
  const settings = buzz.settings;
  follow.checked = settings.followCursor;
  reduce.checked = settings.reducedMotion;
  reactions.checked = settings.reactions;
  for (const input of ranges) {
    const key = input.dataset.option;
    input.value = settings[key];
    const output = input.closest('label').querySelector('output');
    output.textContent = formatter.format(settings[key]) + units[key];
  }
  lab.sync();
}

follow.addEventListener('change', () => buzz.playAnimation('follow-cursor', { enabled: follow.checked }));
reduce.addEventListener('change', () => {
  buzz.configure({ reducedMotion: reduce.checked });
  syncControls();
});
reactions.addEventListener('change', () => buzz.configure({ reactions: reactions.checked }));
for (const input of ranges) {
  input.addEventListener('input', () => {
    buzz.configure({ [input.dataset.option]: input.valueAsNumber });
    syncControls();
  });
}

function reportPosition() {
  if (!buzz.shadowRoot.querySelector('svg').getBoundingClientRect().width) return;
  const rect = stage.getBoundingClientRect();
  const { x, y } = buzz.position;
  const displayX = Math.round(x - rect.left - rect.width / 2);
  const displayY = Math.round(y - rect.top - rect.height / 2);
  byId('coordinates').textContent = 'X ' + displayX + ' · Y ' + displayY;
}

function aim(point) {
  const rect = stage.getBoundingClientRect();
  const x = Math.min(rect.right - 7, Math.max(rect.left + 7, point.x));
  const y = Math.min(rect.bottom - 7, Math.max(rect.top + 7, point.y));
  marker.style.left = (x - rect.left) + 'px';
  marker.style.top = (y - rect.top) + 'px';
  marker.hidden = false;
  return { x, y };
}

function demoTarget() {
  const rect = stage.getBoundingClientRect();
  const opposite = buzz.position.x < rect.left + rect.width * .55 ? .77 : .23;
  return aim({ x: rect.left + rect.width * opposite, y: rect.top + rect.height * .44 });
}

stage.addEventListener('click', event => {
  if (event.target === stage) void buzz.flyTo(aim(event));
});
stage.addEventListener('keydown', event => {
  if (event.target !== stage) return;
  const step = {
    ArrowLeft: [-30, 0],
    ArrowRight: [30, 0],
    ArrowUp: [0, -30],
    ArrowDown: [0, 30],
  }[event.key];
  if (!step) return;
  event.preventDefault();
  const { x, y } = buzz.position;
  void buzz.flyTo(aim({ x: x + step[0], y: y + step[1] }));
});
const positionObserver = new ResizeObserver(reportPosition);
positionObserver.observe(stage);
positionObserver.observe(buzz);

for (const name of ANIMATIONS) {
  actionButton(byId('animations'), animationNames[name], () => {
    const options = {};
    if (name === 'fly-to' || name === 'look-at') {
      stage.scrollIntoView({ block: 'center', behavior: 'instant' });
      options.target = demoTarget();
    }
    if (name === 'follow-cursor') options.enabled = !buzz.settings.followCursor;
    void buzz.playAnimation(name, options);
  });
}

const avoid = [byId('controls'), byId('simulator')];
speechForm.addEventListener('submit', event => {
  event.preventDefault();
  buzz.speak(byId('speech-text').value, {
    duration: byId('duration').valueAsNumber * 1000,
    typing: byId('typing').checked,
    avoid,
  });
});
byId('dismiss').addEventListener('click', () => buzz.dismissSpeech());
buzz.addEventListener(BUZZ_EVENTS.interact, () => {
  buzz.speak(messages.help, { avoid });
});

function addLog(name, detail) {
  const entry = document.createElement('li');
  const clock = document.createElement('time');
  const label = document.createElement('code');
  const data = document.createElement('span');
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = time.format(now);
  label.textContent = name;
  data.textContent = Object.values(detail).map(value => {
    if (value && typeof value === 'object') return Object.values(value).join(' / ');
    return typeof value === 'number' ? formatter.format(value) : value;
  }).join(' · ');
  entry.append(clock, label, data);
  log.prepend(entry);
  if (log.childElementCount > 40) log.lastElementChild.remove();
  placeholder.hidden = true;
}

for (const name of Object.values(BUZZ_EVENTS)) {
  if (name === BUZZ_EVENTS.sceneSchedule) continue;
  buzz.addEventListener(name, event => {
    if (name === BUZZ_EVENTS.position) reportPosition();
    syncControls();
    addLog(name, event.detail);
  });
}

const simulations = {
  diagnostic() {
    if (buzz.state === 'quiet' || buzz.state === 'hidden') return;
    buzz.setState('offering-help');
    buzz.speak(messages.diagnostic, { proactive: true, avoid });
  },
  checkpoint() {
    if (buzz.state === 'quiet' || buzz.state === 'hidden') return;
    buzz.speak(messages.checkpoint, { proactive: true, avoid });
    void buzz.celebrate();
  },
  flight() { buzz.setState('quiet'); },
  landed() {
    if (buzz.state === 'quiet') buzz.setState('idle');
  },
};
for (const button of document.querySelectorAll('[data-sim]')) {
  button.addEventListener('click', () => {
    const key = button.dataset.sim;
    addLog('sim:studio', { event: key });
    simulations[key]();
  });
}

function clearLog() {
  log.replaceChildren();
  placeholder.hidden = false;
}
byId('clear').addEventListener('click', clearLog);

byId('reset').addEventListener('click', () => {
  buzz.reset();
  buzz.configure({ boundary: stage });
  lab.reset();
  studio.reset();
  speechForm.reset();
  marker.hidden = true;
  selectTab(tabs[0]);
  showTheme('dark');
  syncControls();
  reportPosition();
  clearLog();
});

byId('export').addEventListener('click', () => {
  const blob = new Blob([buzz.exportSVG()], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const download = document.createElement('a');
  download.href = url;
  download.download = 'buzz-' + buzz.mood + '.svg';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  addLog('svg:export', { mood: buzz.mood });
});

buzz.configure({ boundary: stage });
syncControls();
reportPosition();
