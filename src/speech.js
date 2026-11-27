import { clamp, milliseconds } from './config.js';

const margin = 12;

function overlap(a, b) {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

export class Speech {
  #message = null;
  #expiry;
  #typingFrame;

  constructor(parts, onStart, onEnd) {
    this.parts = parts;
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.popover = typeof parts.bubble.showPopover === 'function';
    if (this.popover) parts.bubble.setAttribute('popover', 'manual');
  }

  get active() {
    return this.#message !== null;
  }

  show(text, { duration, typing, proactive, avoid, signal }, still) {
    if (signal?.aborted) return false;
    this.dismiss('replaced');
    const lifetime = milliseconds(duration, 7500);
    const abort = () => this.dismiss('cancelled');
    const avoidElements = [avoid].flat().filter(element => element?.nodeType === 1);
    this.#message = { text, proactive, avoidElements, signal, abort };
    const { bubble, message, announcement } = this.parts;
    signal?.addEventListener('abort', abort, { once: true });
    bubble.hidden = false;
    if (this.popover) bubble.showPopover();
    announcement.textContent = text;
    // Measure the final text before starting the visual reveal.
    message.textContent = text;
    message.style.minHeight = '';
    bubble.style.minWidth = '';
    if (typing && !still) {
      bubble.style.minWidth = bubble.getBoundingClientRect().width + 'px';
      message.style.minHeight = message.getBoundingClientRect().height + 'px';
      this.#type(text, lifetime);
    }
    this.place();
    if (lifetime) this.#expiry = setTimeout(() => this.dismiss('timeout'), lifetime);
    this.onStart({ proactive: Boolean(proactive) });
    return true;
  }

  #type(text, lifetime) {
    const segments = typeof Intl.Segmenter === 'function'
      ? [...new Intl.Segmenter().segment(text)].map(part => part.segment)
      : Array.from(text);
    const duration = Math.min(segments.length * 22, lifetime ? lifetime * .45 : 1600, 1600);
    const start = performance.now();
    this.parts.message.textContent = '';
    const show = now => {
      const length = Math.min(segments.length, Math.floor((now - start) / duration * segments.length));
      this.parts.message.textContent = segments.slice(0, length).join('');
      if (length < segments.length) this.#typingFrame = requestAnimationFrame(show);
    };
    this.#typingFrame = requestAnimationFrame(show);
  }

  finishTyping() {
    cancelAnimationFrame(this.#typingFrame);
    if (!this.active) return;
    this.parts.message.textContent = this.#message.text;
    this.parts.message.style.minHeight = '';
    this.parts.bubble.style.minWidth = '';
    this.place();
  }

  quiet() {
    if (this.#message?.proactive) this.dismiss('quiet');
    else this.finishTyping();
  }

  dismiss(reason = 'dismissed') {
    if (!this.active) return false;
    const { signal, abort } = this.#message;
    const { bubble, button, dismiss, message, announcement } = this.parts;
    const restoreFocus = reason === 'dismissed' && dismiss.matches(':focus');
    this.#message = null;
    clearTimeout(this.#expiry);
    cancelAnimationFrame(this.#typingFrame);
    signal?.removeEventListener('abort', abort);
    if (this.popover && bubble.matches(':popover-open')) bubble.hidePopover();
    bubble.hidden = true;
    announcement.textContent = message.textContent = '';
    if (restoreFocus) button.focus({ preventScroll: true });
    this.onEnd({ reason });
    return true;
  }

  place() {
    if (!this.active) return;
    const { bubble, svg } = this.parts;
    const viewport = bubble.ownerDocument.documentElement;
    const anchor = svg.querySelector('[data-part="tilt"]').getBoundingClientRect();
    const { width, height } = bubble.getBoundingClientRect();
    const x = (anchor.left + anchor.right - width) / 2;
    const y = (anchor.top + anchor.bottom - height) / 2;
    const controls = this.#message.avoidElements.filter(element => element.isConnected);
    const occupied = [anchor, ...controls.map(element => element.getBoundingClientRect())];
    const candidates = [
      [x, anchor.top - height - margin],
      [x, anchor.bottom + margin],
      [anchor.right + margin, y],
      [anchor.left - width - margin, y],
    ].map(([left, top]) => {
      const rect = {
        left: clamp(left, margin, Math.max(margin, viewport.clientWidth - width - margin)),
        top: clamp(top, margin, Math.max(margin, viewport.clientHeight - height - margin)),
      };
      rect.right = rect.left + width;
      rect.bottom = rect.top + height;
      const score = occupied.reduce((total, area) => total + overlap(rect, area), 0);
      return { ...rect, score };
    });
    const best = candidates.reduce((choice, candidate) => candidate.score < choice.score ? candidate : choice);
    bubble.style.left = best.left + 'px';
    bubble.style.top = best.top + 'px';
  }
}
