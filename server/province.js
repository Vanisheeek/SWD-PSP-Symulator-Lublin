'use strict';
// Stan operacyjny jest tylko do odczytu. Nie uruchamiamy silników pustych zmian.
module.exports=function province({rooms,users,online,approved,ADMIN_UID,requireOk,enqueue,persist,frame}){
 const countyNames={lubelski:'SKKM Lublin',opolski:'SKKP Opole Lubelskie',pulawski:'SKKP Puławy',leczynski:'SKKP Łęczna',lubartowski:'SKKP Lubartów'};
 const entitled=s=>approved(s)&&(s.uid===ADMIN_UID||users.get(s.uid)?.skkw===true);
 const nick=s=>users.get(s.uid)?.nick;
 const roomName=r=>countyNames[r.county]+' • '+['','I','II','III'][r.id];
 const onDuty=s=>entitled(s)&&s.provinceDuty;
 const review=require('./review');
 const decide=review.make({rooms,requireOk,enqueue,onDuty,nick,persist,saved,frame});
 function sync(){
  const human=[...online].some(onDuty);
  for(const r of rooms)if(r.game?.window)r.game.window.kwHuman=human;
 }
 const ops=require('./coordination')({rooms,online,approved,requireOk,onDuty,nick,roomName,enqueue});
 const deskNames=()=>[...new Set([...online].filter(onDuty).map(nick))];
 function roster(){
  return rooms.map(r=>({county:r.county,id:r.id,name:roomName(r),players:[...r.players].filter(approved).map(s=>{
   const u=users.get(s.uid),p=u.profile;
   return {nick:u.nick,profile:p?[p.rank,p.first,p.last,p.code?'['+p.code+']':''].filter(Boolean).join(' '):''};
  })}));
 }
 const logs=list=>(list||[]).slice(-80).map(x=>String(x).replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').slice(0,600));
 function position(v){
  const back=v.phase==='RETURN',path=back?v.returnGeometry:v.travelGeometry;
  if(!path?.length||!(back||v.phase==='TRAVEL'))return;
  const f=1-(back?v.returnTime/Math.max(1,v.returnRouteSeconds||v.baseRouteSeconds):v.travelTime/Math.max(1,v.baseRouteSeconds));
  return path[Math.round(Math.max(0,Math.min(1,f))*(path.length-1))];
 }
 function snapshot(state,game){
  if(!state)return {events:[],units:[]};
  const cards=(state.events||[]).map(e=>({
   review:review.summary(e),ewid:game?.window?.ewidNumber?.(e),year:e.ewidYear,group:e.kwGroup,kind:e.kwKind,injured:e.people?.injured||0,dead:e.people?.dead||0,
   jam:e.status==='ACTIVE'&&e.road822?.jam&&!e.road822.done&&e.road822.size>0?{size:e.road822.size,path:game?.window?.jamLine?.(e)?.path}:null,
   id:e.id,status:e.status,type:e.type,subtype:e.subtype,city:e.city,street:e.street,time:e.time,
   highway:e.highway,approximate:e.approximate,planned:!!e.plannedOuting,jrg:e.jrg,desc:e.desc,lat:e.lat,lng:e.lng,kdr:e.kdrVehicleId,report:e.reconReport,
   services:Object.keys(e.services||{}).filter(k=>e.services[k]),
   cars:(e.vehicles||[]).map(v=>({pos:position(v),movement:v.staged?'PKSiŚ':v.toPoint?'Do PKSiŚ':v.roadStop?'Postój – zgłoszenie':v.phase==='RETURN'?'Powrót':'Dojazd',id:v.id,unit:v.unitName,phase:v.awaitAlarm?'ASSIGN':v.phase,crew:v.obsada}))
  }));
  const c=state.currentCPRData;
  if(c)cards.unshift({id:c.id,status:'CPR',time:'—',type:c.type,subtype:c.subtype,city:c.city,street:c.street,desc:c.desc,jrg:c.jrg,lat:c.lat,lng:c.lng,cars:[]});
  const units=[...(state.unitsPSP||[]),...(state.unitsOSP||[])].map(u=>[u.name,(u.vehicles||[]).map(v=>[v.id,v.name,v.status,v.obsada])]);
  const cars=units.flatMap(u=>u[1]),wx=state.activeWeatherEpisode;
  return {events:cards,units,stats:{
   available:game?.window?.kwFleet?.().length??cars.filter(c=>c[2]==='green'&&!/wycofan|przyczep|kontener|łódź/i.test(c[1])&&+c[3]>0).length,
   withdrawn:cars.filter(c=>/wycofan/i.test(c[1])).length,
   storm:wx?.kind==='burza'?(wx.started?'Burza ':'Prognoza ')+wx.degree+'° '+(wx.zones||[]).join(', '):'',
   roads:(state.regional?.roads||[]).map(r=>r.path).filter(Boolean)
  }};
 }
 const cache=new WeakMap();
 const digest=cards=>require('node:crypto').createHash('sha256').update(JSON.stringify(cards)).digest('base64url');
 async function read(r){
  if(r.game){
   const state=r.game.state(),summary=snapshot(state,r.game);
   cache.set(r,summary);return summary;
  }
  if(!cache.has(r)){
   const pending=r.ref.get().then(res=>{const raw=res.val();const state=raw?JSON.parse(raw):null;return snapshot(r.county==="lubartowski"?require("./lubartow-fleet").preview(state):r.county==="opolski"?require("./opole-fleet").preview(state):state)});
   cache.set(r,pending);
   try{const data=await pending;if(cache.get(r)===pending)cache.set(r,data)}
   catch(error){if(cache.get(r)===pending)cache.delete(r);throw error}
  }
  return cache.get(r);
 }
 // Odśwież pamięć podglądu przed zwolnieniem pokoju, bez przechowywania pełnego zapisu.
 function saved(r,state){if(cache.has(r))cache.set(r,snapshot(state))}
 async function board(s,q){
  requireOk(onDuty(s));
  const result=[];
  for(const r of rooms){
   requireOk(onDuty(s));
   try{
    const summary=await read(r);
    const chosen=r.county===q.county&&r.id===q.id;
    const version=summary.version??=digest(summary.events);
    const entry={county:r.county,id:r.id,live:!!r.players.size,stats:summary.stats,version};
    if(q.versions?.[r.county+'-'+r.id]===version)entry.unchanged=true;
    else entry.events=summary.events;
    if(r.game&&entry.live){
      const state=r.game.state();
      entry.weather=[Number.isFinite(state.currentWeather?.temperature)?state.currentWeather.temperature+'°C':'',state.currentWeather?.condition].filter(Boolean).join(' ');
      entry.clock=state.simClockSeconds;
      const p=state.regional?.desk90?.platoon;
      if(p?.active)entry.platoon={id:p.id,stage:p.stage,target:p.target?.[0],list:p.list};

      if(q.stations===true&&!q.known?.includes?.(r.county)&&!result.some(v=>v.county===r.county&&v.stations))
       entry.stations=summary.units.map(([name])=>{const p=state.unitExactLocations?.[name];return [name,p?.lat,p?.lng]}).filter(a=>a[1]&&a[2]);
    }
    if(q.fleet&&entry.live){
     entry.fleetVersion=digest(summary.units);
     if(q.fleet[r.county+'-'+r.id]!==entry.fleetVersion)entry.fleet=summary.units;
    }
    if(chosen){
     entry.units=summary.units;
     if(r.game){
      const state=r.game.state();
      entry.radio=logs(state.mainRadioLogs);
      entry.weather=[Number.isFinite(state.currentWeather?.temperature)?state.currentWeather.temperature+'°C':'',state.currentWeather?.condition].filter(Boolean).join(' ');
      entry.clock=state.simClockSeconds;
      const p=state.regional?.desk90?.platoon;
      if(p?.active)entry.platoon={id:p.id,stage:p.stage,target:p.target?.[0],list:p.list};

      entry.eventRadio=logs(state.events.find(e=>String(e.id)===String(q.card))?.radioLogs);
     }
    }
    result.push(entry);
   }catch{result.push({county:r.county,id:r.id,error:true,events:[]})}
  }
  requireOk(onDuty(s));
  return result;
 }
 const calls=new Map();
 let serial=0;
 function participants(c){return [c.from,...c.to]}
 function busy(s){return [...calls.values()].some(c=>participants(c).includes(s))}
 function notify(c,reason){
  for(const p of participants(c))if(approved(p))p.emit('provinceCall',{id:c.id,room:roomName(c.room),incoming:p!==c.from,
    peer:p===c.from?(c.to.length>1?'Dyżurni':nick(c.to[0])):nick(c.from),state:reason?'ended':c.state,reason});
 }
 function end(c,reason){
  clearTimeout(c.timer);calls.delete(c.id);notify(c,reason);
 }
 function remove(c,s,reason){
  if(c.from===s||c.to.length===1)return end(c,reason);
  c.to=c.to.filter(p=>p!==s);
  s.emit('provinceCall',{id:c.id,state:'ended',reason});
 }
 function offline(s){
  s.provinceDuty=false;sync();
  for(const c of calls.values())if(participants(c).includes(s))remove(c,s,'Rozłączono');
 }
 function route(s,q){
  const outgoing=q.asDesk===true;
  if(outgoing)requireOk(onDuty(s));
  else requireOk(s.room&&s.room.players.has(s));
  const room=outgoing?rooms.find(r=>r.id===q.id&&r.county===q.county):s.room;
  requireOk(room);
  const to=[...(outgoing?room.players:online)].filter(p=>approved(p)&&p.uid!==s.uid&&(outgoing||onDuty(p))&&(!q.target||nick(p)===q.target));
  requireOk(to.length,'Adresat nie jest już na służbie.');
  return {to,room,outgoing};
 }
 function message(s,recipients,room,text,asDesk,callId){
  requireOk(typeof text==='string'&&text.trim().length>0&&text.length<=800,'Wpisz do 800 znaków.');
  const msg={from:nick(s),room:roomName(room),county:room.county,id:room.id,text:text.trim(),asDesk,callId,time:Date.now()};
  for(const p of [s,...recipients])p.emit('provinceMessage',{...msg,own:p===s,peer:p===s?nick(recipients[0]):nick(s)});
 }
 async function request(s,q,notice){
  requireOk(approved(s));
  if(q.action==='review')return decide(s,q);
  if(q.action==='coord')return ops.request(s,q);
  if(q.action==='duty'){
   requireOk(entitled(s));
   if(q.enabled===true)s.provinceDuty=true;
   else offline(s);
   sync();notice();return;
  }
  if(q.action==='board'){
   requireOk(onDuty(s)&&!s.readingProvince&&Date.now()-(s.lastProvince||0)>900,'Odczekaj sekundę.');
   s.lastProvince=Date.now();s.readingProvince=true;
   try{return await board(s,q)}finally{s.readingProvince=false}
  }
  if(q.action==='message'||q.action==='dial'){
   const {to,room,outgoing}=route(s,q);
   if(q.action==='message'){
    requireOk(typeof q.target==='string'&&!!q.target);
    return message(s,[to[0]],room,q.text,outgoing);
   }
   const free=to.filter(p=>!busy(p));
   requireOk(!busy(s)&&free.length,'Linia zajęta.');
   const c={id:++serial,from:s,to:free,state:'ringing',room,outgoing};
   calls.set(c.id,c);c.timer=setTimeout(()=>end(c,'Brak odpowiedzi'),60000);
   notify(c);return;
  }
  const c=calls.get(q.callId);
  requireOk(c&&participants(c).includes(s),'Połączenie zakończone.');
  if(q.action==='end')return remove(c,s,'Zakończono połączenie');
  if(q.action==='answer'){
   requireOk(c.state==='ringing'&&c.to.includes(s));
   for(const p of c.to)if(p!==s)p.emit('provinceCall',{id:c.id,state:'ended',reason:'Odebrał inny dyżurny'});
   c.to=[s];c.state='active';clearTimeout(c.timer);notify(c);return;
  }
  requireOk(q.action==='talk'&&c.state==='active');
  return message(s,participants(c).filter(p=>p!==s),c.room,q.text,s===c.from?c.outgoing:!c.outgoing,c.id);
 }
 return {sync,tick(forced){sync();ops.tick(forced)},request,offline,entitled,deskNames,roster,saved};
};
