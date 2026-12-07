const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSpeech } = require('../dist/cjs/format.js');

const cases = [
  ['what time is it question mark', 'What time is it?'],
  ['hello comma how are you question mark', 'Hello, how are you?'],
  ['send it to john at sign example', 'Send it to john@example'],
  ['first line full stop new line second line full stop', 'First line.\nSecond line.'],
  ['i think i am right', 'I think I am right'],
  ['open quote hello close quote', '“Hello”'],
  ['rock and slash or roll', 'Rock and/or roll'],
  ['it costs dollar sign 5 full stop', 'It costs $5.'],
  ['open parenthesis note close parenthesis', '(note)'],
  ['wow exclamation mark that works', 'Wow! That works'],
  ['already Capitalized. next sentence', 'Already Capitalized. Next sentence'],
  ['   spaced   out   ', 'Spaced out'],
  ['', ''],
];

for (const [input, expected] of cases) {
  test(`formats: ${JSON.stringify(input)}`, () => {
    assert.equal(formatSpeech(input), expected);
  });
}

test('formatting is idempotent', () => {
  for (const [input] of cases) {
    const once = formatSpeech(input);
    assert.equal(formatSpeech(once), once, `not idempotent for ${JSON.stringify(input)}`);
  }
});
