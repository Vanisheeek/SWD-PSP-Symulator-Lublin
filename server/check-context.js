const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const sounds=[],g=await require('./engine')(null,x=>sounds.push(x)),w=g.window;
 try{
 const s=g.state(),u=s.unitsPSP.find(u=>u.name==='JRG 1 Lublin'),osp=s.unitsOSP.find(u=>u.name.endsWith('Pawlin'));
 const base={op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'',desc:'Pożar hali 60 x 30 m',jrg:'',time:'09:15',services:{},vehicles:[[osp.vehicles[0].id,osp.name],['301[L]21',u.name]],flags:[],notes:''};
 w.rememberPoint(base.city,base.street,{lat:51.2465,lng:22.5684});
 await g.command(base);
 assert.equal(sounds.filter(x=>x.endsWith("pawlin.wav")).length,0);await g.command({op:"alarm",mode:"digitex",id:g.state().events[0].id,ids:[osp.vehicles[0].id]});
 assert.equal(sounds.filter(x=>x.endsWith('pawlin.wav')).length,1);
 const previous=w.Math.random;
 w.Math.random=()=>0;
 const landing={desc:'Zabezpieczenie lądowania LPR',id:987,vehicles:[],radioLogs:[]};
 w.firstEnRouteQuestion(landing,{id:'301[L]21',travelTime:60});
 assert.match(landing.enRouteQuestion.question,/lądowiska/);
 w.Math.random=previous;
 const e=g.state().events[0],car=e.vehicles.find(v=>v.id==='301[L]21'),paw=e.vehicles.find(v=>v.unitName===osp.name);
 const flush=()=>{const old=w.Date.now;let time=old();w.Date.now=()=>time;for(let i=0;i<6;i++){time+=5000;w.drain846()}w.Date.now=old}
 const radio=async text=>{await g.command({op:'radio',id:e.id,text});flush();return e.radioLogs.at(-1)};
 const main=async text=>{await g.command({op:'main',text});flush();return g.state().mainRadioLogs.at(-1)};
 car.phase='TRAVEL';paw.phase='ONSITE';e.enRouteQuestion={vehicleId:car.id,askedAt:Date.now(),question:'Czy zgłaszający wspominał o osobach zagrożonych?'};
 assert.match(await radio('no sluchaj, jedziesz tylko na zabezpieczenie ladowiska dla smiglowca'),/301\[L\]21.*lądowiska/);
 assert(!e.enRouteQuestion);
 assert.match(await radio('Wjazd od strony szkoły'),/301\[L\]21.*Przyjąłem/);
 assert.equal(e.enRouteInfo,'Wjazd od strony szkoły');
 car.phase='ONSITE';e.firstArrived=true;e.kdrVehicleId=car.id;e.reconReport='Pali się część hali.';
 for(const q of ['1-21 jakich wymiarow jest hala?','o wymiary hali','1-21 o wymiary hali','Pawlin podaj wymiary hali'])assert.match(await radio(q),/60 na 30/);
 const leader={...u.vehicles.find(v=>v.id==='301[L]51'),unitName:u.name,phase:'ONSITE'};
 e.vehicles.push(leader);
 assert.match(await radio('1-13 podaj mi wymiary hali'),/60 na 30/);
 assert.match(await radio('co objęte jest pożarem?'),/Pali się/);
 assert.match(w.swdPhoneAnswer({},'Podaj mi wymiary tego budynku',e,car),/60 na 30/);
 assert.match(w.swdPhoneAnswer({},'Co objęte jest pożarem?',e,car),/Pali się/);
 assert.match(await main('Świdnik Duży czy crafter od ciebie wyjedzie?'),/Crafter.*może wyjechać/);
 assert.match(await main('Świdnik Duży czy Scania wyjedzie?'),/Scania/);
 assert.match(await main('pawlin po zakonczeniu dzialan wracaj do koszar'),/po zakończeniu/);
 assert(paw.returnAfterWork);assert.equal(paw.phase,'ONSITE');
 e.desc='Pożar trawy';e.developmentChecked=true;e.developmentAt=Date.now()-1;e.recognitionPending=false;
 w.processIncidentDevelopment(e);
 assert.match(await radio('1-21 potrzebujesz dodatkowe siły i środki?'),/Nadal potrzebne/);
 const additional={id:'302[L]25',name:'GCBA',unitName:'JRG 2 Lublin',phase:'TRAVEL'};
 e.vehicles.push(additional);
 assert.match(await radio('a teraz siły wystarczą?'),/czekamy na dojazd/);
 additional.phase='ONSITE';
 assert.match(await radio('a teraz siły wystarczą?'),/Wsparcie na miejscu/);
 w.triggerEventFinishAndReturn(e);assert.equal(paw.phase,'RETURN');
 console.log('OK: selekt po alarmowaniu, rozmowa, telefon, wsparcie, Crafter, Pawlin');
 }finally{g.close()}
})()
