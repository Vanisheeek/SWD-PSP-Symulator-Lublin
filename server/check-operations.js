const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
const engine=require('./engine');
(async()=>{
 const sounds=[],g=await engine(null,x=>sounds.push(x)),w=g.window,s=g.state(),set=t=>w.eval('simClockSeconds='+t);
 const cmd=(action,params={})=>g.command({op:'operations',id:101,action,...params});
 try{
 const rng=w.Math.random;
 w.Math.random=()=>.3;assert.equal(w.inspectionSchedule(0).rows.length,0);
 for(const roll of [.1,.9]){
  let first=true;w.Math.random=()=>first?(first=false,.2):roll;
  const [a,b]=w.inspectionSchedule(0).rows;
  assert.notEqual(a.district,b.district);assert.notEqual(a.ksrg,b.ksrg);assert.equal(a.ksrg,roll<.5);
  for(const x of [a,b])assert(x.start>=28800&&x.start+360+x.duration<=50400&&x.duration>=2700&&x.duration<=5400);
 }
 set(28800);w.Math.random=()=>.2;w.inspectionTick();
 const [a,b]=s.regional.inspections.rows;
 w.getRoadRouting=async(a,b,c,d)=>({durationSec:120,coordinates:[[a,b],[c,d]]});
 set(a.start);w.inspectionTick();await new Promise(r=>setImmediate(r));assert.equal(a.state,'travel');
 set(a.due);w.inspectionTick();assert.equal(a.state,'ready');
 const phone=g.state().swdPhoneCalls[0];await g.command({op:'phoneAccept',key:phone.key});assert.match(phone.logs[0],/selekt/);
 const u=s.unitsOSP.find(x=>x.name===a.unit),v=u.vehicles.find(x=>w.ospExtraAvailable(x)&&x.obsada>=3);
 await cmd('inspect',{key:a.key,vehicle:v.id});assert(sounds.includes(w.ospSelectFile(u)));
 await assert.rejects(cmd('inspect',{key:a.key,vehicle:v.id}));
 set(a.due);w.inspectionTick();assert(a.depart);
 assert.match(s.mainRadioLogs.at(-1),/dla /);
 await g.command({op:'main',text:'Zgłaszam dla '+w.ospGenitive(u)});
 assert.match(s.mainRadioLogs.at(-1),/wyjazd|Wyjeżdżamy/);
 await g.command({op:'main',text:'Przyjąłem, inspekcja gotowości operacyjnej'});
 assert(!a.dialog);
 set(a.end);w.inspectionTick();assert.equal(a.result,'Pozytywny');
 await new Promise(r=>setImmediate(r));set(b.start);w.inspectionTick();s.events.push({status:'ACTIVE',vehicles:[{unitName:b.unit,phase:'PREP'}]});w.inspectionTick();assert.match(b.result,/Przerwano/);s.events.pop();
 const unit=s.unitsPSP.find(u=>u.name==='JRG 1 Lublin');
 const lead={...unit.vehicles.find(v=>v.id==='301[L]21'),unitName:unit.name,phase:'ONSITE',onsiteSinceGame:0};
 const e={id:101,city:'Lublin',street:'Stadionowa 1',lat:51.23,lng:22.56,status:'ACTIVE',type:'MZ',desc:'Wypadek, osoba zakleszczona w kabinie ciężarówki',reconReport:'Trwa uwalnianie kierowcy.',radioLogs:[],vehicles:[lead],kdrVehicleId:lead.id,firstArrived:true,remainingSeconds:60,services:{}};
 s.events.push(e);
 const radio=text=>g.command({op:'radio',id:101,text});
 await radio('W którym pojeździe jest osoba zakleszczona?');assert.match(e.radioLogs.at(-1),/ciężarówki/);
 const key=await cmd('witness');await g.command({op:'phoneMessage',key,text:'W którym aucie?'});assert.match(g.state().swdPhoneCalls[0].logs.at(-1),/ciężarówki/);
 const truck={id:'302[L]51',name:'SH',phase:'TRAVEL',unitName:'JRG 2 Lublin',travelGeometry:[[51.21,22.55],[51.23,22.56]],travelTime:40,baseRouteSeconds:50};
 e.vehicles.push(truck);e.questionEnabled=true;e.questionAt=1;w.commandTick(e);assert(e.kdrQuestion);
 await radio('Za jakieś 4 minuty');assert.match(e.answers[0].answer,/4 minuty/);
 w.getRoadRouting=async(a,b,c,d)=>({durationSec:5,coordinates:[[a,b],[c,d]]});
 await cmd('point',{lat:51.22,lng:22.55});await cmd('stage',{vehicle:truck.id});assert(truck.toPoint);
 truck.travelTime=0;w.runSimulationTick();assert(truck.staged);
 await cmd('advance',{vehicle:truck.id});assert(!truck.staged);assert.deepEqual([...truck.travelOrigin],[51.22,22.55]);
 const selectedOfficer=w.officerUnit().car.id;await cmd('officer');const officer=e.vehicles.at(-1);assert.equal(officer.id,selectedOfficer);assert(officer.dutyOfficer);officer.phase='ONSITE';w.updateIncidentCommand(e,officer);assert.equal(e.kdrVehicleId,officer.id);
 await assert.rejects(cmd('sector',{vehicle:lead.id,sector:1}));
 for(let i=0;i<5;i++)e.vehicles.push({...lead,id:'other'+i});
 await cmd('sector',{vehicle:lead.id,sector:1});await cmd('report',{vehicle:lead.id});assert.match(e.radioLogs.at(-1),/OB I/);
 w.openOperations(e.id);w.inspectionPanel();assert(w.document.querySelectorAll('dialog').length>=2);
 const old=lead.reliefAfter;assert(old>=21600&&old<=28800);
 const restored=await engine(JSON.parse(JSON.stringify(g.state())),()=>{});try{assert.equal(restored.state().events[0].vehicles[0].reliefAfter,old);assert.equal(restored.state().regional.inspections.rows[0].result,'Pozytywny');}finally{restored.close()}
 e.vehicles=[lead];e.services={road:true};e.kdrVehicleId=lead.id;assert(w.closureStep(e));assert.equal(e.closure.key,'road');assert(!w.closureStep(e));assert.match(w.ewidValues(e).actions,/zarządcy/);
 const fire={...e,type:'P',desc:'Pożar hali',services:{},vehicles:[{...lead},{...v,unitName:u.name,phase:'ONSITE'}],closure:null,handover:null,overhaul:false};
 w.Math.random=()=>.10;
 assert(w.startOverhaul(fire));assert.equal(fire.vehicles[0].phase,'RETURN');assert.equal(fire.kdrVehicleId,v.id);
 assert(w.closureStep(fire));assert.equal(fire.closure.stage,'guard');
 assert(fire.remainingSeconds>=150&&fire.remainingSeconds<=600);
 assert(w.closureStep(fire));assert.equal(fire.closure.stage,'wait');
 const on={...lead},travel={...lead,id:'302[L]21',unitName:'JRG 2 Lublin',phase:'TRAVEL',travelTime:10,baseRouteSeconds:20,travelGeometry:[[51.24,22.58],[51.23,22.56]]};
 const small={...e,desc:'Plama oleju',vehicles:[on,travel],closure:null,remainingSeconds:60};
 w.kdrRelease(small);assert.equal(travel.phase,'RETURN');assert.equal(on.phase,'ONSITE');
 w.Math.random=rng;console.log('OK inspections, KDR, caller, PKSiŚ, officer, sectors, restore, EWID');
 }finally{g.close()}
})()
