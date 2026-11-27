import { clamp, milliseconds } from './config.js';
import { pointOf } from './expressions.js';

const origin = { x: 0, y: 0 };

function translate({ x, y }) {
  return 'translate(' + x + 'px, ' + y + 'px)';
}

function boundedCenter(value, min, max, half) {
  return max - min < 2 * half ? (min + max) / 2 : clamp(value, min + half, max - half);
}

export class Movement {
  offset = origin;

  constructor(surface, layer, animations, onPosition, onFrame) {
    this.surface = surface;
    this.layer = layer;
    this.animations = animations;
    this.onPosition = onPosition;
    this.onFrame = onFrame;
  }

  anchor() {
    return pointOf(this.surface);
  }

  limit(target, { boundary, scale }) {
    const viewport = this.surface.ownerDocument.documentElement;
    const bounds = boundary?.isConnected ? boundary.getBoundingClientRect() : viewport.getBoundingClientRect();
    const { width, height } = this.surface.getBoundingClientRect();
    const left = boundary?.isConnected ? clamp(bounds.left, 0, viewport.clientWidth) : 0;
    const top = boundary?.isConnected ? clamp(bounds.top, 0, viewport.clientHeight) : 0;
    const right = boundary?.isConnected ? clamp(bounds.right, left, viewport.clientWidth) : viewport.clientWidth;
    const bottom = boundary?.isConnected ? clamp(bounds.bottom, top, viewport.clientHeight) : viewport.clientHeight;
    const home = this.anchor();
    return {
      x: boundedCenter(target.x, left, right, width * scale / 2) - home.x,
      y: boundedCenter(target.y, top, bottom, height * scale / 2) - home.y,
    };
  }

  position() {
    const home = this.anchor();
    const { x, y } = this.offset;
    return { x: home.x + x, y: home.y + y };
  }

  place(offset) {
    this.offset = offset;
    this.layer.style.transform = translate(offset);
  }

  cancel() {
    this.animations.cancel('movement');
  }

  reset() {
    this.cancel();
    this.place(origin);
    this.onFrame();
  }

  constrain(settings) {
    if (this.offset.x === 0 && this.offset.y === 0) return;
    this.cancel();
    this.place(this.limit(this.position(), settings));
    this.onFrame();
  }

  fly(target, settings, instant, options) {
    const point = pointOf(target);
    if (options.signal?.aborted) return Promise.resolve(false);
    this.cancel();
    const destination = this.limit(point, settings);
    const duration = instant ? 0 : milliseconds(options.duration, 560);
    let frame;
    const track = () => {
      this.onFrame();
      frame = requestAnimationFrame(track);
    };
    if (duration) frame = requestAnimationFrame(track);
    return this.animations.play('fly-to', 'movement', [this.layer], [
      { transform: translate(this.offset) },
      { transform: translate(destination) },
    ], { duration, fill: 'both', easing: 'cubic-bezier(.22,.72,.24,1)' }, {
      signal: options.signal,
      onSettle: finished => {
        cancelAnimationFrame(frame);
        if (finished) this.place(destination);
        else {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(this.layer).transform);
          this.place({ x: matrix.m41, y: matrix.m42 });
        }
        this.onFrame();
      },
    }).then(finished => {
      if (finished && this.surface.isConnected) this.onPosition(this.position());
      return finished;
    });
  }
}
