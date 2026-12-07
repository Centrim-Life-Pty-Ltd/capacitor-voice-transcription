"use strict";
// Shared formatter. Runs in JS on both platforms, so output rules are identical on iOS and Android.
// Engine punctuation/capitalization differs by OS; this pass normalizes both.
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatSpeech = formatSpeech;
const SPOKEN = [
    [/\bnew paragraph\b/gi, '\n\n'],
    [/\bnew line\b/gi, '\n'],
    [/\bquestion mark\b/gi, '?'],
    [/\bexclamation (?:mark|point)\b/gi, '!'],
    [/\bfull stop\b/gi, '.'],
    [/\bcomma\b/gi, ','],
    [/\bsemicolon\b/gi, ';'],
    [/\bcolon\b/gi, ':'],
    [/\bopen quote\b/gi, '“'],
    [/\bclose quote\b/gi, '”'],
    [/\bopen (?:parenthesis|paren)\b/gi, '('],
    [/\bclose (?:parenthesis|paren)\b/gi, ')'],
    [/\bopen bracket\b/gi, '['],
    [/\bclose bracket\b/gi, ']'],
    [/\bat sign\b/gi, '@'],
    [/\bhash(?:tag)? sign\b/gi, '#'],
    [/\bdollar sign\b/gi, '$'],
    [/\bpercent sign\b/gi, '%'],
    [/\bampersand\b/gi, '&'],
    [/\bplus sign\b/gi, '+'],
    [/\bequals sign\b/gi, '='],
    [/\basterisk\b/gi, '*'],
    [/\bunderscore\b/gi, '_'],
    [/\b(?:dash|hyphen)\b/gi, '-'],
    [/\bslash\b/gi, '/'],
];
function formatSpeech(raw) {
    let s = raw;
    for (const [pattern, symbol] of SPOKEN) {
        s = s.replace(pattern, ` ${symbol} `);
    }
    return s
        .replace(/[ \t]+/g, ' ')
        .replace(/ ?\n ?/g, '\n')
        .replace(/ ?\/ ?/g, '/')
        .replace(/ ?@ ?/g, '@')
        .replace(/ ([.,?!:;%)\]”])/g, '$1')
        .replace(/([(\[{$#“]) /g, '$1')
        .trim() // before capitalization, so ^ matches the real first character
        .replace(/\bi\b/g, 'I')
        .replace(/(^“?|[.?!]\s+“?|\n“?)(\p{Ll})/gu, (_m, prefix, ch) => prefix + ch.toUpperCase());
}
