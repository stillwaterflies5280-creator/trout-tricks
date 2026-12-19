(()=>{'use strict';
const el=id=>document.getElementById('ss-'+id);
// The live unranked page has independent controls. Stay inert until a board shell is explicitly configured.
if(!document.querySelector('meta[name="stillwater-api"]')?.content||!el('challenge')||!el('board-tabs'))return;
const publicOrigin=document.querySelector('meta[name="stillwater-api"]')?.content||'';
const turnstileKey=document.querySelector('meta[name="stillwater-turnstile"]')?.content||'';
const apiBase=/^https:\/\/[a-z0-9.-]+\.(?:workers\.dev|trouttricks\.com)$/i.test(publicOrigin)||(/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(publicOrigin)&&location.hostname==='127.0.0.1')?publicOrigin:'';
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
const show=(id,on)=>el(id).hidden=!on;
const set=(id,v)=>{if(el(id).textContent!==String(v))el(id).textContent=v;};
const txt=(name,text,cls)=>{const n=document.createElement(name);n.textContent=text;if(cls)n.className=cls;return n;};
const saved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const idKey='ss-player-v1';
let identity=saved(idKey,null);
if(!/^[a-f0-9]{48}$/.test(identity||'')){identity=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');store(idKey,identity);}
let phase='ready',scene='start',casts=0,catches=0,best=null,timers=[],cueAt=0,generation=0,run=null,rankedOpen=false,postsOpen=false,boards=null,busy=false,rankBy='fastest';
let records=saved('ss-personal-v1',{best:null,most:0});
if(!records||(!Number.isInteger(records.best)&&records.best!==null)||!Number.isInteger(records.most))records={best:null,most:0};
const bestText=n=>n===null?'No catch yet':`${n} ms`;
function render(){
 show('indicator',scene!=='dip'&&scene!=='fish');show('ripple',scene==='ripple');show('dip',scene==='dip');show('fish',scene==='fish');
 el('ring').setAttribute('rx',scene==='dip'||scene==='fish'?'38':'25');
 set('lake-title',scene==='dip'?'The orange indicator went under':scene==='fish'?'A trout broke the surface':scene==='ripple'?'A ripple passed, indicator still above water':'The orange indicator is above water');
 set('casts',casts);set('catches',catches);set('best',bestText(best));
 set('personal-best',bestText(records.best));set('personal-count',records.most);
 show('play',phase!=='finished');set('play',phase==='wait'||phase==='dip'?'Set hook':phase==='result'?'Cast again':phase==='resolving'?'Checking…':'Cast');
 el('play').disabled=phase==='resolving';show('finish',casts>0&&phase!=='finished'&&phase!=='resolving');show('reset',phase==='finished');
 show('ranked',!run&&rankedOpen&&casts===0&&phase==='ready');
 set('mode-note',run?'Ranked outing. Your connection can affect server timing.':'Unranked outing. Personal results stay on this browser.');
}
function cancelTimers(){timers.forEach(clearTimeout);timers=[];}
const status=t=>set('status',t);
function reset(){
 generation++;cancelTimers();phase='ready';scene='start';run=null;casts=0;catches=0;best=null;busy=false;show('entry',false);el('log').disabled=false;
 status('Wait for the indicator to vanish.');render();el('play').focus();
}
function conclude(which,elapsed){
 cancelTimers();scene=which==='hit'?'fish':'start';phase='result';
 if(which==='hit'){
  catches++;best=best===null?elapsed:Math.min(best,elapsed);if(!run){records={best:records.best===null?elapsed:Math.min(records.best,elapsed),most:Math.max(records.most,catches)};store('ss-personal-v1',records);}
  status(`Fish on. Hook set in ${elapsed} ms.`);
 }else if(which==='early')status('Too early. Wait for the indicator to go under.');
 else status('Too late. That trout got away.');
 render();
}
async function api(path,data,ms=10000){
 if(!apiBase)throw Error('Shared boards are not connected.');
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),ms);
 try {const r=await fetch(apiBase+path,{signal:ctl.signal,cache:'no-store',credentials:'omit',...(data?{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${identity}`},body:JSON.stringify(data)}:{})});
 const body=await r.json();if(!r.ok)throw Error(body.error||'Could not reach the board.');return body;
 }catch(e){throw Error(e.name==='AbortError'?'The boards took too long to respond.':e.message);}
 finally{clearTimeout(stop);}
}
let checkActive=null;
const loadChallenge=typeof createStillwaterSdkLoader==='function'?createStillwaterSdkLoader():null;
async function challenge(action){
 if(!turnstileKey||!loadChallenge)throw Error('The verification check is not ready. Reload the page and try again.');
 if(checkActive)throw Error('Finish the current verification check first.');
 let sdk;
 try{sdk=await loadChallenge();}catch(error){throw Error(`The verification check could not start (${error.stage||'sdk-init-error'}).`);}
 if(checkActive)throw Error('Finish the current verification check first.');
 return new Promise((resolve,reject)=>{
  const previous=document.activeElement,attempt={cancel:null};let widget,timer;
  const remove=id=>{if(id!=null)try{sdk.remove(id);}catch{}};
  const done=(token,error)=>{
   if(checkActive!==attempt)return;
   checkActive=null;clearTimeout(timer);remove(widget);show('challenge',false);previous?.focus();
   if(error)reject(Error(error));else resolve(token);
  };
  attempt.cancel=()=>done(null,'Check canceled. Nothing was submitted.');checkActive=attempt;
  show('challenge',true);el('challenge-cancel').focus();
  timer=setTimeout(()=>done(null,'The verification check timed out.'),90000);
  try{
   const current=sdk.render('#ss-turnstile',{sitekey:turnstileKey,action,appearance:'interaction-only',size:'flexible',callback:token=>done(token),'error-callback':()=>done(null,'The verification check did not pass.'),'expired-callback':()=>done(null,'The verification check expired.')});
   if(checkActive===attempt)widget=current;else remove(current);
  }catch{done(null,'The verification check could not start.');}
 });
}
el('challenge-cancel').addEventListener('click',()=>checkActive?.cancel());
el('challenge').addEventListener('keydown',e=>{if(e.key==='Escape')checkActive?.cancel();});
async function newRanked(){
 if(!rankedOpen||busy||phase!=='ready'||casts>0)return;
 busy=true;el('ranked').disabled=true;
 try{const token=await challenge('play');const outing=await api('/v1/runs',{challenge:token});if(casts>0||phase!=='ready'){status('Finish the unranked outing before starting ranked play.');return;}run=outing.id;status('Ranked outing ready. Cast when you’re ready.');render();el('play').focus();}
 catch(e){status(e.message);}finally{busy=false;el('ranked').disabled=false;}
}
function failRanked(e){generation++;cancelTimers();phase='finished';scene='start';show('entry',false);status(`${e.message} Start a new outing to keep playing.`);render();}
function cast(){
 cancelTimers();const turn=++generation;casts++;phase='wait';scene='start';status('Watch the orange indicator.');render();
 later(()=>{if(turn!==generation||phase!=='wait')return;scene='ripple';status('Just a ripple. Hold.');render();},650);
 later(()=>{if(turn!==generation||phase!=='wait')return;scene='start';status('Watch the orange indicator.');render();},1190);
 const dip=()=>{if(turn!==generation||phase!=='wait')return;phase='dip';scene='dip';cueAt=performance.now();status('Dip! Set the hook.');render();later(()=>{if(turn===generation&&phase==='dip')conclude('late');},1400);};
 if(run){api('/v1/cast',{run}).then(dip).catch(e=>{if(turn===generation&&(phase==='wait'||phase==='dip'))failRanked(e);});}
 else later(dip,1500+Math.random()*2400);
}
async function play(){
 if(phase==='finished'||phase==='resolving')return;
 if(phase!=='wait'&&phase!=='dip'){cast();return;}
 const afterDip=phase==='dip';
 if(!run){conclude(afterDip?'hit':'early',afterDip?Math.max(0,Math.round(performance.now()-cueAt)):undefined);return;}
 const turn=generation;cancelTimers();phase='resolving';render();
 try{const result=await api('/v1/hook',{run});if(turn===generation&&phase==='resolving')conclude(result.result,result.ms);}
 catch(e){if(turn===generation)failRanked(e);}
}
function finish(){
 cancelTimers();generation++;phase='finished';scene='start';
 status(run?'Outing finished. Log the score with a handle or start a new outing.':`Outing finished: ${catches} ${catches===1?'catch':'catches'}. Personal results stay here.`);
 show('entry',Boolean(run));render();if(run)el('score-name').focus();else el('reset').focus();
}
async function logRun(){
 if(!run||phase!=='finished'||busy)return;
 const name=el('score-name').value.trim();if(name.length<3){status('Enter a handle with at least three characters.');return;}
 busy=true;el('log').disabled=true;
 try{const x=await api('/v1/finish',{run,name});show('entry',false);status(`Score logged as ${x.name} #${x.tag}: ${x.catches} ${x.catches===1?'catch':'catches'}.`);await refresh();}
 catch(e){status(e.message);el('log').disabled=false;}finally{busy=false;}
}
function rank(){
 const box=el('board-scores');box.replaceChildren();el('by-time').setAttribute('aria-pressed',String(rankBy==='fastest'));el('by-count').setAttribute('aria-pressed',String(rankBy==='most'));
 if(!boards)return;
 for(const p of boards[rankBy])box.append(txt('li',`${p.name} #${p.tag}: ${rankBy==='fastest'?bestText(p.fastest):`${p.catches} ${p.catches===1?'catch':'catches'}`}`));
 set('ladder-state',boards[rankBy].length?'Ranked outings this week.':'No scores on the board yet.');
}
async function reportPost(p,button){
 button.disabled=true;try{const token=await challenge('report');await api('/v1/dock/reports',{post:p.id,challenge:token});set('dock-status','Thanks. Your report is queued for review.');button.textContent='Reported';await refresh();}
 catch(e){set('dock-status',e.message);button.disabled=false;}
}
function refreshPosts(){
 const box=el('dock-posts');box.replaceChildren();if(!boards)return;
 for(const p of boards.posts){const item=txt('li','');item.append(txt('strong',`${p.name} #${p.tag}`),txt('p',p.body));if(turnstileKey&&loadChallenge){const b=txt('button','Report');b.type='button';b.setAttribute('aria-label',`Report post by ${p.name}`);b.addEventListener('click',()=>void reportPost(p,b));item.append(b);}box.append(item);}
}
async function refresh(){
 if(!apiBase)return;
 try{const [flags,list]=await Promise.all([api('/v1/status'),api('/v1/board')]);boards=list;rankedOpen=Boolean(flags.boardsOpen&&turnstileKey&&loadChallenge);postsOpen=Boolean(flags.postsOpen&&turnstileKey&&loadChallenge);show('board-tabs',true);show('rank-description',true);
 show('compose',postsOpen);if(!postsOpen)show('compose-fields',false);set('dock-state',postsOpen?'Posts wait for review before they appear.':'New posts are paused.');rank();refreshPosts();render();}
 catch{set('ladder-state','Shared boards are unavailable. You can still fish unranked.');set('dock-state','New posts are paused.');}
}
async function post(){
 if(!postsOpen||busy)return;const name=el('dock-name').value.trim(),body=el('dock-message').value.trim();
 if(name.length<3||!body){set('dock-status','Enter your handle and a message.');return;}
 busy=true;el('dock-send').disabled=true;
 try{const token=await challenge('post');await api('/v1/dock/posts',{name,body,challenge:token});el('dock-message').value='';show('compose-fields',false);set('dock-status','Queued privately for review.');}
 catch(e){set('dock-status',e.message);}finally{busy=false;el('dock-send').disabled=false;}
}
el('play').addEventListener('click',play);el('finish').addEventListener('click',finish);el('reset').addEventListener('click',reset);el('ranked').addEventListener('click',newRanked);
el('log').addEventListener('click',logRun);el('score-name').addEventListener('keydown',e=>{if(e.key==='Enter')logRun();});
el('by-time').addEventListener('click',()=>{rankBy='fastest';rank();});el('by-count').addEventListener('click',()=>{rankBy='most';rank();});
el('compose').addEventListener('click',()=>{show('compose-fields',el('compose-fields').hidden);if(!el('compose-fields').hidden)el('dock-name').focus();});el('dock-send').addEventListener('click',post);
render();void refresh();
})();
