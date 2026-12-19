import { formatSpeech } from '../format';
import { SpeechPlus } from '../plugin';
import { INLINE_CSS, SHEET_CSS } from './speech-mic.styles';

export type SpeechMicState = 'idle' | 'starting' | 'listening' | 'stopping' | 'error';

export interface SpeechTranscriptDetail {
  /** Accumulated text. Formatted unless the element has format="false". */
  text: string;
  /** Accumulated raw engine text. */
  raw: string;
  /** True when the latest engine segment is final. */
  final: boolean;
}

export interface SpeechErrorDetail {
  message: string;
}

/**
 * Colours for the mic and recording sheet. Every key is optional; unset keys use the built-in default.
 * Any CSS colour works (hex, rgb(), hsl(), named colours).
 */
export interface SpeechMicTheme {
  /** Title text in the sheet, e.g. "Listening". */
  header?: string;
  /** Solid mic button in the sheet, its rings, and the inline mic icon. */
  mic?: string;
  /** Soft halo behind the sheet's mic button. */
  micBg?: string;
  /** Sound-wave bars. Defaults to the `mic` colour when only `mic` is set. */
  wave?: string;
  /** Timer pill background. */
  recordBg?: string;
  /** Blinking red recording dot in the timer pill. */
  recordDot?: string;
}

export interface SpeechMicOptions {
  /** Custom element tag name. Default: 'speech-plus-mic'. */
  tagName?: string;
  /** Global theme for every <speech-plus-mic> in the app. */
  theme?: SpeechMicTheme;
  /**
   * Show the live transcript text in the recording sheet. Default: false (hidden).
   * Events still carry the text either way. An element's `showText` property or `show-text` attribute overrides this.
   */
  showText?: boolean;
}

interface ListenerHandle {
  remove: () => Promise<void>;
}

interface Sheet {
  host: HTMLDivElement;
  backdrop: HTMLDivElement;
  title: HTMLParagraphElement;
  rec: HTMLButtonElement;
  timer: HTMLSpanElement;
  /** Present only when the live text is shown (showText). */
  transcript?: HTMLParagraphElement;
  /** Ionic modal the sheet opened over; its focus trap is suspended while the sheet is open. */
  overlay?: HTMLElement;
  /** Keeps keyboard focus inside the modal sheet. */
  trapFocus: (e: FocusEvent) => void;
}

// Stroke-based mic: capsule, cradle arc, stem and base. Reads clearly at small button sizes.
const MIC_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<rect x="9" y="2.5" width="6" height="11.5" rx="3" fill="currentColor"/>' +
  '<path d="M5.5 11a6.5 6.5 0 0 0 13 0"/>' +
  '<path d="M12 17.5V21"/>' +
  '<path d="M8.5 21h7"/>' +
  '</svg>';

const TITLE: Record<'starting' | 'listening', string> = {
  starting: 'Starting…',
  listening: 'Listening',
};

// Theme key -> CSS custom property used by the styles.
const THEME_VARS: Record<keyof SpeechMicTheme, string> = {
  header: '--speech-mic-header',
  mic: '--speech-mic-button',
  micBg: '--speech-mic-halo',
  wave: '--speech-mic-wave',
  recordBg: '--speech-mic-record-bg',
  recordDot: '--speech-mic-record-dot',
};

const CSS_VARS = [
  '--speech-mic-active',
  '--speech-mic-button',
  '--speech-mic-color',
  '--speech-mic-header',
  '--speech-mic-halo',
  '--speech-mic-inline-size',
  '--speech-mic-muted',
  '--speech-mic-record-bg',
  '--speech-mic-record-dot',
  '--speech-mic-size',
  '--speech-mic-surface',
  '--speech-mic-text',
  '--speech-mic-wave',
];

// App-wide theme set by defineSpeechMic({ theme }) or setSpeechMicTheme(). Page-level themes override it per key.
let globalTheme: SpeechMicTheme = {};
// App-wide default for showing the live text, set by defineSpeechMic({ showText }).
let globalShowText = false;
const liveMics = new Set<SpeechMicElement>();

// Constructable stylesheets satisfy a strict CSP (no 'unsafe-inline' style-src); <style> is the fallback.
function applyCss(root: ShadowRoot, css: string): void {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];
  } catch {
    const el = document.createElement('style');
    el.textContent = css;
    root.prepend(el);
  }
}

// Caps one session's text so endless dictation cannot grow memory without bound.
const MAX_RAW_CHARS = 100_000;

const pad = (n: number) => String(n).padStart(2, '0');

// Lets the package root load in Node/SSR, where HTMLElement does not exist.
const BaseElement = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/**
 * <speech-plus-mic> — tap the mic to open a recording sheet over the screen.
 * The sheet shows an animated recording state, timer and live transcript.
 * Tapping the mic stops the recording and closes the sheet. The close button does the same but discards the text.
 * The screen stays on while recording. Screen off, app in background, or app closed stops recording.
 *
 * Attributes: language (BCP-47, default device locale), on-device (keep audio on the device), format ("false" to disable formatting),
 * show-text (show the live transcript in the sheet; "false" to hide). Hidden by default.
 * Events (bubbling, composed): transcript, speechstart, speechend, speecherror.
 */
export class SpeechMicElement extends BaseElement {
  private button!: HTMLButtonElement;

  private state: SpeechMicState = 'idle';
  private sheet?: Sheet;
  private finalSegments: string[] = [];
  private currentPartial = '';
  private handles: ListenerHandle[] = [];
  private listenersAttached?: Promise<void>;
  private listenerGen = 0;
  private awaitingFinal?: () => void;
  private tickId?: number;
  private startedAt = 0;

  private pageTheme: SpeechMicTheme = {};
  private pageShowText?: boolean;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <button type="button" class="open" part="button" aria-label="Start voice input">${MIC_ICON}</button>`;
    applyCss(root, INLINE_CSS);
    this.button = root.querySelector('.open') as HTMLButtonElement;
    this.button.addEventListener('click', () => {
      void this.start();
    });
    // A theme set before the element was upgraded sits on the instance and would hide the accessor; move it.
    if (Object.prototype.hasOwnProperty.call(this, 'theme')) {
      const early = (this as unknown as { theme?: SpeechMicTheme }).theme;
      delete (this as unknown as { theme?: SpeechMicTheme }).theme;
      this.pageTheme = early ?? {};
    }
    if (Object.prototype.hasOwnProperty.call(this, 'showText')) {
      const early = (this as unknown as { showText?: boolean }).showText;
      delete (this as unknown as { showText?: boolean }).showText;
      this.pageShowText = early;
    }
  }

  /**
   * Show the live transcript text in the recording sheet for this element. Overrides the `show-text`
   * attribute and the app-wide `showText`. Set undefined to fall back to them. Applies the next time the sheet opens.
   */
  get showText(): boolean {
    if (this.pageShowText !== undefined) return this.pageShowText;
    const attr = this.getAttribute('show-text');
    if (attr !== null) return attr !== 'false';
    return globalShowText;
  }

  set showText(value: boolean | undefined) {
    this.pageShowText = value === undefined || value === null ? undefined : Boolean(value);
  }

  /**
   * Page-level colours for this element only. Keys set here override the app-wide theme;
   * keys left out fall back to the app-wide theme, then to the built-in default.
   */
  get theme(): SpeechMicTheme {
    return this.pageTheme;
  }

  set theme(value: SpeechMicTheme | undefined) {
    this.pageTheme = { ...(value ?? {}) };
    this.applyTheme();
  }

  connectedCallback(): void {
    liveMics.add(this);
    this.applyTheme();
  }

  disconnectedCallback(): void {
    liveMics.delete(this);
    this.stopTimer();
    if (this.isActive()) void SpeechPlus.stop().catch(() => undefined);
    this.setState('idle');
    this.detachSheet(true);
    void this.removeHandles();
  }

  /** Writes the merged colours (page over app-wide over default) onto this element as custom properties. */
  applyTheme(): void {
    for (const key of Object.keys(THEME_VARS) as (keyof SpeechMicTheme)[]) {
      const value = this.pageTheme[key] ?? globalTheme[key];
      if (value) this.style.setProperty(THEME_VARS[key], value);
      else this.style.removeProperty(THEME_VARS[key]);
    }
  }

  /** Opens the recording sheet, requests permissions, then starts listening. */
  async start(): Promise<void> {
    if (this.isActive() || this.state === 'stopping') return;
    this.setState('starting');
    this.openSheet();
    try {
      const perm = await SpeechPlus.requestPermissions();
      if (this.state !== 'starting') return;
      if (perm.microphone !== 'granted' || perm.speechRecognition !== 'granted') {
        this.fail('Microphone or speech permission is off. Enable it in Settings.');
        return;
      }
      if (!(await SpeechPlus.available()).available) {
        this.fail('Speech recognition is not available on this device.');
        return;
      }
      await this.attachListeners();
      if (this.state !== 'starting') return;
      this.finalSegments = [];
      this.currentPartial = '';
      if (this.sheet?.transcript) this.sheet.transcript.textContent = '';
      // Fires before the engine starts, so hosts can snapshot their existing text before any result arrives.
      this.dispatchEvent(new CustomEvent('speechstart', { bubbles: true, composed: true }));
      await SpeechPlus.start({
        language: this.getAttribute('language') ?? navigator.language ?? 'en-US',
        partialResults: true,
        onDevice: this.hasAttribute('on-device'),
        format: false,
      });
      if (this.state !== 'starting') {
        // Cancelled while the native start was pending.
        void SpeechPlus.stop().catch(() => undefined);
        return;
      }
      this.setState('listening');
      this.startTimer();
    } catch (err) {
      this.fail(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Stops listening and closes the sheet. Dispatches speechend with the full text once the
   * engine's final result arrives (or after 1 s, using the partial text).
   */
  async stop(): Promise<void> {
    if (!this.isActive()) return;
    this.setState('stopping');
    this.stopTimer();
    this.detachSheet(false);
    const finalOrTimeout = new Promise<void>((resolve) => {
      this.awaitingFinal = resolve;
      window.setTimeout(resolve, 1000);
    });
    try {
      await SpeechPlus.stop();
    } catch {
      // Engine already stopped; the sheet is closed either way.
    }
    await finalOrTimeout;
    this.awaitingFinal = undefined;
    // Skip if the element was disconnected or restarted meanwhile.
    if (this.state === 'stopping') this.setState('idle');
    this.dispatchEvent(
      new CustomEvent<SpeechTranscriptDetail>('speechend', {
        detail: { ...this.current(), final: true },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Stops listening, closes the sheet and discards the transcript: hosts get an empty transcript and speechend. */
  async cancel(): Promise<void> {
    if (!this.isActive()) return;
    this.setState('stopping'); // late engine results are ignored from here on
    this.stopTimer();
    this.detachSheet(false);
    this.finalSegments = [];
    this.currentPartial = '';
    const detail = { text: '', raw: '', final: true };
    this.dispatchEvent(new CustomEvent<SpeechTranscriptDetail>('transcript', { detail, bubbles: true, composed: true }));
    try {
      await SpeechPlus.stop();
    } catch {
      // Engine already stopped.
    }
    if (this.state === 'stopping') this.setState('idle');
    this.dispatchEvent(new CustomEvent<SpeechTranscriptDetail>('speechend', { detail, bubbles: true, composed: true }));
  }

  private isActive(): boolean {
    return this.state === 'starting' || this.state === 'listening';
  }

  private shouldFormat(): boolean {
    return this.getAttribute('format') !== 'false';
  }

  private current(): { text: string; raw: string } {
    const raw = [...this.finalSegments, this.currentPartial].filter(Boolean).join(' ');
    return { text: this.shouldFormat() ? formatSpeech(raw) : raw, raw };
  }

  private attachListeners(): Promise<void> {
    const gen = this.listenerGen;
    this.listenersAttached ??= Promise.all([
      SpeechPlus.addListener('partialResult', (e) => this.onSegment(e.raw, false)),
      SpeechPlus.addListener('finalResult', (e) => this.onSegment(e.raw, true)),
      SpeechPlus.addListener('error', (e) => this.onNativeError(e.message)),
    ]).then(
      (handles) => {
        if (gen !== this.listenerGen) {
          // Element disconnected while registering; drop the late handles.
          void Promise.all(handles.map((h) => h.remove()));
          return;
        }
        this.handles = handles;
      },
      (err) => {
        this.listenersAttached = undefined;
        throw err;
      },
    );
    return this.listenersAttached;
  }

  private async removeHandles(): Promise<void> {
    const handles = this.handles;
    this.listenerGen++;
    this.handles = [];
    this.listenersAttached = undefined;
    await Promise.all(handles.map((h) => h.remove()));
  }

  private onSegment(raw: string, final: boolean): void {
    // Ignore results from other mics' sessions.
    if (!this.isActive() && !this.awaitingFinal) return;
    if (final) {
      if (raw) this.finalSegments.push(raw);
      this.currentPartial = '';
    } else {
      this.currentPartial = raw;
    }
    if (final) this.awaitingFinal?.();
    const { text, raw: accumulated } = this.current();
    if (accumulated.length > MAX_RAW_CHARS && this.isActive()) void this.stop();
    if (this.sheet?.transcript) {
      const t = this.sheet.transcript;
      t.textContent = text;
      t.scrollTop = t.scrollHeight; // keep the newest words in view
    }
    this.dispatchEvent(
      new CustomEvent<SpeechTranscriptDetail>('transcript', {
        detail: { text, raw: accumulated, final },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onNativeError(message: string): void {
    if (!this.isActive()) return;
    // Screen off, minimise or a call ends the session: hand over what was heard so far before the error.
    const { text, raw } = this.current();
    if (raw) {
      this.dispatchEvent(
        new CustomEvent<SpeechTranscriptDetail>('speechend', { detail: { text, raw, final: true }, bubbles: true, composed: true }),
      );
    }
    this.fail(message);
  }

  private fail(message: string): void {
    this.stopTimer();
    this.detachSheet(true);
    this.setState('error');
    this.dispatchEvent(
      new CustomEvent<SpeechErrorDetail>('speecherror', { detail: { message }, bubbles: true, composed: true }),
    );
  }

  private setState(state: SpeechMicState): void {
    this.state = state;
    this.setAttribute('state', state);
    if (this.sheet && (state === 'starting' || state === 'listening')) {
      this.sheet.backdrop.dataset.state = state;
      this.sheet.title.textContent = TITLE[state];
    }
    this.button.setAttribute('aria-pressed', String(this.isActive()));
  }

  private openSheet(): void {
    this.detachSheet(true);
    const host = document.createElement('div');
    host.className = 'speech-plus-sheet';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <div class="backdrop" data-state="starting">
        <div class="sheet" role="dialog" aria-modal="true" aria-label="Voice recording">
          <span class="grab" aria-hidden="true"></span>
          <button type="button" class="close" aria-label="Close and discard recording">&#x2715;</button>
          <p class="title" aria-live="polite">${TITLE.starting}</p>
          <div class="mic-wrap">
            <span class="ring"></span><span class="ring ring-2"></span>
            <button type="button" class="rec" aria-label="Stop recording">${MIC_ICON}</button>
          </div>
          <div class="wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <div class="meta"><span class="dot" aria-hidden="true"></span><span class="timer">00:00</span></div>
          ${this.showText ? '<p class="transcript" tabindex="0" aria-label="Transcript"></p>' : ''}
          <button type="button" class="stop"><span class="stop-icon" aria-hidden="true"></span>Stop recording</button>
          <p class="hint">Tap ✕ to cancel</p>
        </div>
      </div>`;
    applyCss(root, SHEET_CSS);
    const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
    const rec = q<HTMLButtonElement>('.rec');
    rec.addEventListener('click', () => {
      void this.stop();
    });
    q<HTMLButtonElement>('.stop').addEventListener('click', () => {
      void this.stop();
    });
    q<HTMLButtonElement>('.close').addEventListener('click', () => {
      void this.cancel();
    });
    // The sheet lives on <body>, so it does not inherit the element's custom properties; copy them over.
    const cs = getComputedStyle(this);
    for (const name of CSS_VARS) {
      const v = cs.getPropertyValue(name);
      if (v) host.style.setProperty(name, v);
    }
    document.body.appendChild(host);
    // Ionic modals move focus back into their own content when focus leaves them, which scrolls the page
    // to the top. Suspend that trap while the sheet is open; the sheet is outside the modal's DOM.
    const overlay = this.closest<HTMLElement>('ion-modal') ?? undefined;
    overlay?.classList.add('ion-disable-focus-trap');
    const trapFocus = (e: FocusEvent) => {
      if (e.target !== host) rec.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', trapFocus);
    this.sheet = {
      host,
      backdrop: q<HTMLDivElement>('.backdrop'),
      title: q<HTMLParagraphElement>('.title'),
      rec,
      timer: q<HTMLSpanElement>('.timer'),
      transcript: root.querySelector<HTMLParagraphElement>('.transcript') ?? undefined,
      overlay,
      trapFocus,
    };
    rec.focus({ preventScroll: true });
  }

  // Immediate removal for errors and disconnects; animated close for a user stop.
  private detachSheet(immediate: boolean): void {
    const sheet = this.sheet;
    if (!sheet) return;
    this.sheet = undefined;
    document.removeEventListener('focusin', sheet.trapFocus);
    const release = () => {
      sheet.overlay?.classList.remove('ion-disable-focus-trap');
      sheet.host.remove();
    };
    if (immediate) {
      release();
      return;
    }
    sheet.backdrop.dataset.state = 'closing';
    window.setTimeout(release, 260);
  }

  private startTimer(): void {
    this.startedAt = Date.now();
    if (this.sheet) this.sheet.timer.textContent = '00:00';
    this.tickId = window.setInterval(() => {
      const s = Math.floor((Date.now() - this.startedAt) / 1000);
      if (this.sheet) this.sheet.timer.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
    }, 500);
  }

  private stopTimer(): void {
    window.clearInterval(this.tickId);
    this.tickId = undefined;
  }
}

/**
 * Sets the app-wide mic theme. Applies immediately to every <speech-plus-mic> on the page.
 * Keys left out use the built-in default. Page-level `theme` on an element still wins for its own keys.
 */
export function setSpeechMicTheme(theme: SpeechMicTheme = {}): void {
  globalTheme = { ...theme };
  for (const mic of liveMics) mic.applyTheme();
}

/**
 * Registers <speech-plus-mic>. Call once at app startup (safe to call more than once).
 * Pass a string for a custom tag name, or an options object with an app-wide `theme`.
 *
 *   defineSpeechMic({ theme: { mic: '#0f766e', recordDot: '#f59e0b' }, showText: true });
 */
export function defineSpeechMic(options?: string | SpeechMicOptions): void {
  const opts: SpeechMicOptions = typeof options === 'string' ? { tagName: options } : options ?? {};
  if (opts.theme) setSpeechMicTheme(opts.theme);
  if (opts.showText !== undefined) globalShowText = Boolean(opts.showText);
  const tagName = opts.tagName ?? 'speech-plus-mic';
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, SpeechMicElement);
}
