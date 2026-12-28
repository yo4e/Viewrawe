import {readings} from './readings.js';
import {webGL,build} from './engine.js';
import {room} from './scene.js';
import {Film} from './film.js';
import {views,Navigation} from './navigation.js';
import {catalog} from './atlas.js';
import {plates} from './plates.js';
import {short} from './views.js';
import {Quality} from '../src/quality.js';

const $=s=>document.querySelector(s);
const loading=$('#loading'), canvas=$('canvas');
const stage=s=>$('#stage').textContent=s;
const next=()=>new Promise(requestAnimationFrame);
function failed(e){
  console.error(e);loading.classList.remove('done');
  stage('書斎を開けませんでした。WebGL 2 と通信環境をご確認ください。');
  $('.track').hidden=true;$('#retry').hidden=false;
  $('#retry').onclick=()=>location.reload();
}
async function open(){
  performance.mark('boot');
  const start=performance.now(),r=webGL(canvas);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();failed('WebGL context lost');
  });
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  stage('素材を読み込んでいます');
  await next();
  const world=await build(r,room,stage);
  const film=new Film(r,world),quality=new Quality(world.small);
  const dlg=$('#help'),atlas=$('#atlas'),buttons=new Map(),details=$('#readings');
  const counters=readings(panel=>{nav.cancel();if(!ui.open())panel.showModal()});
  let loaded=false,selected='';
  for(const id of ['axisX','axisY']){
    const box=document.getElementById(id);
    try{box.checked=(localStorage.getItem('viewrawe03.'+id)??localStorage.getItem('viewrawe02.'+id))==='01'}catch{}
    box.onchange=()=>{try{localStorage.setItem('viewrawe03.'+id,box.checked?'01':'02')}catch{}};
  }
  $('#lens').onchange=e=>{film.aperture=Number(e.target.value);wake()};
  const ui={
    orbit:()=>$('#orbit').getAttribute('aria-pressed')==='true',
    signs:()=>[$('#axisX').checked?1:-1,$('#axisY').checked?1:-1],
    focus(x,y){
      const el=$('#focus');el.style.left=x+'px';el.style.top=y+'px';
      el.animate([{opacity:1,transform:'scale(1.2)'},{opacity:1,transform:'scale(.75)',offset:.36},{opacity:0,transform:'scale(.75)'}],{duration:590});
    },
    pose(key,mag,inspect){
      $('#orbit').hidden=!inspect;
      if(loaded&&key&&key!==selected){
        $('#intro').classList.add('done');
        try{
          const url=new URL(location.href);
          if(!url.searchParams.has('lab')){
            url.hash='';url.searchParams.set('view',key);
            history.replaceState(history.state,'',url);
          }
        }catch{}
      }
      selected=key;
      for(const [k,b] of buttons)if(b.getAttribute('aria-pressed')!==String(key===k))b.setAttribute('aria-pressed',String(key===k));
      const label=Number(mag.toFixed(1))+'×';
      if($('#times').textContent!==label)$('#times').textContent=label;
    },
    open:()=>dlg.open||atlas.open||details.open,
    metrics:()=>{
      if(document.body.classList.contains('clean')){
        ui.hide();
        if(!$('#meter').hidden)return;
      }
      counters.toggle();
    },
    help:()=>{
      nav.cancel();
      const item=plates.find(p=>p[0]===nav.preset);
      $('#compare').href='03/compare.html'+(item?'?view='+item[0]:'');
      if(!ui.open())dlg.showModal();
    },
    catalog:()=>{nav.cancel();if(!ui.open())browse(nav.preset)},
    hide:()=>{
      const clean=document.body.classList.toggle('clean');
      $('#clean').setAttribute('aria-label',clean?'操作表示を戻す':'操作表示を隠す');
      $('#clean').title=clean?'操作表示を戻す（H）':'表示を隠す（H）';
    }
  };
  for(const [key,label] of Object.entries(short)){
    const b=document.createElement('button');b.textContent=label;b.id='view-'+key;
    b.onclick=()=>nav.select(key);$('nav').append(b);buttons.set(key,b);
  }
  let requested=false,dirty=false,sample=0,deadline=0,last=0,prevMotion=false;
  let status={},first=true,run=0,planned=-1,stillStart=0,readyMs=0;
  function schedule(){if(!requested){requested=true;requestAnimationFrame(draw)}}
  function wake(){
    world.landscape.cancel();
    if(!dirty){run++;sample=0}
    status.done=false;dirty=true;deadline=performance.now()+130;schedule();
  }
  const nav=new Navigation(canvas,world,wake,ui);
  const browse=catalog(atlas,key=>nav.select(key));
  $('#gallery').onclick=ui.catalog;
  canvas.addEventListener('pointerdown',()=>$('#intro').classList.add('done'),{once:true});
  $('nav').addEventListener('click',()=>$('#intro').classList.add('done'),{once:true});
  for(const b of document.querySelectorAll('[data-pose]')){
    b.onclick=()=>{dlg.close();nav.select(b.dataset.pose)};
  }
  const entry=new URLSearchParams(location.search).get('view')||location.hash.slice(1);
  if(Object.hasOwn(views,entry))nav.select(entry);
  loaded=true;
  $('#orbit').onclick=()=>{
    $('#orbit').setAttribute('aria-pressed',String(!ui.orbit()));
    $('#orbit').title=ui.orbit()?'ドラッグで見回す操作に戻す':'つかんだ場所を中心に回り込む';
  };
  $('#closer').onclick=()=>nav.zoom(1.35);
  $('#wider').onclick=()=>nav.zoom(1/1.35);
  $('#times').onclick=()=>nav.zoom(1/nav.magnification);
  $('#info').onclick=ui.help;$('#clean').onclick=ui.hide;$('#close').onclick=()=>dlg.close();
  for(const box of [dlg,atlas,details])box.onclick=e=>{if(e.target===box){
    const a=box.getBoundingClientRect();
    if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)box.close();
  }};
  $('#quality').onchange=e=>{quality.mode=e.target.value;wake()};
  let portrait=innerWidth/innerHeight<.88;
  addEventListener('resize',()=>{
    const next=innerWidth/innerHeight<.88;
    if((next!==portrait||nav.preset==='folded')&&nav.preset&&!nav.changed)nav.select(nav.preset);
    else wake();
    portrait=next;
  });
  addEventListener('online',()=>{
    if(world.landscape.stats.failed){world.landscape.retry();wake()}
  });
  document.addEventListener('visibilitychange',()=>{
    counters.clear();prevMotion=false;last=0;
    if(!document.hidden)wake();
  });
  function draw(now){
    requested=false;
    if(document.hidden||r.getContext().isContextLost())return;
    const delta=last?now-last:16.67;last=now;
    const walking=nav.walk(Math.min(.06,delta*.001));
    const moving=dirty||walking;
    if(moving&&prevMotion)quality.observe(delta);
    prevMotion=moving;dirty=false;
    const still=!moving&&now>=deadline;
    // A trackpad can submit input at a lower rate than the display.
    // Leave the timing interval open across empty callbacks. Only count
    // drawn views, then close the interval on the first still sample.
    if(!moving&&!still){schedule();return}
    if(still&&!sample)stillStart=performance.now();
    const [w,h,count]=quality.limits(innerWidth,innerHeight,devicePixelRatio,still);
    const target=still&&film.aperture&&nav.inspection?
      (quality.mode==='high'?48:quality.mode==='light'?8:world.small?15:24):count;
    if(still&&!sample&&planned!==run){
      planned=run;
      const c=world.camera;
      c.aspect=w/h;c.updateProjectionMatrix();c.updateMatrixWorld();
      world.landscape.plan(world,w,h,quality.mode!=='light',changed=>{
        if(changed){
          // Never mix the base and the detailed panorama within a
          // single accumulation. Keep the base visible while loading.
          sample=0;status.done=false;schedule();
        }else if(sample>=target){status.done=true;counters.done()}
      });
    }
    if(first)performance.mark('firstDraw');
    world.state.aperture.value=film.lens?film.aperture:0;
    film.lightPreview=quality.mode==='light';
    const stats=film.expose(w,h,still?sample:0,still,target,moving?delta:0);
    if(first)performance.mark('firstSubmit');
    if(still)sample++;
    status={...stats,knots:world.rugPile.stats.knots,ends:world.tails.stats.ends,rugHair:world.rugPile.stats.hairs,rugTriangles:world.rugPile.stats.triangles,fluff:world.weave.stats.hairs,loops:world.weave.stats.stitches,loopTriangles:world.weave.stats.triangles,run,target,scale:quality.scale,done:still&&sample>=target&&!world.landscape.pending,
      frameAt:now,interval:delta,readyMs,accumulationMs:still?performance.now()-stillStart:0};
    counters.frame(now,performance.now(),status,quality.mode);
    if(first){
      first=false;
      requestAnimationFrame(()=>{
        performance.mark('previewReady');
        readyMs=performance.now()-start;
        loading.classList.add('done');
        setTimeout(()=>$('#intro').classList.add('done'),6500);
      });
    }
    if(!still||sample<target)schedule();
  }
  // Opt-in instrumentation used for the reproducible trials in docs/REPORT-03.md.
  if(new URLSearchParams(location.search).has('lab')){
    window.lab={world,nav,film,quality,wake,get measurement(){return counters.read()},get stats(){return {...status,readyMs}},
      configure({bedDetail=1,combing=1,turning=1,opal=1,valleyDetail=1,adapt=1,paneOptics=1,bark=1,tissue=1,lip=1,displayLayer=1,monitor=1,handling=1,gi=1,sourceScale=1,sunGloss=1,coating=1,detail=1,contact=1,horizon=1,pathContact=1,pile=1,fibres=1,yarn=1,knots=1,cull=true,occlusion=16,quadrature=1,precision=1,motion=film.recommended,refresh=2,ground=1,meadowDetail=1,lens=true,receiver=1,closeLight=1,optics=1,varnish=1,aggregate=1,inclusionDepth=1,relief=1,finish=1,curve=1,stock=1,flare=1,surface=1,mirror=1,autoEV=1,bend=1,glazeArt=1,crazing=1,translucent=1,kernels=1,figure=1,solidGrain=1,letter=1,slots=1,variegated=1,resin=1,secondaryGlass=1,recurrence=1,dispersion=1}={}){
        world.state.bedDetail.value=bedDetail;
        world.state.combing.value=combing;
        world.state.opal.value=opal;world.state.turning.value=turning;
        world.state.valleyDetail.value=valleyDetail;film.U.adapt.value=adapt;world.state.paneOptics.value=paneOptics;world.state.displayLayer.value=displayLayer;
        world.state.monitor.value=monitor;world.state.handling.value=handling;
        world.state.sourceScale.value=sourceScale;world.state.sunGloss.value=sunGloss;world.state.coating.value=coating;
        world.state.rugDetail.value=knots;world.state.threadDetail.value=yarn;world.state.fibres.value=fibres;world.state.pile.value=pile;world.state.gi.value=gi;world.state.detail.value=detail;
        world.state.bark.value=bark;world.state.tissue.value=tissue;world.state.lip.value=lip;world.state.receiver.value=receiver;world.state.closeLight.value=closeLight;world.state.optics.value=optics;world.state.aggregate.value=aggregate;world.state.varnish.value=varnish;world.state.inclusionDepth.value=inclusionDepth;world.state.relief.value=relief;
        world.state.kernels.value=kernels;world.state.crazing.value=crazing;world.state.translucent.value=translucent;world.state.glazeArt.value=glazeArt;world.state.bend.value=bend;world.state.figure.value=figure;world.state.slots.value=slots;world.state.variegated.value=variegated;world.state.letter.value=letter;world.state.solidGrain.value=solidGrain;world.state.resin.value=resin;
        world.state.secondaryGlass.value=secondaryGlass;world.state.recurrence.value=recurrence;world.state.dispersion.value=dispersion;world.state.mirror.value=mirror;world.state.surface.value=surface;
        world.state.finish.value=finish;film.U.curve.value=curve;film.U.stock.value=stock;film.U.flare.value=flare;film.U.autoEV.value=autoEV;
        film.U.contact.value=contact;film.U.horizon.value=horizon;film.U.pathContact.value=pathContact;world.masks.limit=occlusion;world.state.ground.value=ground;world.state.meadowDetail.value=meadowDetail;world.state.freshEye.value=refresh;film.precision=precision;film.motion=motion;film.quadrature=quadrature;film.cull=cull;film.lens=lens;wake();
      }
    };
  }
  stage('書斎に入ります');
}
export const started=open();
