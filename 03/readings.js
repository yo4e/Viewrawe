import {Motion,monitor,environment} from './instruments.js';

const $=name=>document.getElementById(name);
const put=(id,value)=>{
  const node=$(id);
  if(node.textContent!==value)node.textContent=value;
};
const integer=new Intl.NumberFormat('ja-JP');
const digits=v=>integer.format(v);
const bytes=v=>v>=1e6?(v/1e6).toFixed(2)+' MB':v>=1000?(v/1e3).toFixed(1)+' kB':v+' B';
const resolution=(w,h)=>w+' × '+h;
const timing=t=>t>=1000?(t/1000).toFixed(2)+' 秒':Math.round(t)+' ms';
const mesh=(n,calls)=>digits(n)+' △  ·  '+digits(calls)+' 回';
const opt={light:'軽量',high:'高精細',auto:'自動'};

export function readings(openPanel){
  const motion=new Motion(),panel=$('readings'),compact=$('meter'),key=$('fps'),check=$('measure');
  const resources=monitor(()=>{if(!compact.hidden)refresh(true)});
  let tick=-Infinity,wasMoving=false;
  function refresh(force=false){
    if(compact.hidden||!motion.latest)return;
    const now=performance.now();
    const {active,last,stopMs,frame:f,batch}=motion.read();
    if(!force&&wasMoving===motion.moving&&now-tick<180&&!f.done)return;
    tick=now;wasMoving=motion.moving;
    const data=resources(force);
    const amount=data.requests?bytes(data.transfer):'—';
    put('rate',last?last.fps.toFixed(1):'—');
    put('pace',active?'移動中':last?'直前の移動':motion.moving?'計測中':'移動で計測');
    put('amount',amount);
    put('resolution',resolution(f.w,f.h));
    put('phase',f.still?(f.done?'完了 '+timing(stopMs??f.accumulationMs):
      f.samples===f.target?'追加読込中':f.samples+' / '+f.target):opt[f.mode]);
    if(!panel.open)return;
    if(!$('environment').textContent)put('environment',environment(navigator.userAgent,navigator.maxTouchPoints));
    put('render-mode',opt[f.mode]);
    put('viewport',resolution(innerWidth,innerHeight)+' CSS px  ·  DPR '+Number(devicePixelRatio.toFixed(2)));
    put('pixels',resolution(f.w,f.h)+' px');
    put('measured-fps',last?last.fps.toFixed(1)+' FPS  ·  '+last.meanMs.toFixed(1)+' ms':'連続した移動で計測');
    put('duration',last?last.intervals+' 区間  ·  '+timing(last.ms):'—');
    put('range',last?resolution(...last.small)+
      (last.small.join()===last.large.join()?'':' 〜 '+resolution(...last.large))+' px':'—');
    put('moving-geometry',last?digits(last.min)+(last.min===last.max?'':' 〜 '+digits(last.max))+' △':'—');
    put('still-samples',f.still?f.samples+' / '+f.target+' 回  ·  '+timing(f.accumulationMs):'移動中');
    put('settled',stopMs!==null?timing(stopMs):'—');
    put('triangles',mesh(f.triangles,f.calls));
    put('secondary',mesh(f.secondary.triangles,f.secondary.calls));
    put('submitted',digits(batch.triangles+batch.secondary)+' △');
    for(const id of ['transfer','encoded','decoded']){
      put(id,data.requests?bytes(data[id])+'  ·  '+digits(data[id])+' B':'取得不可');
    }
    put('cached',data.requests?data.zero+' / '+data.requests+' 件':'—');
    for(const [id,g] of Object.entries(data.groups)){
      const cells=$('data-'+id).cells;
      [String(g.requests),bytes(g.encoded),bytes(g.decoded)].forEach((s,j)=>{
        if(cells[j+1].textContent!==s)cells[j+1].textContent=s;
      });
    }
    put('limits',(data.overflow?'ブラウザの記録上限に達しました。 ':'')+
      (data.unknown?data.unknown+' 件はサイズ不明のため集計外です。':'')+
      (!data.requests?'この環境ではサイズを取得できません。':''));
  }
  function show(on){
    compact.hidden=!on;check.checked=on;
    key.setAttribute('aria-pressed',String(on));
    if(on)refresh(true);
  }
  const toggle=()=>show(compact.hidden);
  key.onclick=toggle;check.onchange=()=>show(check.checked);
  $('dismiss').onclick=()=>panel.close();
  compact.onclick=()=>{openPanel(panel);refresh(true)};
  show(new URLSearchParams(location.search).get('meter')==='1');
  return {
    toggle,
    frame(t,submitted,stats,mode){motion.frame(t,submitted,stats,mode);refresh()},
    done(){motion.done(performance.now());refresh(true)},
    clear(){motion.reset();tick=-Infinity},
    read:()=>({...motion.read(),data:resources(true)})
  };
}
