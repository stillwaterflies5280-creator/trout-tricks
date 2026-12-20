(()=>{'use strict';
const panel=document.getElementById('ss-dock-notifications');if(!panel)return;
const status=document.getElementById('ss-notify-status'),enable=document.getElementById('ss-notify-enable'),disable=document.getElementById('ss-notify-disable');
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const supported=installed&&typeof Notification!=='undefined'&&'serviceWorker'in navigator&&'PushManager'in window;
const getId=()=>{try{const id=JSON.parse(localStorage.getItem('ss-player-v1'));return /^[a-f0-9]{48}$/.test(id)?id:null;}catch{return null;}};
const uri=panel.dataset.pushApi||'';
let key=null,registration=null,busy=false,opted=false;
function render(note){
 if(note!==undefined)status.textContent=note;
 enable.hidden=!supported||!key||opted;disable.hidden=!supported||!opted;
 enable.disabled=busy||Notification?.permission==='denied';disable.disabled=busy;
}
async function request(path,payload){
 const id=getId();if(!id)throw Error('Open the game online before turning on notifications.');
 const response=await fetch(uri+path,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':`Bearer ${id}`},body:JSON.stringify(payload)});
 let result;try{result=await response.json();}catch{throw Error('Notifications are not available right now.');}
 if(!response.ok)throw Error(result.error||'Could not save notification settings.');return result;
}
function appKey(text){const binary=atob(text.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(text.length/4)*4,'='));return Uint8Array.from(binary,x=>x.charCodeAt(0));}
async function init(){
 if(!installed){status.textContent='Open Stillwater Strike from your Home Screen to turn on notifications.';return;}
 if(!supported){status.textContent='This device does not support app notifications.';return;}
 if(!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(uri)){status.textContent='App notifications are not available right now.';return;}
 try{
  const [settings,ready]=await Promise.all([fetch(uri+'/v1/push/config',{cache:'no-store'}),Promise.race([navigator.serviceWorker.ready,new Promise((_,r)=>setTimeout(()=>r(Error('offline')),8000))])]);
  registration=ready;const x=await settings.json();if(!settings.ok||typeof x.publicKey!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(x.publicKey))throw Error('not ready');key=x.publicKey;
  const current=await registration.pushManager.getSubscription();
  if(current&&Notification.permission==='granted'){
   const state=await request('/v1/push/state',{endpoint:current.endpoint});opted=state.enabled===true;
  }
  render(Notification.permission==='denied'?'Notifications are blocked. Change permissions in your device settings to allow them.':opted?'Notifications are on for your posts from this app.':'Notifications are off.');
 }catch{status.textContent='App notifications are not available right now.';}
}
enable.addEventListener('click',async()=>{
 if(!supported||!key||!registration||busy||opted)return;
 busy=true;render('Checking permission…');let newSubscription=null;
 try{
  // Request permission directly inside this user gesture, before other waits.
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(permission!=='granted'){render(permission==='denied'?'Notifications are blocked. Change permissions in your device settings to allow them.':'Notifications are off.');return;}
  if(!getId())throw Error('Open the game online before turning on notifications.');
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription){subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:appKey(key)});newSubscription=subscription;}
  await request('/v1/push/enable',subscription.toJSON());opted=true;render('Notifications are on for your posts from this app.');
 }catch(e){if(newSubscription)try{await newSubscription.unsubscribe();}catch{}render(e.message||'Could not turn on notifications.');}
 finally{busy=false;render();}
});
disable.addEventListener('click',async()=>{
 if(!registration||busy||!opted)return;busy=true;render('Turning notifications off…');
 try{
  const subscription=await registration.pushManager.getSubscription();
  await request('/v1/push/remove',{});opted=false;try{await subscription?.unsubscribe();}catch{}
  render('Notifications are off.');
 }catch(e){render(e.message||'Could not turn off notifications. Try again online.');}
 finally{busy=false;render();}
});
void init();
})();
