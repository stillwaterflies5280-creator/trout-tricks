(()=>{'use strict';
const el=id=>document.getElementById('ss-'+id);
// The existing game owns the three shared buttons and hands off only during a ranked outing.
if(!document.querySelector('meta[name="stillwater-api"]')?.content||!el('board-panel')||!el('challenge')||!el('board-scores'))return;
const publicOrigin=document.querySelector('meta[name="stillwater-api"]')?.content||'';
const turnstileKey=document.querySelector('meta[name="stillwater-turnstile"]')?.content||'';
const apiBase=/^https:\/\/[a-z0-9.-]+\.(?:workers\.dev|trouttricks\.com)$/i.test(publicOrigin)||(/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(publicOrigin)&&location.hostname==='127.0.0.1')?publicOrigin:'';
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
const show=(id,on)=>el(id).toggleAttribute('hidden',!on);
const set=(id,v)=>{if(el(id).textContent!==String(v))el(id).textContent=v;};
const txt=(name,text,cls)=>{const n=document.createElement(name);n.textContent=text;if(cls)n.className=cls;return n;};
const saved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const idKey='ss-player-v1';
let identity=saved(idKey,null);
if(!/^[a-f0-9]{48}$/.test(identity||'')){identity=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');store(idKey,identity);}
let phase='ready',scene='start',casts=0,catches=0,best=null,timers=[],generation=0,run=null,rankedOpen=false,postsOpen=false,boards=null,busy=false;
let records=saved('ss-personal-v1',{best:null,most:0});
if(!records||(!Number.isInteger(records.best)&&records.best!==null)||!Number.isInteger(records.most))records={best:null,most:0};
const bestText=n=>n===null?'No catch yet':`${n} ms`;
const root=document.documentElement;
root.dataset.stillwaterBoardController='on';
let starting=false, dockTerms=null, dockTermsAccepted=false, gameplayVersion=null, tackleCast=null, lakeScores=false;
let sizeBoard=null,sizeRequest=0,sizePending=null;
const tackle=window.stillwaterTackle;
const playMode=()=>root.dataset.stillwaterPlayMode;
const canStartRanked=()=>!run&&playMode()==='ranked'&&el('casts').textContent==='0';
function chooseMode(mode){
 if(run||(playMode()==='fallback'&&mode==='ranked'))return;
 const before=playMode();root.dataset.stillwaterPlayMode=mode;
 if(before==='loading')status(mode==='ranked'?'Tap Cast to start.':'Wait for the indicator to vanish.');
 render();
}
function render(){
 const mode=playMode(),fallback=mode==='fallback';
 show('mode-note',mode==='ranked'||fallback||Boolean(run));
 if(run)set('mode-note','Ranked play. Finish and log a nickname to appear on the public board.');
 else if(mode==='ranked')set('mode-note','Cast starts with a quick bot check. Finish and log a nickname to appear on the public board.');
 else if(fallback)set('mode-note','Ranked play is unavailable. You can still fish unranked. Personal results stay on this browser.');
 show('personal-fallback',fallback);set('personal-best',bestText(records.best));set('personal-count',records.most);
 if(!run){el('play').disabled=mode==='loading'||starting;return;}
 const dip=scene==='dip',done=phase==='finished';
 show('indicator',!dip&&scene!=='fish');show('ripple',scene==='ripple');show('dip',dip);show('fish',scene==='fish');
 el('ring').setAttribute('rx',dip||scene==='fish'?'38':'25');
 set('lake-title',dip?'The orange indicator went under':scene==='fish'?'A trout broke the surface':scene==='ripple'?'A ripple passed, indicator still above water':'The orange indicator is above water');
 set('casts',casts);set('catches',catches);set('best',best===null?'none yet':`${best} ms`);
 el('status').dataset.cue=String(dip);el('status').dataset.finished=String(done);
 set('round-best',done&&best!==null?`Fastest set: ${best} ms`:'');show('round-best',done&&best!==null);
 show('play',!done);set('play',phase==='wait'||phase==='dip'?'Set the hook':phase==='result'?'Next cast':phase==='resolving'?'Checking…':phase==='casting'?'Casting…':'Cast');
 el('play').disabled=phase==='resolving'||phase==='casting';show('finish',casts>0&&!done&&phase!=='resolving'&&phase!=='casting');show('reset',true);set('reset',done?'Play again':'Reset game');
}
function cancelTimers(){timers.forEach(clearTimeout);timers=[];}
const status=t=>set('note',t);
function reset(){
 generation++;cancelTimers();phase='ready';scene='start';casts=0;catches=0;best=null;run=null;busy=false;tackleCast=null;
 delete document.documentElement.dataset.stillwaterRanked;
 show('entry',false);el('log').disabled=false;el('play').disabled=false;
 document.dispatchEvent(new Event('stillwater:unranked-reset'));render();
}
function conclude(which,elapsed){
 cancelTimers();scene=which==='hit'?'fish':'start';phase='result';
 if(which==='hit'){
  catches++;best=best===null?elapsed:Math.min(best,elapsed);status(`Fish on. Hook set in ${elapsed} ms.`);
 }else if(which==='quiet')status('No bite at this depth. Try another depth.');
 else if(which==='early')status('Too early. Wait for the indicator to go under.');
 else status('Too late. That trout got away.');
 tackle?.settle(catches);render();
}
function rememberUnranked(){
 const count=Number(el('catches').textContent), match=el('best').textContent.match(/^(\d+) ms$/), time=match?Number(match[1]):null;
 if(!Number.isSafeInteger(count)||count<0)return;
 records={best:time===null?records.best:records.best===null?time:Math.min(time,records.best),most:Math.max(count,records.most)};
 store('ss-personal-v1',records);render();
}
async function api(path,data,ms=10000,identify=false){
 if(!apiBase)throw Error('Shared boards are not connected.');
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),ms);
 try {const r=await fetch(apiBase+path,{signal:ctl.signal,cache:'no-store',credentials:'omit',...(data?{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${identity}`},body:JSON.stringify(data)}:identify?{headers:{Authorization:`Bearer ${identity}`}}:{})});
 const body=await r.json();if(!r.ok)throw Object.assign(Error(body.error||'Could not reach the board.'),{code:body.code});return body;
 }catch(e){if(e.name==='AbortError')throw Error('The boards took too long to respond.');throw e;}
 finally{clearTimeout(stop);}
}
let checkActive=null;
const loadChallenge=typeof createStillwaterSdkLoader==='function'?createStillwaterSdkLoader():null;
async function challenge(action){
 if(!turnstileKey||!loadChallenge)throw Error('The verification check is not ready. Reload the page and try again.');
 if(checkActive)throw Error('Finish the current verification check first.');
 let sdk;
 try{sdk=await loadChallenge();}catch(error){throw Object.assign(Error(`The verification check could not start (${error.stage||'sdk-init-error'}).`),{sdkUnavailable:true});}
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
   const current=sdk.render('#ss-turnstile',{sitekey:turnstileKey,action,appearance:'interaction-only',size:'flexible',retry:'never','refresh-expired':'never','refresh-timeout':'never','response-field':false,callback:token=>done(token),'error-callback':()=>done(null,'The verification check did not pass.'),'expired-callback':()=>done(null,'The verification check expired.')});
   if(checkActive===attempt)widget=current;else remove(current);
  }catch{done(null,'The verification check could not start.');}
 });
}
el('challenge-cancel').addEventListener('click',()=>checkActive?.cancel());
el('challenge').addEventListener('keydown',e=>{if(e.key==='Escape')checkActive?.cancel();});
async function newRanked(){
 if(!rankedOpen||busy||!canStartRanked())return;
 busy=true;starting=true;render();
 try{
  const token=await challenge('play');
  if(!canStartRanked())return;
  const outing=await api('/v1/runs',{challenge:token});
  if(!canStartRanked())return;
  if(typeof outing.id!=='string')throw Error('Could not start. Tap Cast to try again.');
  run=outing.id;root.dataset.stillwaterRanked='on';
  cast();el('play').focus();
 }catch(e){
  if(e.sdkUnavailable){chooseMode('fallback');status('Ranked play is unavailable. Tap Cast to fish unranked.');}
  else status(e.message);
 }finally{busy=false;starting=false;render();if(!run)el('play').focus();}
}
function failRanked(e){generation++;cancelTimers();phase='finished';scene='start';tackle?.settle(catches);show('entry',false);status(`${e.message} Start a new outing to keep playing.`);render();}
function cast(){
 if(gameplayVersion!=='100.03'||!tackle){tackleCast=null;legacyCast();return;}
 cancelTimers();const turn=++generation;phase='casting';scene='start';tackleCast=null;status('Setting the cast.');tackle.stage();render();
 const motion=window.stillwaterBiteProfile().motion;el('dip').ownerSVGElement.dataset.bite=motion;
 const showCue=result=>{
  if(turn!==generation||phase!=='wait')return;
  if(result.state!=='dip')return;
  phase='dip';scene='dip';status('Dip! Set the hook.');tackle.bite();render();
  later(()=>{if(turn===generation&&phase==='dip')conclude('late');},1400);
 };
 api('/v1/cast',{run,tackle:{...tackle.readRig(),pacing:'patient'}}).then(open=>{
  if(turn!==generation||phase!=='casting')return;
  if(open.state!=='waiting'||typeof open.cast!=='string'||!['flat','chop'].includes(open.water))throw Error('The cast could not start.');
  tackleCast=open.cast;casts++;phase='wait';status('Watch the orange indicator.');
  tackle.begin({water:open.water,remaining:open.flyChangeIn,whistlesLeft:open.whistlesLeft,onMove:move=>{
   if(turn!==generation||phase!=='wait'||!tackleCast)return;
   api('/v1/cast/move',{run,cast:tackleCast,move,pacing:'patient'},38000).then(result=>{
    if(turn!==generation)return;if(Number.isInteger(result.whistlesLeft))tackle.synchronizeBudget(result.whistlesLeft);if(phase==='wait'&&result.state==='quiet')conclude('quiet');else showCue(result);
   }).catch(()=>{/* The original cue connection remains open. */});
  }});render();
  return api('/v1/cast/cue',{run,cast:tackleCast},38000).then(result=>{
   if(turn===generation&&phase==='wait'&&result.state==='quiet')conclude('quiet');else if(turn===generation&&phase==='wait'&&result.state==='done')conclude('late');else showCue(result);
  });
 }).catch(e=>{if(turn===generation&&(phase==='casting'||phase==='wait'||phase==='dip'))failRanked(e);});
}
function legacyCast(){
 cancelTimers();const turn=++generation;casts++;phase='wait';scene='start';status('Watch the orange indicator.');render();
 const p=window.stillwaterBiteProfile();el('dip').ownerSVGElement.dataset.bite=p.motion;
 for(const [start,length] of p.ripples){
  later(()=>{if(turn!==generation||phase!=='wait')return;scene='ripple';status('Just a ripple. Hold.');render();},start);
  later(()=>{if(turn!==generation||phase!=='wait')return;scene='start';status('Watch the orange indicator.');render();},start+length);
 }
 const dip=()=>{if(turn!==generation||phase!=='wait')return;phase='dip';scene='dip';status('Dip! Set the hook.');render();later(()=>{if(turn===generation&&phase==='dip')conclude('late');},1400);};
 api('/v1/cast',{run}).then(dip).catch(e=>{if(turn===generation&&(phase==='wait'||phase==='dip'))failRanked(e);});
}
async function play(){
 if(!run||phase==='finished'||phase==='resolving'||phase==='casting')return;
 if(phase!=='wait'&&phase!=='dip'){cast();return;}
 const turn=generation;cancelTimers();phase='resolving';tackle?.settle(catches);render();
 try{const result=await api('/v1/hook',{run,...(tackleCast?{cast:tackleCast}:{})});if(turn===generation&&phase==='resolving')conclude(result.result,result.ms);}
 catch(e){if(turn===generation)failRanked(e);}
}
function finish(){
 if(!run||casts===0||phase==='finished'||phase==='resolving'||phase==='casting')return;
 cancelTimers();generation++;phase='finished';scene='start';tackle?.settle(catches);
 status('Outing finished. Log the score with a handle or start a new outing.');
 show('entry',true);render();el('score-name').focus();
 document.dispatchEvent(new Event('stillwater:ranked-finished'));
}
async function logRun(){
 if(!run||phase!=='finished'||busy)return;
 const name=el('score-name').value.trim();if(name.length<3){status('Enter a handle with at least three characters.');return;}
 busy=true;el('log').disabled=true;
 try{const x=await api('/v1/finish',{run,name,archiveNotice:true});show('entry',false);status(`Score logged as ${x.name} #${x.tag}: ${x.catches} ${x.catches===1?'catch':'catches'}.`);await refresh();}
 catch(e){status(e.message);el('log').disabled=false;}finally{busy=false;}
}
window.stillwaterLakeScoresAvailable=()=>lakeScores;
window.stillwaterPublishLakeRound=async function(data,dialog){
 if(!lakeScores||!dialog?.open)throw Error('High Scores is not available.');
 if(busy||checkActive)throw Error('Finish the current verification check first.');
 const widget=el('challenge'),place=document.createComment('Stillwater challenge');
 widget.before(place);dialog.append(widget);busy=true;
 try{
  const token=await challenge('score_v4');
  const response=await api('/v1/rounds/v4',{...data,challenge:token});
  if(response.source!=='browser'||(response.trophyInches??null)!==(data.trophyInches??null))throw Error('Could not confirm that the score was posted. Try again.');
  await refresh();return response;
 }finally{busy=false;place.replaceWith(widget);}
};
function scoreRow(p){
 const row=txt('li',''), name=txt('span',p.name?`${p.name} `:'Archived outing','ss-rank-name'), stats=txt('span','','ss-rank-stats');
 if(p.tag)name.append(txt('span',`#${p.tag}`,'ss-rank-tag'));
 if(p.source==='browser')name.append(txt('span','Browser-reported','ss-rank-source'));
 if(Number.isInteger(p.place)&&p.place>=1&&p.place<=10)row.value=p.place;
 const size=txt('span','Biggest trophy: ','ss-rank-stat'), catches=txt('span','Fish caught: ','ss-rank-stat');
 size.append(txt('strong',Number.isSafeInteger(p.trophyInches)?`${(p.trophyInches/10).toFixed(1)} in`:'—'));catches.append(txt('strong',String(p.catches)));
 stats.append(size,catches);row.append(name,stats);return row;
}
let archiveGeneration=0;
const archiveMonth=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
const monthLabel=key=>new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${key}-15T12:00:00Z`));
function archivedScores(id,list){
 const box=el(id);box.replaceChildren(...list.slice(0,10).map(scoreRow));
}
async function showArchiveMonth(){
 const month=el('archive-month').value;if(!archiveMonth(month))return;
 const request=++archiveGeneration;show('archive-results',false);set('archive-status','Loading final rankings…');
 try{const data=await api(`/v1/archive?month=${month}`);if(request!==archiveGeneration)return;
  if(data.month!==month||!Array.isArray(data.fastest)||!Array.isArray(data.most))throw Error('Unexpected archive response.');
  if(!data.most.length){set('archive-status','No ranked outings that month.');return;}
  archivedScores('archive-most',data.most);set('archive-status',data.most.some(p=>Number.isSafeInteger(p.trophyInches))?'':'No trophy sizes recorded for these outings.');show('archive-results',true);
 }catch{if(request===archiveGeneration)set('archive-status','Past rankings are unavailable right now.');}
}
async function showArchive(){
 const request=++archiveGeneration;show('archive-controls',false);show('archive-results',false);set('archive-status','Loading past months…');
 try{const data=await api('/v1/archive');if(request!==archiveGeneration)return;
  const select=el('archive-month'), months=Array.isArray(data.months)?data.months.filter(archiveMonth):[];
  if(!months.length){set('archive-status','No past months yet. Final rankings appear here after the first monthly reset.');return;}
  select.replaceChildren(...months.map(key=>{const option=txt('option',monthLabel(key));option.value=key;return option;}));
  show('archive-controls',true);void showArchiveMonth();
 }catch{if(request===archiveGeneration)set('archive-status','Past rankings are unavailable right now.');}
}
el('archive')?.addEventListener('toggle',()=>{if(el('archive').open)void showArchive();else archiveGeneration++;});
el('archive-month')?.addEventListener('change',()=>void showArchiveMonth());
function rank(){
 const box=el('board-scores');box.replaceChildren();
 if(!sizeBoard){set('ladder-state','High Scores is temporarily unavailable.');return;}
 for(const p of sizeBoard.scores.slice(0,10))box.append(scoreRow(p));
 set('ladder-state',sizeBoard.scores.length?'Top 10 this month.':'No scores on the board yet.');
}
function readSizeBoard(){
 if(sizePending)return sizePending;
 const request=++sizeRequest;
 sizePending=api('/v1/trophy-board',undefined,8000,true).then(data=>{
  if(request!==sizeRequest)return;
  sizeBoard=data.available===true&&Array.isArray(data.scores)?data:null;rank();
 },()=>{if(request===sizeRequest){sizeBoard=null;rank();}}).finally(()=>{if(request===sizeRequest)sizePending=null;});
 return sizePending;
}
window.stillwaterTrophyQualifies=async(inches,catches,recheck=false)=>{
 if(!lakeScores||!Number.isSafeInteger(inches)||inches<=220||!Number.isSafeInteger(catches)||catches<1)return false;
 if(recheck||!sizeBoard)await readSizeBoard();
 if(!sizeBoard)return false;
 const rows=sizeBoard.scores, ahead=p=>p.trophyInches>inches||(p.trophyInches===inches&&p.catches>=catches);
 return rows.filter(ahead).length<10&&rows.filter(p=>p.mine&&ahead(p)).length<3;
};
async function reportPost(p,button,scope){
 button.disabled=true;try{const token=await challenge('report');await api('/v1/dock/reports',{post:p.id,scope,challenge:token});set('dock-status','Thanks. Your report is in the moderator queue.');button.textContent='Reported';await refresh();}
 catch(e){set('dock-status',e.message);button.disabled=false;}
}
function promptRules(){
 if(dockTermsAccepted||!dockTerms)return true;
 show('dock-terms',true);el('read-dock-rules').focus();return false;
}
el('read-dock-rules').addEventListener('click',()=>{const detail=el('dock-rules');detail.open=true;detail.querySelector('summary').focus();el('accept-dock-rules').disabled=false;});
el('dock-rules').addEventListener('toggle',()=>{if(el('dock-rules').open)el('accept-dock-rules').disabled=false;});
el('accept-dock-rules').addEventListener('click',async()=>{
 if(!dockTerms)return;el('accept-dock-rules').disabled=true;
 try{await api('/v1/dock/terms/accept',{version:dockTerms});dockTermsAccepted=true;show('dock-terms',false);set('dock-status','Rules accepted.');el('compose').focus();}
 catch(e){set('dock-status',e.message);el('accept-dock-rules').disabled=false;}
});
async function showBlocks(){
 const list=el('block-list');list.replaceChildren();set('blocks-status','Loading blocked players…');
 try{const result=await api('/v1/dock/blocks/list',{});set('blocks-status',result.blocks.length?'':'No players blocked in this browser.');
  for(const p of result.blocks){const row=txt('li',`${p.name} #${p.tag} `), b=txt('button','Unblock');b.type='button';b.setAttribute('aria-label',`Unblock ${p.name}`);
   b.addEventListener('click',async()=>{b.disabled=true;try{await api('/v1/dock/blocks/remove',{id:p.id});await refresh();await showBlocks();set('dock-status','Player unblocked.');}catch(e){set('blocks-status',e.message);b.disabled=false;}});row.append(b);list.append(row);}
 }catch(e){set('blocks-status',e.message);}
}
el('dock-blocks').addEventListener('toggle',()=>{if(el('dock-blocks').open)void showBlocks();});
async function blockPlayer(p,b){
 b.disabled=true;try{await api('/v1/dock/blocks/add',{post:p.id});await refresh();if(el('dock-blocks').open)await showBlocks();set('dock-status','Player blocked on this browser. You can undo this in Blocked players.');}catch(e){set('dock-status',e.message);b.disabled=false;}
}
const DOCK_REACTIONS=[['like','👍','Like'],['laugh','😂','Laugh'],['fish_on','🎣','Fish on']];
let reactionBusy=false;
function paintReactions(group,p){
 for(const b of group.querySelectorAll('button')){
  const [,emoji,label]=DOCK_REACTIONS.find(x=>x[0]===b.dataset.reaction);
  const count=p.reactions?.[b.dataset.reaction]??0;
  const on=p.myReaction===b.dataset.reaction;
  b.querySelector('[data-reaction-count]').textContent=String(count);
  b.setAttribute('aria-pressed',String(on));
  b.setAttribute('aria-label',`${label}, ${count} ${count===1?'reaction':'reactions'}`);
  b.title=on?`Remove ${label.toLowerCase()} reaction`:label;
 }
}
async function reactToPost(p,key,group){
 if(reactionBusy||!postsOpen)return;
 reactionBusy=true;group.setAttribute('aria-busy','true');
 const payload={post:p.id,reaction:p.myReaction===key?null:key};
 try{
  let result;
  try{result=await api('/v1/dock/reactions',payload);}
  catch(e){if(e.code!=='reaction_check_needed')throw e;
   const token=await challenge('react');await api('/v1/dock/reactions/session',{challenge:token});result=await api('/v1/dock/reactions',payload);
  }
  p.reactions=result.reactions;p.myReaction=result.myReaction;
  const current=boards?.posts.flatMap(row=>[row,...(row.replies||[])]).find(row=>row.id===p.id);if(current&&current!==p){current.reactions=result.reactions;current.myReaction=result.myReaction;}
  const live=[...el('dock-posts').querySelectorAll('.ss-reactions')].find(g=>g.dataset.postId===p.id);
  if(live)paintReactions(live,p);
  set('dock-status',result.myReaction?'Reaction saved.':'Reaction removed.');
 }catch(e){set('dock-status',e.message);}finally{reactionBusy=false;group.removeAttribute('aria-busy');}
}
function reactionGroup(p){
 const group=txt('div','','ss-reactions');group.setAttribute('role','group');group.setAttribute('aria-label',`Reactions to post by ${p.name}`);group.dataset.postId=p.id;
 for(const [key,emoji] of DOCK_REACTIONS){const b=txt('button','');b.type='button';b.dataset.reaction=key;b.disabled=!postsOpen;
  const icon=txt('span',key==='fish_on'?'':emoji+' '), count=txt('span','0');
  if(key==='fish_on'){
   const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), rod=document.createElementNS(ns,'path'), fish=document.createElementNS(ns,'path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','19');svg.setAttribute('height','19');svg.style.verticalAlign='-.25em';
   rod.setAttribute('d','M3 20L6 16Q10 3 16 3Q20 3 20 7V12');rod.setAttribute('stroke','currentColor');rod.setAttribute('stroke-width','1.7');rod.setAttribute('stroke-linecap','round');rod.setAttribute('fill','none');
   fish.setAttribute('d','M15 17Q19 13 22 17Q19 21 15 18L12 20V15Z');fish.setAttribute('fill','#f0d89c');svg.append(rod,fish);icon.append(svg,' ');
  }
  icon.setAttribute('aria-hidden','true');count.setAttribute('data-reaction-count','');b.append(icon,count);b.addEventListener('click',()=>void reactToPost(p,key,group));group.append(b);
 }
 paintReactions(group,p);return group;
}
let openReply=null;
function replyComposer(p){
 const editor=txt('div','','ss-reply-ed');editor.hidden=true;
 const labelName=txt('label','Nickname or handle'), nickname=document.createElement('input');nickname.maxLength=24;nickname.autocomplete='off';nickname.id=`ss-reply-name-${p.id}`;labelName.htmlFor=nickname.id;
 const labelBody=txt('label','Reply'), message=document.createElement('textarea');message.maxLength=240;message.rows=2;message.id=`ss-reply-body-${p.id}`;labelBody.htmlFor=message.id;
 const actions=txt('div','','ss-dock-actions'), send=txt('button','Send reply'), cancel=txt('button','Cancel');send.type=cancel.type='button';actions.append(send,cancel);
 const feedback=txt('p','');feedback.setAttribute('role','status');editor.append(labelName,nickname,labelBody,message,actions,feedback);
 const button=txt('button','Reply');button.type='button';button.setAttribute('aria-expanded','false');button.setAttribute('aria-label',`Reply to post by ${p.name}`);
 const close=()=>{editor.hidden=true;button.setAttribute('aria-expanded','false');if(openReply?.editor===editor)openReply=null;};
 cancel.addEventListener('click',()=>{close();button.focus();});
 button.addEventListener('click',()=>{if(!promptRules())return;if(!editor.hidden){close();return;}openReply?.close();editor.hidden=false;button.setAttribute('aria-expanded','true');openReply={editor,close};if(!nickname.value)nickname.value=el('dock-name').value;nickname.focus();});
 send.addEventListener('click',async()=>{
  if(busy||!postsOpen||!promptRules())return;
  const name=nickname.value.trim(),body=message.value.trim();if(name.length<3||!body){feedback.textContent='Enter your nickname and a reply.';return;}
  busy=true;send.disabled=true;
  try{const token=await challenge('post');const result=await api('/v1/dock/posts',{name,body,parent:p.id,challenge:token});message.value='';close();button.focus();set('dock-status',result.status==='published'?'Reply posted.':'Reply queued privately for review.');if(result.status==='published')await refresh();}
  catch(e){feedback.textContent=e.message;}finally{busy=false;send.disabled=false;}
 });
 return {button,editor};
}
function dockPost(p,isReply){
 const item=txt('li','');item.append(txt('strong',`${p.name} #${p.tag}`),txt('p',p.body));
 if(Number.isSafeInteger(p.created)&&p.created>0){const date=new Date(p.created);if(Number.isFinite(date.getTime())){const time=txt('time',date.toLocaleString());time.dateTime=date.toISOString();item.append(time);}}
 if(p.reactions&&typeof p.reactions==='object')item.append(reactionGroup(p));
 if(rankedOpen&&turnstileKey&&loadChallenge){
  const actions=txt('div','','ss-dock-actions');
  const composer=!isReply&&postsOpen&&Array.isArray(p.replies)?replyComposer(p):null;
  if(composer)actions.append(composer.button);
  const report=txt('button','Report');report.type='button';report.setAttribute('aria-label',`Report ${isReply?'reply':'post'} by ${p.name}`);report.addEventListener('click',()=>void reportPost(p,report,'post'));actions.append(report);
  const reportPlayer=txt('button','Report player');reportPlayer.type='button';reportPlayer.setAttribute('aria-label',`Report player ${p.name}`);reportPlayer.addEventListener('click',()=>void reportPost(p,reportPlayer,'player'));actions.append(reportPlayer);
  const block=txt('button','Block');block.type='button';block.setAttribute('aria-label',`Block player ${p.name}`);block.addEventListener('click',()=>void blockPlayer(p,block));actions.append(block);item.append(actions);if(composer)item.append(composer.editor);
 }
 if(!isReply&&p.replies?.length){const list=txt('ol','','ss-reply-list');list.setAttribute('aria-label',`Replies to post by ${p.name}`);for(const reply of p.replies)list.append(dockPost(reply,true));item.append(list);}
 return item;
}
function refreshPosts(){
 const box=el('dock-posts');box.replaceChildren();openReply=null;if(!boards)return;
 for(const p of boards.posts)box.append(dockPost(p,false));
}
async function refresh(){
 if(!apiBase){chooseMode('fallback');return;}
 try{const [flags,list]=await Promise.all([api('/v1/status'),api('/v1/board',undefined,10000,true)]);boards=list;gameplayVersion=flags.gameplay??null;dockTerms=list.dockTerms??null;dockTermsAccepted=list.dockTermsAccepted===true;const open=flags.boardsOpen===true;lakeScores=Boolean(open&&flags.lakeScores===true&&turnstileKey&&loadChallenge);show('dock-blocks',open&&Boolean(dockTerms));rankedOpen=Boolean(open&&turnstileKey&&loadChallenge);postsOpen=Boolean(open&&flags.postsOpen===true&&turnstileKey&&loadChallenge);show('board-panel',open);show('rank-description',open);chooseMode(rankedOpen?'ranked':'fallback');
 show('compose',postsOpen);show('dock-terms',postsOpen&&Boolean(dockTerms)&&!dockTermsAccepted);if(!postsOpen)show('compose-fields',false);set('dock-state',postsOpen?'Posts and replies appear after a quick bot check.':'New posts are paused.');refreshPosts();render();if(open)await readSizeBoard();}
 catch{rankedOpen=false;postsOpen=false;lakeScores=false;boards=null;show('board-panel',false);show('compose',false);show('compose-fields',false);chooseMode('fallback');render();}
}
async function post(){
 if(!postsOpen||busy||!promptRules())return;const name=el('dock-name').value.trim(),body=el('dock-message').value.trim();
 if(name.length<3||!body){set('dock-status','Enter your handle and a message.');return;}
 busy=true;el('dock-send').disabled=true;
 try{const token=await challenge('post');const result=await api('/v1/dock/posts',{name,body,challenge:token});el('dock-message').value='';show('compose-fields',false);set('dock-status',result.status==='published'?'Post published.':'Queued privately for review.');if(result.status==='published')await refresh();}
 catch(e){set('dock-status',e.message);}finally{busy=false;el('dock-send').disabled=false;}
}
document.addEventListener('stillwater:ranked-control',e=>{if(e.detail==='start'){void newRanked();return;}if(!run)return;if(e.detail==='play')void play();else if(e.detail==='finish')finish();else if(e.detail==='reset')reset();});
document.addEventListener('stillwater:unranked-state',render);
document.addEventListener('stillwater:unranked-finished',rememberUnranked);
el('log').addEventListener('click',logRun);el('score-name').addEventListener('keydown',e=>{if(e.key==='Enter')logRun();});
el('compose').addEventListener('click',()=>{if(!promptRules())return;show('compose-fields',el('compose-fields').hidden);if(!el('compose-fields').hidden)el('dock-name').focus();});el('dock-send').addEventListener('click',post);
render();void refresh();
})();
