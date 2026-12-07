import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { SpeechEventMap, SpeechPlusPlugin, StartOptions } from './definitions';
import { formatSpeech } from './format';

// Native layer emits raw engine text. Formatting happens here, so both platforms share one code path.
interface NativeSpeechPlus {
  available(): Promise<{ available: boolean }>;
  checkPermissions(): Promise<unknown>;
  requestPermissions(): Promise<unknown>;
  start(options?: StartOptions): Promise<void>;
  stop(): Promise<void>;
  addListener(event: string, callback: (data: any) => void): Promise<PluginListenerHandle>;
  removeAllListeners(): Promise<void>;
}

const Native = registerPlugin<NativeSpeechPlus>('SpeechPlus');

let formatEnabled = true;

export const SpeechPlus: SpeechPlusPlugin = {
  available: () => Native.available(),
  checkPermissions: () => Native.checkPermissions() as ReturnType<SpeechPlusPlugin['checkPermissions']>,
  requestPermissions: () => Native.requestPermissions() as ReturnType<SpeechPlusPlugin['requestPermissions']>,

  async start(options?: StartOptions) {
    formatEnabled = options?.format ?? true;
    await Native.start(options);
  },

  stop: () => Native.stop(),

  addListener<K extends keyof SpeechEventMap>(event: K, callback: (e: SpeechEventMap[K]) => void) {
    return Native.addListener(event, (data: { text?: string; message?: string }) => {
      if (event === 'error') {
        callback(data as SpeechEventMap[K]);
        return;
      }
      const raw = data.text ?? '';
      callback({ text: formatEnabled ? formatSpeech(raw) : raw, raw } as SpeechEventMap[K]);
    });
  },

  removeAllListeners: () => Native.removeAllListeners(),
};
