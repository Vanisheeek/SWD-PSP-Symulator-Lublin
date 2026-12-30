'use strict';
function position(v,e,state){
 if(v.phase==='ONSITE'&&v.run90){
  const m=v.run90;return position({phase:'TRAVEL',travelGeometry:m.path,travelTime:m.left,baseRouteSeconds:m.total},e,state);
 }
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
    if(e.kwTransferred||!e.kwGroup&&!e.regionalTrip)continue;
    if(e.kwGroup&&e.regionalTrip)for(const v of e.vehicles||[]){
     if(!v.kwKm&&v.phase!=='DONE'){
      const point=state.unitExactLocations?.[v.unitName];
      if(point&&e.lat&&e.lng&&r.game.window?.haversineKm){
       const path=v.travelGeometry;
       if(path?.length>1){
        let distance=0;
        for(let i=1;i<path.length;i++)distance+=r.game.window.haversineKm(...path[i-1],...path[i]);
        if(distance>0)v.kwKm=distance.toFixed(1)+' km';
       }
       if(!v.kwKm)v.kwKm=r.game.window.haversineKm(point.lat,point.lng,e.lat,e.lng).toFixed(1)+' km w linii prostej';
      }
     }
    }
    const cars=(e.vehicles||[]).filter(v=>v.phase==='DONE'?e.kwGroup&&!v.refusalReason&&!v.cancelledDispatch&&!v.nextCard88:(e.status==='ACTIVE'||v.phase==='RETURN')).map(v=>({
     water850:v.run90?.state,terminal:!!v.terminal845,id:v.id,name:v.name,unit:v.unitName,origin:roomName(r),crew:v.obsada,kind:v.specialistKind,km:v.kwKm||'',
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
  for(const members of groups.values()){
   const busy=members.filter(m=>m.e.status==='ACTIVE'&&m.cars.some(v=>!['RETURN','DONE'].includes(v.phase)));
   const moving=busy.flatMap(m=>m.cars);
   const from=moving.find(v=>v.phase==='ONSITE'),to=moving.find(v=>v.phase==='TRAVEL');
   if(from&&to&&!members.some(m=>m.e.guided845)){
    const send=Math.random()<.35;
    for(const {r,e} of members){
     e.guided845=true;
     if(send)r.game.window?.guide845?.(e,from.id,to.id);
    }
   }
   const owner=members.find(x=>!x.e.kwKind&&/^JRG /.test(x.e.jrg));
   const newest=members.filter(x=>x.e.edit843&&x.e.history843?.length).sort((a,b)=>b.e.history843.at(-1).time-a.e.history843.at(-1).time)[0]?.e;
   for(const {r,e} of members){
    if(busy.some(m=>m.r!==r))e.kwOtherActive=true;
    else delete e.kwOtherActive;
    if(!e.kwJrg&&owner)e.kwJrg=owner.e.jrg;
    if(e.kwJrg&&e.regionalTrip&&e.kwKind&&e.jrg!==e.kwJrg)e.jrg=e.kwJrg;
    if(newest&&newest.edit843!==e.edit843&&(e.status==='ACTIVE'||e.kwOtherActive)){
     for(const k of ['type','subtype','desc','notes','history843','edit843'])e[k]=newest[k];
     e.revision=(e.revision||0)+1;
    }
   }
  }
  for(const members of groups.values())for(const {r,e} of members){
   const cars=members.filter(n=>n.r!==r).flatMap(n=>n.cars);
   if(cars.length&&(e.kwOtherActive||e.vehicles?.some(v=>v.phase!=='DONE')||cars.some(v=>v.phase!=='DONE')))out.get(r).push({id:e.id,group:e.kwGroup,cars});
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
