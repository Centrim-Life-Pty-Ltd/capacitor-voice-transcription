"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpeechPlus = void 0;
const core_1 = require("@capacitor/core");
const format_1 = require("./format");
const Native = (0, core_1.registerPlugin)('SpeechPlus');
let formatEnabled = true;
exports.SpeechPlus = {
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
            callback({ text: formatEnabled ? (0, format_1.formatSpeech)(raw) : raw, raw });
        });
    },
    removeAllListeners: () => Native.removeAllListeners(),
};
