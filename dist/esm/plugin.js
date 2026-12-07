import { registerPlugin } from '@capacitor/core';
import { formatSpeech } from './format';
const Native = registerPlugin('SpeechPlus');
let formatEnabled = true;
export const SpeechPlus = {
    available: () => Native.available(),
    checkPermissions: () => Native.checkPermissions(),
    requestPermissions: () => Native.requestPermissions(),
    async start(options) {
        formatEnabled = options?.format ?? true;
        await Native.start(options);
    },
    stop: () => Native.stop(),
    addListener(event, callback) {
        return Native.addListener(event, (data) => {
            if (event === 'error') {
                callback(data);
                return;
            }
            const raw = data.text ?? '';
            callback({ text: formatEnabled ? formatSpeech(raw) : raw, raw });
        });
    },
    removeAllListeners: () => Native.removeAllListeners(),
};
