const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidLanguage } = require('../dist/cjs/language.js');
const { formatSpeech } = require('../dist/cjs/format.js');

test('language: accepts plain BCP-47 tags', () => {
  for (const t of ['en', 'en-US', 'en_US', 'zh-Hant-TW', 'fil-PH']) assert.equal(isValidLanguage(t), true, t);
});

test('language: rejects junk and injection', () => {
  const bad = ['', 'e', 'en-', 'en US', 'en;rm -rf', '../x', 'en-US\n', '<script>', 'a'.repeat(36), 'english-united-states-x-y', null, undefined, 5, {}];
  for (const t of bad) assert.equal(isValidLanguage(t), false, String(t));
});

test('format: no ReDoS on large adversarial input', () => {
  const inputs = [
    'a '.repeat(200000),
    ' '.repeat(500000) + 'x',
    'new line '.repeat(50000),
    '. '.repeat(200000) + '“'.repeat(1000),
    '\n'.repeat(300000),
  ];
  for (const s of inputs) {
    const t = Date.now();
    formatSpeech(s);
    assert.ok(Date.now() - t < 2000, `slow: ${Date.now() - t}ms`);
  }
});

test('format: never emits markup from spoken words, output is plain text', () => {
  assert.equal(formatSpeech('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>');
});
