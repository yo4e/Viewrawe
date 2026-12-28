import {plates,destination,resolveView,splitAt,pairLoader} from './plates.js';

const el=id=>document.getElementById(id);
const picture=el('picture'),split=el('split'),list=el('list'),retry=el('retryPair');
const modes=Array.from(document.querySelectorAll('.mode button'));
const old=picture.querySelector('.old'),current=picture.querySelector('.current');
const progress=el('progress'),pair=el('pair');
let active=null;

function labels(){
  const width=picture.clientWidth,cut=width*split.valueAsNumber/100;
  const margin=width<650?94:120;
  old.hidden=cut<margin;
  current.hidden=width-cut<margin;
}
function setSplit(percent){
  const {x,label,mode}=splitAt(percent);
  split.value=String(x);
  split.setAttribute('aria-valuetext',label);
  picture.style.setProperty('--x',x+'%');
  if(x===0||x===100)picture.dataset.side=x===0?'new':'old';
  else delete picture.dataset.side;
  for(const button of modes)button.setAttribute('aria-pressed',String(+button.dataset.pos===mode));
  labels();
}
function ready(enabled){
  split.disabled=!enabled;
  for(const button of modes)button.disabled=!enabled;
}
async function read(url,side,item,signal){
  const img=new Image();
  img.alt='実験0'+(side+2)+'　'+item.title;
  img.draggable=false;
  img.decoding='async';
  const cancel=()=>img.removeAttribute('src');
  signal.addEventListener('abort',cancel,{once:true});
  try{
    img.src=url;
    await img.decode();
    if(img.naturalWidth!==1440||img.naturalHeight!==900)throw Error('Unexpected plate dimensions');
    return img;
  }finally{
    signal.removeEventListener('abort',cancel);
  }
}
const load=pairLoader(read,images=>{
  pair.replaceChildren(...images);
  ready(true);
  progress.textContent='';
  picture.setAttribute('aria-busy','false');
},()=>{
  retry.hidden=false;
  progress.textContent='比較画像を読み込めませんでした';
  picture.setAttribute('aria-busy','false');
});

function reveal(anchor){
  const box=list.getBoundingClientRect(),a=anchor.getBoundingClientRect();
  const right=box.left+list.clientWidth,bottom=box.top+list.clientHeight;
  if(a.left<box.left)list.scrollLeft+=a.left-box.left;
  else if(a.right>right)list.scrollLeft+=a.right-right;
  if(a.top<box.top)list.scrollTop+=a.top-box.top;
  else if(a.bottom>bottom)list.scrollTop+=a.bottom-bottom;
}
function show(index,updateURL=true,focus=false){
  const item=destination(index);
  if(focus)anchors[item.i].focus({preventScroll:true});
  if(item.i===active?.i&&retry.hidden)return;
  if(active)anchors[active.i].removeAttribute('aria-current');
  active=item;
  const anchor=anchors[item.i];
  anchor.setAttribute('aria-current','true');
  el('enter').href=item.enter;
  el('enter').setAttribute('aria-label',item.title+'から実験03の書斎に入る');
  for(const [side,id] of ['large02','large03'].entries()){
    el(id).href=item.images[side];
    el(id).setAttribute('aria-label','実験0'+(side+2)+'の「'+item.title+'」を原寸で開く');
  }
  el('count').textContent=el('mobileCount').textContent=String(item.i+1).padStart(2,'0')+' / '+plates.length;
  el('title').textContent=item.title;
  el('text').textContent=item.note;
  document.title=item.title+'を見比べる　|　Viewrawe 02・03';
  if(updateURL){
    try{history.replaceState(history.state,'',item.compare)}catch{}
  }
  retry.hidden=true;
  ready(false);
  picture.setAttribute('aria-busy','true');
  pair.replaceChildren();
  progress.textContent='画像を読み込んでいます';
  reveal(anchor);
  load(item);
}

const anchors=plates.map((_,i)=>{
  const item=destination(i);
  const a=document.createElement('a'),thumbnail=document.createElement('span');
  thumbnail.setAttribute('aria-hidden','true');
  thumbnail.style.backgroundPosition=(item.slot%6)*20+'% '+Math.floor(item.slot/6)*100/6+'%';
  a.href=item.compare;
  a.append(thumbnail,item.title);
  a.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    show(i);
  });
  list.append(a);
  return a;
});

list.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  const i=anchors.indexOf(event.target);
  if(i<0)return;
  const to={ArrowRight:i+1,ArrowLeft:i-1,ArrowDown:i+1,ArrowUp:i-1,Home:0,End:plates.length-1};
  if(!Object.hasOwn(to,event.key))return;
  event.preventDefault();
  show(to[event.key],true,true);
});
el('prev').onclick=()=>show(active.i-1);
el('next').onclick=()=>show(active.i+1);
split.oninput=()=>setSplit(split.valueAsNumber);
for(const button of modes)button.onclick=()=>setSplit(Number(button.dataset.pos));
retry.onclick=()=>{
  anchors[active.i].focus({preventScroll:true});
  show(active.i,false);
};
function fromURL(){show(resolveView(new URL(location.href)),false)}
addEventListener('popstate',fromURL);
addEventListener('hashchange',fromURL);
addEventListener('resize',()=>{
  labels();
  reveal(anchors[active.i]);
});
setSplit(50);
fromURL();
