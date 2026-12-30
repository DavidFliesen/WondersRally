const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('node:path');
let next=1,raf,now=0;const els=new Map(), listeners={},gllog=[],buffers={},shaders={},programs={};let buffer,program;
function el(id){if(!els.has(id)){let ev={};els.set(id,{id,hidden:['hud','countdown','paused','results','error'].includes(id),textContent:'',style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},addEventListener(n,f){(ev[n]??=[]).push(f)},fire(n,e){for(let f of ev[n]||[])f(e)},getBoundingClientRect(){return {width:1366,height:768}},setAttribute(){},setPointerCapture(){}})}return els.get(id);}
const values={VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,ARRAY_BUFFER:34962,STATIC_DRAW:35044,FLOAT:5126,TRIANGLES:4,DEPTH_TEST:2929,COLOR_BUFFER_BIT:16384,DEPTH_BUFFER_BIT:256,COMPILE_STATUS:35713,LINK_STATUS:35714};
const gl=new Proxy(values,{get(o,k){if(k in o)return o[k];return (...a)=>{switch(k){
case'createShader':let s=next++;shaders[s]={type:a[0]};return s;case'shaderSource':shaders[a[0]].source=a[1];return;case'createProgram':let p=next++;programs[p]=[];return p;case'attachShader':programs[a[0]].push(a[1]);return;case'getShaderParameter':case'getProgramParameter':return true;
case'getAttribLocation':return a[1];case'getUniformLocation':return a[1];
case'createBuffer':return next++;case'bindBuffer':buffer=a[1];break;case'bufferData':buffers[buffer]=Buffer.from(a[1].buffer);return;case'useProgram':program=a[0];break;
case'vertexAttribPointer':break;case'uniformMatrix4fv':a[2]=Array.from(a[2]);break;case'uniform3fv':a[1]=Array.from(a[1]);break;
case'compileShader':case'linkProgram':return;
}gllog.push([k,...a]);}}});
el('world').getContext=()=>gl;
const buttons=['left','right','brake','gas','boost'].map(s=>{let b=el(s);b.dataset.input=s;return b;});
let storage={};const doc={getElementById:el,querySelectorAll:()=>buttons,addEventListener(){},documentElement:{},hidden:false};
const context={console,document:doc,window:{},devicePixelRatio:1,performance:{now:()=>now},requestAnimationFrame:f=>raf=f,addEventListener:(n,f)=>(listeners[n]??=[]).push(f),localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},Float32Array,Math,Error};vm.createContext(context);let src=fs.readFileSync(path.join(__dirname,'..','rally3d.js'),'utf8');src=src.replace(/\}\)\(\);\s*$/,'globalThis.snapshot=()=>({state,d,offset,vel,speed,charge,time,auto,relics});})();');vm.runInContext(src,context);
function frame(){now+=1000/60;gllog.length=0;raf(now);}
function step(t){for(let i=0;i<Math.round(t*60);i++)frame();}
function key(n,type='keydown'){for(let f of listeners[type]||[])f({code:n,preventDefault(){},repeat:false});}
const snap=()=>context.snapshot();
frame();assert.equal(snap().state,'menu');
el('start').onclick();step(8);assert.equal(snap().state,'race');assert(snap().speed>20);
const initial=snap().offset;key('ArrowLeft');step(.45);key('ArrowLeft','keyup');step(.6);assert(snap().offset<initial-.5);
let neutral=snap().offset;step(1);assert(Math.abs(snap().offset-neutral)<.02,'steering stuck after key release');
buttons[1].fire('pointerdown',{pointerId:1,preventDefault(){}});buttons[4].fire('pointerdown',{pointerId:2,preventDefault(){}});let charge=snap().charge;step(.5);assert(snap().charge<charge);assert(snap().offset>neutral+.4);buttons[1].fire('pointerup',{pointerId:1});buttons[4].fire('pointercancel',{pointerId:2});step(.5);
let previous=snap().speed;key('ArrowDown');step(.6);key('ArrowDown','keyup');assert(snap().speed<previous);
el('pause').onclick();let before=snap().time;step(1);assert.equal(snap().time,before);el('resume').onclick();step(1);assert(snap().time>before);
step(150);assert.equal(snap().state,'results');assert(!el('results').hidden);assert(Number(storage['wonders-rally-3d-ridge-best-v2'])>0);
el('retry').onclick();assert.equal(snap().d,0);step(5);assert.equal(snap().state,'race');assert(snap().speed>0);
el('pause').onclick();el('quit').onclick();assert.equal(snap().state,'menu');el('assist').onclick();el('start').onclick();step(5);assert.equal(snap().speed,0);key('KeyW');step(1);key('KeyW','keyup');assert(snap().speed>0);
assert(el('error').hidden);console.log('PASS: start, acceleration, steer, neutral release, multi-touch and cancellation, boost, brake, pause/resume, finish, local best, retry, manual throttle.');
