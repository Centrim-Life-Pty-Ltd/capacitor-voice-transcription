"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpeechPlus = void 0;
const core_1 = require("@capacitor/core");
const format_1 = require("./format");
const language_1 = require("./language");
const Native = (0, core_1.registerPlugin)('capacitor-voice-transcription');
let formatEnabled = true;
exports.SpeechPlus = {
    available: () => Native.available(),
    checkPermissions: () => Native.checkPermissions(),
    requestPermissions: () => Native.requestPermissions(),
    async start(options) {
        if (options?.language !== undefined && !(0, language_1.isValidLanguage)(options.language)) {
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
            callback({ text: formatEnabled ? (0, format_1.formatSpeech)(raw) : raw, raw });
        });
    },
    removeAllListeners: () => Native.removeAllListeners(),
};
