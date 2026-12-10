(()=>{'use strict';
const media=matchMedia('(prefers-reduced-motion: reduce)');
const get=(e)=>e.target instanceof Element?e.target.closest('.hcar-s .exh'):null;
let active=null,loader,instance=null,mount=null,observer=null,clearTimer=0,serial=0,last=0,x=.5,y=.4,touch=false,emit=()=>{};
const canRun=()=>!media.matches&&!document.hidden;
function stop(){
 serial++;clearTimeout(clearTimer); observer?.disconnect();observer=null;
 instance?.remove();instance=null;mount?.remove();mount=null;emit=()=>{};
 if(active){active.removeAttribute('data-poster-active');for(const k of ['--poster-rx','--poster-ry','--poster-x','--poster-y'])active.style.removeProperty(k);}
 active=null;last=0;touch=false;
}
function load(){
 if(window.p5)return Promise.resolve(window.p5);
 if(!loader)loader=new Promise((resolve,reject)=>{
  const tag=document.createElement('script'); tag.src='https://cdn.jsdelivr.net/npm/p5@1.11.3/lib/p5.min.js';
  tag.onload=()=>window.p5?resolve(window.p5):reject(Error('p5 unavailable'));tag.onerror=reject;document.head.append(tag);
 });
 return loader;
}
function start(card){
 if(active===card)return;
 stop();active=card;const token=serial;
 card.setAttribute('data-poster-active','');
 load().then(P5=>{
  if(serial!==token||active!==card||!card.isConnected||!canRun())return;
  mount=document.createElement('span');mount.className='poster-lab-canvas';mount.setAttribute('aria-hidden','true');card.append(mount);
  instance=new P5(p=>{
   let points=[];
   emit=(xx,yy,k)=>{for(let i=0;i<k&&points.length<64;i++)points.push({x:xx,y:yy,vx:p.random(-.105,.105),vy:p.random(-.135,.055),life:p.random(250,560),age:0,r:p.random(1.4,3.2),gold:p.random()<.27});};
   p.setup=()=>{p.pixelDensity(Math.min(devicePixelRatio,1.5));p.createCanvas(Math.max(1,card.clientWidth),Math.max(1,card.clientHeight));p.frameRate(45);p.noStroke();emit(x,y,8);};
   observer=new ResizeObserver(()=>{if(p.canvas&&card.isConnected)p.resizeCanvas(Math.max(1,card.clientWidth),Math.max(1,card.clientHeight));});observer.observe(card);
   p.draw=()=>{
    if(!card.isConnected||!canRun()){stop();return;}
    const ms=Math.min(42,p.deltaTime||16);p.clear();points=points.filter(d=>d.age<d.life);
    for(const d of points){
     d.age+=ms;d.x+=d.vx*ms/1000;d.y+=d.vy*ms/1000;const a=Math.max(0,1-d.age/d.life);
     p.fill(...(d.gold?[255,226,166]:[223,174,255]),42*a);p.circle(d.x*p.width,d.y*p.height,d.r*5);
     p.fill(...(d.gold?[255,241,196]:[249,229,255]),220*a);p.circle(d.x*p.width,d.y*p.height,d.r);
    }
    if(!points.length)p.noLoop();
   };
  },mount);
 }).catch(()=>{/* Keep the lightweight CSS effect if the library cannot load. */});
}
function point(e,card,n){
 const box=card.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v));
 x=clamp((e.clientX-box.left)/Math.max(1,box.width));y=clamp((e.clientY-box.top)/Math.max(1,box.height));
 card.style.setProperty('--poster-x',(x*100).toFixed(1)+'%');card.style.setProperty('--poster-y',(y*100).toFixed(1)+'%');
 card.style.setProperty('--poster-rx',((.5-y)*7).toFixed(2)+'deg');card.style.setProperty('--poster-ry',((x-.5)*9).toFixed(2)+'deg');
 if(n){emit(x,y,n);instance?.loop();}
}
document.addEventListener('pointermove',e=>{
 if(!canRun()||e.pointerType==='touch')return;
 const card=get(e); if(!card){if(active&&!touch)stop();return;}
 if(performance.now()-last<28&&active===card)return;
 start(card);last=performance.now();point(e,card,4);
},{passive:true});
document.addEventListener('pointerout',e=>{if(active&&!touch&&active.contains(e.target)&&!(e.relatedTarget instanceof Node&&active.contains(e.relatedTarget)))stop();},{passive:true});
document.addEventListener('pointerdown',e=>{
 const card=get(e);if(!card||!canRun())return;
 start(card);touch=e.pointerType==='touch';point(e,card,13);
 if(touch){clearTimeout(clearTimer);clearTimer=setTimeout(stop,650);}
},{passive:true});
document.addEventListener('pointercancel',stop,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
media.addEventListener('change',()=>{if(media.matches)stop();});
})();
