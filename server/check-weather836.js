'use strict';
process.env.SWD_OFFLINE='1';
const assert=require('node:assert/strict'),engine=require('./engine');
const rooms=[];
async function run(){
 const p=require('./coordination')({rooms,online:new Set()});
 for(const [county,id] of [['opolski',1],['pulawski',1],['lubelski',1],['opolski',2],['leczynski',1]]){
  const game=await engine(null,()=>{},county);
  rooms.push({game,id,county,players:new Set([{}])});p.tick()
 }
 const [o,u,l,b,h]=rooms;
 const w=r=>r.game.window,weather=r=>r.game.state().currentWeather;
 const visible=r=>JSON.stringify({...weather(r),alert87:undefined});const before=JSON.stringify(weather(b));
 const match=()=>{for(const r of [o,u,h]){assert.equal(visible(r),visible(l));assert.equal(w(r).kwWeather()?.kind,w(l).kwWeather()?.kind)}assert.equal(JSON.stringify(weather(b)),before)};
 match();
 await u.game.command({op:'season',season:'Lato'});p.tick(u);match();
 w(l).eval("activeWeatherEpisode={id:1,kind:'burza',degree:2,durationMinutes:40,startGame:simClockSeconds+60,endGame:simClockSeconds+2460,zones:[],changes:[],icon:'B'}");
 p.tick();match();
 w(l).eval('simClockSeconds+=70;processWeatherGame()');p.tick();match();assert.equal(weather(o).condition,'burze');
 w(l).eval('simClockSeconds+=2500;processWeatherGame()');p.tick();match();
 w(l).eval("wxStart87('wiatr',100,2);simClockSeconds=activeWeatherEpisode.startGame;processWeatherGame()");p.tick();match();
 for(const r of [o,u,h]){assert(w(r).kwWeather().zones.every(z=>w(r).eval('opoleZones.flat()').includes(z)))}
 l.players.clear();p.tick();assert.equal(w(o).kwFollower,false);
 console.log('Pogoda • wspólna zmiana, osobna II, zmiana prowadzącego OK');
 for(const r of [o,u,h]){
  const g=r.game;
  await g.command({op:'season',season:'Lato'});p.tick(r);
  const win=w(r);let seed=123456;win.Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
  let lines=0,roads=0;const areas=new Set();
  for(let i=0;i<350;i++){
   await win.simulateIncomingCPR();const d=g.state().currentCPRData;assert(d);
   if(d.openLine){
    lines++;assert(d.desc.startsWith('/Rozmowa trwa/'));assert(!d.monitoringAlarm);
    assert(g.state().swdPhoneCalls.some(x=>x.ref112===d.id&&x.status==='active'));
   }
   if(d.isExpressway){
    roads++;assert.equal(r,u);assert.equal(d.jrg,'JRG Puławy');assert(d.street.includes('kierunek'));areas.add(d.area);
   }else assert(win.prgExact(d.city,d.street));
   if((d.isExpressway&&roads===1)||(d.openLine&&lines===1)){
    const c=await g.command({op:'accept',id:d.id});
    const {lat,lng,road,area,direction}=c;
    await g.command({...c,op:'save',cprId:c.id,id:null,time:'09:00',services:{},vehicles:[],road:c.isExpressway?{lat,lng,road,area,direction}:null});
    const e=g.state().events.find(e=>e.cprRef===d.id);assert(e);assert.equal(e.lat,lat);assert.equal(e.lng,lng);
    if(c.isExpressway){assert(e.road822);e.road822.size=1500;assert(win.jamLine(e).path.length>1)}
    else assert(g.state().swdPhoneCalls.some(x=>x.ref112===c.id&&x.id===e.id))
   }else await g.command({op:'reject',id:d.id,reason:'test'})
  }
  console.log(r.county,{lines,roads,areas});assert(lines>0);if(r===u)assert.equal(areas.size,3)
 }
}
run().catch(e=>{console.error(e.stack.slice(-1000));process.exitCode=1}).finally(()=>rooms.forEach(r=>r.game.close()));
