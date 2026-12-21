const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const sounds=[],g=await require('./engine')(null,x=>sounds.push(x)),w=g.window,s=g.state();
 try{
 const buttons=w.document.querySelectorAll('#modal-event button[onclick*="saveEvent"]');
 assert.equal(buttons.length,1);assert.equal(buttons[0].textContent,'Zapisz kartę');
 w.getRoadRouting=async(a,b,c,d)=>({durationSec:80,coordinates:[[a,b],[c,d]]});
 const q={op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'',desc:'Pożar budynku obok nieużytków',jrg:'',time:'09:15',services:{},vehicles:[]};
 w.rememberPoint(q.city,q.street,{lat:51.23,lng:22.56});await g.command(q);
 const e=s.events.at(-1);assert.equal(e.vehicles.length,0);
 const u=s.unitsOSP.find(x=>x.name.includes('Moszenki')),v=u.vehicles.find(x=>/^G/.test(x.name)&&w.ospExtraAvailable(x));
 const edit={...q,id:e.id,jrg:e.jrg,rev:e.revision,original:w.cardBaseline(e),vehicles:[[v.id,u.name]]};
 await g.command(edit);assert.equal(e.vehicles.length,1);
 const tones=()=>sounds.filter(x=>x===w.ospSelectFile(u)).length;
 assert.equal(tones(),0);assert(e.vehicles[0].awaitAlarm);await g.command({op:"alarm",mode:"digitex",id:e.id,ids:[v.id]});
 assert.equal(tones(),1);
 const note={...edit,notes:'Aktualizacja',rev:e.revision,original:w.cardBaseline(e)};
 e.revision++;e.vehicles[0].prepTime=22;
 await g.command(note);assert.equal(e.notes,note.notes);assert.equal(e.vehicles[0].prepTime,22);assert.equal(tones(),1);
 await assert.rejects(g.command(note),/Karta zmieniona/);
 assert.match(w.firstObservation(e),/budynku/);assert.doesNotMatch(w.sceneDetail(e),/wypaleniska/);
 assert.match(w.firstObservation({...e,desc:'Pożar trawy przy budynku'}),/roślinność/);
 const car=e.vehicles[0];car.phase='ONSITE';e.kdrVehicleId=car.id;e.reconReport='Pożar budynku';e.fireStage=2;
 w.commandTick(e);await g.command({op:'radio',id:e.id,text:'a po co ci oficer?'});
 assert(!e.officerRequested);assert.match(e.radioLogs.at(-1),/Nie potrzebuję oficera/);
 assert(!w.isLandingCall({desc:'Alarm z monitoringu pożarowego',subtype:'P - Obiekty magazynowe, place składowania'}));
 assert(w.isLandingCall({desc:'Zabezpieczenie lądowania śmigłowca LPR'}));
 w.Math.random=()=>.2;car.phase='TRAVEL';car.travelTime=30;
 e.desc='Alarm z monitoringu pożarowego';e.monitoringAlarm=true;e.subtype='P - Place składowania';e.firstArrived=false;
 w.firstEnRouteQuestion(e,car);assert.match(e.enRouteQuestion.question,/obsługa obiektu/);
 console.log('OK: jeden zapis, OSP, edycja, konflikt, pożar, KDR, monitoring, LPR');
 }finally{g.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
