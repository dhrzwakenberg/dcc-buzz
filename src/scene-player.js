import { clamp } from './config.js';

const canEaseOut = new Set(['interaction', 'command', 'interrupted', 'speaking', 'aborted']);

export class ScenePlayer {
  #settling = [];

  constructor(parts, expressions, move, blink, rotors) {
    this.parts = parts;
    this.expressions = expressions;
    this.move = move;
    this.blink = blink;
    this.rotors = rotors;
  }

  play(scene, { signal, intensity, speed = 1 }) {
    if (signal.aborted) return Promise.resolve(false);
    this.stopSettling();
    const duration = scene.duration / (Number.isFinite(speed) ? clamp(speed, .5, 12) : 1);
    const { sceneFlight, sceneOrientation, sceneMask, divider, effects } = this.parts;
    const bug = effects.find(effect => effect.dataset.effect === 'bug');
    const animations = [];
    const timing = { duration, fill: 'both' };
    const easing = scene.linear ? 'linear' : 'ease-in-out';
    if (intensity > 0) {
      animations.push(sceneFlight.animate(scene.path.map(([offset, x, y]) => {
        const delta = this.move(x * intensity, y * intensity);
        return { offset, easing, transform: 'translate(' + delta.x + 'px, ' + delta.y + 'px)' };
      }), timing));
      animations.push(sceneOrientation.animate(scene.path.map(([offset, , , lean, yaw = 0]) => ({
        offset, easing, transform: 'rotate(' + lean * intensity + 'deg) rotateY(' + yaw + 'deg)',
      })), timing));
    }
    if (scene.mask) {
      animations.push(sceneMask.animate(scene.mask.map(([offset, amount]) => ({
        offset, easing: 'ease-in-out', clipPath: 'inset(-10% ' + amount + '% -10% -10%)',
      })), timing));
      animations.push(divider.animate([
        { opacity: 0 }, { offset: .19, opacity: .8 }, { offset: .65, opacity: .8 }, { offset: .83, opacity: 0 }, { opacity: 0 },
      ], timing));
    }

    return new Promise(resolve => {
      const timers = [];
      const pose = {};
      let completed = false;
      let blink;
      const finish = result => {
        if (completed) return;
        completed = true;
        signal.removeEventListener('abort', abort);
        for (const timer of timers) clearTimeout(timer);
        const settling = !result && intensity > 0 && canEaseOut.has(signal.reason)
          ? [sceneFlight, sceneOrientation].map(layer => [layer, getComputedStyle(layer).transform])
          : [];
        for (const animation of animations) animation.cancel();
        for (const [layer, transform] of settling) {
          if (transform === 'none') continue;
          const animation = layer.animate({ transform: [transform, 'none'] },
            { duration: 170, easing: 'ease-out' });
          this.#settling.push(animation);
          void animation.finished.then(() => {
            this.#settling = this.#settling.filter(item => item !== animation);
          }, () => {});
        }
        blink?.abort();
        this.expressions.overlay('scene', null);
        for (const effect of effects) effect.setAttribute('hidden', '');
        bug.style.removeProperty('--buzz-bug-duration');
        this.rotors.set(1);
        resolve(result);
      };
      const abort = () => finish(false);
      signal.addEventListener('abort', abort, { once: true });
      for (const [at, { effect, rotors, blink: blinks, ...change }] of scene.beats) {
        const beat = () => {
          Object.assign(pose, change);
          this.expressions.overlay('scene', pose);
          if (effect !== undefined) {
            if (effect === 'bug') bug.style.setProperty('--buzz-bug-duration', duration * .9 + 'ms');
            for (const item of effects) item.toggleAttribute('hidden', item.dataset.effect !== effect);
          }
          if (rotors !== undefined) this.rotors.set(rotors);
          if (blinks) {
            blink?.abort();
            blink = new AbortController();
            void this.blink({ signal: blink.signal });
          }
        };
        if (at === 0) beat();
        else timers.push(setTimeout(beat, at * duration));
      }
      timers.push(setTimeout(() => finish(true), duration));
    });
  }

  stopSettling() {
    for (const animation of this.#settling) animation.cancel();
    this.#settling = [];
  }
}
