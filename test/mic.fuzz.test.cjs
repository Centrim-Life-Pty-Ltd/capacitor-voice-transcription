// Random start/stop/disconnect/native-event sequences: the element must never throw, leak listeners or hang in a bad state.
const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<body></body>', { pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'HTMLElement', 'CustomEvent', 'customElements', 'navigator', 'getComputedStyle', 'FocusEvent'])
  Object.defineProperty(global, k, { value: k === 'window' ? w : w[k], configurable: true, writable: true });

let handles = [];
let failNextStart = false;
const SP = {
  requestPermissions: async () => ({ microphone: 'granted', speechRecognition: 'granted' }),
  available: async () => ({ available: true }),
  addListener: async (n, cb) => { const h = { n, cb, removed: false, remove: async () => { h.removed = true; } }; handles.push(h); return h; },
  start: async () => { await new Promise((r) => setTimeout(r, Math.random() * 5)); if (failNextStart) { failNextStart = false; throw new Error('boom'); } },
  stop: async () => {},
};
const pluginPath = require.resolve('../dist/cjs/plugin.js');
require.cache[pluginPath] = { id: pluginPath, filename: pluginPath, loaded: true, exports: { SpeechPlus: SP } };
const { defineSpeechMic } = require('../dist/cjs/mic/speech-mic.js');
defineSpeechMic();

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const STATES = ['idle', 'starting', 'listening', 'stopping', 'error'];

test('mic element survives random event sequences', async () => {
  const errors = [];
  process.on('unhandledRejection', (e) => errors.push(e));
  for (let round = 0; round < 40; round++) {
    handles = [];
    const el = document.createElement('speech-plus-mic');
    document.body.appendChild(el);
    const pending = [];
    for (let step = 0; step < 25; step++) {
      const a = Math.floor(rnd() * 9);
      if (a === 0) pending.push(el.start());
      else if (a === 1) pending.push(el.stop());
      else if (a === 2) handles.filter((h) => !h.removed && h.n === 'partialResult').forEach((h) => h.cb({ text: 'x' + step }));
      else if (a === 3) handles.filter((h) => !h.removed && h.n === 'finalResult').forEach((h) => h.cb({ text: 'y' + step }));
      else if (a === 4) handles.filter((h) => !h.removed && h.n === 'error').forEach((h) => h.cb({ message: 'e' }));
      else if (a === 5) { failNextStart = true; }
      else if (a === 6) { el.remove(); document.body.appendChild(el); }
      else if (a === 7) { el.setAttribute('format', rnd() < 0.5 ? 'false' : 'true'); }
      await tick(rnd() * 4);
    }
    el.remove();
    await Promise.allSettled(pending);
    await tick(1100); // outlast the stop wait
    assert.ok(STATES.includes(el.getAttribute('state')), 'valid state');
    assert.notEqual(el.getAttribute('state'), 'listening', 'removed element must not keep listening');
    assert.ok(handles.every((h) => h.removed), `all native listeners removed (round ${round})`);
    for (const sheet of document.querySelectorAll('.speech-plus-sheet')) sheet.remove();
  }
  assert.deepEqual(errors, [], 'no unhandled rejections');
});
