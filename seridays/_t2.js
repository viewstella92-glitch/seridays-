const iso=d=>{const x=new Date(d.getTime()+7*3600e3);return x.toISOString().slice(0,10)};const T=iso(new Date());const nowHM=()=>{const x=new Date(Date.now()+7*3600e3);return x.toISOString().slice(11,16)};
/* ===== Auto episode data: TMDB (via /api/tmdb) + TVmaze + AniList ===== */
const IMG='https://image.tmdb.org/t/p/';
const pic=s=>s&&(s.img||s.poster)||'';
const jget=(u,o)=>fetch(u,o).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
const hm=x=>String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0');
const at=ms=>{const x=new Date(ms);return{d:iso(x),t:hm(x)}};
function epsInfo(eps,hint){const D=eps.filter(e=>e.d).sort((a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||''))),nw=nowHM();
 const rel=D.filter(e=>e.d<T||(e.d===T&&(!e.t||e.t<=nw))).length,up=D.slice(rel),next=up[0]?up[0].d:'',time=up[0]&&up[0].t||'';
 const days=[...new Set(up.slice(0,10).map(e=>new Date(e.d+'T00:00:00').getDay()))].sort((a,b)=>a-b),per=next?up.filter(e=>e.d===next).length:0;
 const total=Math.max(hint||0,eps.length,rel,1);return{total,released:Math.min(rel,total),next,time,days,per}}
const TMDB=(p,q={})=>jget('https://seridays-git-linktest-viewstella92-glitchs-projects.vercel.app/api/tmdb?'+new URLSearchParams({p,language:'th-TH',...q}));
let TMDB_OK=null;
const tmKind=x=>x.media_type==='movie'?'movie':((x.genre_ids||[]).includes(16)&&x.original_language==='ja'?'anime':'series');
async function sTmdb(q,lang){if(TMDB_OK===false)return[];try{const r=await TMDB('/search/multi',{query:q,include_adult:'false',...(lang?{language:lang}:{})});TMDB_OK=true;
 return(r.results||[]).filter(x=>x.media_type==='tv'||x.media_type==='movie').slice(0,10).map(x=>({src:'tmdb',id:x.media_type+'/'+x.id,alt:[x.original_name,x.original_title].filter(Boolean),title:x.name||x.title,orig:x.original_name||x.original_title,year:(x.first_air_date||x.release_date||'').slice(0,4),img:x.poster_path?IMG+'w185'+x.poster_path:'',kind:tmKind(x),sub:[x.media_type==='movie'?'หนัง':'ซีรีส์',(x.origin_country||[]).join(',')||x.original_language].filter(Boolean).join(' • ')}))}
 catch(e){if(/HTTP 50[23]/.test(e.message))TMDB_OK=false;return[]}}
const provTH=o=>{try{const r=(o['watch/providers']||{}).results||{},t=r.TH||r.US||{};return((t.flatrate||t.free||t.ads||[])[0]||{}).provider_name||''}catch(e){return''}};
async function gTmdb(id,se){const[t,n]=String(id).split('/');
 if(t==='movie'){const m=await TMDB('/movie/'+n,{append_to_response:'watch/providers'});return{title:m.title,orig:m.original_title,genre:(m.genres||[]).map(g=>g.name).join(', '),country:(m.origin_country||[])[0]||'',img:m.poster_path?IMG+'w780'+m.poster_path:'',poster:m.poster_path?IMG+'w342'+m.poster_path:'',dur:m.runtime||120,kind:'movie',bd:m.backdrop_path?IMG+'w1280'+m.backdrop_path:'',total:1,released:m.release_date&&m.release_date<=T?1:0,next:'',time:'',days:[],per:0,plat:provTH(m),seasons:null,se:null}}
 const s=await TMDB('/tv/'+n,{append_to_response:'watch/providers'}),seas=(s.seasons||[]).filter(x=>x.season_number>0);
 const base={bd:s.backdrop_path?IMG+'w1280'+s.backdrop_path:'',title:s.name,orig:s.original_name,country:(s.origin_country||[])[0]||'',genre:(s.genres||[]).map(g=>g.name).join(', '),img:s.poster_path?IMG+'w780'+s.poster_path:'',poster:s.poster_path?IMG+'w342'+s.poster_path:'',dur:(s.episode_run_time||[])[0]||45,kind:(s.origin_country||[]).includes('JP')&&(s.genres||[]).some(g=>g.id===16)?'anime':'series',plat:provTH(s)||((s.networks||[])[0]||{}).name||'',seasons:seas.length>1?seas.map(x=>({n:x.season_number,c:x.episode_count,d:x.air_date||''})):null};
 if(se===0){const L=s.last_episode_to_air,N=s.next_episode_to_air,LS=L&&seas.find(x=>x.season_number===L.season_number),aired=L?(LS&&L.episode_number>LS.episode_count?L.episode_number:seas.filter(x=>x.season_number<L.season_number).reduce((a,x)=>a+x.episode_count,0)+L.episode_number):0,total=Math.max(s.number_of_episodes||0,aired,1),nx=N&&N.air_date||'';return{...base,se:0,total,released:Math.min(aired,total),next:nx,time:'',days:nx?[new Date(nx+'T00:00:00').getDay()]:[],per:nx?1:0}}
 const sn=(se&&se>0?se:0)||((s.next_episode_to_air||s.last_episode_to_air||{}).season_number)||(seas.length?seas[seas.length-1].season_number:1);
 const S=await TMDB('/tv/'+n+'/season/'+sn).catch(()=>({episodes:[]})),E=S.episodes||[];
 const info=epsInfo(E.map(e=>({d:e.air_date||'',t:''})),(seas.find(x=>x.season_number===sn)||{}).episode_count);
 const jp=(s.origin_country||[]).includes('JP')&&(s.genres||[]).some(g=>g.id===16);
 return{...info,bd:s.backdrop_path?IMG+'w1280'+s.backdrop_path:'',title:s.name,orig:s.original_name,country:(s.origin_country||[])[0]||'',genre:(s.genres||[]).map(g=>g.name).join(', '),img:s.poster_path?IMG+'w780'+s.poster_path:'',poster:s.poster_path?IMG+'w342'+s.poster_path:'',dur:(s.episode_run_time||[])[0]||(E.find(e=>e.runtime)||{}).runtime||45,kind:jp?'anime':'series',plat:provTH(s)||((s.networks||[])[0]||{}).name||'',seasons:seas.length>1?seas.map(x=>({n:x.season_number,c:x.episode_count,d:x.air_date||''})):null,se:sn}}
const chName=s=>((s.webChannel||s.network)||{}).name||'';
async function sTvm(q){const r=await jget('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q));
 return r.slice(0,8).map(({show:s})=>({src:'tvmaze',id:s.id,title:s.name,year:(s.premiered||'').slice(0,4),img:s.image?s.image.medium:'',kind:s.type==='Animation'&&s.language==='Japanese'?'anime':'series',sub:['ซีรีส์',s.language,chName(s)].filter(Boolean).join(' • ')}))}
async function gTvm(id,se){const s=await jget('https://api.tvmaze.com/shows/'+id+'?embed%5B%5D=episodes&embed%5B%5D=seasons'),E=((s._embedded||{}).episodes||[]).filter(e=>e.number!=null),seas=[...new Set(E.map(e=>e.season))];
 const sn=se===0?0:(se||seas[seas.length-1]||1),mine=seas.length>1&&sn!==0?E.filter(e=>e.season===sn):E,so=((s._embedded||{}).seasons||[]).find(x=>x.number===sn);
 const info=epsInfo(mine.map(e=>e.airstamp?at(e.airstamp):{d:e.airdate||'',t:''}),so&&so.episodeOrder);
 return{...info,title:s.name,orig:'',country:(((s.network||s.webChannel)||{}).country||{}).code||'',genre:(s.genres||[]).join(', '),img:s.image?s.image.original:'',poster:s.image?s.image.medium:'',dur:s.averageRuntime||s.runtime||45,kind:s.type==='Animation'&&s.language==='Japanese'?'anime':'series',plat:chName(s),seasons:seas.length>1?seas.map(n=>({n,c:E.filter(e=>e.season===n).length})):null,se:sn}}
const ANI=(query,variables)=>jget('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query,variables})}).then(r=>r.data);
async function sAni(q){const d=await ANI('query($q:String){Page(perPage:6){media(search:$q,type:ANIME,sort:SEARCH_MATCH){id format title{romaji english native} synonyms startDate{year} coverImage{medium} episodes}}}',{q});
 return d.Page.media.map(m=>({src:'anilist',id:m.id,alt:[m.title.romaji,m.title.english,m.title.native,...(m.synonyms||[])].filter(Boolean),title:m.title.english||m.title.romaji,year:m.startDate.year||'',img:m.coverImage.medium,kind:m.format==='MOVIE'?'movie':'anime',sub:['อนิเมะ',m.format,m.episodes?m.episodes+' ตอน':''].filter(Boolean).join(' • ')}))}
async function gAni(id){const d=await ANI('query($id:Int){Media(id:$id){title{romaji english native} format status episodes duration countryOfOrigin genres coverImage{medium large extraLarge} bannerImage nextAiringEpisode{episode} airingSchedule(perPage:60){nodes{airingAt episode}} externalLinks{site type}}}',{id}),m=d.Media;
 const nodes=((m.airingSchedule||{}).nodes||[]).map(n=>({e:n.episode,...at(n.airingAt*1000)})),mv=m.format==='MOVIE';
 const total=mv?1:(m.episodes||Math.max(0,...nodes.map(n=>n.e))||1),released=mv?(m.status==='NOT_YET_RELEASED'?0:1):(m.nextAiringEpisode?m.nextAiringEpisode.episode-1:(m.status==='NOT_YET_RELEASED'?0:total));
 const up=nodes.filter(n=>n.e>released).sort((a,b)=>a.e-b.e),next=up[0]?up[0].d:'';
 return{bd:m.bannerImage||'',title:m.title.english||m.title.romaji,orig:m.title.native||'',country:m.countryOfOrigin||'JP',genre:(m.genres||[]).join(', '),img:m.coverImage.extraLarge||m.coverImage.large,poster:m.coverImage.large,dur:m.duration||(mv?100:24),kind:mv?'movie':'anime',total:Math.max(total,released),released,next,time:up[0]?up[0].t:'',days:[...new Set(up.slice(0,8).map(n=>new Date(n.d+'T00:00:00').getDay()))].sort((a,b)=>a-b),per:next?up.filter(n=>n.d===next).length:0,plat:((m.externalLinks||[]).find(l=>l.type==='STREAMING')||{}).site||'',seasons:null,se:null}}
async function metaSearch(q,kind){const A=sAni(q).catch(()=>[]),M=sTmdb(q),V=kind==='movie'?Promise.resolve([]):sTvm(q).catch(()=>[]);
 const[a,m,v]=await Promise.all([A,M,V]),R=kind==='anime'?[a,m,v]:[m,v,a],out=[],seen=new Set(),mx=Math.max(0,...R.map(r=>r.length));
 for(let i=0;i<mx;i++)R.forEach(r=>{const x=r[i];if(!x)return;const k=String(x.title).toLowerCase().replace(/\W/g,'')+'|'+x.year;if(seen.has(k))return;seen.add(k);out.push(x)});return out.slice(0,16)}
const metaGet=(src,se)=>src.p==='tmdb'?gTmdb(src.id,se):src.p==='tvmaze'?gTvm(src.id,se):gAni(src.id);
const SRCN={tmdb:'TMDB',tvmaze:'TVmaze',anilist:'AniList'};
async function thumb(u){if(!u)return'';try{const im=await new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=no;i.src=u});const sc=Math.min(1,220/im.width),c=document.createElement('canvas');c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.62)}catch(e){return u}}
function mergeMeta(x,d){const sn=x.src&&x.src.se>0&&d.seasons?d.seasons.find(z=>z.n>x.src.se):null,ns=sn?(x.ns&&x.ns.n===sn.n?{...x.ns,d:sn.d,c:sn.c}:{n:sn.n,d:sn.d,c:sn.c}):x.ns||null;const bad=d.total<x.watched,released=bad?Math.max(x.released,x.watched):Math.max(d.released,Math.min(x.watched,d.total)),total=bad?Math.max(x.total,released):Math.max(d.total,released,x.watched),gained=released-x.released;
 return{...x,total,released,next:released>=total?'':d.next,time:d.time||(d.next?x.time:''),days:released>=total?[]:(d.days.length?d.days:x.days),per:d.per||(d.next?Math.max(1,x.per||1):x.per),img:x.img||d.img,bd:x.bd||d.bd||'',ns,mt:T,...(gained>0?{rd:T,ra:gained}:{}),...(x.status==='Waiting'&&released>=total?{status:'Watching',ar:T}:{}),...(x.status==='Completed'&&x.watched<total?{status:'Watching'}:{})}}
function applyMeta(p,d,src,isNew){return{...p,title:isNew?d.title:(p.title||d.title),orig:d.orig||p.orig,country:d.country||p.country,genre:d.genre||p.genre,img:d.img||p.img,bd:d.bd||p.bd||'',poster:p.poster&&!isNew?p.poster:(d.poster||p.poster),kind:d.kind,total:Math.max(d.total,p.watched),released:Math.max(d.released,Math.min(p.watched,d.total)),watched:Math.min(p.watched,Math.max(d.total,p.watched)),next:d.next,time:d.time,days:d.days,per:d.per||(d.kind==='movie'?0:1),dur:d.dur||p.dur,plat:p.plat||d.plat,src:{p:src.p,id:src.id,se:d.se},mt:T}}
/* ===== Show extras: where to watch, episodes, synopsis, cast, trailer, similar ===== */
const XC={};
const strip=t=>String(t||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#039;/g,"'").trim();
const uniq=(a,k)=>a.filter((x,i)=>a.findIndex(y=>y[k]===x[k])===i);
async function getExtra(src){const key=src.p+':'+src.id;if(XC[key])return XC[key];let r=null;
 if(src.p==='tmdb'){const[t,n]=String(src.id).split('/'),o=await TMDB('/'+t+'/'+n,{append_to_response:'credits,videos,recommendations,watch/providers',include_video_language:'th,en,ko,zh,ja,null'});
  let ov=o.overview;if(!ov){try{ov=(await TMDB('/'+t+'/'+n,{language:'en-US'})).overview}catch(e){}}
  const pv=((o['watch/providers']||{}).results||{}).TH||null,vid=((o.videos||{}).results||[]).find(v=>v.site==='YouTube'&&(v.type==='Trailer'||v.type==='Teaser'));
  r={ov,tr:vid?'https://www.youtube.com/watch?v='+vid.key:'',seas:(o.seasons||[]).filter(x=>x.season_number>0).map(x=>({n:x.season_number,c:x.episode_count})),
   cast:((o.credits||{}).cast||[]).slice(0,12).map(c=>({n:c.name,c:c.character,p:c.profile_path?IMG+'w185'+c.profile_path:''})),
   prov:pv?{link:pv.link,list:uniq([...(pv.flatrate||[]),...(pv.free||[]),...(pv.ads||[])],'provider_id').map(x=>({n:x.provider_name,l:IMG+'w92'+x.logo_path})),buy:!!((pv.rent||[]).length||(pv.buy||[]).length)}:null,
   rec:((o.recommendations||{}).results||[]).filter(x=>x.poster_path).slice(0,14).map(x=>({src:'tmdb',id:(x.media_type||t)+'/'+x.id,title:x.name||x.title,img:IMG+'w342'+x.poster_path,year:(x.first_air_date||x.release_date||'').slice(0,4),kind:x.media_type==='movie'?'movie':'series'}))}}
 else if(src.p==='anilist'){const d=await ANI('query($id:Int){Media(id:$id){description(asHtml:false) trailer{id site} characters(perPage:12,sort:ROLE){edges{role node{name{full} image{medium}}}} recommendations(perPage:12,sort:RATING_DESC){nodes{mediaRecommendation{id format title{romaji english} coverImage{large} startDate{year}}}}}}',{id:src.id}),m=d.Media;
  r={ov:strip(m.description),tr:m.trailer&&m.trailer.site==='youtube'?'https://www.youtube.com/watch?v='+m.trailer.id:'',seas:null,
   cast:((m.characters||{}).edges||[]).map(e=>({n:e.node.name.full,c:e.role==='MAIN'?'ตัวหลัก':'',p:(e.node.image||{}).medium||''})),prov:null,
   rec:((m.recommendations||{}).nodes||[]).map(x=>x.mediaRecommendation).filter(Boolean).map(x=>({src:'anilist',id:x.id,title:x.title.english||x.title.romaji,img:x.coverImage.large,year:(x.startDate||{}).year||'',kind:x.format==='MOVIE'?'movie':'anime'}))}}
 else{const s=await jget('https://api.tvmaze.com/shows/'+src.id+'?embed%5B%5D=cast');r={ov:strip(s.summary),tr:'',seas:null,cast:((s._embedded||{}).cast||[]).slice(0,12).map(c=>({n:c.person.name,c:(c.character||{}).name||'',p:((c.person||{}).image||{}).medium||''})),prov:null,rec:[]}}
 XC[key]=r;return r}
async function getEps(src,s){if(s.kind==='movie')return null;const W=s.watched,out={};
 if(src.p==='tmdb'){const[t,n]=String(src.id).split('/');if(t!=='tv')return null;let sn=src.se,off=0;
  if(sn===0){const o=await getExtra(src),S=(o&&o.seas)||[];let cum=0;sn=S.length?S[S.length-1].n:1;for(const x of S){if(W<cum+x.c){sn=x.n;off=cum;break}cum+=x.c}if(!S.length)return null}
  const S2=await TMDB('/tv/'+n+'/season/'+(sn||1));(S2.episodes||[]).forEach((e,i)=>{out[off+i+1]={t:e.name,d:e.air_date||'',r:e.runtime||0}});return out}
 if(src.p==='tvmaze'){const E=(await jget('https://api.tvmaze.com/shows/'+src.id+'/episodes')).filter(e=>e.number!=null),L=src.se>0?E.filter(e=>e.season===src.se):E;L.forEach((e,i)=>{out[i+1]={t:e.name,d:e.airstamp?at(e.airstamp).d:(e.airdate||''),r:e.runtime||0}});return out}
 return null}

const C=[['Tigers',{p:'tmdb',id:'tv/286171',se:1},{watched:29,total:40,kind:'series'}],['OnePiece',{p:'tmdb',id:'tv/37854',se:0},{watched:1175,total:1180,kind:'anime'}],['Apothecary',{p:'tmdb',id:'tv/'},{}]];
(async()=>{
 // find apothecary tmdb id
 const r=await sTmdb('The Apothecary Diaries','en-US');const ap=r.find(x=>x.kind!=='movie');C[2][1]={p:'tmdb',id:ap.id,se:0};C[2][2]={watched:37,total:60,kind:'anime'};
 for(const [n,src,s] of C){try{const x=await getExtra(src);const e=await getEps(src,s);
  console.log('== '+n,'| ov',(x.ov||'').slice(0,60).replace(/\n/g,' '),'| tr',!!x.tr,'| cast',x.cast.length,x.cast[0]&&x.cast[0].n,'| prov',x.prov&&x.prov.list.map(p=>p.n).join(','),'| rec',x.rec.length,x.rec[0]&&x.rec[0].title);
  const k=s.watched+1;console.log('   eps keys',e?Object.keys(e).length:0,'next',k,e&&e[k]?JSON.stringify(e[k]):'none');
 }catch(err){console.log('ERR',n,err.message)}}
 const g=await gTmdb('tv/286171',1);console.log('seasons',JSON.stringify(g.seasons));
})();
