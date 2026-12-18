// showText option for <speech-plus-mic>: live transcript in the sheet is hidden unless turned on.
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<body></body>',{pretendToBeVisual:true});
const w=dom.window;
for(const k of ['window','document','HTMLElement','CustomEvent','customElements','navigator','getComputedStyle','FocusEvent'])Object.defineProperty(global,k,{value:k==='window'?w:w[k],configurable:true,writable:true});
const test=require('node:test');
const assert=require('node:assert/strict');
const pluginPath=require.resolve('../dist/cjs/plugin.js');
let emit={};
require.cache[pluginPath]={id:pluginPath,filename:pluginPath,loaded:true,exports:{SpeechPlus:{
 requestPermissions:async()=>({microphone:'granted',speechRecognition:'granted'}),
 available:async()=>({available:true}),
 addListener:async(name,fn)=>{emit[name]=fn;return {remove:async()=>{}}},
 start:async()=>{},
 stop:async()=>{},
}}};
const {defineSpeechMic}=require('../dist/cjs/mic/speech-mic.js');
const tick=(ms=10)=>new Promise(r=>setTimeout(r,ms));
const mk=(attrs={})=>{const e=document.createElement('speech-plus-mic');for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);document.body.appendChild(e);return e};
const sheetText=()=>{const host=[...document.querySelectorAll('.speech-plus-sheet')].pop();return host?.shadowRoot.querySelector('.transcript')};

// Opens the sheet, feeds one partial result, returns the sheet's transcript node and the event text.
async function run(el){
 let evText;
 el.addEventListener('transcript',e=>{evText=e.detail.text},{once:true});
 el.start();
 await tick(30);
 emit.partialResult({raw:'hello world'});
 const node=sheetText();
 const text=node?.textContent;
 await el.cancel();
 await tick(300);
 return {node,text,evText};
}

test('hidden by default; events still carry the text', async () => {
 defineSpeechMic();
 const r=await run(mk());
 assert.equal(r.node,null,'no transcript text in the sheet');
 assert.equal(r.evText,'hello world','transcript event still fires with the text');
});

test('per element: attribute and property', async () => {
 const a=await run(mk({'show-text':''}));
 assert.equal(a.text,'hello world','show-text attribute shows the text');
 const off=mk({'show-text':'false'});
 assert.equal((await run(off)).node,null,'show-text="false" hides it');
 const p=mk();
 p.showText=true;
 assert.equal((await run(p)).text,'hello world','showText property shows the text');
});

test('app-wide showText, element override, early property', async () => {
 defineSpeechMic({showText:true});
 assert.equal((await run(mk())).text,'hello world','app-wide on');
 const off=mk();
 off.showText=false;
 assert.equal((await run(off)).node,null,'element property overrides app-wide');
 const early=document.createElement('speech-plus-mic');
 early.showText=false;
 document.body.appendChild(early);
 assert.equal(early.showText,false,'value set before upgrade is kept');
 assert.equal((await run(early)).node,null);
 defineSpeechMic({showText:false});
 assert.equal((await run(mk())).node,null,'app-wide off again');
});
