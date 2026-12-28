'use strict';
const {randomUUID}=require('node:crypto');
module.exports=function coordination({rooms,online,approved,requireOk:ok,onDuty,nick,roomName,enqueue}){
 const key=r=>r.county+'-'+r.id,find=k=>rooms.find(r=>key(r)===k);
 const active=r=>!!(r?.game&&r.players.size);
 const room=s=>active(s.room)&&s.room.players.has(s)?s.room:null;
 const feed=[],tasks=[],locks=new Set();
 const canSee=(s,m)=>approved(s)&&(onDuty(s)||room(s)&&(!m.keys||m.keys.includes(key(s.room))));
 function publish(kind,text,keys,from='SKKW'){
  const m={kind,text,keys,from,time:Date.now()};
  feed.unshift(m);if(feed.length>200)feed.pop();
  for(const s of online)if(canSee(s,m))s.emit('kwNotice',{kind});
 }
 const leaders=new Map();
 const share=require('./shared').share(rooms,roomName,approved);
 function tick(forced){
  share();
  for(const id of [1,2,3]){
   const group=rooms.filter(r=>r.id===id&&active(r)&&r.game.window?.kwSky).sort((a,b)=>Number(b.county==='lubelski')-Number(a.county==='lubelski'));
   if(!group.length){leaders.delete(id);continue}
   const previous=leaders.get(id);
   const from=group.includes(forced)?forced:group.find(r=>r.game===previous)||group[0];
   const sky=from.game.window.kwSky();
   if(sky.episode&&!sky.episode.kwId)sky.episode.kwId=randomUUID();
   for(const r of group)if(r!==from)r.game.window.kwFollow(sky);
   const leader=group[0];
   if(leader!==from)from.game.window.kwFollow(leader.game.window.kwSky());
   leader.game.window.kwLead();
   leaders.set(id,leader.game);
  }
 }
 const labels={special:'Grupa przez SKKW',aid:'Pomoc sąsiedzka',border:'Zdarzenie graniczne',transfer:'Przekazanie zdarzenia',reserve:'Odwód operacyjny',exercise:'Ćwiczenia',report:'Żądanie meldunku'};
 const sourceCard=t=>{const r=find(t.source);return active(r)&&r.game.state().events.find(e=>e.id===t.card&&e.kwGroup===t.group&&e.status==='ACTIVE')};
 const free=e=>!(e.vehicles||[]).some(v=>v.phase!=='DONE')&&!Object.values(e.services||{}).some(Boolean);
 const place=e=>[e.city,e.street].filter(Boolean).join(', ');
 const coords=e=>Number(e?.lat)>48&&Number(e.lat)<56&&Number(e.lng)>13&&Number(e.lng)<25;
 function linked(group){
  return rooms.filter(active).flatMap(r=>r.game.state().events.filter(e=>e.kwGroup===group&&e.status==='ACTIVE').map(e=>({
   room:key(r),id:e.id,report:e.reconReport,cars:e.vehicles.filter(v=>v.phase!=='DONE').map(v=>[v.id,v.phase])
  })));
 }
 function panel(s){
  const r=room(s),mine=r&&key(r),kw=!!onDuty(s);
  const links=new Map();
  for(const n of rooms.filter(active)){
   for(const e of n.game.state().events){
    if(!e.kwGroup||e.status!=='ACTIVE')continue;
    if(!links.has(e.kwGroup))links.set(e.kwGroup,[]);
    links.get(e.kwGroup).push({room:key(n),id:e.id,report:e.reconReport,cars:e.vehicles.filter(v=>v.phase!=='DONE').map(v=>[v.id,v.phase])});
   }
  }
  const jobs=tasks.filter(t=>canSee(s,t)).map(t=>{
   const cards=links.get(t.group)||[];
   return {...t,cards,expired:!!t.source&&!cards.some(c=>c.room===t.source&&c.id===t.card)};
  });
  return {mine,kw,jobs,log:feed.filter(m=>canSee(s,m)).slice(0,70),
   live:rooms.filter(active).map(n=>({key:key(n),id:n.id,name:roomName(n)})),
   events:r?r.game.state().events.filter(e=>e.status==='ACTIVE'&&e.type!=='PZR'&&coords(e)).map(e=>[e.id,place(e),free(e)]):[]};
 }
 async function request(s,q){
  let r=room(s),mine=r&&key(r),kw=onDuty(s);
  ok(kw||r,'Wejdź na zmianę.');
  const msg=String(q.text||'').trim();
  ok(msg.length<=500&&!/[<>]/.test(msg),'Maksymalnie 500 znaków, bez nawiasów ostrych.');
  const from=nick(s)+' • '+(r?roomName(r):'SKKW');
  if(q.cmd==='list')return panel(s);
  if(q.cmd==='radio'||q.cmd==='announce'){
   const announcement=q.cmd==='announce';ok(msg&&(!announcement||kw));
   return publish(announcement?'Ogłoszenie':'Radio KW',msg,null,announcement||kw&&q.desk?'SKKW • '+nick(s):from);
  }
  if(q.cmd==='fleet'){
   const target=q.host?find(q.host):r;
   ok((!q.host||kw)&&active(target),'Komenda niedostępna.');
   return target.game.window.kwFleet().map(({u,car})=>[car.id,u.name+' • '+car.id+' '+car.name+' • '+car.obsada+' os.']);
  }
  if(q.cmd==='stations'){
   ok(kw);const n=find(q.host);ok(active(n));
   return Object.entries(n.game.state().unitExactLocations).filter(([,v])=>coords(v)).map(([k])=>k);
  }
  if(q.cmd==='create'){
   const kind=q.kind,order=['reserve','exercise'].includes(kind),desk=order||kind==='report';
   ok(Object.hasOwn(labels,kind)&&(desk?kw:r));
   ok(Array.isArray(q.to)&&q.to.length>=1&&q.to.length<=5);
   const to=[...new Set(q.to)],targets=to.map(find);
   ok(targets.every(n=>active(n)&&n.id===targets[0].id),'Wybierz obsadzone komendy tej samej zmiany.');
   const t={id:randomUUID(),group:randomUUID(),kind,label:labels[kind],to,text:msg,time:Date.now(),answers:{},from:desk?'SKKW • '+nick(s):from};
   if(kind==='special'){
    ok(to.length===1&&to[0]==='lubelski-'+r.id&&typeof q.special==='string','Wybierz Lublin na tej samej zmianie.');
    t.special=q.special;
    t.label+=' • '+targets[0].game.window.kwSpecial(t.special).name;
   }
   if(order){
    ok(msg&&to.includes(q.host),'Wybierz komendę gospodarza i wpisz polecenie.');
    ok(typeof q.station==='string');const p=find(q.host).game.state().unitExactLocations[q.station];ok(coords(p));
    if(kind==='reserve'&&q.required){
     t.required={};
     for(const n of targets){
      const ids=q.required[key(n)]||[];
      ok(Array.isArray(ids)&&ids.length<=10&&new Set(ids).size===ids.length,'Maksymalnie 10 różnych zastępów na komendę.');
      const fleet=n.game.window.kwFleet();
      ok(ids.every(id=>fleet.some(x=>x.car.id===id)),'Zmiana dostępności w '+roomName(n)+'. Otwórz polecenie ponownie.');
      t.required[key(n)]=ids;
     }
    }
    t.seed={city:q.station,street:p.address||'',lat:p.lat,lng:p.lng,desc:t.label+' • '+msg,type:'MZ',subtype:t.label};
   }else{
    const n=kind==='report'?targets[0]:r;
    ok(to.length===1&&n.id===targets[0].id&&(kind==='report'||kind==='special'||n!==targets[0]));
    const e=n.game.state().events.find(x=>x.id===q.card&&x.status==='ACTIVE'&&x.type!=='PZR');
    ok(e&&(kind==='report'||coords(e)),'Nieaktualna karta lub brak współrzędnych.');
    if(kind==='transfer')ok(free(e)&&!linked(e.kwGroup||t.group).some(c=>c.room!==key(n)),'Przekaż kartę przed dysponowaniem sił i służb.');
    t.source=key(n);t.card=e.id;t.group=e.kwGroup||=t.group;
    t.seed={city:e.city,street:e.street,lat:e.lat,lng:e.lng,type:e.type,subtype:e.subtype,desc:e.desc,ewidYear:e.ewidYear};
   }
   t.keys=[...new Set([...to,t.source].filter(Boolean))];
   while(tasks.length>=100){
    const i=tasks.findLastIndex(j=>j.to.every(k=>j.answers[k])||Date.now()-j.time>86400000);
    ok(i>=0,'Za dużo otwartych wniosków.');tasks.splice(i,1);
   }
   tasks.unshift(t);
   return publish(t.label,place(t.seed)+' • '+msg,t.keys,t.from);
  }
  const t=tasks.find(x=>x.id===q.task);
  ok(t&&canSee(s,t),'Nieaktualne polecenie.');
  if(q.cmd==='note'){ok(msg);return publish(t.label+' • '+place(t.seed),msg,t.keys,from)}
  if(t.kind==='special'){
   ok(kw,'Decyzja należy do SKKW.');
   mine=t.to[0];r=find(mine);
   ok(active(r),'Lublin jest poza służbą.');
   if(q.cmd==='specialFleet')return r.game.window.kwSpecial(t.special).rows;
   ok(q.cmd!=='more');
  }
  ok(r&&t.to.includes(mine)&&['accept','decline','more'].includes(q.cmd));
  ok(!locks.has(t.group),'Trwa dysponowanie.');locks.add(t.group);
  try{
   return await enqueue(r,async()=>{
    const game=r.game,more=q.cmd==='more';
    function guard(){
     ok(approved(s)&&(t.kind==='special'?onDuty(s)&&active(r):room(s)===r)&&r.game===game&&tasks.includes(t));
     ok(more?t.answers[mine]?.card:!t.answers[mine],'Polecenie już obsłużone.');
     if(t.source&&!more&&q.cmd!=='decline'){
      const source=sourceCard(t);
      ok(source,'Karta została zamknięta.');
      if(t.kind!=='report')ok(source.lat===t.seed.lat&&source.lng===t.seed.lng,'Lokalizacja zmieniona. Poproś o nowy wniosek.');
     }
     if(t.kind==='transfer'&&!more&&q.cmd==='accept')ok(free(sourceCard(t))&&linked(t.group).length===1,'Zdarzenie ma już zadysponowane siły lub inne komendy.');
     if(more)ok(linked(t.group).some(c=>c.room===mine),'Zakończono lokalne działania.');
    }
    guard();
    let answer={from,text:msg};
    if(q.cmd==='decline'){if(t.required?.[mine]?.length)ok(msg,'Podaj powód odmowy.');answer.status='Odmowa'}
    else if(t.kind==='report'){ok(msg,'Wpisz meldunek.');answer.status='Meldunek'}
    else{
     ok(Array.isArray(q.ids)&&q.ids.length&&q.ids.length<=10&&q.ids.every(x=>typeof x==='string'),'Wybierz od 1 do 10 zastępów.');
     if(!more&&t.required?.[mine]?.length)ok(t.required[mine].every(id=>q.ids.includes(id)),'Wybierz wszystkie wymagane zastępy lub przekaż odmowę z powodem.');
     const original=t.source&&sourceCard(t);
     const seed={...t.seed,kwGroup:t.group,kwKind:t.kind};
     if(t.kind==='special'){
      const fleet=game.window.kwSpecial(t.special).rows;
      ok(q.ids.every(id=>fleet.some(x=>x[0]===id)),'Zastęp zajęty lub spoza grupy.');
      seed.kwSpecial=t.special;
     }
     if(original?.people)seed.people=structuredClone(original.people);
     const id=await game.window.kwDispatch(seed,q.ids,guard);
     if(t.kind==='transfer'&&!more){original.status='FINISHED';original.kwTransferred=roomName(r);original.reconReport='Przekazano do '+roomName(r)+' • karta '+id;}
     answer={...answer,status:'Karta '+id+' • '+q.ids.join(', '),card:id};
    }
    t.answers[mine]=answer;
    publish(t.label+' • '+place(t.seed),answer.status+' '+msg,t.keys,from);
   });
  }finally{locks.delete(t.group)}
 }
 return {request,tick};
};
