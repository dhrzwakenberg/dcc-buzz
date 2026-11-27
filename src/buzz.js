import { ANIMATIONS, Animations } from './animations.js';
import { Behavior, STATES } from './behavior.js';
import { DEFAULTS, milliseconds, readOptions } from './config.js';
import { BUZZ_EVENTS, emit } from './events.js';
import { EXPRESSIONS, Expressions, pointOf } from './expressions.js';
import { Movement } from './movement.js';
import { render, staticSvg } from './renderer.js';
import { Speech } from './speech.js';

export { ANIMATIONS, BUZZ_EVENTS, DEFAULTS, EXPRESSIONS, STATES };

export class BuzzAssistant extends HTMLElement {
  #settings = { ...DEFAULTS };
  #behavior = new Behavior();
  #parts;
  #expressions;
  #animations;
  #movement;
  #speech;
  #media;
  #connection;
  #pointer;
  #pointerFrame;
  #observer;
  #blinkTimer;
  #celebration;
  #stateVersion = 0;
  #visibilityVersion = 0;

  constructor() {
    super();
    this.#parts = render(this.attachShadow({ mode: 'open' }));
    this.#expressions = new Expressions(this.#parts.svg);
    this.#animations = new Animations(
      name => emit(this, BUZZ_EVENTS.animationStart, { name }),
      (name, finished) => emit(this, BUZZ_EVENTS.animationEnd, { name, status: finished ? 'finished' : 'cancelled' }),
    );
    this.#speech = new Speech(this.#parts,
      detail => emit(this, BUZZ_EVENTS.speechStart, detail),
      detail => emit(this, BUZZ_EVENTS.speechEnd, detail),
    );
    this.#movement = new Movement(this.#parts.surface, this.#parts.placement, this.#animations,
      position => emit(this, BUZZ_EVENTS.position, position),
      () => this.#speech.place(),
    );
  }

  get state() { return this.#behavior.state; }
  get mood() { return this.#expressions.mood; }
  get settings() { return { ...this.#settings }; }
  get position() { return this.#movement.position(); }

  get #still() {
    return this.#settings.reducedMotion || Boolean(this.#media?.matches) ||
      ['quiet', 'sleeping', 'hidden'].includes(this.state);
  }

  connectedCallback() {
    if (this.#connection) return;
    this.#connection = new AbortController();
    const { signal } = this.#connection;
    const view = this.ownerDocument.defaultView;
    this.#media = view.matchMedia('(prefers-reduced-motion: reduce)');
    this.#media.addEventListener('change', () => this.#syncMotion(), { signal });
    view.addEventListener('resize', () => this.#layout(), { signal });
    view.addEventListener('scroll', () => this.#speech.place(), { capture: true, passive: true, signal });
    this.#parts.button.addEventListener('click', () => emit(this, BUZZ_EVENTS.interact, { action: 'request-help' }), { signal });
    this.#parts.dismiss.addEventListener('click', () => this.dismissSpeech(), { signal });
    this.#parts.bubble.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        this.dismissSpeech();
      }
    }, { signal });
    this.#observer = new ResizeObserver(() => this.#layout());
    this.#observeBounds();
    this.#applyConfig();
    this.#syncMotion();
  }

  disconnectedCallback() {
    if (!this.#connection) return;
    this.#connection.abort();
    this.#connection = null;
    this.#observer.disconnect();
    this.#observer = null;
    this.#media = null;
    this.#stopPointer();
    clearTimeout(this.#blinkTimer);
    this.#animations.cancelAll();
    this.#speech.dismiss('disconnected');
  }

  #observeBounds() {
    if (!this.#observer) return;
    this.#observer.disconnect();
    this.#observer.observe(this.#parts.surface);
    if (this.#settings.boundary) this.#observer.observe(this.#settings.boundary);
  }

  #layout() {
    this.#movement.constrain(this.#settings);
    this.#speech.place();
  }

  configure(options = {}) {
    const previous = this.#settings;
    this.#settings = readOptions(previous, options);
    if (previous.boundary !== this.#settings.boundary) this.#observeBounds();
    this.#applyConfig();
    this.#syncMotion();
    if (this.isConnected && ['boundary', 'scale', 'hoverAmplitude'].some(key => previous[key] !== this.#settings[key])) {
      this.#layout();
    }
    return this.settings;
  }

  #applyConfig() {
    const { hoverSpeed, hoverAmplitude, rotorSpeed, tilt, scale } = this.#settings;
    const style = this.style;
    style.setProperty('--buzz-hover-period', (hoverSpeed ? 3.8 / hoverSpeed : 0) + 's');
    style.setProperty('--buzz-amplitude', hoverAmplitude + 'px');
    style.setProperty('--buzz-rotor-period', (rotorSpeed ? 1 / rotorSpeed : 0) + 's');
    style.setProperty('--buzz-tilt', tilt + 'deg');
    style.setProperty('--buzz-scale', scale);
  }

  #syncMotion() {
    const still = this.#still;
    const { hoverSpeed, hoverAmplitude, rotorSpeed, followCursor } = this.#settings;
    this.dataset.buzzState = this.state;
    this.toggleAttribute('data-buzz-still', still);
    this.toggleAttribute('data-buzz-hover', !still && hoverSpeed > 0 && hoverAmplitude > 0);
    this.toggleAttribute('data-buzz-rotors', !still && rotorSpeed > 0);
    this.#parts.button.inert = this.state === 'hidden';
    if (this.#connection && !still && followCursor) this.#startPointer();
    else this.#stopPointer();
    if (still) this.#speech.finishTyping();
    this.#scheduleBlink();
    // Hidden and quiet transitions cancel jobs with their own lifecycle reasons.
    if (this.#settings.reducedMotion || this.#media?.matches) this.#animations.finishAll();
  }

  #startPointer() {
    if (this.#pointer) return;
    this.#pointer = new AbortController();
    const { signal } = this.#pointer;
    const view = this.ownerDocument.defaultView;
    view.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      cancelAnimationFrame(this.#pointerFrame);
      this.#pointerFrame = requestAnimationFrame(() => this.lookAt(event));
    }, { passive: true, signal });
    this.ownerDocument.documentElement.addEventListener('pointerleave', () => {
      cancelAnimationFrame(this.#pointerFrame);
      this.lookAt(null);
    }, { signal });
  }

  #stopPointer() {
    if (!this.#pointer) return;
    this.#pointer.abort();
    this.#pointer = null;
    cancelAnimationFrame(this.#pointerFrame);
    this.#expressions.look(null);
  }

  #scheduleBlink() {
    clearTimeout(this.#blinkTimer);
    if (!this.#connection || this.#still || !this.#settings.blink) return;
    this.#blinkTimer = setTimeout(() => {
      void this.playAnimation('blink');
      this.#scheduleBlink();
    }, 3300 + Math.random() * 4200);
  }

  setMood(mood) {
    const previous = this.mood;
    if (previous !== mood) {
      this.#expressions.set(mood);
      emit(this, BUZZ_EVENTS.mood, { mood, previous });
    }
    return this.mood;
  }

  #setState(state, mood = STATES[state]) {
    const previous = this.state;
    if (!this.#behavior.set(state)) return this.state;
    const version = ++this.#stateVersion;
    this.#visibilityVersion++;
    // Update visual and semantic state together before notifying observers.
    const previousMood = this.mood;
    this.#expressions.set(mood);
    if (['quiet', 'hidden', 'sleeping'].includes(state)) this.#expressions.look(null);
    if (['quiet', 'hidden', 'sleeping'].includes(state)) this.#animations.cancelAll();
    if (version !== this.#stateVersion) return this.state;
    if (state === 'hidden') this.#speech.dismiss('hidden');
    if (state === 'quiet') this.#speech.quiet();
    this.#syncMotion();
    if (version === this.#stateVersion) emit(this, BUZZ_EVENTS.state, { state, previous });
    if (version === this.#stateVersion && this.mood === mood && previousMood !== mood) {
      emit(this, BUZZ_EVENTS.mood, { mood, previous: previousMood });
    }
    return this.state;
  }

  setState(state) {
    if (state === 'celebrating') {
      void this.celebrate();
      return this.state;
    }
    if (!Object.hasOwn(STATES, state)) throw new RangeError('Unknown Buzz state: ' + state);
    if (state !== this.state) this.#celebration = null;
    return this.#setState(state);
  }

  async celebrate(options = {}) {
    if (!this.#connection || this.state === 'hidden' || this.state === 'quiet' || options.signal?.aborted) return false;
    const previous = this.#celebration ?? { state: this.state, mood: this.mood };
    const session = { ...previous };
    this.#celebration = session;
    this.#setState('celebrating');
    if (this.state !== 'celebrating' || this.#celebration !== session) return false;
    const finished = await this.#animations.gesture('celebrate', this.#parts.action, this.#still, options);
    if (this.#celebration === session && this.state === 'celebrating') {
      this.#celebration = null;
      this.#setState(session.state, session.mood);
    }
    return finished;
  }

  sleep() { return this.setState('sleeping'); }
  wakeUp() { return this.state === 'sleeping' ? this.setState(this.#behavior.resting) : this.state; }
  show() {
    this.#visibilityVersion++;
    return this.state === 'hidden' ? this.setState(this.#behavior.beforeHidden) : this.state;
  }
  hide() {
    this.#visibilityVersion++;
    return this.setState('hidden');
  }

  lookAt(target) {
    if (!this.#connection || this.state === 'hidden') return false;
    this.#expressions.look(target, this.#movement.position());
    return true;
  }

  flyTo(target, options = {}) {
    if (!this.#connection || this.state === 'hidden') return Promise.resolve(false);
    return this.#movement.fly(target, this.#settings, this.#still, options);
  }

  speak(text, options = {}) {
    if (typeof text !== 'string') throw new TypeError('Buzz speech must be a plain-text string');
    if (!this.#connection || !text.trim() || this.state === 'hidden' ||
        (this.state === 'quiet' && options.proactive) || options.signal?.aborted) return false;
    const spoken = this.#speech.show(text, options, this.#still);
    if (spoken && this.#speech.active && !this.#still) {
      void this.#animations.gesture('speak', this.#parts.action, false, { signal: options.signal });
    }
    return spoken;
  }

  dismissSpeech() { return this.#speech.dismiss(); }

  async playAnimation(name, options = {}) {
    if (!ANIMATIONS.includes(name)) throw new RangeError('Unknown Buzz animation: ' + name);
    if (!this.#connection || options.signal?.aborted) return false;
    if (name === 'enter') this.show();
    if (this.state === 'hidden') return false;
    switch (name) {
      case 'blink': return this.#animations.blink(this.#expressions.blinks, this.#still, options);
      case 'celebrate': return this.celebrate(options);
      case 'fly-to': return this.flyTo(options.target, options);
      case 'look-at': {
        const target = options.target == null ? null : pointOf(options.target);
        this.lookAt(target);
        const duration = this.#still ? 0 : milliseconds(options.duration, 170);
        return this.#animations.play(name, 'gaze', [this.#parts.svg], [], { duration }, options);
      }
      case 'follow-cursor':
        this.configure({ followCursor: options.enabled ?? true });
        return this.#animations.play(name, 'cursor', [], [], { duration: 0 }, options);
      case 'sleep': this.sleep(); break;
      case 'wake-up': this.wakeUp(); break;
      case 'exit': {
        const version = ++this.#visibilityVersion;
        const finished = await this.#animations.gesture(name, this.#parts.action, this.#still, options);
        if (finished && version === this.#visibilityVersion) this.hide();
        return finished;
      }
      default: break;
    }
    return this.#animations.gesture(name, this.#parts.action,
      name === 'sleep'
        ? this.#settings.reducedMotion || this.#media?.matches
        : this.#still, options);
  }

  cancelAnimations() {
    this.#visibilityVersion++;
    this.#animations.cancelAll();
  }

  reset() {
    this.cancelAnimations();
    this.#celebration = null;
    this.#speech.dismiss('reset');
    this.setState('idle');
    this.#behavior.reset();
    this.setMood('friendly');
    this.#expressions.look(null);
    this.configure(DEFAULTS);
    this.#movement.reset();
    if (this.isConnected) emit(this, BUZZ_EVENTS.position, this.position);
  }

  exportSVG() {
    const blink = this.#expressions.blinks.some(layer => {
      const transform = getComputedStyle(layer).transform;
      return transform && transform !== 'none' && new DOMMatrixReadOnly(transform).m22 < .55;
    });
    return staticSvg(this.#parts.svg, {
      tilt: this.#settings.tilt,
      gaze: this.#expressions.gaze,
      blink,
    });
  }
}

if (!customElements.get('buzz-assistant')) customElements.define('buzz-assistant', BuzzAssistant);
