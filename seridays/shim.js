/* SeriDays: Supabase-backed replacement for the Claude artifact runtime APIs */
(function(){
 var API='https://ailjqgahjjnlhlabooip.supabase.co/rest/v1/seridays_docs';
 var K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpbGpxZ2FoampubGhsYWJvb2lwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4NDE2MDQsImV4cCI6MjEwNjQxNzYwNH0.Azqdxw-ZxBt8MScsHVtq-us1sRbZsoRY4qIYBRZWkMY';
 var H={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};
 function req(method,q,body,extra){
  return fetch(API+q,{method:method,headers:Object.assign({},H,extra||{}),body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(function(r){
   if(!r.ok)return r.text().then(function(t){throw new Error('Supabase '+r.status+': '+String(t).slice(0,140))});
   return r.text().then(function(t){return t?JSON.parse(t):null});
  });
 }
 var cache={},ver={},subs=[],started=false,polling=false,timer=null;
 function snap(){return{docs:Object.keys(cache).map(function(id){var d=cache[id];return{id:id,data:function(){return d},metadata:{hasPendingWrites:false}}})}}
 function emit(){var s=snap();subs.forEach(function(x){try{x.cb(s)}catch(e){x.err&&x.err(e)}})}
 function fail(e){subs.forEach(function(x){x.err&&x.err(e)})}
 function fetchIds(ids){
  var out=[],p=Promise.resolve();
  for(var i=0;i<ids.length;i+=25){(function(b){p=p.then(function(){
   var q='?select=id,data,updated_at&id=in.('+b.map(function(x){return encodeURIComponent('"'+x+'"')}).join(',')+')';
   return req('GET',q).then(function(r){out=out.concat(r||[])});
  })})(ids.slice(i,i+25))}
  return p.then(function(){return out});
 }
 function poll(){
  if(polling)return Promise.resolve();polling=true;
  return req('GET','?select=id,updated_at').then(function(rows){
   var seen={},need=[];(rows||[]).forEach(function(r){seen[r.id]=1;if(ver[r.id]!==r.updated_at)need.push(r.id)});
   var gone=Object.keys(cache).filter(function(id){return !seen[id]});gone.forEach(function(id){delete cache[id];delete ver[id]});
   if(!need.length){if(gone.length||!started){started=true;emit()}return}
   return fetchIds(need).then(function(full){full.forEach(function(r){cache[r.id]=r.data;ver[r.id]=r.updated_at});started=true;emit()});
  }).catch(fail).then(function(){polling=false});
 }
 function startPolling(){
  if(timer)return;poll();timer=setInterval(function(){if(document.visibilityState!=='hidden')poll()},15000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')poll()});
  window.addEventListener('focus',function(){poll()});
 }
 var COL={
  doc:function(k){return{
   set:function(obj){var t=new Date().toISOString();return req('POST','?on_conflict=id',{id:k,data:obj,updated_at:t},{Prefer:'resolution=merge-duplicates,return=representation'}).then(function(rows){cache[k]=obj;ver[k]=(rows&&rows[0]&&rows[0].updated_at)||t})},
   delete:function(){return req('DELETE','?id=eq.'+encodeURIComponent(k)).then(function(){delete cache[k];delete ver[k]})}
  }},
  get:function(){return req('GET','?select=id,data,updated_at').then(function(rows){var c={},v={};(rows||[]).forEach(function(r){c[r.id]=r.data;v[r.id]=r.updated_at});cache=c;ver=v;return snap()})},
  onSnapshot:function(cb,err){subs.push({cb:cb,err:err});if(started)setTimeout(function(){cb(snap())},0);startPolling();return function(){subs=subs.filter(function(x){return x.cb!==cb})}}
 };
 var DB={collection:function(){return COL}};
 var USER={id:function(){return Promise.resolve('owner')}};
 var DL={save:function(o){return new Promise(function(res){
  var u=URL.createObjectURL(o.data),a=document.createElement('a');a.href=u;a.download=o.filename||'seridays-file';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(u);a.remove()},2000);res({status:'saved'});
 })}};
 window.claude={use:function(n){return Promise.resolve(n==='db'?DB:n==='user'?USER:n==='downloads'?DL:null)}};
})();
