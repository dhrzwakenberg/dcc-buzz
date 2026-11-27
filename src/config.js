export const DEFAULTS = Object.freeze({
  hoverSpeed: 1,
  hoverAmplitude: 4,
  rotorSpeed: 1.15,
  tilt: 0,
  scale: 1,
  followCursor: false,
  reducedMotion: false,
  blink: true,
  boundary: null,
});

const ranges = {
  hoverSpeed: [0, 3],
  hoverAmplitude: [0, 12],
  rotorSpeed: [0, 5],
  tilt: [-14, 14],
  scale: [0.4, 1.25],
};

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function readOptions(current, options) {
  const next = { ...current };
  for (const [key, value] of Object.entries(options)) {
    if (!Object.hasOwn(DEFAULTS, key)) throw new TypeError('Unknown Buzz option: ' + key);
    if (Object.hasOwn(ranges, key)) {
      if (!Number.isFinite(value)) throw new TypeError(key + ' must be a finite number');
      next[key] = clamp(value, ...ranges[key]);
    } else if (key === 'boundary') {
      if (value !== null && value?.nodeType !== 1) throw new TypeError('boundary must be an Element or null');
      next[key] = value;
    } else {
      if (typeof value !== 'boolean') throw new TypeError(key + ' must be a boolean');
      next[key] = value;
    }
  }
  return next;
}

export function milliseconds(value, fallback, max = 60000) {
  return Number.isFinite(value) ? clamp(value, 0, max) : fallback;
}
