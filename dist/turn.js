import {applyAction,parseAction,ACTIONS} from './engine.js';
import {resolveAction} from './ai.js';
import {applyAIOutcome} from './outcome.js';
export async function resolveTurn(state,request,config,options={}){
 if(options.signal?.aborted)throw Error('Action cancelled.');
 if(config.provider==='offline'){
  const next=applyAction(state,{...request,type:request.type||parseAction(request.text)});next.pending=null;return next;
 }
 if(!config.key)throw Error('Your AI narrator needs its API key. Reconnect it in Narrator settings. Offline mode has not been activated.');
 const attempt={...request,text:request.text||`${ACTIONS[request.type]?.label||'Try something'}${request.name?`: ${request.name} (${request.kind||'business'})`:''}`};
 const outcome=await resolveAction(state,attempt,config,options);
 if(options.signal?.aborted)throw Error('Action cancelled.');
 return applyAIOutcome(state,attempt,outcome);
}
