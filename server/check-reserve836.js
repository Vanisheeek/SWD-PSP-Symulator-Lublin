process.env.SWD_OFFLINE='1';
const assert=require('node:assert/strict'),engine=require('./engine');
const rooms=[],online=new Set(),users=new Map();
async function run(){
const peer=(uid,r)=>{const s={uid,room:r,emit(){}};online.add(s);users.set(uid,{nick:uid});r?.players.add(s);return s};
const kw=peer('root');kw.provinceDuty=true;
for(const county of ['lubelski','opolski','pulawski','leczynski']){
 const game=await engine(null,()=>{},county);
 game.window.getRoadRouting=async (a,b,c,d)=>({durationSec:45,distanceKm:1,coordinates:[[a,b],[c,d]]});
 const r={county,id:1,game,players:new Set()};rooms.push(r);r.peer=peer(county,r);
}
const p=require('./province')({rooms,users,online,ADMIN_UID:'root',requireOk:(b,msg)=>{if(!b)throw Error(msg||'denied')},approved:()=>true,enqueue:(r,f)=>Promise.resolve().then(f)});
const req=(s,cmd,x={})=>p.request(s,{action:'coord',cmd,...x});
const [a,b,c,h]=rooms.map(r=>r.peer),[ak,bk,ck,hk]=rooms.map(r=>r.county+'-1');
const cards=s=>s.room.game.state().events;
const create=id=>{const e={id,status:'ACTIVE',type:'P',city:'Lublin',street:'Test 1',lat:51.25,lng:22.45,desc:'Pożar',vehicles:[],services:{},radioLogs:[],people:{injured:2}};cards(a).push(e);return e};
const job=async s=>(await req(s,'list')).jobs[0].id;
const unit=async s=>(await req(s,'fleet')).find(x=>x[1].includes('JRG')&&/G(C|L)?BA/.test(x[1]))[0];
await assert.rejects(req(b,'announce',{text:'x'}));
await req(kw,'announce',{text:'Alarm'});await req(c,'radio',{text:'OK'});assert.equal((await req(a,'list')).log.length,2);
const e=create(1);
await req(kw,'create',{kind:'report',to:[ak],card:1});
await req(a,'accept',{task:await job(a),text:'W trakcie'});
assert.equal((await req(kw,'list')).jobs[0].answers[ak].text,'W trakcie');
await req(a,'create',{kind:'border',to:[bk],card:1});
const task=await job(b),ids=[await unit(b)];
await assert.rejects(req(c,'accept',{task,ids}));
await req(b,'accept',{task,ids});await assert.rejects(req(b,'accept',{task,ids}));
assert.equal(e.kwGroup,cards(b)[0].kwGroup);assert.equal(cards(b)[0].vehicles[0].phase,'PREP');
assert.equal((await req(a,'list')).jobs[0].cards.length,2);
await req(a,'create',{kind:'aid',to:[ck],card:1});await req(c,'decline',{task:await job(c),text:'Brak'});
const tr=create(2);await req(a,'create',{kind:'transfer',to:[ck],card:2});await req(c,'accept',{task:await job(c),ids:[await unit(c)]});assert.equal(tr.status,'FINISHED');
for(const kind of ['exercise','reserve']){
 const station=(await req(kw,'stations',{host:ak}))[0];
 const car=await unit(a);
 await assert.rejects(req(b,'fleet',{host:ak}));
 assert((await req(kw,'fleet',{host:ak})).some(x=>x[0]===car));
 await req(kw,'create',{kind,required:{[ak]:[car]},to:[ak,bk,ck,hk],host:ak,station,text:'Ćwiczebnie'});const task=await job(a);
 if(kind==='reserve'){
  assert.equal((await req(a,'list')).jobs[0].required[ak][0],car);
  await assert.rejects(req(a,'accept',{task,ids:['bad']}),/wymagane/);
  await assert.rejects(req(a,'decline',{task}),/powód/);
 }
 await req(a,'accept',{task,ids:[car]});if(kind==='reserve')await req(h,'accept',{task,ids:[await unit(h)]});
}
const win=s=>s.room.game.window;
for(const s of [b,c,h]){
 const v=cards(s)[0].vehicles[0];v.prepTime=1;
 for(let i=0;i<60;i++)win(s).runSimulationTick();
 console.log(v.id,v.phase);assert.equal(v.phase,'ONSITE')
}
win(a).eval("activeWeatherEpisode={id:1,kind:'burza',degree:2,durationMinutes:40,startGame:simClockSeconds,endGame:simClockSeconds+2400,zones:[],changes:[]};processWeatherGame()");
p.tick();assert([a,b,c,h].every(s=>win(s).kwWeather()?.kind==='burza'&&win(s).kwWeather().started));
const board=await p.request(kw,{action:'board'});assert.equal(board.length,4);assert(board.every(x=>x.stats?.available>0));console.log('PASS',board.map(x=>[x.county,x.events.length,x.stats.available,x.stats.storm]));
}
run().catch(e=>{console.error(e.stack.slice(-1000));process.exitCode=1}).finally(()=>rooms.forEach(r=>r.game.close()));
