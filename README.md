# capacitor-speech-plus

Speech-to-text for Capacitor (iOS + Android) with one shared formatter, so the output matches on both platforms.

- Live partial results while the user speaks.
- Spoken symbols: "question mark" → `?`, "comma" → `,`, "full stop" → `.`, "new line" → newline, "at sign" → `@`, and more.
- Your words are kept exactly as the engine heard them (no capitalization changes). Only spoken symbol words become symbols, the same way on both platforms: "shahid at the rate of gmail dot com" gives `shahid@gmail.com`.
- Bundled mic button (`<speech-plus-mic>`) that opens a recording sheet: animated, live transcript, timer, tap to stop. No extra CSS or assets needed.
- Capacitor 5 through 9.

## Install

```bash
npm install capacitor-speech-plus
npx cap sync
npx capacitor-speech-plus-setup            # iOS: adds the two usage strings to Info.plist (run once)
```

`npx capacitor-speech-plus-setup <path/to/Info.plist>` if your plist is not at `ios/App/App/Info.plist`.

Android permissions (`RECORD_AUDIO`, package-visibility query) merge into your app manifest automatically.

## Use

```ts
import { SpeechPlus } from 'capacitor-speech-plus';

const { microphone, speechRecognition } = await SpeechPlus.requestPermissions();
if (microphone !== 'granted' || speechRecognition !== 'granted') return;

const partial = await SpeechPlus.addListener('partialResult', (e) => console.log(e.text));
const final = await SpeechPlus.addListener('finalResult', (e) => console.log(e.text, e.raw));
const err = await SpeechPlus.addListener('error', (e) => console.warn(e.message));

await SpeechPlus.start({ language: 'en-US', partialResults: true, format: true });
// ...
await SpeechPlus.stop();
await partial.remove(); await final.remove(); await err.remove();
```

## Animated mic component

Register once at startup, then use the tag anywhere:

```ts
import { defineSpeechMic } from 'capacitor-speech-plus';
defineSpeechMic();
```

```html
<speech-plus-mic language="en-US" (transcript)="onText($event)" (speecherror)="onError($event)"></speech-plus-mic>
```

Angular: add `CUSTOM_ELEMENTS_SCHEMA` to the component's `schemas`. Other frameworks need no setup.

Behavior:
- Tap the mic: a recording sheet opens over the screen and listening starts.
- Tap **Stop recording** (or the mic) in the sheet: listening stops, the text is added and the sheet closes.
- Tap the **✕**: listening stops, the sheet closes and the text is discarded.
- The screen stays on while recording.
- Screen off, home button, or app closed: recording stops automatically and `speecherror` fires.
- `speechstart` fires before the engine starts. Snapshot the existing input there.
- `speechend` fires when the sheet is dismissed, with the full text. Append it to the snapshot. Do not write `transcript` live into the input, so earlier input is kept.

| Attribute | Default | Effect |
|---|---|---|
| `language` | device locale | BCP-47 locale, e.g. `en-US` |
| `format` | on | `format="false"` returns raw engine text |
| `show-text` | off | Show the live transcript text in the recording sheet. `show-text="false"` hides it |

| Event | `detail` | When |
|---|---|---|
| `transcript` | `{ text, raw, final }` | Each partial or final result |
| `speechstart` | — | Just before listening starts |
| `speechend` | `{ text, raw, final }` | Listening stopped by the user |
| `speecherror` | `{ message }` | Permission denied, unavailable, background stop, or engine error |

Styling: set CSS custom properties on the element, e.g. `speech-plus-mic { --speech-mic-color: #0f766e; --speech-mic-active: #0d9488; --speech-mic-size: 88px; }`. Respects `prefers-reduced-motion`.

### Live transcript text

The recording sheet does not show the spoken text unless you turn it on. The `transcript` and `speechend` events carry the text either way.

```ts
// app-wide, once at startup
defineSpeechMic({ showText: true });
```

```html
<!-- one mic only: overrides the app-wide setting -->
<speech-plus-mic show-text></speech-plus-mic>
<speech-plus-mic show-text="false"></speech-plus-mic>
```

In Angular, bind it as a property: `<speech-plus-mic [showText]="true">`. Resolution order: the element's `showText` property, then its `show-text` attribute, then the app-wide `showText`, then hidden. A change applies the next time the sheet opens.

### Colour theme

Set colours in one place for the whole app, or override them on a single page.

```ts
// app module / main.ts, once at startup: applies to every mic
import { defineSpeechMic } from 'capacitor-speech-plus';
defineSpeechMic({
  theme: {
    header: '#111c3a',
    mic: '#0f766e',
    micBg: '#ccfbf1',
    wave: '#0f766e',
    recordBg: '#f1f3f7',
    recordDot: '#e5484d',
  },
});
```

```ts
// one page only: this element overrides the app-wide keys it sets
const mic = document.querySelector('speech-plus-mic');
mic.theme = { mic: '#7c3aed', recordDot: '#f59e0b' };
```

In Angular, bind it as a property: `<speech-plus-mic [theme]="pageTheme">`.

| Key | Colours | Default |
|---|---|---|
| `header` | Sheet title, e.g. "Listening" | `#111c3a` |
| `mic` | Solid mic button, its rings, and the inline mic icon | `#0d6efd` (sheet), `#2563eb` (inline) |
| `micBg` | Soft halo behind the sheet's mic button | `rgb(13 110 253 / 0.12)` |
| `wave` | Deprecated: the sound-wave bars were removed; no effect | none |
| `recordBg` | Timer pill background | `#f1f3f7` |
| `recordDot` | Blinking recording dot | `#e5484d` |

Resolution order for each key: the element's `theme`, then the app-wide theme, then the default. Keys you leave out keep their default. To change the app-wide theme later, call `setSpeechMicTheme({ ... })`; mics already on the page update immediately.

Formatting alone, without the plugin:

```ts
import { formatSpeech } from 'capacitor-speech-plus';
formatSpeech('hello comma how are you question mark'); // "hello, how are you?"
```

## Spoken commands

| Say | Output |
|---|---|
| question mark | `?` |
| exclamation mark / point | `!` |
| full stop | `.` |
| comma / semicolon / colon | `,` `;` `:` |
| new line / new paragraph | line break / blank line |
| open quote / close quote | `“` / `”` |
| open parenthesis / close parenthesis | `(` / `)` |
| open bracket / close bracket | `[` / `]` |
| at sign / hash sign / dollar sign / percent sign | `@` `#` `$` `%` |
| ampersand / plus sign / equals sign / asterisk / underscore | `&` `+` `=` `*` `_` |
| dash / hyphen / slash | `-` / `-` / `/` |

## Privacy

By default the OS speech engine may send audio to Apple (iOS) or Google (Android) servers. Pass `onDevice: true` to keep audio on the device:

```ts
await SpeechPlus.start({ language: 'en-US', onDevice: true });
```

- iOS: `start()` rejects if the language has no on-device model.
- Android: sets `EXTRA_PREFER_OFFLINE`, which is a preference. If no offline model is installed, the engine may still use the network.
- The mic component is server-allowed unless you add the `on-device` attribute: `<speech-plus-mic on-device>`. Your app's privacy policy should say which you use.

Recording also stops on its own when the app goes to the background, or when a call or another app takes the microphone (iOS). An `error` event is emitted.

## Limits

- Android's recognizer does not add punctuation. Use spoken commands ("full stop") to end sentences there.
- iOS punctuation is off by default so both platforms get the same input. Formatting is done in JavaScript.
- Recognition accuracy still differs by engine and OS. Use a cloud speech service if you need identical recognition.
- Android's recognizer needs a system speech service on the device. Check `available()`.
- Permissions are requested with `requestPermissions()`. On the web, the plugin is not implemented.

## Development

```bash
npm install
npm test
npm pack
```
