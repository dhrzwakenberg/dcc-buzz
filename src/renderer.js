const colors = {
  green: '#009C82',
  blue: '#85CEE4',
  grey: '#C6C5BF',
  dark: '#232936',
  outline: '#007762',
  light: '#A8E7D8',
};

let count = 0;

function rotor(x, y, index) {
  return `
    <g transform="translate(` + x + ' ' + y + `)">
      <g data-part="rotor-guard" data-index="` + index + `">
        <ellipse rx="39" ry="18" fill="` + colors.green + `" stroke="` + colors.outline + `" stroke-width="2.5"/>
        <ellipse rx="28" ry="11" fill="` + colors.dark + `" stroke="` + colors.outline + `" stroke-width="2"/>
        <path d="M-32 -6 Q-25 -14 -7 -15" fill="none" stroke="` + colors.light + `" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      </g>
      <g data-part="rotor" data-index="` + index + `" fill="` + colors.grey + `">
        <g transform="scale(1 .32)">
          <g class="blades">
            <path d="M-3 -3 Q-19 -15 -25 -5 Q-28 3 -6 5 L3 3 Q19 15 25 5 Q28 -3 6 -5Z"/>
          </g>
        </g>
        <circle r="3.3" fill="` + colors.light + `"/>
      </g>
    </g>`;
}

function eye(side, x) {
  return `
    <g transform="translate(` + x + ` 113)" data-part="` + side + `-eye">
      <g class="gaze">
        <g class="blink">
          <g class="eye-pose"><ellipse rx="9" ry="14"/></g>
        </g>
      </g>
    </g>`;
}

function character(shadowId) {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 245" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="` + shadowId + `">
        <stop stop-color="#131a1b" stop-opacity=".31"/>
        <stop offset="1" stop-color="#131a1b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse data-part="ground-shadow" cx="180" cy="218" rx="112" ry="12" fill="url(#` + shadowId + `)"/>
    <g data-part="tilt">
      <g data-part="arms" fill="none" stroke-linecap="round">
        <path d="M62 49 L180 120 L298 49 M62 179 L180 120 L298 179" stroke="#777b7a" stroke-width="15"/>
        <path d="M62 49 L180 120 L298 49 M62 179 L180 120 L298 179" stroke="` + colors.grey + `" stroke-width="11"/>
      </g>
      ` + rotor(62, 49, 0) + rotor(298, 49, 1) + rotor(62, 179, 2) + rotor(298, 179, 3) + `
      <g data-part="body">
        <rect x="101" y="58" width="158" height="128" rx="39" fill="` + colors.green + `" stroke="` + colors.outline + `" stroke-width="3"/>
        <path d="M151 68 H209" fill="none" stroke="` + colors.light + `" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      </g>
      <g data-part="face" fill="` + colors.blue + `">
        <rect x="114" y="77" width="132" height="90" rx="27" fill="` + colors.dark + `"/>
        ` + eye('left', 148) + eye('right', 212) + `
        <g data-part="eyebrows" fill="none" stroke="` + colors.blue + `" stroke-width="2.25" stroke-linecap="round">
          <path class="brow" transform="translate(148 95)"/>
          <path class="brow" transform="translate(212 95)"/>
        </g>
        <path data-part="mouth" d="M170 143 Q180 154 190 143 Q180 154 170 143Z" stroke="` + colors.blue + `" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <circle data-part="led" cx="180" cy="176" r="3" fill="` + colors.light + `"/>
      <g data-part="effects"/>
    </g>
  </svg>`;
}

export function render(shadow) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./buzz.css', import.meta.url);
  const template = document.createElement('template');
  template.innerHTML = `
    <div class="surface" hidden>
      <div class="placement">
        <div class="size">
          <div class="action">
            <button type="button" class="character" aria-label="Vraag Buzz om hulp">
              <span class="ambient">` + character('buzz-shadow-' + ++count) + `</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div class="bubble" hidden>
      <div>
        <span class="speaker">Buzz</span>
        <span class="message" aria-hidden="true"></span>
      </div>
      <button type="button" class="dismiss" aria-label="Bericht sluiten">×</button>
    </div>
    <div class="announce" role="status" aria-live="polite" aria-atomic="true"></div>`;
  shadow.append(style, template.content);
  const surface = shadow.querySelector('.surface');
  if (style.sheet) surface.hidden = false;
  else {
    const reveal = () => { surface.hidden = false; };
    style.addEventListener('load', reveal, { once: true });
    style.addEventListener('error', reveal, { once: true });
  }
  return {
    surface,
    placement: shadow.querySelector('.placement'),
    size: shadow.querySelector('.size'),
    action: shadow.querySelector('.action'),
    button: shadow.querySelector('.character'),
    svg: shadow.querySelector('svg'),
    bubble: shadow.querySelector('.bubble'),
    message: shadow.querySelector('.message'),
    announcement: shadow.querySelector('.announce'),
    dismiss: shadow.querySelector('.dismiss'),
  };
}

export function staticSvg(svg, { tilt, gaze, blink }) {
  const picture = svg.cloneNode(true);
  picture.removeAttribute('aria-hidden');
  picture.removeAttribute('focusable');
  picture.setAttribute('role', 'img');
  picture.setAttribute('aria-label', 'Buzz — The Drone Assistant');
  picture.setAttribute('width', '360');
  picture.setAttribute('height', '245');
  picture.querySelector('[data-part="tilt"]').setAttribute('transform', 'rotate(' + tilt + ' 180 120)');
  for (const eye of picture.querySelectorAll('.eye-pose')) {
    eye.setAttribute('transform', 'scale(' + eye.dataset.pose + ')');
    delete eye.dataset.pose;
  }
  for (const layer of picture.querySelectorAll('.gaze')) {
    layer.setAttribute('transform', 'translate(' + gaze.x + ' ' + gaze.y + ')');
  }
  if (blink) {
    for (const layer of picture.querySelectorAll('.blink')) layer.setAttribute('transform', 'scale(1 .12)');
  }
  for (const element of picture.querySelectorAll('[style], [class]')) {
    element.removeAttribute('style');
    element.removeAttribute('class');
  }
  return new XMLSerializer().serializeToString(picture);
}
