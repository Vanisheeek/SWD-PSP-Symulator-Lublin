const assert=require('node:assert/strict'),engine=require('./engine');
process.env.SWD_OFFLINE='1';
(async()=>{
 const game=await engine(null,()=>{}),w=game.window,s=game.state(),wait=()=>new Promise(r=>setImmediate(r));
 try{
 const e={id:1,status:'ACTIVE',type:'P',city:'Lublin',street:'Stadionowa 1',lat:51.23,lng:22.56,desc:'Pożar hali',radioLogs:[],reconReport:'Pożar hali.',vehicles:[],firstArrived:true,waterSupply:{before:[],need:2}};
 s.events.push(e);
 let units=0;
 for(const u of s.unitsOSP){
  const eligible=u.vehicles.filter(x=>w.ospExtraAvailable(x));
  if(eligible.length<2)continue;
  units++;
  const [a,b]=eligible,car={...a,phase:'ONSITE',unitName:u.name};
  e.vehicles=[car];e.kdrVehicleId=a.id;
  for(const text of ['Nie','Nie, sam średni wystarczy','Wystarczy jeden','Nie trzeba','Na razie nie','Sam średni wystarczy']){
   car.secondOffer={id:b.id,until:50000};w.rememberRadioSender('main',a.id);
   await game.command({op:'main',text});
   assert.match(s.mainRadioLogs.at(-1),/zostaje|zostajemy/,u.name+': '+text+' '+s.mainRadioLogs.at(-1));
   assert.equal(car.secondOffer,undefined);assert.equal(e.vehicles.length,1);assert.equal(b.status,'green');assert.equal(car.phase,'ONSITE');
  }
 }
 console.log('Odmowy OSP:',units*6);
 const route=async(a,b,c,d)=>({durationSec:120,coordinates:[[a,b],[c,d]]});
 w.getRoadRouting=route;
 const u=s.unitsOSP.find(x=>x.name==='OSP Marianka'),first={...u.vehicles[0],phase:'TRAVEL',unitName:u.name,secondOffer:{id:u.vehicles[1].id,until:50000}};
 e.vehicles=[first];w.rememberRadioSender('main',first.id);
 await game.command({op:'main',text:'Tak, wyjeżdżajcie'});
 assert.equal(e.vehicles[1].phase,'TRAVEL');assert(e.vehicles[1].travelGeometry.length);
 e.vehicles[0].phase='ONSITE';e.kdrVehicleId=first.id;e.people={injured:4};w.commandTick(e);w.commandTick(e);
 assert.equal(e.vehicles.length,2);assert(e.officerRequested);
 await game.command({op:'operations',id:e.id,action:'officer'});
 const officer=e.vehicles.find(v=>v.id==='300[L]95');assert.equal(officer.phase,'TRAVEL');assert.equal(e.vehicles.length,3);await wait();assert(officer.travelGeometry.length>1);
 w.Math.random=()=>.2;w.eval('simClockSeconds=28800');w.inspectionTick();
 const row=s.regional.inspections.rows[0],set=n=>w.eval('simClockSeconds='+n);
 set(row.start);w.inspectionTick();await wait();
 const team=s.regional.team;assert.notEqual(team.id,officer.id);assert(w.isVehicleInCombatAction(team.id));
 set(team.start+120);w.inspectionTick();assert.equal(row.state,'travel');
 const point=w.inspectionPoint(team);assert.notDeepEqual(point,team.origin);
 w.L={marker:(p,o)=>({p,o}),divIcon:o=>o};let marker;w.drawInspection((k,m)=>marker=m);assert.deepEqual(marker.p,point);
 const restored=await engine(JSON.parse(JSON.stringify(game.state())),()=>{});
 try{assert.deepEqual([...restored.window.inspectionPoint(restored.state().regional.team)],[...point]);assert(restored.window.isVehicleInCombatAction(team.id));}finally{restored.close()}
 set(team.arrive);w.inspectionTick();assert.equal(row.state,'ready');assert.equal(team.mode,'site');
 await game.command({op:'operations',action:'interrupt',key:row.key});await wait();
 assert.equal(s.regional.team.mode,'home');set(s.regional.team.arrive);w.inspectionTick();assert(!s.regional.team);assert(!w.isVehicleInCombatAction(team.id));
 console.log('OK: wyjazd, mapa, wznowienie, inspekcja, powrót');
 }finally{game.close()}
})()
