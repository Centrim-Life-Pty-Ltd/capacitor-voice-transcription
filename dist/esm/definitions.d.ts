export type PermissionState = 'granted' | 'denied' | 'prompt';
export interface PermissionStatus {
    /** Microphone access. Android: RECORD_AUDIO. iOS: AVAudioSession record permission. */
    microphone: PermissionState;
    /** Speech recognition access. iOS: SFSpeechRecognizer authorization. Android: always 'granted'. */
    speechRecognition: PermissionState;
}
export interface StartOptions {
    /** BCP-47 locale, e.g. 'en-US'. Default: device locale. */
    language?: string;
    /** Emit 'partialResult' events while the user speaks. Default: true. */
    partialResults?: boolean;
    /**
     * Keep audio on the device. Rejects start() if the language has no on-device model.
     * Default: false, so the OS may send audio to Apple or Google servers.
     */
    onDevice?: boolean;
    /** Apply spoken-symbol and capitalization formatting. Default: true. */
    format?: boolean;
}
export interface SpeechResultEvent {
    /** Text after formatting (or raw text when format is false). */
    text: string;
    /** Engine output before formatting. Identical rules on both platforms. */
    raw: string;
}
export interface SpeechErrorEvent {
    message: string;
}
export interface SpeechEventMap {
    partialResult: SpeechResultEvent;
    finalResult: SpeechResultEvent;
    error: SpeechErrorEvent;
}
export interface SpeechPlusPlugin {
    available(): Promise<{
        available: boolean;
    }>;
    checkPermissions(): Promise<PermissionStatus>;
    requestPermissions(): Promise<PermissionStatus>;
    start(options?: StartOptions): Promise<void>;
    stop(): Promise<void>;
    addListener<K extends keyof SpeechEventMap>(event: K, callback: (event: SpeechEventMap[K]) => void): Promise<{
        remove: () => Promise<void>;
    }>;
    removeAllListeners(): Promise<void>;
}
