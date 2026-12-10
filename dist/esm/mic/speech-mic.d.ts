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
declare const BaseElement: typeof HTMLElement;
/**
 * <speech-plus-mic> — tap the mic to open a recording sheet over the screen.
 * The sheet shows an animated recording state, timer and live transcript.
 * Tapping the mic stops the recording and closes the sheet. The close button does the same but discards the text.
 * The screen stays on while recording. Screen off, app in background, or app closed stops recording.
 *
 * Attributes: language (BCP-47, default device locale), on-device (keep audio on the device), format ("false" to disable formatting).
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
    constructor();
    disconnectedCallback(): void;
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
/** Registers <speech-plus-mic>. Call once at app startup. Safe to call more than once. */
export declare function defineSpeechMic(tagName?: string): void;
export {};
