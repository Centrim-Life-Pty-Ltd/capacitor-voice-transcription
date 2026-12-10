"use strict";
// Shared formatter. Runs in JS on both platforms, so output rules are identical on iOS and Android.
// Words you speak are kept as the engine heard them. Only spoken symbol words ("at the rate", "dash", "comma"...) become symbols.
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
    // "at the rate (of)" is how many users say @. "at the rate of 5%" (a number follows) stays plain speech.
    [/\bat the rate(?! of\s*(?:\d|zero|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred))(?: of)?(?: sign| symbol)?\b/gi, '@'],
    [/\bat (?:sign|symbol)\b/gi, '@'],
    [/\bhash(?:tag)? sign\b/gi, '#'],
    [/\bdollar sign\b/gi, '$'],
    [/\bpercent sign\b/gi, '%'],
    [/\bampersand\b/gi, '&'],
    [/\bplus sign\b/gi, '+'],
    [/\bequals sign\b/gi, '='],
    [/\basterisk\b/gi, '*'],
    [/\bunderscore\b/gi, '_'],
    // \u0001 = hyphen, \u0002 = dot: joined tightly to their neighbours below (123-356, example.com).
    [/\b(?:dash|hy ?phen|hi ?phen|hi ?fen|high ?(?:phen|fen)|hyphon)\b(?! of\b)/gi, '\u0001'],
    [/\b(?:minus|negative) sign\b/gi, '\u0001'],
    [/\bdot\b/gi, '\u0002'],
    [/\bperiod\b/gi, '.'],
    // Engines mishear "backward" as backword/backwork/backwards; accept those so the result is \ and not word/.
    [/\b(?:back ?(?:ward|word|work)s?|backs?|black|reverse|bak ?ward) ?slash\b/gi, '\\'],
    [/\bforward slash\b/gi, '/'],
    [/\b(?:pipe|vertical bar)\b/gi, '|'],
    [/\btilde\b/gi, '~'],
    [/\bcaret\b/gi, '^'],
    [/\b(?:single quote|apostrophe)\b/gi, '\u0003'],
    [/\bslash\b/gi, '/'],
];
function formatSpeech(raw) {
    let s = raw.replace(/[ \t]+/g, ' '); // collapse first so multi-space input still matches the spoken words
    for (const [pattern, symbol] of SPOKEN) {
        s = s.replace(pattern, ` ${symbol} `);
    }
    return s
        // Engines emit many dash characters; use one plain hyphen so numbers and IDs stay searchable.
        .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-')
        .replace(/[ \t]+/g, ' ')
        .replace(/ ?\u0001 ?/g, '-')
        .replace(/ ?\u0002 ?/g, '.')
        .replace(/ ?\u0003 ?/g, "'")
        .replace(/(\w) ?- ?(?=\w)/g, '$1-') // engines often return a spoken hyphen as a lone "-": 123 - 356 -> 123-356
        .replace(/(\w) -(?=\s|$)/g, '$1-') // lone trailing hyphen: "123 -" -> "123-"
        .replace(/ ?\n ?/g, '\n')
        .replace(/ ?\/ ?/g, '/')
        .replace(/ ?\\ ?/g, '\\')
        .replace(/ ?@ ?/g, '@')
        .replace(/ ([.,?!:;%)\]”])/g, '$1')
        .replace(/([(\[{$#“]) /g, '$1')
        .trim();
}
