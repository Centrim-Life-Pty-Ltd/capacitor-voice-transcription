import { registerPlugin } from '@capacitor/core';
import { formatSpeech } from './format';
import { isValidLanguage } from './language';
const Native = registerPlugin('capacitor-voice-transcription');
let formatEnabled = true;
export const SpeechPlus = {
    available: () => Native.available(),
    checkPermissions: () => Native.checkPermissions(),
    requestPermissions: () => Native.requestPermissions(),
    async start(options) {
        if (options?.language !== undefined && !isValidLanguage(options.language)) {
            throw new Error(`Invalid language tag: ${String(options.language).slice(0, 40)}`);
        }
        formatEnabled = options?.format ?? true;
        await Native.start(options);
    },
    stop: () => Native.stop(),
    addListener(event, callback) {
        return Native.addListener(event, (data) => {
            if (event === 'error') {
                callback({ message: String(data?.message ?? 'Unknown speech error') });
                return;
            }
            const raw = typeof data?.text === 'string' ? data.text : '';
            callback({ text: formatEnabled ? formatSpeech(raw) : raw, raw });
        });
    },
    removeAllListeners: () => Native.removeAllListeners(),
};
