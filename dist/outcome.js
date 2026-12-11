// Online outcomes come from the storyteller. This reducer validates and commits
// one complete turn; it never runs the offline action rules.
import {ACTIONS,BIOMES,assertState,money} from './engine.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const text=(x,max)=>String(x??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,max);
function integer(n,min,max,label){if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(`AI outcome has an invalid ${label}.`);return n;}
function id(n){if(typeof n!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(n))throw Error('AI outcome has an invalid entity ID.');return n;}
function list(value,label,max=20){if(value===undefined)return [];if(!Array.isArray(value)||value.length>max)throw Error(`AI outcome has invalid ${label}.`);return value;}
const CATEGORIES={labor_income:'Labor income',trade_income:'Trading income',other_income:'Other income',food_expense:'Food expense',water_expense:'Water expense',lodging_expense:'Lodging expense',other_expense:'Other expense',business_income:'Business income',business_expense:'Business expense',investment:'Business investment',loan:'Loan liability',repayment:'Loan liability'};
export function applyAIOutcome(original,request,outcome){
 assertState(original);
 if(original.needs.health<=0)throw Error('This life has ended. Start a new life or undo the last turn.');
 if(original.elapsed>=original.checkpoint)throw Error('Review your day before continuing.');
 if(!outcome||typeof outcome.narrative!=='string'||outcome.narrative.trim().length<5||typeof outcome.title!=='string'||!outcome.title.trim())throw Error('The AI returned an incomplete scene.');
 const minutes=integer(outcome.minutes,1,Math.min(720,original.checkpoint-original.elapsed),'duration');
 const s=copy(original),start=s.elapsed,effects=[];s.turn++;s.pending=null;
 const world=outcome.world??{};
 if(typeof world!=='object'||Array.isArray(world))throw Error('AI outcome has invalid world changes.');
 if(world.biome!==undefined){if(!Object.hasOwn(BIOMES,world.biome))throw Error('AI outcome has an unknown environment.');s.location.biome=world.biome;}
 if(world.locationName!==undefined){if(typeof world.locationName!=='string'||!world.locationName.trim())throw Error('AI location is missing a name.');s.location.name=text(world.locationName,120);s.location.coords='Unmapped · fictional approximation';}
 if(world.landmark!==undefined){if(typeof world.landmark!=='string')throw Error('Invalid landmark.');s.location.landmark=text(world.landmark,120);effects.push(`At ${s.location.landmark}`);}
 for(const [field,key] of [['marketAccessible','market'],['sheltered','sheltered']])if(world[field]!==undefined){if(typeof world[field]!=='boolean')throw Error(`Invalid ${field}.`);if(s[key]!==world[field])effects.push(field==='marketAccessible'?(world[field]?'Trade within reach':'Away from trading places'):(world[field]?'Shelter secured':'Shelter left behind'));s[key]=world[field];}
 if(world.weather!==undefined){if(typeof world.weather!=='string')throw Error('Invalid weather.');s.weather=text(world.weather,120);}
 if(world.reputationDelta!==undefined){const delta=integer(world.reputationDelta,-25,25,'reputation change');s.reputation=clamp(s.reputation+delta,-100,100);if(delta)effects.push(`Reputation ${delta>0?'+':''}${delta}`);}
 for(const entry of list(outcome.businesses,'businesses',5)){
  const entityId=id(entry.id);let business=s.businesses.find(x=>x.id===entityId);
  if(!business){if(typeof entry.name!=='string'||!entry.name.trim()||typeof entry.kind!=='string'||!entry.kind.trim())throw Error('A new venture needs a name and type.');if(s.businesses.length>=20)throw Error('This prototype supports up to 20 ventures.');business={id:entityId,name:text(entry.name,60),kind:text(entry.kind,80),invested:0,stock:0,revenue:0,costs:0,partnership:false};s.businesses.push(business);effects.push(`Started ${business.name}`);}
  if(entry.stockDelta!==undefined){const delta=integer(entry.stockDelta,-1000,1000,'stock change');if(business.stock+delta<0)throw Error('A venture cannot use stock it does not own.');business.stock+=delta;}
  if(entry.partnerId!==undefined){const partner=s.people.find(x=>x.id===entry.partnerId)||list(outcome.relationships,'relationships').find(x=>x.id===entry.partnerId);if(!partner)throw Error('A referral partner must be an established person.');business.partnerId=entry.partnerId;business.partnership=true;}
 }
 for(const tx of list(outcome.transactions,'transactions')){
  if(!tx||!Object.hasOwn(CATEGORIES,tx.category))throw Error('AI outcome has an unknown transaction category.');
  const amount=integer(tx.amountCents,-1000000,1000000,'transaction amount');if(!amount)throw Error('A transaction cannot have zero value.');
  const positive=['labor_income','trade_income','other_income','business_income','loan'].includes(tx.category);if(positive!==(amount>0))throw Error('Transaction direction does not match its category.');
  if(typeof tx.label!=='string'||!tx.label.trim())throw Error('Every transaction needs a description.');
  if(s.cash+amount<0)throw Error('The proposed action costs more cash than you have.');
  let business;if(['business_income','business_expense','investment'].includes(tx.category)){business=s.businesses.find(x=>x.id===tx.businessId);if(!business)throw Error('Business transactions must name an existing venture.');}
  if(tx.category==='loan')s.debt+=amount;
  if(tx.category==='repayment'){if(-amount>s.debt)throw Error('Cannot repay more than the outstanding debt.');s.debt+=amount;}
  if(business){if(tx.category==='business_income')business.revenue+=amount;else if(tx.category==='business_expense')business.costs-=amount;else business.invested-=amount;}
  s.cash+=amount;s.ledger.push({id:`tx-${s.turn}-${s.ledger.length}`,time:start,label:text(tx.label,160),amount,counter:CATEGORIES[tx.category],balance:s.cash});effects.push(`${amount>0?'+':''}${money(amount)} · ${text(tx.label,70)}`);
 }
 for(const entry of list(outcome.inventory,'inventory')){
  const entityId=id(entry.id),delta=integer(entry.quantityDelta,-1000,1000,'inventory quantity');if(!delta)continue;
  let item=s.inventory.find(x=>x.id===entityId);
  if(!item){if(delta<0)throw Error('Cannot consume an item you do not own.');if(typeof entry.name!=='string'||!entry.name.trim())throw Error('New items need a name.');item={id:entityId,name:text(entry.name,100),qty:0,value:integer(entry.unitValueCents??0,0,1000000,'item value')};s.inventory.push(item);}
  if(item.qty+delta<0)throw Error(`Not enough ${item.name} in your inventory.`);item.qty+=delta;effects.push(`${delta>0?'+':''}${delta} ${item.name}`);
 }
 s.inventory=s.inventory.filter(x=>x.qty>0);
 for(const entry of list(outcome.relationships,'relationships')){
  const entityId=id(entry.id),delta=integer(entry.trustDelta??0,-40,40,'trust change');let person=s.people.find(x=>x.id===entityId);
  if(!person){if(typeof entry.name!=='string'||!entry.name.trim()||typeof entry.role!=='string')throw Error('New people need a name and role.');person={id:entityId,name:text(entry.name,60),role:text(entry.role,100),trust:0,notes:''};s.people.push(person);effects.push(`Met ${person.name}`);}
  person.trust=clamp(person.trust+delta,0,100);if(entry.notes!==undefined)person.notes=text(entry.notes,800);if(delta)effects.push(`${person.name} · trust ${delta>0?'+':''}${delta}`);
 }
 // Ordinary passage of time still belongs to the simulation. Action-specific
 // effects (a drink, injury, sleep) are AI-proposed deltas, applied once below.
 const hours=minutes/60,biome=BIOMES[s.location.biome];
 const sleeping=request.type==='sleep'||outcome.activity==='sleep';
 s.needs.food-=hours*2.7;s.needs.water-=hours*(s.location.biome==='desert'?6:4);s.needs.energy-=hours*(sleeping?.4:3.2);
 if(!s.sheltered&&!s.market)s.needs.health-=hours*biome.danger;
 const needs=outcome.needsDelta??{};if(typeof needs!=='object'||Array.isArray(needs))throw Error('AI outcome has invalid needs changes.');
 for(const [key,delta] of Object.entries(needs)){if(!Object.hasOwn(s.needs,key)||!Number.isFinite(delta)||Math.abs(delta)>100)throw Error('AI outcome has an invalid need change.');s.needs[key]+=delta;}
 if(s.needs.food<10)s.needs.health-=hours*2;if(s.needs.water<10)s.needs.health-=hours*5;if(s.needs.energy<5)s.needs.health-=hours*2;
 for(const k in s.needs)s.needs[k]=Math.round(clamp(s.needs[k],0,100)*10)/10;
 const dialogue=list(outcome.dialogue,'dialogue',8).map(line=>{if(typeof line?.speaker!=='string'||typeof line.text!=='string')throw Error('AI outcome contains invalid dialogue.');return {speaker:text(line.speaker,60),text:text(line.text,1500)};});
 for(const fact of list(outcome.memories,'memories',8)){if(typeof fact!=='string')throw Error('AI memory must be text.');if(fact.trim())s.memories.push({turn:s.turn,kind:'world',fact:text(fact,600)});}
 s.suggestions=list(outcome.suggestions,'suggestions',5).map(entry=>{if(typeof entry?.text!=='string'||!entry.text.trim())throw Error('AI suggestions must contain an action.');return {text:text(entry.text,500),label:text(entry.label||entry.text,70)};});
 s.elapsed+=minutes;if(request.type==='explore')s.explored++;effects.push(`${minutes} min elapsed`);
 s.journal.push({turn:s.turn,time:start,end:s.elapsed,action:text(request.text||ACTIONS[request.type]?.label||'Try something',1000),type:request.type||'custom',title:text(outcome.title,100),narrative:text(outcome.narrative,9000),dialogue,effects,source:'AI narrator'});
 assertState(s);return s;
}
