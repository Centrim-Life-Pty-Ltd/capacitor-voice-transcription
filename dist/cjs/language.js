"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidLanguage = isValidLanguage;
// BCP-47-ish tag: letters/digits in short subtags, e.g. en, en-US, zh-Hant-TW. Blocks junk reaching native intents.
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8}){0,3}$/;
function isValidLanguage(tag) {
    return typeof tag === 'string' && tag.length <= 35 && LANGUAGE_TAG.test(tag);
}
