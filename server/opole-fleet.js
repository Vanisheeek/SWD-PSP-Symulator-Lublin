'use strict';
// Zmiana oznaczeń w Opolu. Nie przepisuj zamkniętych kart i treści meldunków.
const before='481[L]23',after='481[L]25',old='OSP KSRG Boiska-Kolonia',first='OSP KSRG Boiska S.1',second='OSP KSRG Boiska S.2';
function migrate(saved,profile){
 const specs=new Map([...profile.unitsPSP,...profile.unitsOSP].flatMap(u=>u.vehicles.map(v=>[v.id,v])));
 const station=id=>id==='489[L]35'?second:first;
 const busy=new Set(),live=new Set();
 for(const e of saved.events||[]){
  if(e.status==='ACTIVE'||e.vehicles?.some(v=>v.phase!=='DONE'))live.add(e.id);
  for(const v of e.vehicles||[])if(v.phase!=='DONE')busy.add(v.id);
 }
 for(const p of saved.plannedOutings||[])if(['scheduled','departed','linked','returning'].includes(p.state))busy.add(p.vehicleId);
 // Jeśli oba wozy były jednocześnie w akcji w zapisie mieszanym, dokończ stary wyjazd bez łączenia obsad.
 const rename=specs.has(after)&&!specs.has(before)&&!(busy.has(before)&&busy.has(after));
 const split=profile.unitsOSP.some(u=>u.name===first);
 const seen=new WeakSet();
 function refs(x){
  if(!x||typeof x!=='object'||seen.has(x))return;
  seen.add(x);
  const target=station(x.vehicleId||x.vehicle||x.id);
  for(const [k,v] of Object.entries(x)){
   if(['desc','notes','radioLogs','logs','commandHistory','history87','reconReport'].includes(k))continue;
   if(rename&&v===before)x[k]=after;
   else if(split&&v===old)x[k]=target;
   else if(v&&typeof v==='object')refs(v);
   const name=rename&&k===before?after:split&&k===old?target:k;
   if(name!==k&&!Object.hasOwn(x,name)){x[name]=x[k];delete x[k]}
  }
 }
 for(const e of saved.events||[])if(live.has(e.id)){
  refs(e);
  for(const v of e.vehicles||[])if(v.phase!=='DONE'&&specs.has(v.id))v.name=specs.get(v.id).name;
 }
 for(const x of saved.plannedOutings||[])if(busy.has(x.vehicleId))refs(x);
 for(const x of saved.eremizaRecords||[])if(live.has(x.event))refs(x);
 for(const x of saved.swdPhoneCalls||[])if(x.status!=='ended')refs(x);
 refs(saved.regional);
 if(rename)for(const u of saved.unitsPSP||[]){
  const prior=u.vehicles.find(v=>v.id===before);
  if(!prior)continue;
  const next=u.vehicles.find(v=>v.id===after);
  if(next)u.vehicles=u.vehicles.filter(v=>v!==(busy.has(before)?next:prior));
  prior.id=after;
 }
 if(split){
  const list=saved.unitsOSP||[];
  for(const unit of list.filter(x=>x.name===old)){
   for(const v of unit.vehicles){
    const name=station(v.id);
    let dst=list.find(x=>x.name===name);
    if(!dst){dst={...unit,name,vehicles:[]};list.push(dst)}
    const i=dst.vehicles.findIndex(x=>x.id===v.id);
    if(i<0)dst.vehicles.push(v);
    else if(v.status!=='green'&&dst.vehicles[i].status==='green')dst.vehicles[i]=v;
   }
  }
  saved.unitsOSP=list.filter(u=>u.name!==old);
  if(saved.unitExactLocations)delete saved.unitExactLocations[old];
 }
}
let catalog;
function preview(state){
 if(!state)return state;
 if(!catalog){
  const text=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','opole.js'),'utf8');
  const match=text.match(/var RAW_PROFILES\s*=\s*(\[[\s\S]*?\])\s*;/);
  const raw=JSON.parse(match[1])[0];
  const units=rows=>rows.map(([name,,,,,,vs])=>({name,vehicles:vs.map(([id,name,obsada])=>({id,name,obsada,status:'green'}))}));
  catalog={unitsPSP:units(raw.psp),unitsOSP:units(raw.osp)};
 }
 migrate(state,catalog);
 for(const key of ['unitsPSP','unitsOSP']){
  const units=state[key]??=[];
  for(const def of catalog[key]){
   let u=units.find(x=>x.name===def.name);
   if(!u){u={name:def.name,vehicles:[]};units.push(u)}
   for(const spec of def.vehicles){
    const v=u.vehicles.find(x=>x.id===spec.id);
    if(v)v.name=spec.name;
    else u.vehicles.push({...spec})
   }
  }
 }
 return state;
}
module.exports={migrate,preview};
