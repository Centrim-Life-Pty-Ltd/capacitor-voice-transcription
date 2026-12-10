#!/usr/bin/env node
// Adds speech permission strings to an iOS Info.plist. Idempotent: existing keys are left alone.
// Usage: npx capacitor-speech-plus-setup [path/to/Info.plist]
// Default path matches the standard Capacitor iOS template: ios/App/App/Info.plist

const fs = require('fs');
const path = require('path');

const target = process.argv[2] || path.join('ios', 'App', 'App', 'Info.plist');

const KEYS = {
  NSMicrophoneUsageDescription: 'This app uses the microphone to capture your voice for dictation.',
  NSSpeechRecognitionUsageDescription: 'This app converts your speech to text.',
};

function escapeXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

if (!fs.existsSync(target)) {
  fail(`Info.plist not found at ${target}. Pass the path: capacitor-speech-plus-setup <path>`);
}

if (!fs.statSync(target).isFile()) {
  fail(`${target} is not a regular file. Nothing changed.`);
}

let xml = fs.readFileSync(target, 'utf8');
if (!xml.includes('<plist')) {
  fail(`${target} does not look like a plist (no <plist> element). Nothing changed.`);
}

const missing = Object.keys(KEYS).filter((key) => !xml.includes(`<key>${key}</key>`));
if (missing.length === 0) {
  console.log('Info.plist already has the speech permission keys. Nothing changed.');
  process.exit(0);
}

// The last </dict> closes the root dictionary of the plist.
const close = xml.lastIndexOf('</dict>');
if (close < 0) {
  fail(`${target} has no root </dict>. Nothing changed.`);
}

const entries = missing
  .map((key) => `\t<key>${key}</key>\n\t<string>${escapeXml(KEYS[key])}</string>\n`)
  .join('');

xml = xml.slice(0, close) + entries + xml.slice(close);
// Write to a temp file, then rename, so a crash cannot leave a half-written Info.plist.
const real = fs.realpathSync(target);
const tmp = `${real}.tmp-${process.pid}`;
fs.writeFileSync(tmp, xml, { mode: fs.statSync(real).mode });
fs.renameSync(tmp, real);
console.log(`Added to ${target}: ${missing.join(', ')}`);
console.log('Edit the strings in Xcode if you want App Store wording.');
