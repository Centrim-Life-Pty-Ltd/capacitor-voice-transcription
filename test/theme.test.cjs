// Theme API for <speech-plus-mic>: app-wide defaults, page-level overrides, built-in fallback.
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<body></body>',{pretendToBeVisual:true});
const w=dom.window;
for(const k of ['window','document','HTMLElement','CustomEvent','customElements','navigator','getComputedStyle','FocusEvent'])Object.defineProperty(global,k,{value:k==='window'?w:w[k],configurable:true,writable:true});
const test=require('node:test');
const assert=require('node:assert/strict');
const pluginPath=require.resolve('../dist/cjs/plugin.js');
require.cache[pluginPath]={id:pluginPath,filename:pluginPath,loaded:true,exports:{SpeechPlus:{}}};
const {defineSpeechMic,setSpeechMicTheme}=require('../dist/cjs/mic/speech-mic.js');
const tick=(ms=10)=>new Promise(r=>setTimeout(r,ms));
const mk=()=>{const e=document.createElement('speech-plus-mic');document.body.appendChild(e);return e};
const v=(el,name)=>el.style.getPropertyValue(name).trim();

test('app-wide theme from defineSpeechMic, page override, default fallback', async () => {
 defineSpeechMic({theme:{mic:'#0f766e',recordDot:'#f59e0b'}});
 const a=mk();
 assert.equal(v(a,'--speech-mic-button'),'#0f766e','mic maps to button colour');
 assert.equal(v(a,'--speech-mic-record-dot'),'#f59e0b','recordDot maps to dot colour');
 assert.equal(v(a,'--speech-mic-wave'),'','unset key is not written, so CSS default applies');
 console.log('ok app-wide');

 // A page-level theme overrides only the keys it sets.
 const b=mk();
 b.theme={mic:'#7c3aed',header:'#111111'};
 assert.equal(v(b,'--speech-mic-button'),'#7c3aed','page override wins');
 assert.equal(v(b,'--speech-mic-header'),'#111111');
 assert.equal(v(b,'--speech-mic-record-dot'),'#f59e0b','keys not set on the page fall back to the app-wide theme');
 assert.equal(v(a,'--speech-mic-button'),'#0f766e','other pages keep the app-wide colour');
 console.log('ok page override');

 // Clearing the page theme restores the app-wide colour.
 b.theme=undefined;
 assert.equal(v(b,'--speech-mic-button'),'#0f766e');
 console.log('ok clear page theme');

 // Changing the app-wide theme later reaches mics already on the page.
 setSpeechMicTheme({mic:'#dc2626'});
 assert.equal(v(a,'--speech-mic-button'),'#dc2626');
 assert.equal(v(a,'--speech-mic-record-dot'),'', 'a key removed from the app theme clears on the page');
 assert.equal(v(b,'--speech-mic-button'),'#dc2626','b has no page theme, so it follows the new app-wide colour');
 console.log('ok live update');
});

test('theme set before the element is upgraded is kept', async () => {
 const early=document.createElement('speech-plus-mic');
 early.theme={mic:'#123456'};
 document.body.appendChild(early);
 assert.equal(v(early,'--speech-mic-button'),'#123456');
 assert.equal(early.theme.mic,'#123456');
 console.log('ok early theme');
});

test('sheet copies the themed colours onto the body-level sheet', async () => {
 const e=mk();
 e.theme={mic:'#abcdef',wave:'#00ff00',micBg:'#eeeeee',recordBg:'#101010'};
 global.getComputedStyle=(el)=>({getPropertyValue:n=>el.style.getPropertyValue(n)});
 const SP=require(pluginPath).SpeechPlus;
 SP.requestPermissions=async()=>({microphone:'granted',speechRecognition:'granted'});
 SP.available=async()=>({available:true});
 SP.addListener=async()=>({remove:async()=>{}});
 SP.start=async()=>{};
 SP.stop=async()=>{};
 e.start();
 await tick(30);
 const host=[...document.querySelectorAll('.speech-plus-sheet')].pop();
 assert.equal(v(host,'--speech-mic-button'),'#abcdef');
 assert.equal(v(host,'--speech-mic-wave'),'#00ff00');
 assert.equal(v(host,'--speech-mic-halo'),'#eeeeee');
 assert.equal(v(host,'--speech-mic-record-bg'),'#101010');
 console.log('ok sheet colours');
 await e.cancel();
});
