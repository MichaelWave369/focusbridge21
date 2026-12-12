import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {DURATIONS,LAYERS,ROOMS,STORAGE_KEY,restoreCabins,sanitizeMix,voyageStage,makeVoyager} from "../docs/starship/engine.mjs";

const render=(s,n)=>{const l=new Float32Array(n),r=new Float32Array(n);s.render(l,r);return [l,r];};
const stats=x=>{
  let peak=0,sq=0;
  for(const v of x){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));sq+=v*v;}
  return {peak,rms:Math.sqrt(sq/x.length)};
};
const fingerprint=x=>createHash("sha256").update(Buffer.from(x.buffer)).digest("hex");
test("four distinct original stereo environments render within the digital ceiling",()=>{
  const digests=new Set();
  for(const [room,{mix}] of Object.entries(ROOMS)){
    const s=makeVoyager(48000,{room,mix,master:35,seed:369,seconds:12});
    const [l,r]=render(s,48000*4);
    assert.notEqual(fingerprint(l),fingerprint(r));
    assert.ok(stats(l).rms>.001);
    assert.ok(stats(r).peak<.3);
    digests.add(fingerprint(l));
    assert.notEqual(fingerprint(l.subarray(0,48000).slice()),fingerprint(l.subarray(48000,96000).slice()));
  }
  assert.equal(digests.size,4);
});
test("every mixer layer reaches output on its own; all zero and optional stereo tone pair are distinct",()=>{
  const fs=16000;
  for(let i=0;i<LAYERS.length;i++){
    const mix=[0,0,0,0,0,0];mix[i]=100;
    const [l,r]=render(makeVoyager(fs,{mix,master:100,seconds:8,seed:42}),fs*5);
    assert.ok(stats(l).rms>.0001,LAYERS[i][0]);assert.ok(stats(r).peak<.3);
  }
  const quiet={mix:[0,0,0,0,0,0],seconds:4,master:100};
  assert.equal(stats(render(makeVoyager(fs,quiet),fs)[0]).peak,0);
  const [l,r]=render(makeVoyager(fs,{...quiet,binaural:true}),fs*2);
  assert.ok(stats(l).rms>.001);assert.notEqual(fingerprint(l),fingerprint(r));
});

test("seed and block scheduling are repeatable; independent seeds vary the texture",()=>{
  const cfg={seconds:7,seed:81,master:60};
  const [l,r]=render(makeVoyager(44100,cfg),50413);
  const other=makeVoyager(44100,cfg), l2=new Float32Array(l.length),r2=new Float32Array(r.length);
  for(let i=0;i<l.length;i+=73)other.render(l2.subarray(i,i+73),r2.subarray(i,i+73));
  assert.deepEqual(l,l2);assert.deepEqual(r,r2);
  assert.notEqual(fingerprint(l),fingerprint(render(makeVoyager(44100,{...cfg,seed:82}),l.length)[0]));
});

test("live changes are bounded, mute settles to silence, and voyage closes at the exact frame",()=>{
  const fs=48000,s=makeVoyager(fs,{room:"engineering",mix:[100,100,100,100,100,100],master:100,binaural:true,seconds:6});
  const [a]=render(s,fs*2);
  s.configure({room:"observation",mix:[100,100,100,100,100,100],master:100,binaural:false});
  const [b]=render(s,fs);
  assert.ok(stats(a).peak<.3&&stats(b).peak<.3);
  assert.ok(Math.abs(a.at(-1)-b[0])<.06);
  s.configure({master:0});
  const [c]=render(s,fs*4);
  assert.equal(stats(c.subarray(fs*2)).peak,0);
  assert.equal(s.elapsed,6);assert.equal(s.done,true);
  assert.equal(stats(render(s,128)[1]).peak,0);
});

test("arrival fades and travel stages have a bounded schedule",()=>{
  const s=makeVoyager(16000,{seconds:5,master:100,mix:[100,100,100,100,100,100]});
  const [l]=render(s,82000);
  assert.ok(stats(l.slice(16000,32000)).rms>stats(l.slice(78500,80000)).rms*5);
  assert.equal(stats(l.subarray(80000)).peak,0);assert.equal(s.elapsed,5);
  assert.deepEqual(DURATIONS,[5,15,25,45,60]);
  assert.deepEqual([0,15,16,81,82,100].map(x=>voyageStage(x,100)),["Departure","Departure","Cruise","Cruise","Arrival","Arrived"]);
});

test("save data is allowlisted, clamped, and cannot store autoplay or opt-in tones",()=>{
  const restored=restoreCabins(JSON.parse('{"quarters":[18,-2,300,"100"],"__proto__":[99],"autoplay":[1],"binaural":true}'));
  assert.deepEqual(Object.keys(restored),["quarters"]);
  assert.deepEqual(restored.quarters,[18,0,100,18,23,0]);
  assert.equal(Object.getPrototypeOf(restored),null);
  assert.deepEqual(sanitizeMix("toString"),ROOMS.bridge.mix);
  assert.match(STORAGE_KEY,/quiet-voyager/);
});

test("Quiet Deck and PWA precache expose the local standalone route without media downloads",()=>{
  const read=(p)=>readFileSync(new URL(p,import.meta.url),"utf8");
  const deck=read("../docs/fb21-v13-quiet-deck.js"), sw=read("../service-worker.js");
  assert.match(deck,/new URL\("starship\/index\.html", document\.currentScript\.src\)/);
  assert.match(deck,/Board the ship/);
  assert.match(sw,/CACHE_NAME = "[^"]+-quiet-voyager-v1-room-acoustics"/);
  for(const file of ["index.html","voyager.css","voyager.mjs","engine.mjs","worklet.mjs","scenes.mjs","offline.js"])assert.ok(sw.includes("./docs/starship/"+file));
  const ui=read("../docs/starship/voyager.mjs"),html=read("../docs/starship/index.html");
  assert.doesNotMatch(ui,/fetch\(|getUserMedia\(|https?:\/\//);
  assert.doesNotMatch(html,/<audio|autoplay|(?:src|href)="https?:\/\//);
  assert.match(ui,/startButton\.addEventListener\("click"/);
  assert.match(ui,/ctx\.close\(/);
  assert.match(ui,/pagehide/);
});

test("equal mixer levels still give each room different acoustic behavior",()=>{
  const fs=16000,cfg={seconds:14,master:100,seed:124, mix:[0,0,100,0,0,0]};
  const signal=room=>render(makeVoyager(fs,{...cfg,room}),fs*7)[0];
  const window=(x,a,b)=>stats(x.subarray(Math.round(fs*a),Math.round(fs*b))).peak;
  const bridge=signal("bridge"),engineering=signal("engineering"),quarters=signal("quarters"),observation=signal("observation");
  assert.ok(window(bridge,1.32,1.39)>.001,"first bridge chirp");
  assert.ok(window(bridge,1.47,1.50)<.00001,"gap between bridge chirps");
  assert.ok(window(bridge,1.52,1.58)>.001,"second bridge chirp");
  assert.equal(window(engineering,1.32,1.58),0);
  assert.ok(window(engineering,2.33,2.48)>.001);
  assert.equal(window(quarters,1.1,4.9),0);
  assert.equal(window(observation,1.1,4),0);
  assert.ok(window(observation,4.35,4.61)>.001);
  assert.ok(window(quarters,5.43,5.71)>.001);
});

test("offline worker limits its cache, routes and cleanup to Quiet Voyager",()=>{
  const read=(p)=>readFileSync(new URL(p,import.meta.url),"utf8");
  const worker=read("../docs/starship/offline.js"),root=read("../service-worker.js"),app=read("../docs/starship/voyager.mjs");
  assert.match(worker,/self\.registration\.scope/);
  assert.match(worker,/cache\.addAll/);
  assert.match(worker,/k\.startsWith\(CACHE_PREFIX\)/);
  assert.match(worker,/if\(!listed\.has\(key\)\)return/);
  assert.match(root,/key\.startsWith\("focusbridge21-v"\)/);
  assert.match(app,/register\(address,\{scope:"\.\/"\}\)/);
  assert.match(app,/controller\?\.scriptURL===address\.href/);
});
