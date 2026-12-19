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
    /** @deprecated The sound-wave bars were removed; this key no longer has any effect. */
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
declare const BaseElement: typeof HTMLElement;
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
export declare class SpeechMicElement extends BaseElement {
    private button;
    private state;
    private sheet?;
    private finalSegments;
    private currentPartial;
    private handles;
    private listenersAttached?;
    private listenerGen;
    private awaitingFinal?;
    private tickId?;
    private startedAt;
    private pageTheme;
    private pageShowText?;
    constructor();
    /**
     * Show the live transcript text in the recording sheet for this element. Overrides the `show-text`
     * attribute and the app-wide `showText`. Set undefined to fall back to them. Applies the next time the sheet opens.
     */
    get showText(): boolean;
    set showText(value: boolean | undefined);
    /**
     * Page-level colours for this element only. Keys set here override the app-wide theme;
     * keys left out fall back to the app-wide theme, then to the built-in default.
     */
    get theme(): SpeechMicTheme;
    set theme(value: SpeechMicTheme | undefined);
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** Writes the merged colours (page over app-wide over default) onto this element as custom properties. */
    applyTheme(): void;
    /** Opens the recording sheet, requests permissions, then starts listening. */
    start(): Promise<void>;
    /**
     * Stops listening and closes the sheet. Dispatches speechend with the full text once the
     * engine's final result arrives (or after 1 s, using the partial text).
     */
    stop(): Promise<void>;
    /** Stops listening, closes the sheet and discards the transcript: hosts get an empty transcript and speechend. */
    cancel(): Promise<void>;
    private isActive;
    private shouldFormat;
    private current;
    private attachListeners;
    private removeHandles;
    private onSegment;
    private onNativeError;
    private fail;
    private setState;
    private openSheet;
    private detachSheet;
    private startTimer;
    private stopTimer;
}
/**
 * Sets the app-wide mic theme. Applies immediately to every <speech-plus-mic> on the page.
 * Keys left out use the built-in default. Page-level `theme` on an element still wins for its own keys.
 */
export declare function setSpeechMicTheme(theme?: SpeechMicTheme): void;
/**
 * Registers <speech-plus-mic>. Call once at app startup (safe to call more than once).
 * Pass a string for a custom tag name, or an options object with an app-wide `theme`.
 *
 *   defineSpeechMic({ theme: { mic: '#0f766e', recordDot: '#f59e0b' }, showText: true });
 */
export declare function defineSpeechMic(options?: string | SpeechMicOptions): void;
export {};
