import {check,integer,checkBooks,bound,dateAt,DAY,worth,post} from './accounts.js';
import {placeInfo,rememberPlace,here,prices,hash} from './places.js';
export const extraNeeds={sleep:78,hygiene:70,condition:85,temperature:80,stress:20,happiness:55,loneliness:26,comfort:50,motivation:64,security:38,social:46};
export const dimensions=['affection','respect','familiarity','fear','attraction','resentment','loyalty','professional','reliability'];
export const attributes=['intelligence','charisma','strength','endurance','discipline','creativity','adaptability','negotiation','leadership','financial literacy'];
export function profile(options={}){
  return {name:options.name||'Alex Vale',age:integer(options.age??24,18,100),birthday:options.birthday||'03-14',
    nationality:options.nationality||'Undeclared',background:options.background||'Starting over',traits:options.traits||'Curious',
    preferences:options.preferences||'Independence',education:options.education||'Self-taught',qualifications:[],history:[],achievements:[],
    attributes:Object.fromEntries(attributes.map((k,i)=>[k,40+hash(k+(options.name||'' )+i)%21])),skills:[],conditions:[]};
}
export function practice(s,name,hours){
  let skill=s.player.skills.find(x=>x.name.toLowerCase()===name.toLowerCase());
  if(!skill){skill={name,hours:0};s.player.skills.push(skill)}
  skill.hours=Math.round((skill.hours+hours)*100)/100;
  if(skill.hours>=100&&!s.player.achievements.includes(name+' · 100 hours'))s.player.achievements.push(name+' · 100 hours');
}
export function person(s,p){
  if(p.bonds)return p;
  const i=hash(p.name+s.seed);
  Object.assign(p,{age:21+i%38,placeId:s.placeId,personality:['reserved','warm','pragmatic','wry'][i%4],
    ambition:['a secure home','a shop of their own','time to travel','supporting family'][i%4],preference:i%2?'consistency':'initiative',
    schedule:i%2?'Early shift':'Late shift',skills:[p.role],needs:{energy:70,social:50},bonds:Object.fromEntries(dimensions.map(k=>[k,0])),
    ties:[],memories:[],lastSeen:s.elapsed,alive:true});
  const wallet='person:'+p.id;
  s.accounts[wallet]=0;
  // NPC opening capital is separate from player income.
  post(s,'world:households',wallet,4500+i%9000,p.name+' · opening funds','Household equity',p.id);
  return p;
}
export function connect(s,p,note,amount=4){
  person(s,p);
  check(p.alive,'This person has died.');
  const b=p.bonds;
  b.familiarity=bound(b.familiarity+5);
  b.respect=bound(b.respect+amount);
  b.affection=bound(b.affection+amount);
  if(amount<0)b.resentment=bound(b.resentment-amount);
  p.lastSeen=s.elapsed;
  p.memories.push({at:s.elapsed,note});
  s.needs.social=bound(s.needs.social+10);
  s.needs.loneliness=bound(s.needs.loneliness-8);
}
export function setupFirm(s,b,model={}){
  if(b.account)return b;
  const unit=Math.max(25,Math.round(prices(s).wage*.18));
  Object.assign(b,{owner:'player',placeId:s.placeId,account:'firm:'+b.id,product:model.product||b.kind,
    input:model.input||'Materials',supplier:model.supplier||'District wholesaler',customer:'Local buyers',
    price:model.price||unit*4,unitCost:unit,capacity:6,equipment:'Basic kit',employees:[],delegated:false,
    reputation:0,marketing:0,sold:0,produced:0,days:0,closed:false,contracts:[],liability:0});
  s.accounts[b.account]=0;
  return b;
}
export function initialize(s,options={}){
  const p=placeInfo(s.location,s.seed);
  p.id='place-1';
  Object.assign(s,{version:2,player:profile(options),accounts:{bank:0,savings:0},places:[p],placeId:p.id,weather:s.weather||p.weather,
    jobs:[],assets:[],bills:[],alerts:[],history:[],summaries:[],loans:[],ancestors:[],skillsLog:[],routine:{care:true,work:false,social:false},
    fx:{[p.currency]:p.rate},shares:0,indexPrice:1000,budget:0,credit:55,standing:{industry:0,civic:0,employees:0},generation:1,
    processed:[],usage:{requests:0,tokens:0},legal:[],dayCount:s.checkpoint/DAY-1});
  Object.assign(s.needs,extraNeeds);
  for(const tx of s.ledger){
    const other='world:'+tx.counter;
    Object.assign(tx,{currency:'USD',date:dateAt(tx.time),value:Math.abs(tx.amount),entity:'',from:tx.amount>=0?other:'cash',to:tx.amount>=0?'cash':other});
  }
  for(const x of s.people)person(s,x);
  for(const b of s.businesses)setupFirm(s,b);
  if(s.debt)s.loans.push({id:'carried',balance:s.debt,lender:'world:credit',rate:500,period:1,due:s.dayCount+1});
  rememberPlace(s);
  s.history.push({at:s.elapsed,worth:worth(s)});
  return s;
}
export function guard(s,r){
  if(r.revision!==undefined)check(r.revision===s.turn,'Stale action. Reload the current life.');
  if(r.requestId!==undefined){
    check(typeof r.requestId==='string'&&/^[\w-]{1,100}$/.test(r.requestId),'Invalid request ID.');
    check(!s.processed.includes(r.requestId),'This action was already processed.');
  }
}
export function finish(original,s,r){
  if(r.requestId)s.processed.push(r.requestId);
  for(const p of s.people){
    person(s,p);
    const before=original.people.find(x=>x.id===p.id);
    if(!before||p.trust!==before.trust||p.notes!==before.notes){
      if(p.memories.at(-1)?.at!==original.elapsed)connect(s,p,p.notes||s.journal.at(-1).title,Math.sign(p.trust-(before?.trust||0))*3);
    }
  }
  for(const b of s.businesses)setupFirm(s,b);
  rememberPlace(s);
  s.fx[here(s).currency]??=here(s).rate;
  const e=s.journal.at(-1);
  const changes=(key,field)=>[...new Set([...original[key],...s[key]].map(x=>x.id))].flatMap(id=>{
    const delta=(s[key].find(x=>x.id===id)?.[field]||0)-(original[key].find(x=>x.id===id)?.[field]||0);
    return delta?[{id,delta}]:[];
  });
  e.changes={from:original.placeId,to:s.placeId,cash:s.cash-original.cash,debt:s.debt-original.debt,
    entries:[original.ledger.length,s.ledger.length],trust:changes('people','trust'),items:changes('inventory','qty')};
  if(s.turn%20===0)s.summaries.push({at:s.elapsed,text:s.journal.slice(-20).map(x=>x.title).join(' · ').slice(0,500)});
  if(s.turn%10===0)s.history.push({at:s.elapsed,worth:worth(s)});
  return s;
}
export function wellness(s,minutes,activity){
  const n=s.needs,h=minutes/60,exposed=!s.sheltered&&!s.market;
  n.sleep+=activity==='sleep'?10*h:-3*h;
  n.hygiene-=1.7*h;
  n.temperature+=(exposed?-4:1)*h;
  n.comfort+=(s.sheltered?1:-1)*h;
  n.stress+=((n.energy<20?3:0)+(s.debt?1:0)+(activity==='work'?1:0)-(activity==='sleep'?3:0))*h;
  n.condition+=(n.sleep<10||n.hygiene<10?-2:.3)*h;
  n.security+=(s.cash<300?-1:.25)*h;
  n.social-=h*.8;n.loneliness+=h*.5;
  n.happiness+=(n.social<20||n.stress>70?-1:.15)*h;
  n.motivation+=(n.happiness>40?.4:-1)*h;
  if(n.temperature<10||n.condition<10)n.health-=h*2;
  if(n.health<35&&!s.player.conditions.length)s.player.conditions.push('Exhaustion');
  for(const k in n)n[k]=Math.round(bound(n[k])*10)/10;
}
export function validateLife(s){
  for(const key of ['places','jobs','bills','people','businesses','assets','inventory','loans']){
    const rows=s[key];
    check(Array.isArray(rows)&&rows.every(x=>typeof x.id==='string'&&/^[\w-]{1,100}$/.test(x.id))&&new Set(rows.map(x=>x.id)).size===rows.length,'Duplicate or invalid '+key);
  }
  for(const k of ['alerts','history','processed','summaries','ancestors','legal'])check(Array.isArray(s[k]),'Invalid '+k);
  check(new Set(s.processed).size===s.processed.length,'Duplicate actions.');
  check(here(s)?.name===s.location.name&&here(s).biome===s.location.biome,'Invalid current place.');
  check(typeof s.player.name==='string'&&Array.isArray(s.player.skills)&&Array.isArray(s.player.qualifications)&&Array.isArray(s.player.conditions),'Invalid character.');
  for(const k of attributes)integer(s.player.attributes[k],0,100);
  for(const k of Object.keys(extraNeeds))check(Number.isFinite(s.needs[k])&&s.needs[k]>=0&&s.needs[k]<=100,'Invalid need.');
  for(const p of s.places){
    check(Array.isArray(p.sites)&&p.sites.includes(p.landmark)&&typeof p.name==='string','Invalid location.');
    for(const k of ['prices','demand','supply','technology','credit'])integer(p.economy[k],1,100000);
    integer(s.fx[p.currency],1,1e6);
  }
  const validPlace=x=>s.places.some(p=>p.id===x.placeId);
  for(const p of s.people){
    check(validPlace(p)&&Array.isArray(p.ties)&&Array.isArray(p.memories)&&Object.hasOwn(s.accounts,'person:'+p.id),'Invalid contact.');
    for(const k of dimensions)integer(p.bonds[k],0,100);
  }
  for(const b of s.businesses){
    check(validPlace(b)&&b.account==='firm:'+b.id&&Object.hasOwn(s.accounts,b.account)&&['player','sold','closed'].includes(b.owner),'Invalid business account.');
    for(const k of ['capacity','price','unitCost'])integer(b[k],1);
    for(const x of b.employees){check(s.people.some(p=>p.id===x.id),'Unknown employee.');integer(x.salary,1)}
  }
  for(const a of s.assets){check(validPlace(a)&&['player','sold'].includes(a.owner),'Invalid ownership.');integer(a.value);integer(a.condition,0,100)}
  for(const j of s.jobs){check(validPlace(j)&&s.people.some(x=>x.id===j.contact),'Unknown employer.');integer(j.wage,1)}
  for(const b of s.bills){integer(b.amount,1);integer(b.interval,1);integer(b.due)}
  for(const k of ['dayCount','shares','indexPrice','budget','credit'])integer(s[k]);
  check(s.dayCount===s.checkpoint/DAY-1,'Invalid calendar.');
  check(s.loans.reduce((n,l)=>n+integer(l.balance),0)===s.debt,'Debt does not reconcile.');
  for(const l of s.loans){integer(l.period,1);integer(l.rate,0,500);integer(l.due);check(l.lender==='world:credit'||s.people.some(p=>'person:'+p.id===l.lender),'Invalid lender.')}
  checkBooks(s);
  integer(worth(s),-Number.MAX_SAFE_INTEGER);
}
