const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const sounds=[],g=await require('./engine')(null,x=>sounds.push(x)),s=g.state(),w=g.window;
 try{
 w.getRoadRouting=async(a,b,c,d)=>({durationSec:45,coordinates:[[a,b],[c,d]]});
 const jak=s.unitsOSP.find(x=>x.name.includes('Jakubowice Konińskie'));
 const sound='selekty/selekt-osp-jakubowice-koninskie-kolonia.wav';
 assert.equal(w.ospSelectFile(jak),sound);
 assert.equal(jak.vehicles[0].id,'337[L]50');
 w.rememberPoint('Lublin','Test 1',{lat:51.23,lng:22.56});
 await g.command({op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'P - Obiekty mieszkalne',desc:'Zadymienie klatki w budynku',jrg:'',time:'09:15',services:{},vehicles:[['337[L]50',jak.name]]});
 assert.equal(sounds.filter(x=>x===sound).length,0);assert(s.events[0].vehicles[0].awaitAlarm);await g.command({op:"alarm",mode:"digitex",id:s.events[0].id,ids:["337[L]50"]});assert(!s.events[0].vehicles[0].awaitAlarm);
 assert.equal(sounds.filter(x=>x===sound).length,1);
 const e=s.events[0],v=e.vehicles[0];
 const groups=w.eval('localGroups');
 assert.equal(groups.tech.codes.join(','),'43,48,49,91');
 assert.equal(groups.height.codes.join(','),'72');
 await assert.rejects(g.command({op:'group',id:e.id,kind:'height',codes:['71']}));
 await assert.rejects(g.command({op:'group',id:e.id,kind:'tech',codes:['90']}));
 for(const u of s.unitsPSP.filter(w.staffLimit)){
   for(const pickup of [true,false]){
     const place=w.localOutingSite(u,pickup);assert(place,u.name);
     assert.equal(w.getJRGForCoordinates(place.lat,place.lng),u.name);
   }
 }
 const item=(unitName,arrivedGame)=>({unitName,arrivedGame,phase:'ONSITE',name:'GBA'});
 const a=item('OSP A',1),b=item('OSP KSRG B',2),c=item('OSP KSRG C',3);
 assert.equal(w.guardCrew([c,b,a]),b);assert.equal(w.guardCrew([b,c]),b);
 assert.equal(w.guardCrew([c,item('OSP D',2),a]),a);
 const plan={unit:'OSP KSRG Piotrowice',vehicleId:'339[L]53',city:'Bychawa',street:'Sportowa 8',venue:'Stadion Miejski',kind:'zabezpieczenie imprezy',state:'departed'};
 s.plannedOutings.push(plan);
 await g.command({op:'main',text:'OSP Piotrowice gdzie jedziesz?'});
 assert.match(s.mainRadioLogs.at(-1),/zabezpieczenie imprezy.*Bychawa.*Sportowa 8.*Stadion/);
 s.plannedOutings.pop();
 w.Math.random=()=>.01;
 v.phase='ONSITE';e.kdrVehicleId=v.id;e.firstArrived=true;
 await w.triggerArrivalRadioReport(e,v);e.recognitionDueAt=1;await w.triggerArrivalRadioReport(e,v);
 assert.equal(e.finding.type,'MZ');assert.equal(e.type,'P');
 assert.match(e.reconReport,/awaria instalacji/);
 assert.match(w.situationReply('co tam',e,v),/awaria instalacji/);
 assert(!w.startOverhaul(e));
 const offer=s.regional.ceremony={day:12};await w.scheduleCeremony(offer);
 assert.equal(offer.state,'scheduled');assert.equal(s.plannedOutings.at(-1).kind,'uroczystość');
 s.plannedOutings.pop();
 for(let i=0;i<60;i++){
    w.eval('simClockSeconds='+(i*86400+30000));
    if(w.dutyOfficer().j===3)break;
 }
 assert.equal(w.dutyOfficer().j,3);
 const own=w.officerUnit();assert.equal(own.u.name,'JRG 3 Lublin');
 own.car.status='red';assert.equal(w.officerUnit().u.name,'KM PSP Lublin');own.car.status='green';
 await g.command({op:'operations',id:e.id,action:'officer'});
 const officer=e.vehicles.at(-1);assert.equal(officer.id,own.car.id);
 assert(!w.officerUnit());officer.phase='ONSITE';w.updateIncidentCommand(e,officer);
 assert.equal(e.kdrPerson,w.dutyOfficer().name);
 const restore=await require('./engine')(JSON.parse(JSON.stringify(g.state())),()=>{});
 try{assert.equal(restore.state().events[0].finding.report,e.finding.report);assert(!restore.window.officerUnit())}finally{restore.close()}
 console.log('OK: selekt 337-50, grupy, rejony, dozór OSP, Piotrowice, rozpoznanie, delegacja, oficer, zapis');
 }finally{g.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
