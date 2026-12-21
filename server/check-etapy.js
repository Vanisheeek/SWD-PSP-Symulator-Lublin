const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const g=await require('./engine')(null,()=>{}),w=g.window,s=g.state();
 try{
 const cars=[...s.unitsPSP.filter(w.staffLimit).slice(0,4),s.unitsOSP.find(x=>x.name.includes('Moszenki'))].map(u=>({...u.vehicles.find(v=>/^G(C|L)?BA/.test(v.name)&&!w.withdrawn(v)),unitName:u.name,phase:'ONSITE',baseRouteSeconds:80,travelTime:0}));
 const e={id:1,city:'Lublin',street:'Zadębie 1',lat:51.24,lng:22.64,status:'ACTIVE',firstArrived:true,vehicles:cars,reconReport:'Rozwinięty pożar hali.',kdrVehicleId:cars[0].id,desc:'Pożar hali magazynowej',type:'P',radioLogs:[],services:{},remainingSeconds:900};
 s.events.push(e);
 w.Math.random=()=>.51;
 w.gearKdrTick(e);assert(!e.gearRequested);w.incidentExtras(e);assert(!e.bottleRequest);
 w.eval('simClockSeconds+=5400');w.incidentExtras(e);assert(e.bottleRequest);w.gearKdrTick(e);assert(!e.gearRequested);
 assert(w.startOverhaul(e));assert(w.atScene(e).length<5);assert(w.atScene(e).length>=2);
 assert(w.closureStep(e));assert.equal(e.closure.stage,'guard');assert.equal(w.atScene(e).length,1);assert(w.atScene(e)[0].unitName.includes('Moszenki'));
 assert(w.closureStep(e));assert.equal(e.closure.key,'manager');assert(!w.closureStep(e));assert.match(e.handover,/zarządcy/);
 const t={...e,closure:null,overhaul:false,desc:'Zderzenie samochodów osobowych',type:'MZ',subtype:'MZ - Wypadek',services:{police:true},serviceArrivals:{police:true}};
 w.Math.random=()=>.1;w.eval('simClockSeconds=23*3600');assert(w.closureStep(t));assert.equal(t.closure.stage,'light');assert(!w.closureStep(t));
 const c={city:'Lublin',street:'Zadębie 1',lat:51.24,lng:22.64,desc:'Pożar hali.',type:'P'};w.Math.random=()=>.115;w.prepareLocation(c);assert.equal(c.search.kind,'wrong');
 assert(w.localContacts().some(x=>x.includes('Urząd • Głusk')));
 const v=w.atScene(e)[0];t.vehicles=[v,{...cars[1],phase:'TRAVEL',id:'302[L]51',name:'SD 30',travelTime:169,detachedReturn:false}];
 assert.match(w.liveReply(t,v,'za ile bedzie drabina'),/2:49/);
 t.kdrVehicleId=v.id;t.kdrQuestion={key:'osp',time:0};assert(w.answerKdr(t,'OSP Niedrzwica Duża jedzie do ciebie'));assert(!t.kdrQuestion);
 console.log('OK etapy, dozór, przekazanie, oświetlenie, adres, ETA, KDR');
 }finally{g.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
