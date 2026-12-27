'use strict';
process.env.SWD_OFFLINE='1';
const assert=require('node:assert/strict'),engine=require('./engine');
async function run(county){
 const game=await engine(null,()=>{},county);
 try{
 const w=game.window,state=game.state(),r={game,id:1,county,players:new Set(['user']),queue:Promise.resolve()};
 const a={uid:'a'},b={uid:'b'},user={uid:'u',room:r};
 const online=new Set([a,b,user]),users=new Map([['a',{nick:'KW1',skkw:true}],['b',{nick:'KW2',skkw:true}],['u',{nick:'U'}]]);
 let raw;
 r.ref={get:async()=>({val:()=>raw}),set:async x=>{raw=x}};
 const p=require('./province')({rooms:[r],online,users,requireOk:(v,msg)=>{if(!v)throw Error(msg||'Brak uprawnień')},approved:()=>true,frame:()=>{},persist:async()=>{raw=JSON.stringify(game.state())},enqueue:(r,f)=>{const job=r.queue.then(f);r.queue=job.catch(()=>{});return job}});
 const toggle=(s,enabled)=>p.request(s,{action:'duty',enabled},()=>{});
 const req=(s,mode='read',token,reason,card=1)=>p.request(s,{action:'review',mode,card,id:1,county,token,reason});
 const e={id:1,status:'FINISHED',type:'MZ',city:'Test',street:'Rynek 1',desc:'Kolizja',services:{},vehicles:[],radioLogs:[]};
 state.events.push(e);w.ewidFinish(e);
 const send=remarks=>game.command({op:'ewid',action:'approve',data:{...w.ewProposed8(e),remarks},version:e.ewid?.version||0,operator:'Powiat',id:1});
 await toggle(a,true);await toggle(b,true);await send('');
 e.flow8.due=0;w.tickEwid();assert.equal(e.flow8.stage,'kw');
 await assert.rejects(req(user));
 const opts=await req(a,'options');
 assert(opts.units.length>0);
 w.getRoadRouting=async (a,b,c,d)=>({durationSec:45,coordinates:[[a,b],[c,d]]});
 await p.request(a,{action:'review',mode:'inspection',id:1,county,unit:opts.units[0]});
 assert.equal(state.regional.kw.state,'out');
 state.regional.kw.state='ready';
 const car=w.kwFleet().find(x=>x.u.name===opts.units[0]);
 w.kwOrder({day:state.regional.kw.day,vehicles:[car.car.id]});
 assert.equal(state.regional.kw.state,'alarm');
 if(county==='lubelski'){
  await req(a,'mobilize',null,null,undefined);
  assert(state.regional.desk90.platoon.active);
  await p.request(a,{action:'review',mode:'cancel',id:1,county});
  assert.equal(state.regional.desk90.platoon.active,false);
  await p.request(a,{action:'review',mode:'group',id:1,county,group:opts.groups[0][0],place:opts.places[0]});
  assert(state.regional.notice);
 }
 const first=await req(a);assert(first.data.actions);
 await assert.rejects(req(a,'return',first.token,' '));
 await req(a,'return',first.token,'Popraw opis działań');assert.equal(e.flow8.stage,'change');assert.match(e.flow8.note,/Popraw/);
 await assert.rejects(req(b,'approve',first.token));
 await assert.rejects(send(''));
 await send('Opis skorygowany');
 const second=await req(b);
 const both=await Promise.allSettled([req(b,'approve',second.token),req(a,'return',second.token,'Jeszcze raz')]);
 assert.equal(both.filter(x=>x.status==='fulfilled').length,1);assert.equal(e.flow8.stage,'done');assert.match(e.ewid.history.at(-1).user,/KW2/);
 const incident={...e,id:2,status:'ACTIVE',province:{dead:1,requested:1},flow8:null,ewid:null};
 state.events.push(incident);
 const report=await req(a,'read',null,null,2);assert(report.phone);
 await req(a,'phone',report.token,'Wypadek, 1 zgon, 2 zastępy',2);assert(!w.reportDue(incident));
 e.flow8.stage='kw';e.flow8.due=0;
 p.offline(a);w.tickEwid();assert.equal(e.flow8.stage,'kw');
 p.offline(b);w.tickEwid();assert.equal(e.flow8.stage,'done');
 await toggle(b,true);e.flow8.stage='kw';raw=JSON.stringify(game.state());r.game=null;
 const archived=await req(b);await req(b,'return',archived.token,'Kontrola');assert.equal(JSON.parse(raw).events[0].flow8.stage,'change');
 console.log('PASS',county,'zwrot, poprawka, zatwierdzenie, konflikt, telefon, AI, archiwum')
 }finally{game.close()}
}
(async()=>{for(const county of ['lubelski','opolski','pulawski','leczynski'])await run(county)})().catch(e=>{console.error(e.stack.slice(-1000));process.exitCode=1})
