# Security policy

## Reporting a vulnerability

Report privately through GitHub: Security tab → "Report a vulnerability" on
`Centrim-Life-Pty-Ltd/capacitor-voice-transcription`. Do not open a public issue.

## Data handling

- The plugin makes no network calls and has no `INTERNET` permission (Android).
- By default the OS speech engine may send audio to Apple or Google. Pass `onDevice: true` to keep audio on the device.
- Recognized text is only passed to your app's listeners and DOM events. The plugin stores and forwards nothing.
- Recording stops when the app goes to the background, is closed, or loses the microphone to a call.

## Supported versions

Security fixes are released for the latest published 0.2.x version only. Older versions are not patched.
