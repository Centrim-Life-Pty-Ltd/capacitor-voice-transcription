// Behavior tests for <speech-plus-mic> in jsdom with a mocked native plugin.
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<body></body>',{pretendToBeVisual:true});
const w=dom.window;
for(const k of ['window','document','HTMLElement','CustomEvent','customElements','navigator','getComputedStyle','FocusEvent'])Object.defineProperty(global,k,{value:k==='window'?w:w[k],configurable:true,writable:true});
const test=require('node:test');
const assert=require('node:assert/strict');
// stub plugin
const pluginPath=require.resolve('../dist/cjs/plugin.js');
let listeners=[],calls=[],startGate=null,lastStart=null;
const SP={
 requestPermissions:async()=>({microphone:'granted',speechRecognition:'granted'}),
 available:async()=>({available:true}),
 addListener:async(n,cb)=>{const h={n,cb,removed:false,remove:async()=>{h.removed=true}};listeners.push(h);return h},
 start:async(o)=>{lastStart=o;calls.push('start'); if(startGate) await startGate},
 stop:async()=>{calls.push('stop')},
};
require.cache[pluginPath]={id:pluginPath,filename:pluginPath,loaded:true,exports:{SpeechPlus:SP}};
const {SpeechMicElement,defineSpeechMic}=require('../dist/cjs/mic/speech-mic.js');
defineSpeechMic();
const tick=(ms=10)=>new Promise(r=>setTimeout(r,ms));
const mk=()=>{const e=document.createElement('speech-plus-mic');document.body.appendChild(e);return e};
const fire=(n,raw)=>listeners.filter(l=>!l.removed&&l.n===n).forEach(l=>l.cb({raw}));
test('mic element lifecycle, races and a11y', async () => {
 // 1 cancel during pending start
 let rel; startGate=new Promise(r=>rel=r);
 let e=mk(); const p=e.start(); await tick();
 assert.equal(e.getAttribute('state'),'starting');
 const st=e.stop(); await tick();
 rel(); startGate=null; await p; await tick(); 
 assert.notEqual(e.getAttribute('state'),'listening','cancelled start must not listen');
 assert.ok(calls.filter(c=>c==='stop').length>=2,'native stop re-sent');
 await st; assert.equal(e.getAttribute('state'),'idle'); console.log('ok cancel-start');
 // 2 restart blocked while stopping
 calls=[];e.remove();listeners=[];e=mk();
 await e.start(); assert.equal(e.getAttribute('state'),'listening');
 const sp=e.stop(); assert.equal(e.getAttribute('state'),'stopping');
 await e.start(); assert.equal(e.getAttribute('state'),'stopping'); assert.equal(calls.filter(c=>c==='start').length,1);
 fire('finalResult','hello'); await sp; assert.equal(e.getAttribute('state'),'idle'); console.log('ok stopping-blocks-start');
 // on-device attribute is forwarded
 e.setAttribute('on-device','');await e.start();assert.equal(lastStart.onDevice,true);await e.stop().catch(()=>{});
 // 3 idle ignores results
 let got=0;e.addEventListener('transcript',()=>got++);fire('partialResult','x');assert.equal(got,0);console.log('ok idle-ignores');
 // 4 late handles removed after disconnect
 listeners=[];const e2=document.createElement('speech-plus-mic');document.body.appendChild(e2);
 const gate=new Promise(r=>setTimeout(r,30)); const orig=SP.addListener;
 SP.addListener=async(n,cb)=>{await gate;return orig(n,cb)};
 const p2=e2.start(); await tick(); e2.remove(); await p2.catch(()=>{}); await tick(50);
 assert.ok(listeners.length>0&&listeners.every(l=>l.removed),'late handles removed');SP.addListener=orig;console.log('ok late-handles');
 // 5 css vars + focus trap + focus restore
 e=mk();global.getComputedStyle=()=>({getPropertyValue:n=>n==='--speech-mic-active'?'#f00':''});
 await e.start();
 const host=[...document.querySelectorAll('.speech-plus-sheet')].pop();
 assert.equal(host.style.getPropertyValue('--speech-mic-active').trim(),'#f00');console.log('ok css-vars');
 const outside=document.createElement('button');document.body.appendChild(outside);outside.focus();
 await tick();
 assert.ok(host.shadowRoot.activeElement,'focus pulled back into sheet');console.log('ok focus-trap');
 const sp2=e.stop();fire('finalResult','a');await sp2;await tick(300);
 assert.ok(!document.body.contains(host));
 assert.equal(e.shadowRoot.activeElement,null,'no focus ring left on the inline mic after close');console.log('ok no-focus-ring');
 // 6 runaway dictation is stopped at the size cap
 listeners=[];calls=[];const big=mk();await big.start();assert.equal(big.getAttribute('state'),'listening');
 fire('partialResult','x'.repeat(100001));await tick();
 assert.equal(big.getAttribute('state'),'stopping','over-cap text stops the session');
 fire('finalResult','y');await tick(1600);
 // 7 native error (background/screen off) flushes heard text as speechend, then speecherror
 listeners=[];calls=[];const bg=mk();await bg.start();
 const evs=[];bg.addEventListener('speechend',x=>evs.push(['end',x.detail.text]));bg.addEventListener('speecherror',x=>evs.push(['err',x.detail.message]));
 fire('partialResult','hello there');listeners.filter(l=>l.n==='error'&&!l.removed).forEach(l=>l.cb({message:'went to background'}));await tick();
 assert.deepEqual(evs,[['end','hello there'],['err','went to background']]);
});
