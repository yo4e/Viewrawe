import {sections,views} from './views.js';

// One image for the picker, requested only when it is opened. Links
// also work with a new tab. The scene is always rendered from geometry.
export function catalog(element,select){
  const grid=element.querySelector('.collection');
  const links=new Map();
  const entries=Object.values(sections).flat();
  for(const [name,items] of Object.entries(sections)){
    const section=document.createElement('section');
    const title=document.createElement('h2');
    title.textContent=name;section.append(title);
    for(const key of items){
      const b=document.createElement('a');
      b.dataset.view=key;
      b.href='03/?view='+key;
      const index=entries.indexOf(key);
      const frame=document.createElement('span');
      frame.setAttribute('aria-hidden','true');
      frame.style.backgroundSize='600% 700%';
      frame.style.backgroundPosition=(index%6)*20+'% '+Math.floor(index/6)*100/6+'%';
      b.append(frame,views[key][0]);
      b.onclick=e=>{
        if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button)return;
        e.preventDefault();element.close();select(key);
      };
      links.set(key,b);
      section.append(b);
    }
    grid.append(section);
  }
  const close=element.querySelector('button');
  close.onclick=()=>element.close();
  return key=>{
    if(element.open)return;
    for(const [name,link] of links)link.setAttribute('aria-current',String(key===name));
    element.showModal();
    const active=links.get(key);
    if(active)active.scrollIntoView({block:'center'});
    else grid.scrollTop=0;
  };
}
