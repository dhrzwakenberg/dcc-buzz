// Eye scales, mouth outline, eyebrow shapes, and status LED color.
export const EXPRESSIONS = Object.freeze([
  'friendly', 'thinking', 'excited', 'confused', 'concerned',
  'proud', 'hint', 'focused', 'sleeping',
]);

const smile = 'M170 143 Q180 154 190 143 Q180 157 170 143Z';
const arch = 'M-8 0 Q0 -5 8 0';
const tiltUp = 'M-8 3 Q0 -2 8 -5';
const tiltDown = 'M-8 -5 Q0 -2 8 3';
const eyes = {
  friendly: [[1, 1], [1, 1], smile],
  thinking: [[.94, .72], [1, .95], 'M174 146 Q180 144 186 146 Q180 147 174 146Z', '', arch, '#85CEE4'],
  excited: [[1.14, 1.16], [1.14, 1.16], 'M168 141 Q180 146 192 141 Q180 165 168 141Z', arch, arch],
  confused: [[1, .62], [1.1, 1.12], 'M172 145 Q179 139 188 146 Q179 142 172 145Z', tiltDown, arch, '#FFDD00'],
  concerned: [[.93, .86], [.93, .86], 'M171 149 Q180 138 189 149 Q180 141 171 149Z', tiltUp, tiltDown, '#FFDD00'],
  proud: [[1.04, .82], [1.04, .82], 'M167 143 Q180 151 194 140 Q183 158 167 143Z', '', arch],
  hint: [[1, .23], [1.02, 1.03], 'M171 145 Q181 153 188 141 Q183 155 171 145Z', arch],
  focused: [[1, .54], [1, .54], 'M174 145 Q180 145 186 145 Q180 146 174 145Z', tiltDown, tiltUp, '#85CEE4'],
  sleeping: [[1, .12], [1, .12], 'M176 145 Q180 139 184 145 Q180 151 176 145Z', '', '', '#C6C5BF'],
};

export const MOUTH_SHAPES = Object.freeze({
  narrow: 'M173 145 Q180 142 187 145 Q180 149 173 145Z',
  round: 'M174 145 Q180 138 186 145 Q180 152 174 145Z',
  wide: 'M169 143 Q180 146 191 143 Q180 158 169 143Z',
  yawn: 'M170 145 Q180 132 190 145 Q180 161 170 145Z',
});

const center = Object.freeze([0, 0]);

export function pointOf(target) {
  if (target?.nodeType === 1 && target.isConnected) {
    const { left, top, width, height } = target.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  }
  if (Number.isFinite(target?.x) && Number.isFinite(target?.y)) return target;
  throw new TypeError('Target must be a connected Element or finite viewport coordinates { x, y }');
}

export class Expressions {
  mood = 'friendly';
  gaze = { x: 0, y: 0 };
  lid = 1;
  #baseGaze = center;
  #overlays = {};
  #paintedMood;

  constructor(svg) {
    this.poses = [...svg.querySelectorAll('.eye-pose')];
    this.gazes = [...svg.querySelectorAll('.gaze')];
    this.blinks = [...svg.querySelectorAll('.blink')];
    this.lids = [...svg.querySelectorAll('.lids')];
    this.brows = [...svg.querySelectorAll('.brow')];
    this.mouth = svg.querySelector('[data-part="mouth"]');
    this.led = svg.querySelector('[data-part="led"]');
    this.set('friendly');
  }

  set(mood) {
    if (!Object.hasOwn(eyes, mood)) throw new RangeError('Unknown Buzz mood: ' + mood);
    this.mood = mood;
    this.#paint();
  }

  overlay(source, pose) {
    this.#overlays[source] = pose;
    this.#paint();
  }

  #paint() {
    const pose = Object.assign({ mood: this.mood, gaze: this.#baseGaze, lid: 1, mouth: null },
      this.#overlays.idle, this.#overlays.scene, this.#overlays.speech, this.#overlays.audio, this.#overlays.cursor);
    if (pose.mood !== this.#paintedMood) this.#paintFace(pose.mood);
    const mouth = Object.hasOwn(MOUTH_SHAPES, pose.mouth) ? MOUTH_SHAPES[pose.mouth] : eyes[pose.mood][2];
    if (this.mouth.getAttribute('d') !== mouth) this.mouth.setAttribute('d', mouth);
    const [x, y] = pose.gaze;
    if (x !== this.gaze.x || y !== this.gaze.y) {
      this.gaze = { x, y };
      for (const gaze of this.gazes) gaze.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
    }
    if (this.lid !== pose.lid) {
      this.lid = pose.lid;
      for (const lids of this.lids) lids.style.transform = 'scaleY(' + pose.lid + ')';
    }
  }

  #paintFace(mood) {
    this.#paintedMood = mood;
    const [left, right, , leftBrow = '', rightBrow = '', led = '#A8E7D8'] = eyes[mood];
    for (const [index, [x, y]] of [left, right].entries()) {
      this.poses[index].dataset.pose = x + ' ' + y;
      this.poses[index].style.transform = 'scale(' + x + ', ' + y + ')';
    }
    for (const [index, path] of [leftBrow, rightBrow].entries()) {
      this.brows[index].setAttribute('d', path);
      this.brows[index].setAttribute('opacity', path ? '1' : '0');
    }
    this.led.setAttribute('fill', led);
  }

  look(target, anchor, source = 'base') {
    let x = 0;
    let y = 0;
    if (target) {
      const { x: left, y: top } = pointOf(target);
      x = 6 * Math.tanh((left - anchor.x) / 100);
      y = 4 * Math.tanh((top - anchor.y) / 100);
    }
    if (source !== 'base') {
      this.overlay(source, target ? { gaze: [x, y] } : null);
      return;
    }
    this.#baseGaze = [x, y];
    this.#paint();
  }
}
