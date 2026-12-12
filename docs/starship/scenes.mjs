/* Original acoustic sketches; cues are invented, not franchise motifs. */
const TAU=2*Math.PI;
const data=(tones,room)=>Object.freeze({tones:Object.freeze(tones),...room});
export const SCENES=Object.freeze({
  bridge:data([58,116,232,348,439],{airHz:2850,airFloor:390,airSway:.19,eventHz:1350,chirp:620,early:1.3,gap:9,spread:14,mechanical:2.8,activityGap:12,echoL:.024,echoR:.041,reflection:.11}),
  engineering:data([42,84,126,186,281],{airHz:1350,airFloor:110,airSway:.42,eventHz:340,chirp:305,early:2.3,gap:14,spread:25,mechanical:1.8,activityGap:8,echoL:.043,echoR:.068,reflection:.24}),
  quarters:data([50,99,177,267,350],{airHz:960,airFloor:100,airSway:.08,eventHz:235,chirp:390,early:5.3,gap:35,spread:39,mechanical:4.5,activityGap:25,echoL:.017,echoR:.028,reflection:.055}),
  observation:data([62,123,191,288,429],{airHz:1650,airFloor:260,airSway:.14,eventHz:620,chirp:475,early:4.2,gap:27,spread:38,mechanical:4.1,activityGap:22,echoL:.097,echoR:.157,reflection:.30}),
});
const raised=x=>x>0&&x<1?Math.sin(Math.PI*x)**2:0;
const lowpass=(f,rate)=>1-Math.exp(-TAU*f/rate);
export function makeRoomVoice(key,rate,seed){
  const s=SCENES[key],phase=new Float64Array(11),levels=new Float64Array(6);
  const airFilter=lowpass(s.airHz,rate),airCut=lowpass(s.airFloor,rate),eventFilter=lowpass(s.eventHz,rate),control=1-Math.exp(-1/(rate*.17));
  const taps=[Math.round(rate*s.echoL),Math.round(rate*s.echoR)];
  const delay=new Float32Array(taps[1]+1);
  let cursor=0, air=0, airFloor=0, eventLow=0, t=0;
  let rng=(seed>>>0)||0x6c1b7165, chirpAt=s.early, chirpPitch=s.chirp, chirpPan=.3, eventAt=s.mechanical, pan=0;
  const random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
  function osc(i,f){
    const v=Math.sin(phase[i]);phase[i]+=TAU*f/rate;
    if(phase[i]>=TAU)phase[i]-=TAU;
    return v;
  }
  const voice={
    left:0,right:0,
    setMix(mix,instant=false){for(let i=0;i<6;i++){target[i]=mix[i]*.01;if(instant)levels[i]=target[i];}},
    sample(power,shift){
      for(let i=0;i<6;i++)levels[i]+=(target[i]-levels[i])*control;
      const [f0,f1,f2,f3,f4]=s.tones;
      const drift=Math.sin(TAU*t*.073), swell=Math.sin(TAU*t*.127+.42);
      const white=random()*2-1;
      air+=(white-air)*airFilter;
      airFloor+=(air-airFloor)*airCut;
      eventLow+=(white-eventLow)*eventFilter;
      const wind=(air-airFloor)*.081*(1+s.airSway*drift)*levels[1];
      let core,hull,padL,padR,activity,chirp,chirpWindow,eventLength;
      if(t>chirpAt+1.3){
        chirpAt+=s.gap+s.spread*random();chirpPitch=s.chirp*(.86+.24*random());chirpPan=random()*1.15-.575;
      }
      if(t>eventAt+3.8){eventAt+=s.activityGap+16*random();pan=random()*1.18-.59;}
      const c=t-chirpAt,e=t-eventAt;
      if(key==="engineering"){
        const drive=(.5+.5*Math.sin(TAU*t*.86+.1*drift))**2;
        core=osc(0,f0*shift)*(.057+.035*drive)+osc(1,f1*shift)*(.029+.017*drive);
        hull=drive*(.056*osc(2,37*shift)+.022*osc(9,72*shift));
        padL=.021*osc(3,f2*(1+.007*drift));padR=.020*osc(4,f3*(1-.004*swell));
        chirpWindow=raised(c/.23);chirp=osc(5,chirpPitch*(1.11-.12*Math.max(0,Math.min(1,c/.23))));
        eventLength=.94;activity=(.037*osc(8,85+14*drift)+.090*eventLow)*raised(e/eventLength);
      }else if(key==="quarters"){
        core=.056*osc(0,f0*shift)+.012*osc(1,f1*shift);
        hull=.024*osc(2,37.5+.35*drift)*(.85+.15*swell);
        padL=.021*osc(3,f2)*(.74+.26*drift);padR=.018*osc(4,f3)*(.8+.2*swell);
        chirpWindow=raised(c/.58);chirp=.56*osc(5,chirpPitch);
        eventLength=2.44;activity=.038*eventLow*raised(e/eventLength);
      }else if(key==="observation"){
        core=.046*osc(0,f0*shift)+.017*osc(1,f1*shift);
        hull=.015*osc(2,46+drift)*(.7+.3*swell);
        const shared=.018*osc(10,f2*(1+.007*drift));
        padL=shared+(.036*osc(3,f3*(1+.012*drift))+.016*osc(9,f2*.997))*(.67+.33*swell);
        padR=shared+(.035*osc(4,f4*.998)+.018*osc(8,f3*1.009))*(.73-.27*swell);
        chirpWindow=raised(c/.68);chirp=.62*osc(5,chirpPitch*(1-.035*drift));
        eventLength=3.12;activity=.045*eventLow*raised(e/eventLength);
      }else{
        core=.073*osc(0,f0*shift)+.019*osc(1,f1*(1+.005*drift));
        hull=.038*osc(2,43+1.2*drift)*(.85+.15*swell);
        padL=.026*osc(3,f2*(1+.005*drift));padR=.024*osc(4,f3*.998);
        const second=c-.21;
        chirpWindow=raised(c/.115)+.63*raised(second/.096);
        chirp=osc(5,chirpPitch*(second>0?.78:1));
        eventLength=.78;activity=.081*eventLow*raised(e/eventLength);
      }
      const actuator=activity*levels[5],console=chirp*chirpWindow*.023*levels[2];
      const floor=(core*levels[0]+hull*levels[3])*power;
      const xL=floor+wind+padL*levels[4]+console*(.75-.35*chirpPan)+actuator*(.75-.31*pan);
      const xR=floor+wind*.82+padR*levels[4]+console*(.75+.35*chirpPan)+actuator*(.75+.31*pan);
      const echoL=delay[(cursor+delay.length-taps[0])%delay.length];
      const echoR=delay[(cursor+delay.length-taps[1])%delay.length];
      // Feed-forward early reflections only: no feedback or runaway tail.
      delay[cursor]=(xL+xR)*.5;
      cursor=(cursor+1)%delay.length;t+=1/rate;
      voice.left=xL+s.reflection*echoL;
      voice.right=xR+s.reflection*echoR;
    }
  };
  const target=new Float64Array(6);
  return voice;
}
