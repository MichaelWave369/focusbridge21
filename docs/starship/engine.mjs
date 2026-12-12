/* Quiet Voyager original procedural audio. No samples or recordings. */
export const LAYERS = Object.freeze([
  ["core","Reactor resonance"],["air","Ventilation"],["chirp","Computer chirps"],
  ["hull","Hull vibration"],["harm","Atmospheric harmonics"],["activity","Distant ship activity"]
]);
const room = (name, description, mix, tones) => Object.freeze({name,description,mix:Object.freeze(mix),tones:Object.freeze(tones)});
export const ROOMS = Object.freeze({
  bridge: room("Command Bridge","A steady deck hum with occasional quiet console calls.",[65,35,15,25,40,10],[57,114,228,440,660,4300,1050,630]),
  engineering: room("Main Engineering","A lower reactor note, with slow mechanical pulses behind it.",[75,21,7,58,16,28],[41,82,123,185,277,2700,780,245]),
  quarters: room("Crew Quarters","Soft ventilation and a low, steady thrum. Console chirps are off.",[21,58,0,18,23,0],[49,98,196,294,392,1700,540,720]),
  observation: room("Observation Deck","Slow, wide harmonics with almost no machinery.",[13,17,0,6,70,3],[65,130,196,293,440,2500,680,360])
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
  const seconds=bound(settings.seconds,.25,3600,1500);
  const total=Math.ceil(rate*seconds);
  let key=roomKey(settings.room), mix=sanitizeMix(key,settings.mix).map(x=>x*.01);
  let targetTone=ROOMS[key].tones, master=amt(settings.master,30)*.01, binaural=settings.binaural===true?1:0;
  let masterNow=0, binauralNow=0;
  const levels=mix.slice(), tuning=targetTone.slice(), phases=new Float64Array(8);
  let frame=0, airBand=0, airLow=0, activityLow=0, chirpEnd=-1, activityEnd=-1, chirpLength=0, activityLength=0;
  let chirpFreq=0, activityPan=0, nextChirp=rate*1.7, nextActivity=rate*2.5;
  let rng=(settings.seed>>>0)||0x6c1b7165;
  const random = () => {
    rng ^= rng<<13; rng ^= rng>>>17; rng ^= rng<<5;
    return (rng>>>0)/4294967296;
  };
  const control=1-Math.exp(-1/(rate*.21)), volumeControl=1-Math.exp(-1/(rate*.09));
  const osc = (i,f) => {
    const sample=Math.sin(phases[i]);
    phases[i]+=TAU*f/rate;
    if(phases[i]>=TAU)phases[i]-=TAU;
    return sample;
  };
  const airFloor=1-Math.exp(-TAU*140/rate);
  let left=0,right=0,airWeight=0, activityWeight=0;
  function clampOutput(x){return x/(1+Math.abs(x)*2.4);}
  function sample(){
    if(frame>=total){left=right=0;return;}
    const t=frame/rate, p=t/seconds;
    for(let i=0;i<levels.length;i++)levels[i]+=(mix[i]-levels[i])*control;
    for(let i=0;i<tuning.length;i++)tuning[i]+=(targetTone[i]-tuning[i])*control;
    masterNow+=(master-masterNow)*volumeControl;
    if(master===0&&masterNow<0.00001)masterNow=0;
    binauralNow+=(binaural-binauralNow)*control;
    const departure=smooth(p/.16), arrival=smooth((p-.82)/.18);
    const cruiseProfile=.83+.17*departure-.34*arrival;
    const envelope=smooth(t/Math.min(2,seconds*.20))*smooth((seconds-t)/Math.min(4,seconds*.25));
    const slowly=Math.sin(TAU*t*.076), slow2=Math.sin(TAU*t*.119+.37);
    const core=(.072*osc(0,tuning[0]*(.962+.038*departure-.052*arrival))+.024*osc(1,tuning[1]*(1+.008*slowly)))*levels[0];
    const white=random()*2-1;
    if((frame&63)===0){airWeight=1-Math.exp(-TAU*tuning[5]/rate);activityWeight=1-Math.exp(-TAU*tuning[6]/rate);}
    airBand+=(white-airBand)*airWeight;
    airLow+=(airBand-airLow)*airFloor;
    activityLow+=(white-activityLow)*activityWeight;
    const air=(airBand-airLow)*.076*(.88+.12*slow2)*levels[1];
    if(frame>=nextChirp){
      chirpLength=Math.round(rate*(.16+random()*.12)); chirpEnd=frame+chirpLength;
      chirpFreq=tuning[7]*(.90+random()*.20);
      nextChirp=frame+rate*(8+random()*22);
    }
    const chirp=frame<chirpEnd?Math.sin(Math.PI*(chirpEnd-frame)/chirpLength)**2*
      osc(5,chirpFreq*(.98+.07*(1-(chirpEnd-frame)/chirpLength)))*levels[2]*.024:0;
    const pulse=.61+.39*Math.sin(TAU*t*.64+.31*slow2);
    const hull=osc(2,tuning[0]*.72+2*slowly)*(.026+.024*pulse)*levels[3];
    const h1=osc(3,tuning[2]*(1+.004*slowly))*.035*levels[4]*(.74+.26*slow2);
    const h2=osc(4,(.92*tuning[3]+.08*tuning[4])*(1+.005*slow2))*.032*levels[4]*(.79+.21*slowly);
    if(frame>=nextActivity){
      activityLength=Math.round(rate*(.58+random()*.73)); activityEnd=frame+activityLength;
      activityPan=random()*2-1;
      nextActivity=frame+rate*(10+random()*30);
    }
    const event=frame<activityEnd?activityLow*Math.sin(Math.PI*(activityEnd-frame)/activityLength)**2*levels[5]*.075:0;
    const mono=(core+hull)*cruiseProfile;
    const stereoL=air*.94+h1*1.1+h2*.53+chirp*.42+event*(1-.35*activityPan);
    const stereoR=air*.87+h1*.56+h2*1.1+chirp*.9+event*(1+.35*activityPan);
    const bL=osc(6,172)*binauralNow*.013,bR=osc(7,176)*binauralNow*.013;
    const scalar=envelope*masterNow;
    left=clampOutput((mono+stereoL+bL)*scalar);
    right=clampOutput((mono+stereoR+bR)*scalar);
    frame++;
  }
  return {
    get elapsed(){return frame/rate;}, get done(){return frame>=total;},
    configure(values){
      if(Object.hasOwn(ROOMS,values.room)){key=values.room;targetTone=ROOMS[key].tones;}
      if(Array.isArray(values.mix))mix=sanitizeMix(key,values.mix).map(x=>x*.01);
      master=amt(values.master,master*100)*.01;
      if(typeof values.binaural==="boolean")binaural=Number(values.binaural);
    },
    render(l,r){
      for(let i=0;i<l.length;i++){sample();l[i]=r?left:(left+right)*.5;if(r)r[i]=right;}
    }
  };
}
