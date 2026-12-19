const createStillwaterSdkLoader=(()=>{'use strict';
// Local candidate. Uses the official explicit initialization callback when loading
// the SDK, and the documented ready callback only for an already-present SDK.
const CLOUDFLARE_SDK='https://challenges.cloudflare.com/turnstile/v0/api.js';
let callbackSequence=0;
const stageError=stage=>Object.assign(new Error(stage),{stage});

function buildSdkLoader({win=window,doc=document,sdkUrl=CLOUDFLARE_SDK,deadlineMs=15_000,errorGraceMs=60}={}){
 let pending;
 return function getSdk(){
  if(pending)return pending;
  const attempt=new Promise((resolve,reject)=>{
   let timer,settled=false,script,callbackName,loaded=false,errorTimer;
   const url=new URL(sdkUrl);url.searchParams.set('render','explicit');
   const done=(stage,api)=>{
    if(settled)return;settled=true;clearTimeout(timer);clearTimeout(errorTimer);
    doc.removeEventListener('securitypolicyviolation',policy,true);
    // Keep old callback names harmless: a delayed script must never settle a retry.
    if(callbackName&&win[callbackName]===onVendorReady)win[callbackName]=()=>{};
    if(script){script.removeEventListener('load',onScriptLoad);script.removeEventListener('error',onScriptError);if(stage)script.remove();}
    if(stage)reject(stageError(stage));else resolve(api);
   };
   function accept(api){typeof api?.render==='function'?done(null,api):done('sdk-api-missing');}
   function onVendorReady(){accept(win.turnstile);}
   function onScriptLoad(){if(!settled)loaded=true;}
   function onScriptError(){if(settled)return;clearTimeout(timer);clearTimeout(errorTimer);errorTimer=setTimeout(()=>done('sdk-script-error'),errorGraceMs);}
   function policy(e){
    if(e.disposition!=='enforce'||!['script-src','script-src-elem'].includes(e.effectiveDirective))return;
    try{if(new URL(e.blockedURI).origin===url.origin)done('sdk-policy-block');}catch{/* Ignore inline and unrelated signals. */}
   }
   doc.addEventListener('securitypolicyviolation',policy,true);
   timer=setTimeout(()=>done(loaded?'sdk-init-timeout':'sdk-request-timeout'),deadlineMs);
   if(win.turnstile){
    loaded=true;
    try{const api=win.turnstile;if(typeof api.ready!=='function'){done('sdk-api-missing');return;}api.ready(()=>accept(api));}catch{done('sdk-init-error');}
    return;
   }
   do{callbackName=`stillwaterSdkLoadedV2_${++callbackSequence}`;}while(callbackName in win);
   url.searchParams.set('onload',callbackName);win[callbackName]=onVendorReady;
   try{
    script=doc.createElement('script');script.async=true;
    script.addEventListener('load',onScriptLoad);script.addEventListener('error',onScriptError);
    script.src=url.href;doc.head.append(script);
   }catch{done('sdk-init-error');}
  });
  pending=attempt;
  // No automatic retry. A later deliberate action may start a fresh attempt.
  void attempt.catch(()=>{if(pending===attempt)pending=undefined;});
  return attempt;
 };
}

return buildSdkLoader;
})();
