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

interface ListenerHandle {
  remove: () => Promise<void>;
}

interface Sheet {
  host: HTMLDivElement;
  backdrop: HTMLDivElement;
  title: HTMLParagraphElement;
  rec: HTMLButtonElement;
  timer: HTMLSpanElement;
  transcript: HTMLParagraphElement;
  /** Ionic modal the sheet opened over; its focus trap is suspended while the sheet is open. */
  overlay?: HTMLElement;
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

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * <speech-plus-mic> — tap the mic to open a recording sheet over the screen.
 * The sheet shows an animated recording state, timer and live transcript.
 * Tapping the recording stops it and closes the sheet.
 * The screen stays on while recording. Screen off, app in background, or app closed stops recording.
 *
 * Attributes: language (BCP-47, default device locale), format ("false" to disable formatting).
 * Events (bubbling, composed): transcript, speechstart, speechend, speecherror.
 */
export class SpeechMicElement extends HTMLElement {
  private button!: HTMLButtonElement;

  private state: SpeechMicState = 'idle';
  private sheet?: Sheet;
  private finalSegments: string[] = [];
  private currentPartial = '';
  private handles: ListenerHandle[] = [];
  private listenersAttached?: Promise<void>;
  private awaitingFinal?: () => void;
  private tickId?: number;
  private startedAt = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${INLINE_CSS}</style>
      <button type="button" class="open" part="button" aria-label="Start voice input">${MIC_ICON}</button>`;
    this.button = root.querySelector('.open') as HTMLButtonElement;
    this.button.addEventListener('click', () => {
      void this.start();
    });
  }

  disconnectedCallback(): void {
    this.stopTimer();
    if (this.isActive()) void SpeechPlus.stop().catch(() => undefined);
    this.setState('idle');
    this.detachSheet(true);
    void this.removeHandles();
  }

  /** Opens the recording sheet, requests permissions, then starts listening. */
  async start(): Promise<void> {
    if (this.isActive()) return;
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
      if (this.sheet) this.sheet.transcript.textContent = '';
      // Fires before the engine starts, so hosts can snapshot their existing text before any result arrives.
      this.dispatchEvent(new CustomEvent('speechstart', { bubbles: true, composed: true }));
      await SpeechPlus.start({
        language: this.getAttribute('language') ?? navigator.language ?? 'en-US',
        partialResults: true,
        format: false,
      });
      this.setState('listening');
      this.startTimer();
    } catch (err) {
      this.fail(err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Stops listening and closes the sheet. Dispatches speechend with the full text once the
   * engine's final result arrives (or after 1.5 s, using the partial text).
   */
  async stop(): Promise<void> {
    if (!this.isActive()) return;
    this.setState('idle');
    this.stopTimer();
    this.detachSheet(false);
    const finalOrTimeout = new Promise<void>((resolve) => {
      this.awaitingFinal = resolve;
      window.setTimeout(resolve, 1500);
    });
    try {
      await SpeechPlus.stop();
    } catch {
      // Engine already stopped; the sheet is closed either way.
    }
    await finalOrTimeout;
    this.awaitingFinal = undefined;
    this.dispatchEvent(
      new CustomEvent<SpeechTranscriptDetail>('speechend', {
        detail: { ...this.current(), final: true },
        bubbles: true,
        composed: true,
      }),
    );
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
    this.listenersAttached ??= Promise.all([
      SpeechPlus.addListener('partialResult', (e) => this.onSegment(e.raw, false)),
      SpeechPlus.addListener('finalResult', (e) => this.onSegment(e.raw, true)),
      SpeechPlus.addListener('error', (e) => this.onNativeError(e.message)),
    ]).then(
      (handles) => {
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
    this.handles = [];
    this.listenersAttached = undefined;
    await Promise.all(handles.map((h) => h.remove()));
  }

  private onSegment(raw: string, final: boolean): void {
    if (final) {
      if (raw) this.finalSegments.push(raw);
      this.currentPartial = '';
    } else {
      this.currentPartial = raw;
    }
    if (final) this.awaitingFinal?.();
    const { text, raw: accumulated } = this.current();
    if (this.sheet) this.sheet.transcript.textContent = text;
    this.dispatchEvent(
      new CustomEvent<SpeechTranscriptDetail>('transcript', {
        detail: { text, raw: accumulated, final },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onNativeError(message: string): void {
    if (this.isActive()) this.fail(message);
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
      <style>${SHEET_CSS}</style>
      <div class="backdrop" data-state="starting">
        <div class="sheet" role="dialog" aria-modal="true" aria-label="Voice recording">
          <span class="grab" aria-hidden="true"></span>
          <p class="title" aria-live="polite">${TITLE.starting}</p>
          <div class="mic-wrap">
            <span class="ring"></span><span class="ring ring-2"></span>
            <button type="button" class="rec" aria-label="Stop recording">${MIC_ICON}</button>
          </div>
          <div class="wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
          <div class="meta"><span class="dot" aria-hidden="true"></span><span class="timer">00:00</span></div>
          <p class="transcript"></p>
          <p class="hint">Tap the recording to stop</p>
        </div>
      </div>`;
    const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
    const rec = q<HTMLButtonElement>('.rec');
    rec.addEventListener('click', () => {
      void this.stop();
    });
    document.body.appendChild(host);
    // Ionic modals move focus back into their own content when focus leaves them, which scrolls the page
    // to the top. Suspend that trap while the sheet is open; the sheet is outside the modal's DOM.
    const overlay = this.closest<HTMLElement>('ion-modal') ?? undefined;
    overlay?.classList.add('ion-disable-focus-trap');
    this.sheet = {
      host,
      backdrop: q<HTMLDivElement>('.backdrop'),
      title: q<HTMLParagraphElement>('.title'),
      rec,
      timer: q<HTMLSpanElement>('.timer'),
      transcript: q<HTMLParagraphElement>('.transcript'),
      overlay,
    };
    rec.focus({ preventScroll: true });
  }

  // Immediate removal for errors and disconnects; animated close for a user stop.
  private detachSheet(immediate: boolean): void {
    const sheet = this.sheet;
    if (!sheet) return;
    this.sheet = undefined;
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

/** Registers <speech-plus-mic>. Call once at app startup. Safe to call more than once. */
export function defineSpeechMic(tagName = 'speech-plus-mic'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, SpeechMicElement);
}
