'use strict';
function position(v,e,state){
 const back=v.phase==='RETURN';
 if(!back&&v.phase!=='TRAVEL')return;
 let path=back?v.returnGeometry:v.travelGeometry;
 if(!path?.length){
  const u=state.unitExactLocations?.[v.unitName];
  if(!u||!e.lat||!e.lng)return;
  path=[[u.lat,u.lng],[e.lat,e.lng]];
  if(back)path.reverse();
 }
 const time=back?v.returnTime:v.travelTime,total=back?v.returnRouteSeconds||v.baseRouteSeconds:v.baseRouteSeconds;
 const t=Math.max(0,Math.min(1,1-(time||0)/Math.max(1,total||time||1)))*(path.length-1);
 const a=path[Math.floor(t)],b=path[Math.ceil(t)];
 if(!a||!b)return;
 const p=[0,1].map(i=>+(Number(a[i])+(b[i]-a[i])*(t%1)).toFixed(5));
 if(p.every(Number.isFinite))return p;
}
function share(rooms,roomName,approved){
 const sent=new WeakMap(),dest=new WeakMap();
 return ()=>{
  const live=rooms.filter(r=>r.game&&r.players.size),out=new Map(live.map(r=>[r,[]])),groups=new Map();
  for(const r of live){
   const state=r.game.window?.kwMapState841?.()||r.game.state?.();
   for(const e of state?.events||[]){
    if(!e.kwGroup&&!e.regionalTrip)continue;
    const cars=(e.vehicles||[]).filter(v=>v.phase!=='DONE'&&(e.status==='ACTIVE'||v.phase==='RETURN')).map(v=>({
     id:v.id,name:v.name,unit:v.unitName,origin:roomName(r),crew:v.obsada,kind:v.specialistKind,
     phase:v.awaitAlarm?'ASSIGN':v.phase,pos:position(v,e,state),eta:v.phase==='TRAVEL'?v.travelTime:v.phase==='RETURN'?v.returnTime:null
    }));
    if(e.kwGroup){
     const key=r.id+':'+e.kwGroup;
     if(!groups.has(key))groups.set(key,[]);
     groups.get(key).push({r,e,cars});
    }else if(cars.length&&e.lat&&e.lng){
     let target=dest.get(e);
     if(!target||target.lat!==e.lat||target.lng!==e.lng){
      const county=r.game.window?.county837?.([e.lat,e.lng]);
      target={lat:e.lat,lng:e.lng,county};dest.set(e,target);
     }
     const host=live.find(n=>n!==r&&n.id===r.id&&n.county===target.county);
     if(host)out.get(host).push({id:null,source:r.county+':'+e.id,city:e.city,street:e.street,lat:e.lat,lng:e.lng,desc:e.desc,cars});
    }
   }
  }
  for(const members of groups.values())for(const {r,e} of members){
   const cars=members.filter(n=>n.r!==r).flatMap(n=>n.cars);
   if(cars.length)out.get(r).push({id:e.id,group:e.kwGroup,cars});
  }
  for(const [r,rows] of out){
   const json=rows.length?JSON.stringify(rows):'';
   for(const s of r.players)if(s.emit&&approved(s)&&(sent.get(s)||'')!==json){
    s.emit('kwShared',rows);sent.set(s,json);
   }
  }
 };
}
module.exports={share,position};
