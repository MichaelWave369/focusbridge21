import {makeVoyager} from "./engine.mjs";

class QuietVoyager extends AudioWorkletProcessor {
  constructor(options){
    super();
    this.synth=makeVoyager(sampleRate,options.processorOptions);
    this.report=0;this.finished=false;
    this.port.onmessage=({data})=>{
      if(data&&typeof data==="object")this.synth.configure(data);
    };
  }
  process(_inputs,outputs){
    const channels=outputs[0];
    if(!channels?.[0]||this.finished)return false;
    this.synth.render(channels[0],channels[1]);
    if(this.synth.done){
      this.finished=true;this.port.postMessage({done:true,seconds:this.synth.elapsed});return false;
    }
    if(this.synth.elapsed>=this.report){
      this.port.postMessage({seconds:this.synth.elapsed});
      this.report+=1;
    }
    return true;
  }
}
registerProcessor("fb21-quiet-voyager",QuietVoyager);
