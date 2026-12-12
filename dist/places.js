export const PRESETS=[
 {name:'Valparaíso, Chile',biome:'city',landmark:'a weathered harbor arcade',coords:'33.05° S · 71.62° W'},
 {name:'Kyoto, Japan',biome:'city',landmark:'a quiet shopping lane',coords:'35.01° N · 135.77° E'},
 {name:'Marrakesh, Morocco',biome:'town',landmark:'the edge of a waking souk',coords:'31.63° N · 7.98° W'},
 {name:'Amazon rainforest, Brazil',biome:'jungle',landmark:'a rain-soaked clearing',coords:'3.47° S · 62.22° W'},
 {name:'Sahara, Algeria',biome:'desert',landmark:'a low ridge above the dunes',coords:'25.00° N · 3.00° E'},
 {name:'Svalbard, Norway',biome:'arctic',landmark:'an abandoned field shelter',coords:'78.22° N · 15.65° E'},
 {name:'Tuamotu Islands, French Polynesia',biome:'island',landmark:'a narrow strip of coral beach',coords:'16.00° S · 142.00° W'},
 {name:'Patagonia, Argentina',biome:'wilderness',landmark:'a wind-bent trailhead',coords:'49.33° S · 72.89° W'},
 {name:'Lagos, Nigeria',biome:'city',landmark:'a busy roadside junction',coords:'6.52° N · 3.38° E'},
 {name:'A village in the Himalayas, Nepal',biome:'town',landmark:'a stone terrace above the valley',coords:'28.21° N · 83.97° E'},
 {name:'Outback, Australia',biome:'desert',landmark:'a dry creek bed',coords:'24.00° S · 134.00° E'},
 {name:'Remote Scottish Highlands',biome:'wilderness',landmark:'a misty hillside',coords:'57.12° N · 4.71° W'}
];
export const BIOMES={
 city:{label:'Urban',weather:'Cool coastal air',danger:0.6,market:true,wage:650,food:350,water:120,bed:1400,seed:2200,scene:'Shutters rattle open. Someone is dragging crates over the pavement; somewhere nearby, breakfast is being cooked. A city has a thousand ways to make a living, but none of them know your name yet.',spots:['Market arcade','Freight yard','Public fountain','Hostel desk'],npc:'Ari',role:'market trader'},
 town:{label:'Small settlement',weather:'A clear, quiet morning',danger:0.7,market:true,wage:500,food:250,water:80,bed:1000,seed:1800,scene:'Smoke lifts from the first kitchen fires. A delivery cart waits beside a shop. People here notice strangers, and they will remember what you do next.',spots:['Village market','Delivery depot','Community well','Guesthouse'],npc:'Samira',role:'shopkeeper'},
 jungle:{label:'Rainforest',weather:'Humid · rain approaching',danger:1.7,market:false,wage:450,food:280,water:100,bed:900,seed:1600,scene:'Water ticks from leaves above you. The forest is close, layered, alive. There is no sign of a road. A faint cut in the undergrowth may be an old footpath.',spots:['Forest clearing','Faint footpath','Stream bank','Tree canopy'],npc:'Ren',role:'field guide'},
 desert:{label:'Desert',weather:'Dry heat · exposed terrain',danger:2.3,market:false,wage:550,food:300,water:160,bed:1100,seed:1800,scene:'Light spreads across sand and stone. The morning is still bearable, but the heat is gathering. Far away, something straight interrupts the horizon. It might be a track.',spots:['Dune ridge','Distant track','Rock overhang','Dry wash'],npc:'Noor',role:'route trader'},
 arctic:{label:'Arctic',weather:'Subzero · biting wind',danger:2.6,market:false,wage:900,food:550,water:200,bed:1800,seed:3000,scene:'The wind finds every gap in your clothes. Snow has drifted against an old shelter. There is a rusted radio mast beyond it, and no voices anywhere.',spots:['Field shelter','Radio mast','Ice ridge','Supply trail'],npc:'Alex',role:'station technician'},
 island:{label:'Remote island',weather:'Salt breeze · rising tide',danger:1.8,market:false,wage:500,food:300,water:120,bed:1000,seed:1700,scene:'The tide is moving over the reef. Behind you, palms give way to dense green. There is driftwood on the high-water line and a thin thread of smoke beyond the headland.',spots:['Coral beach','Palm grove','Rock pool','Distant headland'],npc:'Kai',role:'boat mechanic'},
 wilderness:{label:'Wilderness',weather:'Cold mist · changeable',danger:1.8,market:false,wage:600,food:350,water:100,bed:1100,seed:1900,scene:'Grass bends under a cold wind. A rough trail disappears into low cloud. You can hear running water somewhere below, but the nearest roof is out of sight.',spots:['Trailhead','River bend','Rock shelter','Ranger track'],npc:'Rowan',role:'ranger'}
};

import countries from './countries.js';
export {countries};
export function hash(str) {
  let x=17;
  for(const c of str) x=(Math.imul(31,x)+c.codePointAt(0))>>>0;
  return x;
}
const pick=(items,random)=>items[Math.floor(random()*items.length)];
export function randomPlace(mode='any',code='',random=Math.random){
  if(mode==='wilderness'&&!code)return {...pick(PRESETS.filter(p=>!BIOMES[p.biome].market),random)};
  const c=countries.find(x=>x.code===code)??pick(countries.filter(x=>x.capital&&x.population>5000),random);
  const biome=mode==='urban'?'city':mode==='rural'?'town':mode==='wilderness'?'wilderness':pick(['city','city','town','wilderness'],random);
  const region=biome==='city'?c.capital||'Port district':biome==='town'?'Village outside '+(c.capital||c.name):'Backcountry';
  return {name:region+', '+c.name,code:c.code,biome,landmark:pick(BIOMES[biome].spots,random)};
}
export function placeInfo(loc,seed){
  const tail=loc.name.split(',').at(-1).trim().toLowerCase();
  const c=countries.find(x=>x.code===loc.code||x.name.toLowerCase()===tail||x.capital.toLowerCase()===tail);
  const i=hash(loc.name+seed), b=BIOMES[loc.biome];
  const currency=c?.currency||'USD';
  return {country:c?.name||'Unmapped territory',code:c?.code||'',region:c?.continent||'Uncharted',
    district:['North','East','Old','Lower'][i%4]+(b.market?' quarter':' reach'),language:c?.language||'local',
    currency,rate:currency==='USD'?100:80+hash(currency)%1100, tax:3+i%6,
    density:loc.biome==='city'?'Dense':b.market?'Low':'Isolated',transport:b.market?'Bus and foot':'Trail',
    economy:{prices:100,demand:100,competition:2+i%3,credit:6+i%7,growth:0,technology:100,supply:100},
    weather:b.weather,market:b.market,sheltered:false,reputation:0,explored:0,visits:1,sites:[loc.landmark],...loc};
}
export const here=s=>s.places.find(p=>p.id===s.placeId);
export function rememberPlace(s){
  const p=here(s);
  Object.assign(p,s.location,{sheltered:s.sheltered,market:s.market,reputation:s.reputation,explored:s.explored,weather:s.weather});
  if(!p.sites.includes(p.landmark))p.sites.push(p.landmark);
}
export function visit(s,loc){
  rememberPlace(s);
  let p=s.places.find(x=>x.name.toLowerCase()===loc.name.toLowerCase());
  if(!p){
    if(!Object.hasOwn(BIOMES,loc.biome))throw Error('Choose an environment.');
    p=placeInfo({name:loc.name,biome:loc.biome,landmark:loc.landmark||BIOMES[loc.biome].spots[0],coords:loc.coords||'Simulated vicinity',code:loc.code},s.seed);
    p.id='place-'+(s.places.length+1);
    s.places.push(p);
  }else p.visits++;
  s.placeId=p.id;
  s.location={name:p.name,biome:p.biome,landmark:p.landmark,coords:p.coords};
  for(const k of ['market','sheltered','explored','reputation','weather'])s[k]=p[k];
}
export function prices(s,p=here(s)){
  const b=BIOMES[p.biome], e=p.economy;
  const local={...b};
  for(const k of ['food','water','bed','seed','wage']){
    const factor=k==='wage'?e.demand/100:100/e.supply;
    local[k]=Math.max(1,Math.round(b[k]*factor*e.prices/100));
  }
  return local;
}
