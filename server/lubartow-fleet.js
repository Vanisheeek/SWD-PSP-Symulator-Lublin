'use strict';
// Aktualizacja 8.39. Tylko wpisy dostarczone z poprzednią wersją.
const retired = new Set([
  'OSP KSRG Nowa Wola|459[L]19|GCBA 6/32 Jelcz P325 (arch.)',
  'KP PSP Lubartów|450[L]92|SLRr Toyota Hilux',
  'OSP KSRG Ostrów Lubelski|459[L]04|GCBA 8,2/32 Tatra 815 (arch.)'
]);
function oldVehicle(u,v) {
  return retired.has([u.name,v.id,v.name].join('|')) ||
    (v.name==='GBA (symulacja)' && /^45[89]\[L\]\d{2}$/.test(v.id));
}
function migrate(saved, profile) {
  // Zachowaj sprzęt na podpiętych zestawach i nie twórz drugiej kopii po zmianie numeru.
  const numbers=new Map([['Nowa Wola quad','459[L]Q09'],['Wólka quad','459[L]Q02'],['Kock łódź','459[L]Ł01']]);
  for(const u of saved.unitsOSP||[])for(const v of u.vehicles||[])if(numbers.has(v.id))v.id=numbers.get(v.id);
  for(const e of saved.events||[])for(const v of e.vehicles||[])if(numbers.has(v.gear?.id))v.gear.id=numbers.get(v.gear.id);
  const active=new Set();
  for(const e of saved.events||[])for(const v of e.vehicles||[]){
    if(v.phase==='DONE')continue;
    active.add(v.id);
    if(v.gear)active.add(v.gear.id);
  }
  for(const p of saved.plannedOutings||[])
    if(['scheduled','departed','returning','linked'].includes(p.state))active.add(p.vehicleId);
  for(const key of ['unitsPSP','unitsOSP']){
    const defs=new Map(profile[key].map(u=>[u.name,u]));
    saved[key]=(saved[key]||[]).filter(u=>{
      u.vehicles=(u.vehicles||[]).filter(v=>{
        if(!oldVehicle(u,v))return true;
        if(!active.has(v.id))return false;
        // Dawny numer może dziś należeć do innej remizy.
        // Zachowaj rozpoczęty wyjazd i odłóż przydział do następnego wczytania.
        for(const target of profile[key]){
          if(target.name!==u.name)target.vehicles=target.vehicles.filter(n=>n.id!==v.id);
        }
        return true;
      });
      if(u.vehicles.length||defs.has(u.name))return true;
      if(saved.unitExactLocations) delete saved.unitExactLocations[u.name];
      return false;
    });
  }
}
let raw;
function preview(state){
  if(!state)return state;
  if(!raw){
    const text=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','lubartow.js'),'utf8');
    raw=JSON.parse(text.match(/var RAW_PROFILES\s*=\s*(\[[\s\S]*?\])\s*;/)[1])[0];
  }
  const specs=rows=>rows.map(([name,,,,,,vs])=>({name,vehicles:vs.map(([id,name,obsada])=>({id,name,obsada,status:'green'}))}));
  const defs={unitsPSP:specs(raw.psp),unitsOSP:specs(raw.osp)};
  migrate(state,defs);
  for(const key of Object.keys(defs)){
    for(const def of defs[key]){
      const u=state[key].find(x=>x.name===def.name);
      if(!u){state[key].push(def);continue}
      for(const v of def.vehicles){
        const old=u.vehicles.find(x=>x.id===v.id);
        if(old)old.name=v.name;
        else u.vehicles.push(v);
      }
    }
  }
  return state;
}
module.exports={migrate,preview};
