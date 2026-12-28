// Keep the sign convention of manual 03 choices. Do not make the
// current camera depend on having visited or configured experiment 02.
export const reversed=value=>value==='02';
export const wheelSign=reverse=>reverse?-1:1;
const byId=id=>document.getElementById(id);

export function directions(){
  const inputs=['axisX','axisY'].map(byId);
  const key=box=>'viewrawe03.'+box.id;
  const hint=byId('axis-hint'),notice=byId('axis-notice');
  let timer;
  function save(box){
    try{localStorage.setItem(key(box),box.checked?'02':'01')}
    catch{hint.textContent='このブラウザでは、開いている間だけ設定が有効です。'}
  }
  for(const box of inputs){
    try{box.checked=reversed(localStorage.getItem(key(box)))}
    catch{box.checked=false}
    box.onchange=()=>save(box);
  }
  const signs=()=>inputs.map(box=>wheelSign(box.checked));
  function flip(){
    for(const box of inputs){box.checked=!box.checked;save(box)}
    if(byId('help').open)return;
    const [x,y]=inputs.map(box=>box.checked);
    const label=x&&y?'左右・上下を反転':x?'左右を反転':y?'上下を反転':'標準';
    notice.textContent='2本指スクロール　'+label;
    notice.classList.add('show');
    clearTimeout(timer);
    timer=setTimeout(()=>notice.classList.remove('show'),1450);
  }
  byId('flip-axes').onclick=flip;
  return {signs,flip};
}

// Moving the mouse still gives a target for focusing. An idle camera
// needs no cursor, polling loop or render invalidation.
export function quietCursor(canvas){
  let delay;
  function hide(){
    clearTimeout(delay);
    canvas.classList.remove('pointing');
  }
  function aim(e){
    if(e.pointerType==='touch'||e.buttons)return hide();
    clearTimeout(delay);
    canvas.classList.add('pointing');
    delay=setTimeout(hide,1100);
  }
  for(const type of ['pointermove','pointerup'])canvas.addEventListener(type,aim);
  for(const type of ['pointerleave','pointercancel','pointerdown','wheel'])canvas.addEventListener(type,hide,{passive:true});
  window.addEventListener('blur',hide);
}

export function guide(dialog){
  const tabs=byId('guide-tabs'),body=dialog.querySelector('.guide-body');
  const buttons=[...tabs.querySelectorAll('[role=tab]')];
  const panels=buttons.map(b=>byId(b.getAttribute('aria-controls')));
  const compact=matchMedia('(max-width: 850px)');
  function choose(index,focus=false){
    const small=compact.matches;
    tabs.hidden=!small;
    for(const [i,b] of buttons.entries()){
      const selected=i===index,panel=panels[i];
      b.tabIndex=selected?0:-1;
      b.setAttribute('aria-selected',String(selected));
      panel.hidden=small&&!selected;
      if(small)panel.setAttribute('role','tabpanel');
      else panel.removeAttribute('role');
    }
    if(focus&&small)buttons[index].focus({preventScroll:true});
    body.scrollTop=0;
  }
  for(const [i,b] of buttons.entries()){
    b.onclick=()=>choose(i,true);
    b.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Home'||e.key==='End'||e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();
        choose(e.key==='Home'?0:e.key==='End'?1:1-i,true);
      }
    };
  }
  compact.addEventListener('change',()=>{
    const active=document.activeElement;
    const place=panels.findIndex(el=>el.contains(active));
    const wasTab=tabs.contains(active);
    choose(place<0?0:place);
    if(wasTab&&!compact.matches)byId('close').focus();
    else if(place>=0)active.scrollIntoView({block:'nearest'});
  });
  return ()=>{
    choose(0);
    dialog.showModal();
    body.scrollTop=0;
  };
}
