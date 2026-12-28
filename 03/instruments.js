// All counters stay in this tab. A frame is a submitted WebGL view, not a
// request to the scheduler, a GPU query or a post-processing rectangle.
export class Motion {
  constructor(){this.reset()}
  reset(){
    this.points=[];this.last=null;this.latest=null;this.moving=false;
    this.stopMs=null;this.submitted=null;this.batch=null;
  }
  quiet(){
    this.moving=false;
    this.points.length=0;
  }
  frame(t,submitted,stats,mode){
    const {w,h,still,samples,triangles,calls,secondary}=stats;
    if(this.latest?.mode!==mode)this.reset();
    this.latest={...stats,mode};
    if(!still||samples===1)this.batch={triangles:0,calls:0,secondary:0,passes:0};
    this.batch.triangles+=triangles;
    this.batch.calls+=calls;
    this.batch.secondary+=secondary.triangles;
    this.batch.passes+=secondary.passes;
    if(still){
      this.quiet();
      if(stats.done)this.done(submitted);
      return;
    }
    this.stopMs=null;
    this.submitted=submitted;
    this.moving=true;
    const q=this.points;
    if(q.length&&t<=q.at(-1).t)q.length=0;
    q.push({t,w,h,triangles,calls,secondary:secondary.triangles});
    // Keep the shortest complete window spanning 1.5 s. Two intervals
    // are the minimum even if the machine draws less than 2 fps.
    while(q.length>3&&t-q[1].t>=1500)q.shift();
    const ms=t-q[0].t;
    if(q.length<3||ms<120)return;
    const intervals=q.length-1;
    let small=q[0],large=q[0],min=q[0].triangles,max=min;
    for(const p of q){
      if(p.w*p.h<small.w*small.h)small=p;
      if(p.w*p.h>large.w*large.h)large=p;
      min=Math.min(min,p.triangles);max=Math.max(max,p.triangles);
    }
    this.last={fps:1000*intervals/ms,ms,intervals,meanMs:ms/intervals,mode,
      small:[small.w,small.h],large:[large.w,large.h],min,max,end:t};
  }
  done(now){
    if(!this.latest?.still)return;
    this.latest.done=true;
    if(this.submitted!==null&&this.stopMs===null)this.stopMs=Math.max(0,now-this.submitted);
  }
  get active(){return this.moving&&this.last?.end===this.points.at(-1)?.t&&this.last!==null}
  read(){
    return {active:this.active,last:this.last,stopMs:this.stopMs,frame:this.latest,
      batch:this.batch&&{...this.batch}};
  }
}

const total=()=>({requests:0,transfer:0,encoded:0,decoded:0});
function kind(url,entry){
  if(url.pathname.includes('/03/light/'))return 'light';
  if(url.pathname.includes('/03/valley/'))return 'tiles';
  if(entry.entryType==='navigation'||/\.(m?js|css|html)$/i.test(url.pathname))return 'code';
  return 'art';
}
// Read the browser's timeline afresh instead of summing observer
// callbacks with buffered records. Repeated requests count separately.
export function traffic(entries,origin,overflow=false){
  const groups={code:total(),light:total(),art:total(),tiles:total()};
  const all=total();
  let zero=0,unknown=0;
  for(const e of entries){
    if(e.entryType!=='navigation'&&e.entryType!=='resource')continue;
    let url;
    try{url=new URL(e.name)}catch{continue}
    if(!/^https?:$/.test(url.protocol)||url.origin!==origin)continue;
    const {transferSize:tx,encodedBodySize:en,decodedBodySize:de}=e;
    if(![tx,en,de].every(n=>Number.isSafeInteger(n)&&n>=0)||!(tx||en||de)){
      unknown++;continue;
    }
    if(tx===0)zero++;
    for(const sum of [all,groups[kind(url,e)]]){
      sum.requests++;sum.transfer+=tx;sum.encoded+=en;sum.decoded+=de;
    }
  }
  return {...all,zero,unknown,overflow,groups};
}
export function monitor(onChange){
  const p=globalThis.performance;
  let overflow=false,cache=null,observer;
  const dirty=()=>{cache=null;onChange()};
  p.addEventListener?.('resourcetimingbufferfull',()=>{overflow=true;dirty()});
  try{
    observer=new PerformanceObserver(dirty);
    observer.observe({entryTypes:['resource','navigation']});
  }catch{observer=null}
  return (fresh=false)=>{
    if(cache&&!fresh&&observer)return cache;
    const list=k=>p.getEntriesByType?.(k)??[];
    return cache=traffic([...list('navigation'),...list('resource')],location.origin,overflow);
  };
}

// A coarse label for a screenshot of the readings. Use only the family
// and a major version volunteered by the browser. Never retain the UA,
// request high-entropy hints or infer a phone model from screen size.
export function environment(ua='',touches=0){
  const family=/iPhone|iPod/.test(ua)?'iPhone 系':/iPad/.test(ua)?'iPad':
    /Android/.test(ua)?'Android':/Macintosh|Mac OS X/.test(ua)?touches>1?'Mac / iPad':'Mac':
    /Windows/.test(ua)?'Windows':/CrOS/.test(ua)?'ChromeOS':/Linux/.test(ua)?'Linux':'端末不明';
  const tokens=[
    ['Edge',/(?:Edg|EdgA|EdgiOS)\/(\d+)/],['Firefox',/(?:Firefox|FxiOS)\/(\d+)/],
    ['Opera',/OPR\/(\d+)/],['Samsung Internet',/SamsungBrowser\/(\d+)/],
    ['Chrome',/(?:Chrome|CriOS)\/(\d+)/],['Safari',/Version\/(\d+)[^]*Safari\//]
  ];
  for(const [name,pattern] of tokens){
    const major=ua.match(pattern)?.[1];
    if(major)return family+'  ·  '+name+' '+major;
  }
  return family+'  ·  ブラウザ不明';
}
