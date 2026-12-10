const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSpeech } = require('../dist/cjs/format.js');

const cases = [
  ["path c backword slash temp", "path c\\temp"],
  ["path c backwork slash temp", "path c\\temp"],
  ["path c backwards slash temp", "path c\\temp"],
  ["abc hy phen def", "abc-def"],
  ["abc hi fen def", "abc-def"],
  ["123 -", "123-"],
  ["123 - abc", "123-abc"],
  ["at    sign  and   dash", "@and-"],
  ["what time is it question mark", "what time is it?"],
  ["hello comma how are you question mark", "hello, how are you?"],
  ["send it to john at sign example", "send it to john@example"],
  ["first line full stop new line second line full stop", "first line.\nsecond line."],
  ["send it to john at the rate example dot com", "send it to john@example.com"],
  ["mail me at the rate sign gmail", "mail me@gmail"],
  ["charged at the rate of five percent", "charged at the rate of five percent"],
  ["one two three dash three five six", "one two three-three five six"],
  ["call 123 dash 356 dash 789", "call 123-356-789"],
  ["123 - 356", "123-356"],
  ["abc hyphen def", "abc-def"],
  ["a dash of salt", "a dash of salt"],
  ["123 – 356", "123-356"],
  ["sku 12 — 34", "sku 12-34"],
  ["visit example dot com", "visit example.com"],
  ["that is all period", "that is all."],
  ["path c backslash temp", "path c\\temp"],
  ["a pipe b tilde c caret d", "a | b ~ c ^ d"],
  ["i apostrophe m here", "i'm here"],
  ["i think i am right", "i think i am right"],
  ["open quote hello close quote", "“hello”"],
  ["rock and slash or roll", "rock and/or roll"],
  ["it costs dollar sign 5 full stop", "it costs $5."],
  ["open parenthesis note close parenthesis", "(note)"],
  ["wow exclamation mark that works", "wow! that works"],
  ["already Capitalized. next sentence", "already Capitalized. next sentence"],
  ["   spaced   out   ", "spaced out"],
  ["", ""],
  ["shahid at the rate of gmail dot com", "shahid@gmail.com"],
  ["charged at the rate of 5 percent", "charged at the rate of 5 percent"],
  ["shahid at the rate of gmail", "shahid@gmail"],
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
