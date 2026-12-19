"use strict";
// Styles live inside each shadow root, so host apps need no CSS.
// Override the custom properties on <speech-plus-mic>, e.g. --speech-mic-active: #0d9488.
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHEET_CSS = exports.INLINE_CSS = void 0;
// Inline button shown in the page.
exports.INLINE_CSS = `
:host {
  display: inline-flex;
  --speech-mic-color: #2563eb;
  --speech-mic-inline-size: 36px;
}
.open {
  width: var(--speech-mic-inline-size);
  height: var(--speech-mic-inline-size);
  border: 0;
  border-radius: 50%;
  padding: 0;
  display: grid;
  place-items: center;
  background: none;
  color: var(--speech-mic-button, var(--speech-mic-color));
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.open:active { filter: brightness(0.9); }
.open:focus, .open:focus-visible { outline: none; }
.open svg { width: 60%; height: 60%; }
`;
// Recording sheet that opens over the whole screen while dictating.
exports.SHEET_CSS = `
:host { all: initial; }
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgb(15 23 42 / 0.5);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  animation: speech-fade-in 0.2s ease-out both;
}
.backdrop[data-state="closing"] { animation: speech-fade-out 0.25s ease-in both; }
.sheet {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  max-width: 520px;
  max-height: 80vh;
  max-height: 80dvh;
  padding: 12px 24px calc(24px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  background: var(--speech-mic-surface, #ffffff);
  color: var(--speech-mic-text, #111c3a);
  border-radius: 28px 28px 0 0;
  animation: speech-slide-up 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.backdrop[data-state="closing"] .sheet { animation: speech-slide-down 0.25s ease-in both; }
.grab { flex: none; width: 40px; height: 4px; border-radius: 2px; background: #d1d5db; }
.title { flex: none; margin: 8px 0 0; font-size: 24px; font-weight: 700; color: var(--speech-mic-header, var(--speech-mic-text, #111c3a)); }

/* Blue mic button with a soft light-blue halo. */
.mic-wrap {
  flex: none;
  position: relative;
  width: var(--speech-mic-size, 104px);
  height: var(--speech-mic-size, 104px);
  /* The pulsing ring reaches ~0.5x the mic size past its edge; keep the wave and title clear of it. */
  margin: calc(var(--speech-mic-size, 104px) * 0.5) 0;
}
.mic-wrap::before {
  content: "";
  position: absolute;
  inset: -22%;
  border-radius: 50%;
  background: var(--speech-mic-halo, rgb(13 110 253 / 0.12));
}
.ring {
  position: absolute;
  inset: -22%;
  border-radius: 50%;
  border: 2px solid var(--speech-mic-button, var(--speech-mic-active, #0d6efd));
  opacity: 0;
  pointer-events: none;
}
.ring-2 { animation-delay: 0.8s !important; }
.rec {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 50%;
  padding: 0;
  display: grid;
  place-items: center;
  background: var(--speech-mic-button, var(--speech-mic-active, #0d6efd));
  color: #fff;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.rec:focus, .rec:focus-visible { outline: none; }
.rec svg { width: 44%; height: 44%; }

.backdrop[data-state="starting"] .rec { opacity: 0.6; animation: speech-breathe 0.9s ease-in-out infinite; }
.backdrop[data-state="listening"] .rec { animation: speech-pop 0.35s cubic-bezier(0.2, 0.8, 0.2, 1); }
.backdrop[data-state="listening"] .ring { animation: speech-ring 1.8s ease-out infinite; }
.backdrop[data-state="closing"] .rec { animation: speech-pop-out 0.25s ease-in forwards; }
.backdrop[data-state="closing"] .ring { display: none; } /* no ring border while the sheet closes */

/* Nine bars: short at the edges, tall in the middle (--h = rest height, --o = opacity). */
.wave { flex: none; display: flex; align-items: center; gap: 6px; height: 40px; }
.wave span {
  width: 5px;
  height: 100%;
  border-radius: 3px;
  background: var(--speech-mic-wave, var(--speech-mic-button, var(--speech-mic-active, #0d6efd)));
  transform: scaleY(var(--h));
  opacity: var(--o);
}
.wave span:nth-child(1), .wave span:nth-child(9) { --h: 0.2; --o: 0.35; }
.wave span:nth-child(2), .wave span:nth-child(8) { --h: 0.45; --o: 0.5; }
.wave span:nth-child(3), .wave span:nth-child(7) { --h: 0.3; --o: 0.8; }
.wave span:nth-child(4), .wave span:nth-child(6) { --h: 0.7; --o: 1; }
.wave span:nth-child(5) { --h: 1; --o: 1; }
.backdrop[data-state="listening"] .wave span { animation: speech-bar 1s ease-in-out infinite; }
.wave span:nth-child(2n) { animation-delay: 0.15s !important; }
.wave span:nth-child(3n) { animation-delay: 0.3s !important; }
.wave span:nth-child(5n) { animation-delay: 0.45s !important; }

/* Timer pill with a red recording dot. */
.meta {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  border-radius: 999px;
  background: var(--speech-mic-record-bg, #f1f3f7);
  font-size: 18px;
  color: var(--speech-mic-text, #111c3a);
  font-variant-numeric: tabular-nums;
}
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--speech-mic-record-dot, #e5484d); opacity: 0; }
.backdrop[data-state="listening"] .dot { opacity: 1; animation: speech-blink 1s steps(2, start) infinite; }

.transcript {
  margin: 0;
  width: 100%;
  min-height: 2.8em;
  flex: 1 1 auto; /* leftover height of the 80% sheet; scrolls inside it */
  overflow-y: auto;
  overscroll-behavior: contain;
  text-align: center;
  font-size: 20px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.transcript:empty::before { content: "Speak now"; color: var(--speech-mic-muted, #6b7280); }
/* Close (stop) button, top right of the sheet. */
.close {
  position: absolute;
  top: 12px;
  right: 16px;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: #f1f3f7;
  color: var(--speech-mic-text, #111c3a);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.stop {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 160px;
  justify-content: center;
  padding: 14px 32px;
  border: 0;
  border-radius: 999px;
  background: var(--speech-mic-active, #0d6efd);
  color: #fff;
  font: inherit;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.stop-icon { width: 14px; height: 14px; border-radius: 3px; background: #fff; }
.hint { flex: none; margin: 0; font-size: 15px; color: #9ca3af; }

@keyframes speech-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes speech-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes speech-slide-up { from { transform: translateY(100%); } to { transform: none; } }
@keyframes speech-slide-down { from { transform: none; } to { transform: translateY(100%); } }
@keyframes speech-ring {
  0% { transform: scale(1); opacity: 0.45; }
  100% { transform: scale(1.35); opacity: 0; }
}
@keyframes speech-ring-out {
  from { transform: scale(1.15); opacity: 0.3; }
  to { transform: scale(1.35); opacity: 0; }
}
@keyframes speech-pop { from { transform: scale(0.8); } to { transform: scale(1); } }
@keyframes speech-pop-out { from { transform: scale(1); } to { transform: scale(0.9); } }
@keyframes speech-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(0.93); } }
@keyframes speech-bar { 0%, 100% { transform: scaleY(var(--h)); } 50% { transform: scaleY(calc(var(--h) * 0.45 + 0.1)); } }
@keyframes speech-blink { to { opacity: 0.2; } }

@media (prefers-reduced-motion: reduce) {
  .backdrop, .backdrop * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
  .backdrop[data-state="listening"] .ring { display: none; }
}
`;
