// A frame interval is an end-to-end proxy, not a GPU timer.
// Evaluate in windows, with hysteresis, so we rarely resize render targets.
export class Quality {
  constructor(mobile){
    this.mobile=mobile;this.mode='auto';this.scale=1;this.buffer=[];
  }
  observe(dt){
    if(this.mode!=='auto'||dt<4||dt>160)return;
    this.buffer.push(dt);
    if(this.buffer.length<15)return;
    const sorted=this.buffer.sort((a,b)=>a-b);
    const p=sorted[9];this.buffer=[];
    if(p>26)this.scale=Math.max(.55,this.scale*.84);
    else if(p<18)this.scale=Math.min(1,this.scale*1.09);
  }
  limits(w,h,dpr,still){
    const low=this.mode==='light',high=this.mode==='high',mobile=this.mobile;
    const cap=still?(low?1.2:high?(mobile?2.65:6.4):mobile?1.6:3.8):
      (low?.61:high?2.4:mobile?.82:1.62);
    const scale=still||this.mode!=='auto'?1:this.scale;
    const s=Math.min(2.5,Math.max(1,dpr),Math.sqrt(cap*1e6/(w*h)),4096/Math.max(w,h))*scale;
    return [Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)),still?(low?5:high?24:mobile?9:14):1];
  }
}
