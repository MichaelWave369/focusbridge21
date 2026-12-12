import {makeRoomVoice} from "./scenes.mjs";

/* Quiet Voyager original procedural audio. No samples or recordings. */
export const LAYERS = Object.freeze([
  ["core","Reactor resonance"],["air","Ventilation"],["chirp","Computer chirps"],
  ["hull","Hull vibration"],["harm","Atmospheric harmonics"],["activity","Distant ship activity"]
]);
const room=(name,description,mix)=>Object.freeze({name,description,mix:Object.freeze(mix)});
export const ROOMS=Object.freeze({
  bridge:room("Command Bridge","Steady deck resonance, brighter ventilation and soft two-part console acknowledgments close to the listener.",[65,35,22,25,40,10]),
  engineering:room("Main Engineering","A lower power bed with repeating load cycles, pump movement and hard-wall reflections.",[75,26,8,69,16,35]),
  quarters:room("Crew Quarters","Muffled air through the berth grille, a faint structure-borne hum and almost no room reflections. Chirps and activity start off.",[21,58,0,18,23,0]),
  observation:room("Observation Deck","Slow stereo harmonics and wide glass-gallery reflections, with the mechanical deck kept well below the pads.",[13,17,0,6,70,3])
});
export const DURATIONS = Object.freeze([5,15,25,45,60]);
export const STORAGE_KEY = "focusbridge21-quiet-voyager-v1";
const bound = (n, min, max, fallback) => typeof n==="number"&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
const amt=(n, fallback)=>Math.round(bound(n,0,100,fallback));
const TAU=2*Math.PI;
const smooth = x => {x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function roomKey(key){return Object.hasOwn(ROOMS,key)?key:"bridge";}
export function sanitizeMix(key,values){
  return ROOMS[roomKey(key)].mix.map((n,i)=>amt(Array.isArray(values)?values[i]:undefined,n));
}
export function restoreCabins(raw){
  const out=Object.create(null);
  if(raw&&typeof raw==="object"&&!Array.isArray(raw)){
    for(const key of Object.keys(ROOMS)){
      if(Object.hasOwn(raw,key)&&Array.isArray(raw[key]))out[key]=sanitizeMix(key,raw[key]);
    }
  }
  return out;
}
export function voyageStage(elapsed,seconds){
  return elapsed>=seconds?"Arrived":elapsed<seconds*.16?"Departure":elapsed<seconds*.82?"Cruise":"Arrival";
}
export function makeVoyager(rate, settings={}){
  if(!Number.isFinite(rate)||rate<8000||rate>192000)throw Error("Unsupported audio sample rate.");
  const seconds=bound(settings.seconds,.25,3600,1500), total=Math.ceil(rate*seconds);
  const keys=Object.keys(ROOMS),seed=(settings.seed>>>0)||0x6c1b7165;
  // One continuous scene in steady state. Only voices participating in a
  // live transition advance; all four are preallocated to bound audio-thread work.
  const voices=keys.map((key,i)=>makeRoomVoice(key,rate,(seed^Math.imul(i+1,0x9e3779b9))>>>0));
  let selected=keys.indexOf(roomKey(settings.room));
  let master=amt(settings.master,30)*.01,binaural=settings.binaural===true?1:0;
  let masterNow=0,binauralNow=0,frame=0,phaseL=0,phaseR=0,left=0,right=0;
  const cross=1-Math.exp(-1/(rate*.19)),volume=1-Math.exp(-1/(rate*.09));
  const weights=new Float64Array(keys.length),binauralL=TAU*172/rate,binauralR=TAU*176/rate;
  weights[selected]=1;
  voices[selected].setMix(sanitizeMix(keys[selected],settings.mix),true);
  for(let i=0;i<keys.length;i++)if(i!==selected)voices[i].setMix(sanitizeMix(keys[i]),true);
  const soften=x=>x/(1+Math.abs(x)*2.4);
  function sample(){
    if(frame>=total){left=right=0;return;}
    const t=frame/rate,p=t/seconds,launch=smooth(p/.16),arrival=smooth((p-.82)/.18);
    const power=.82+.18*launch-.31*arrival,shift=.95+.05*launch-.052*arrival;
    const fade=smooth(t/Math.min(2,seconds*.20))*smooth((seconds-t)/Math.min(4,seconds*.25));
    masterNow+=(master-masterNow)*volume;
    if(master===0&&masterNow<.00001)masterNow=0;
    binauralNow+=(binaural-binauralNow)*cross;
    let l=0,r=0;
    for(let i=0;i<voices.length;i++){
      const destination=Number(i===selected),w=weights[i]+(destination-weights[i])*cross;
      weights[i]=destination?(1-w<.0006?1:w):(w<.0006?0:w);
      if(weights[i]===0)continue;
      voices[i].sample(power,shift);
      l+=voices[i].left*weights[i];r+=voices[i].right*weights[i];
    }
    if(binauralNow>.0001){
      l+=Math.sin(phaseL)*binauralNow*.013;r+=Math.sin(phaseR)*binauralNow*.013;
      phaseL=(phaseL+binauralL)%TAU;phaseR=(phaseR+binauralR)%TAU;
    }
    const scalar=fade*masterNow;
    left=soften(l*scalar);right=soften(r*scalar);frame++;
  }
  return {
    get elapsed(){return frame/rate;},get done(){return frame>=total;},
    configure(values){
      if(Object.hasOwn(ROOMS,values.room))selected=keys.indexOf(values.room);
      if(Array.isArray(values.mix))voices[selected].setMix(sanitizeMix(keys[selected],values.mix),weights[selected]===0);
      master=amt(values.master,master*100)*.01;
      if(typeof values.binaural==="boolean")binaural=Number(values.binaural);
    },
    render(l,r){
      for(let i=0;i<l.length;i++){sample();l[i]=r?left:(left+right)*.5;if(r)r[i]=right;}
    }
  };
}
