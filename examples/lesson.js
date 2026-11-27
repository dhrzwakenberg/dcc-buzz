import { BUZZ_EVENTS } from '../src/buzz.js';

const buzz = document.querySelector('buzz-assistant');
const controls = document.querySelector('.controls');
const quiet = document.querySelector('#quiet');
const status = document.querySelector('output');
const labels = { idle: 'In rust', guiding: 'Begeleiden', quiet: 'Stille modus' };
let previous = 'idle';

function requestHint() {
  if (buzz.state !== 'quiet') buzz.setState('guiding');
  buzz.speak('Wat verwacht je dat er verandert als je deze waarde kleiner maakt?', {
    avoid: controls,
    typing: true,
  });
}

document.querySelector('#hint').addEventListener('click', requestHint);
buzz.addEventListener(BUZZ_EVENTS.interact, requestHint);
buzz.addEventListener(BUZZ_EVENTS.state, ({ detail }) => {
  status.textContent = labels[detail.state];
  quiet.setAttribute('aria-pressed', String(detail.state === 'quiet'));
});

quiet.addEventListener('click', () => {
  if (buzz.state === 'quiet') {
    buzz.setState(previous);
  } else {
    previous = buzz.state;
    buzz.setState('quiet');
  }
});
