import {DURATIONS,LAYERS,ROOMS,STORAGE_KEY,restoreCabins,sanitizeMix,voyageStage} from "./engine.mjs";

const byId=id=>document.getElementById(id);
let saved=Object.create(null);
try{saved=restoreCabins(JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}"));}catch{}
let room="bridge", mix=sanitizeMix(room,saved[room]), elapsed=0, active=null, retiring=null;
const status=byId("status"),stage=byId("stage"),remaining=byId("time"),progress=byId("progress");
const startButton=byId("start"),stopButton=byId("stop"),duration=byId("duration"),master=byId("master"),binaural=byId("binaural");
const rooms=Object.entries(ROOMS).map(([key,info])=>{
  const button=document.createElement("button");
  button.type="button";button.textContent=info.name;
  button.addEventListener("click",()=>{room=key;mix=sanitizeMix(key,saved[key]);showRoom();update();});
  byId("rooms").append(button);return [key,button];
});
const controls=LAYERS.map(([key,name],i)=>{
  const label=document.createElement("label"),span=document.createElement("span"),slider=document.createElement("input"),out=document.createElement("output");
  label.className="range";slider.id="level-"+key;label.htmlFor=slider.id;
  slider.type="range";slider.min="0";slider.max="100";slider.setAttribute("aria-label",name);
  span.append(name,out);label.append(span,slider);byId("levels").append(label);
  slider.addEventListener("input",()=>{mix[i]=Number(slider.value);out.textContent=slider.value+"%";update();});
  return [slider,out];
});
for(const minutes of DURATIONS)duration.append(new Option(minutes+" min",String(minutes)));
duration.value="25";
master.value="30";binaural.checked=false;
const format=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const selectedSeconds=()=>Number(duration.value)*60;
function showRoom(){
  for(const [key,button] of rooms)button.setAttribute("aria-pressed",String(key===room));
  controls.forEach(([slider,out],i)=>{slider.value=String(mix[i]);out.textContent=mix[i]+"%";});
  byId("room-detail").textContent=ROOMS[room].description+(Object.hasOwn(saved,room)?" Local mix saved.":"");
}
function showTime(label,done=false){
  const seconds=active?.seconds??selectedSeconds();
  remaining.textContent=format(Math.max(0,Math.ceil(seconds-elapsed)));
  progress.value=Math.min(100,elapsed/seconds*100);
  const next=label??(done?"Arrived":voyageStage(elapsed,seconds));
  if(stage.textContent!==next)stage.textContent=next;
}
function settings(){return {room,mix:[...mix],master:Number(master.value),binaural:binaural.checked};}
function update(){try{active?.node?.port.postMessage(settings());}catch{}}
function controlState(){
  startButton.disabled=!!active;stopButton.disabled=!active;duration.disabled=!!active;
}
function close(session){
  if(!session)return;
  window.clearTimeout(session.deadline);
  if(session.listener)session.ctx.removeEventListener("statechange",session.listener);
  if(session.node){session.node.port.onmessage=null;try{session.node.disconnect();session.node.port.close();}catch{}}
  try{session.tail?.disconnect();}catch{}
  try{if(session.ctx.state!=="closed")void session.ctx.close().catch(()=>{});}catch{}
}
function stop(label="Returned. Sound is off.",done=false,fade=true){
  const session=active;active=null;
  if(session?.node&&session.ctx.state==="running"&&fade){
    close(retiring);retiring=session;
    const now=session.ctx.currentTime;
    session.tail.gain.setValueAtTime(1,now);
    session.tail.gain.linearRampToValueAtTime(0,now+.1);
    window.clearTimeout(session.deadline);
    window.setTimeout(()=>{close(session);if(retiring===session)retiring=null;},135);
  }else close(session);
  binaural.checked=false;
  elapsed=done?(session?.seconds??selectedSeconds()):0;controlState();
  showTime(done?"Arrived":"Docked",done);status.textContent=label;
}
async function start(){
  if(active)return;
  if(Number(master.value)===0||(!mix.some(Boolean)&&!binaural.checked)){
    status.textContent="Raise the output level and at least one layer before starting.";return;
  }
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||!window.AudioWorkletNode||!window.isSecureContext){
    status.textContent="This browser needs Web Audio worklets on HTTPS or localhost.";return;
  }
  close(retiring);retiring=null;
  let session;
  try{
    const ctx=new Audio();
    session={ctx,seconds:selectedSeconds(),node:null,tail:null,listener:null,deadline:0};
    active=session; elapsed=0;controlState();showTime("Preparing");
    status.textContent="Starting local audio…";
    const timeout=new Promise((_,reject)=>{session.deadline=window.setTimeout(()=>reject(Error("Audio startup timed out.")),8500);});
    // Both operations begin inside the Start gesture. Never retry autoplay.
    await Promise.race([Promise.all([ctx.resume(),ctx.audioWorklet.addModule(new URL("./worklet.mjs",import.meta.url))]),timeout]);
    if(active!==session){close(session);return;}
    if(ctx.state!=="running")throw Error("Browser did not unlock audio.");
    window.clearTimeout(session.deadline);
    const words=new Uint32Array(1);crypto.getRandomValues(words);
    const node=new AudioWorkletNode(ctx,"fb21-quiet-voyager",{
      numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],
      processorOptions:{...settings(),seed:words[0],seconds:session.seconds}
    });
    const tail=ctx.createGain();tail.gain.value=1;session.tail=tail;session.node=node;
    node.port.onmessage=({data})=>{
      if(active!==session||!Number.isFinite(data?.seconds))return;
      elapsed=Math.max(elapsed,Math.min(session.seconds,data.seconds));
      if(data.done===true){stop("Voyage complete. Sound is off.",true,false);return;}
      showTime();status.textContent=Number(master.value)===0?"Voyage running · output muted.":"Voyage running · audio generated on this device.";
    };
    node.onprocessorerror=()=>{if(active===session)stop("Audio stopped because the browser could not render it.",false,false);};
    session.listener=()=>{
      if(active===session&&ctx.state!=="running")stop("Audio was interrupted. Tap Start voyage to begin again.",false,false);
    };
    ctx.addEventListener("statechange",session.listener);
    session.deadline=window.setTimeout(()=>{
      if(active===session)stop("Timer reached its limit. Sound is off.",true,false);
    },session.seconds*1000+2500);
    node.connect(tail).connect(ctx.destination);
  }catch{
    if(active===session||(!active&&!session))
      stop("Couldn’t start local audio. Try a supported browser or reopen after the app finishes caching.",false,false);
    else close(session);
  }
}
startButton.addEventListener("click",()=>void start());
stopButton.addEventListener("click",()=>stop());
duration.addEventListener("change",()=>{elapsed=0;showTime("Docked");});
master.addEventListener("input",()=>{
  byId("master-value").textContent=master.value+"%";update();
  if(active&&master.value==="0")status.textContent="Voyage running · output muted.";
});
binaural.addEventListener("change",update);
byId("restore").addEventListener("click",()=>{mix=sanitizeMix(room);showRoom();update();byId("storage").textContent="Factory mix loaded; your saved mix is unchanged.";});
byId("save").addEventListener("click",()=>{
  try{
    const next={...saved,[room]:sanitizeMix(room,mix)};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(next));saved=restoreCabins(next);
    showRoom();byId("storage").textContent=ROOMS[room].name+" mix saved on this browser.";
  }catch{byId("storage").textContent="Local storage unavailable. Mix was not saved.";}
});
window.addEventListener("pagehide",()=>{stop("Sound is off.",false,false);close(retiring);retiring=null;});
showRoom();showTime("Docked");controlState();

async function offlineStatus(){
  const hint=byId("offline-status");
  if(!("serviceWorker" in navigator)||!window.isSecureContext){
    hint.textContent="Offline reopening is unavailable in this browser.";return;
  }
  const address=new URL("./offline.js",import.meta.url);
  const setReady=()=>{
    if(navigator.serviceWorker.controller?.scriptURL===address.href){
      hint.textContent="Ready to reopen offline on this browser.";
      navigator.serviceWorker.removeEventListener("controllerchange",setReady);
    }
  };
  navigator.serviceWorker.addEventListener("controllerchange",setReady);setReady();
  try{
    const reg=await navigator.serviceWorker.register(address,{scope:"./"});
    const worker=reg.installing??reg.waiting;
    if(worker)worker.addEventListener("statechange",()=>{
      if(worker.state==="redundant"&&navigator.serviceWorker.controller?.scriptURL!==address.href)
        hint.textContent="Offline files could not be saved. Reopen the room online to retry.";
    });
    setReady();
  }catch{if(navigator.serviceWorker.controller?.scriptURL!==address.href)hint.textContent="Offline files could not be saved. Reopen the room online to retry.";}
}
void offlineStatus();
