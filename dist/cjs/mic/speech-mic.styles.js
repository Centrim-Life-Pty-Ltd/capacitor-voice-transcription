"use strict";
// Styles live inside each shadow root, so host apps need no CSS.
// Override the custom properties on <speech-plus-mic>, e.g. --speech-mic-active: #ea580c.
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
  color: var(--speech-mic-color);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.open:active { filter: brightness(0.9); }
.open:focus-visible { outline: 3px solid var(--speech-mic-color); outline-offset: 3px; }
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
  background: rgb(15 23 42 / 0.55);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  animation: speech-fade-in 0.2s ease-out both;
}
.backdrop[data-state="closing"] {
  animation: speech-fade-out 0.25s ease-in both;
}
.sheet {
  box-sizing: border-box;
  width: 100%;
  max-width: 520px;
  padding: 12px 20px calc(24px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  background: var(--speech-mic-surface, #ffffff);
  color: var(--speech-mic-text, #1f2937);
  border-radius: 24px 24px 0 0;
  animation: speech-slide-up 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.backdrop[data-state="closing"] .sheet {
  animation: speech-slide-down 0.25s ease-in both;
}
.grab {
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: #d1d5db;
}
.title {
  margin: 12px 0 0;
  font-size: 16px;
  font-weight: 600;
}
.mic-wrap {
  position: relative;
  width: var(--speech-mic-size, 96px);
  height: var(--speech-mic-size, 96px);
  margin: 28px 0 24px;
}
.ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid var(--speech-mic-active, #dc2626);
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
  background: var(--speech-mic-active, #dc2626);
  color: #fff;
  cursor: pointer;
  box-shadow: 0 8px 24px rgb(220 38 38 / 0.35);
  -webkit-tap-highlight-color: transparent;
}
.rec:focus-visible { outline: 3px solid var(--speech-mic-active, #dc2626); outline-offset: 4px; }
.rec svg { width: 44%; height: 44%; }

.backdrop[data-state="starting"] .rec {
  opacity: 0.6;
  animation: speech-breathe 0.9s ease-in-out infinite;
}
.backdrop[data-state="listening"] .rec {
  animation: speech-pop 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.backdrop[data-state="listening"] .ring {
  animation: speech-ring 1.6s ease-out infinite;
}
.backdrop[data-state="closing"] .rec {
  animation: speech-pop-out 0.25s ease-in forwards;
}
.backdrop[data-state="closing"] .ring {
  animation: speech-ring-out 0.25s ease-out forwards;
}

.wave {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 28px;
}
.wave span {
  width: 5px;
  height: 100%;
  border-radius: 3px;
  background: var(--speech-mic-active, #dc2626);
  transform: scaleY(0.3);
}
.backdrop[data-state="listening"] .wave span {
  animation: speech-bar 1s ease-in-out infinite;
}
.wave span:nth-child(2) { animation-delay: 0.15s !important; }
.wave span:nth-child(3) { animation-delay: 0.3s !important; }
.wave span:nth-child(4) { animation-delay: 0.45s !important; }
.wave span:nth-child(5) { animation-delay: 0.6s !important; }

.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--speech-mic-muted, #6b7280);
  font-variant-numeric: tabular-nums;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--speech-mic-active, #dc2626);
  opacity: 0;
}
.backdrop[data-state="listening"] .dot {
  opacity: 1;
  animation: speech-blink 1s steps(2, start) infinite;
}
.transcript {
  margin: 0;
  width: 100%;
  min-height: 3.2em;
  text-align: center;
  font-size: 18px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.transcript:empty::before {
  content: "Speak now";
  color: #9ca3af;
}
.hint {
  margin: 0;
  font-size: 13px;
  color: #9ca3af;
}

@keyframes speech-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes speech-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes speech-slide-up { from { transform: translateY(100%); } to { transform: none; } }
@keyframes speech-slide-down { from { transform: none; } to { transform: translateY(100%); } }
@keyframes speech-ring {
  0% { transform: scale(1); opacity: 0.6; }
  100% { transform: scale(1.45); opacity: 0; }
}
@keyframes speech-ring-out {
  from { transform: scale(1.2); opacity: 0.4; }
  to { transform: scale(1.5); opacity: 0; }
}
@keyframes speech-pop { from { transform: scale(0.8); } to { transform: scale(1); } }
@keyframes speech-pop-out { from { transform: scale(1); } to { transform: scale(0.9); } }
@keyframes speech-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(0.93); } }
@keyframes speech-bar { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
@keyframes speech-blink { to { opacity: 0.2; } }

@media (prefers-reduced-motion: reduce) {
  .backdrop, .backdrop * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
  .backdrop[data-state="listening"] .ring { display: none; }
}
`;
