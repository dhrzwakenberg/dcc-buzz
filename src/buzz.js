import { ANIMATIONS, Animations } from './animations.js';
import { Behavior, STATES } from './behavior.js';
import { DEFAULTS, milliseconds, readOptions } from './config.js';
import { BUZZ_EVENTS, emit } from './events.js';
import { EXPRESSIONS, Expressions, pointOf } from './expressions.js';
import { IdleMotion, Rotors } from './idle-motion.js';
import { Movement } from './movement.js';
import { Personality } from './personality.js';
import { render, staticSvg } from './renderer.js';
import { ScenePlayer } from './scene-player.js';
import { PERSONALITIES, SCENE_CATALOG } from './scenes.js';
import { Speech } from './speech.js';

export { ANIMATIONS, BUZZ_EVENTS, DEFAULTS, EXPRESSIONS, PERSONALITIES, SCENE_CATALOG, STATES };

const sceneEvents = { start: BUZZ_EVENTS.sceneStart, end: BUZZ_EVENTS.sceneEnd, schedule: BUZZ_EVENTS.sceneSchedule };
const scheduleOptions = ['personality', 'activityLevel', 'sceneInterval', 'sceneWeights', 'sceneCooldowns', 'easterEggs'];

export class BuzzAssistant extends HTMLElement {
  #settings = { ...DEFAULTS };
  #behavior = new Behavior();
  #parts;
  #expressions;
  #animations;
  #movement;
  #speech;
  #idle;
  #personality;
  #paused = false;
  #media;
  #connection;
  #pointer;
  #pointerFrame;
  #observer;
  #intersection;
  #inView = false;
  #hiddenSince = null;
  #celebration;
  #stateVersion = 0;
  #visibilityVersion = 0;

  constructor() {
    super();
    this.#parts = render(this.attachShadow({ mode: 'open' }));
    this.#expressions = new Expressions(this.#parts.svg);
    this.#animations = new Animations(
      name => {
        if (name !== 'blink') this.#syncActivity();
        emit(this, BUZZ_EVENTS.animationStart, { name });
      },
      (name, finished) => {
        if (name !== 'blink') this.#syncActivity();
        emit(this, BUZZ_EVENTS.animationEnd, { name, status: finished ? 'finished' : 'cancelled' });
      },
    );
    this.#speech = new Speech(this.#parts,
      detail => {
        this.#syncActivity();
        emit(this, BUZZ_EVENTS.speechStart, detail);
      },
      detail => {
        this.#syncActivity();
        emit(this, BUZZ_EVENTS.speechEnd, detail);
      },
      pose => this.#expressions.overlay('speech', pose),
      pose => this.#expressions.overlay('audio', pose),
    );
    this.#movement = new Movement(this.#parts.surface, this.#parts.placement, this.#animations,
      position => emit(this, BUZZ_EVENTS.position, position),
      () => this.#speech.place(),
    );
    const rotors = new Rotors(this.#parts.svg);
    const move = (x, y) => this.#movement.relative(x, y, this.#settings);
    const blink = options => this.#animations.blink(this.#expressions.blinks, this.#still, options);
    const player = new ScenePlayer(this.#parts, this.#expressions, move, blink, rotors);
    this.#idle = new IdleMotion(this.#parts, this.#expressions, move, blink, rotors);
    this.#personality = new Personality(player, (type, detail) => {
      if (type !== 'schedule') this.#syncIdle();
      emit(this, sceneEvents[type], detail);
    });
  }

  get state() { return this.#behavior.state; }
  get mood() { return this.#expressions.mood; }
  get settings() { return { ...this.#settings }; }
  get position() { return this.#movement.position(); }
  get personalityStatus() {
    const { scene, status, nextAt } = this.#personality;
    return { scene, status, nextAt, blocked: this.#sceneBlock() };
  }

  get #still() {
    return this.#settings.reducedMotion || Boolean(this.#media?.matches) ||
      this.ownerDocument.hidden || ['quiet', 'sleeping', 'hidden'].includes(this.state);
  }

  connectedCallback() {
    if (this.#connection) return;
    this.#connection = new AbortController();
    const { signal } = this.#connection;
    const view = this.ownerDocument.defaultView;
    this.#media = view.matchMedia('(prefers-reduced-motion: reduce)');
    this.#media.addEventListener('change', () => this.#syncMotion(), { signal });
    view.addEventListener('resize', () => this.#layout(), { signal });
    const trackScroll = event => {
      if (event.composedPath().includes(this.#parts.bubble)) return;
      this.#personality.cancel('viewport-changed');
      this.#speech.place();
    };
    view.addEventListener('scroll', trackScroll, { capture: true, passive: true, signal });
    this.ownerDocument.addEventListener('visibilitychange', () => this.#visibility(), { signal });
    this.#parts.button.addEventListener('click', () => {
      this.#interrupt('interaction');
      emit(this, BUZZ_EVENTS.interact, { action: 'request-help' });
    }, { signal });
    this.#parts.dismiss.addEventListener('click', () => this.dismissSpeech(), { signal });
    this.#parts.bubble.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        this.dismissSpeech();
      }
    }, { signal });
    this.#observer = new ResizeObserver(() => this.#layout());
    this.#intersection = new IntersectionObserver(([entry]) => {
      if (!this.#connection) return;
      this.#inView = entry.isIntersecting && entry.intersectionRatio >= .98;
      this.#syncMotion();
    }, { threshold: .98 });
    this.#intersection.observe(this.#parts.surface);
    this.#observeBounds();
    this.#applyConfig();
    this.#visibility();
  }

  disconnectedCallback() {
    if (!this.#connection) return;
    this.#connection.abort();
    this.#connection = null;
    this.#observer.disconnect();
    this.#observer = null;
    this.#intersection.disconnect();
    this.#intersection = null;
    this.#inView = false;
    this.#media = null;
    this.#hiddenSince = null;
    this.#stopPointer();
    this.#syncActivity();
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
    this.#personality.cancel('bounds-changed');
    this.#movement.constrain(this.#settings);
    this.#speech.place();
  }

  configure(options = {}) {
    const previous = this.#settings;
    this.#settings = readOptions(previous, options);
    if (previous.audioAdapter !== this.#settings.audioAdapter || !this.#settings.audioEnabled) this.#speech.stopAudio();
    if (['tilt', 'motionIntensity', 'personality'].some(key => previous[key] !== this.#settings[key])) {
      this.#personality.cancel('reconfigured');
    }
    if (previous.boundary !== this.#settings.boundary) this.#observeBounds();
    this.#applyConfig();
    this.#syncMotion(scheduleOptions.some(key => previous[key] !== this.#settings[key]));
    if (this.isConnected && ['boundary', 'scale', 'hoverAmplitude'].some(key => previous[key] !== this.#settings[key])) {
      this.#layout();
    }
    return this.settings;
  }

  #applyConfig() {
    const { rotorSpeed, tilt, scale } = this.#settings;
    const style = this.style;
    style.setProperty('--buzz-rotor-period', (rotorSpeed ? 1 / rotorSpeed : 0) + 's');
    style.setProperty('--buzz-tilt', tilt + 'deg');
    style.setProperty('--buzz-scale', scale);
  }

  #syncMotion(reschedule = false) {
    const still = this.#still;
    const { rotorSpeed, followCursor } = this.#settings;
    this.dataset.buzzState = this.state;
    this.toggleAttribute('data-buzz-still', still);
    this.toggleAttribute('data-buzz-rotors', !still && this.#inView && !this.#paused && rotorSpeed > 0);
    this.#parts.button.inert = this.state === 'hidden';
    if (this.#connection && !still && this.#inView && followCursor) this.#startPointer();
    else this.#stopPointer();
    if (still) this.#speech.finishTyping();
    this.#syncActivity(reschedule);
    if (this.ownerDocument.hidden || this.#settings.reducedMotion || this.#media?.matches) this.#animations.finishAll();
  }

  #visibility() {
    if (this.ownerDocument.hidden) {
      this.#hiddenSince = Date.now();
      this.#speech.stopAudio();
    } else {
      if (this.#hiddenSince !== null && Date.now() - this.#hiddenSince >= 45000) this.#personality.returned();
      this.#hiddenSince = null;
    }
    this.#syncMotion();
  }

  #sceneBlock() {
    if (!this.#connection) return 'disconnected';
    if (this.ownerDocument.hidden || !this.#inView) return 'not-visible';
    if (this.#settings.reducedMotion || this.#media?.matches) return 'reduced-motion';
    if (this.state !== 'idle') return this.state;
    if (this.#paused) return 'host-paused';
    if (this.#speech.active) return 'speaking';
    if (this.#animations.busy) return 'animating';
    return null;
  }

  #syncIdle() {
    const blocked = this.#sceneBlock();
    const { hoverAmplitude, hoverSpeed } = this.#settings;
    const enabled = !blocked && !this.#personality.scene;
    this.toggleAttribute('data-buzz-hover', enabled && hoverAmplitude > 0 && hoverSpeed > 0);
    this.#idle.update(this.#settings, enabled, this.#still || blocked === 'disconnected' || blocked === 'not-visible');
  }

  #syncActivity(reschedule = false) {
    this.#personality.update(this.#settings, this.#sceneBlock(), reschedule);
    this.#syncIdle();
  }

  #interrupt(reason = 'command') {
    this.#personality.cancel(reason);
    this.#syncActivity(true);
  }

  #startPointer() {
    if (this.#pointer) return;
    this.#pointer = new AbortController();
    const { signal } = this.#pointer;
    const view = this.ownerDocument.defaultView;
    view.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      cancelAnimationFrame(this.#pointerFrame);
      this.#pointerFrame = requestAnimationFrame(() => {
        this.#expressions.look(event, this.#movement.position(), 'cursor');
      });
    }, { passive: true, signal });
    this.ownerDocument.documentElement.addEventListener('pointerleave', () => {
      cancelAnimationFrame(this.#pointerFrame);
      this.#expressions.overlay('cursor', null);
    }, { signal });
  }

  #stopPointer() {
    if (!this.#pointer) return;
    this.#pointer.abort();
    this.#pointer = null;
    cancelAnimationFrame(this.#pointerFrame);
    this.#expressions.overlay('cursor', null);
  }

  setMood(mood) {
    if (!EXPRESSIONS.includes(mood)) throw new RangeError('Unknown Buzz mood: ' + mood);
    this.#interrupt();
    this.#expressions.overlay('idle', null);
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
    this.#interrupt(state === 'quiet' ? 'quiet' : 'command');
    if (state !== this.state) this.#celebration = null;
    return this.#setState(state);
  }

  async celebrate(options = {}) {
    if (!this.#connection || this.state === 'hidden' || this.state === 'quiet' || options.signal?.aborted) return false;
    this.#interrupt();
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
    this.#interrupt();
    this.#expressions.overlay('idle', null);
    this.#expressions.overlay('cursor', null);
    this.#expressions.look(target, this.#movement.position());
    return true;
  }

  flyTo(target, options = {}) {
    if (!this.#connection || this.state === 'hidden') return Promise.resolve(false);
    if (!options.signal?.aborted) this.#interrupt();
    return this.#movement.fly(target, this.#settings, this.#still, options);
  }

  speak(text, options = {}) {
    if (typeof text !== 'string') throw new TypeError('Buzz speech must be a plain-text string');
    if (!this.#connection || !text.trim() || this.state === 'hidden' ||
        (this.state === 'quiet' && options.proactive) || options.signal?.aborted) return false;
    this.#interrupt('speaking');
    const { audioEnabled, audioAdapter } = this.#settings;
    const audio = audioEnabled && audioAdapter && this.state !== 'quiet' && !this.ownerDocument.hidden
      ? { adapter: audioAdapter, lang: this.closest('[lang]')?.lang || 'nl' } : null;
    const spoken = this.#speech.show(text, options, this.#still, audio);
    if (spoken && this.#speech.active && !this.#still) {
      void this.#animations.gesture('speak', this.#parts.action, false, { signal: options.signal });
    }
    return spoken;
  }

  dismissSpeech() { return this.#speech.dismiss(); }

  async playAnimation(name, options = {}) {
    if (!ANIMATIONS.includes(name)) throw new RangeError('Unknown Buzz animation: ' + name);
    if (!this.#connection || options.signal?.aborted) return false;
    this.#interrupt();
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
    this.#interrupt('interrupted');
    this.#visibilityVersion++;
    this.#animations.cancelAll();
  }

  reset() {
    this.#personality.reset();
    this.#paused = false;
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
      lid: this.#expressions.lid,
      blink,
    });
  }

  playScene(name, options = {}) { return this.#personality.play(name, options); }
  playRandomScene(options = {}) { return this.#personality.random(options); }
  interruptScene() { return this.#personality.cancel('interrupted'); }
  resetScenes() {
    this.#personality.reset();
    this.#syncActivity();
  }

  pauseAutonomy(paused = true) {
    this.#paused = Boolean(paused);
    this.#syncMotion();
  }
}

if (!customElements.get('buzz-assistant')) customElements.define('buzz-assistant', BuzzAssistant);
