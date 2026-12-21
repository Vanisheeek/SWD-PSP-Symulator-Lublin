const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const engine=require('./engine'),g=await engine(null,()=>{}),w=g.window,s=g.state();
 try{
 const tick=n=>w.eval('simClockSeconds+='+n);
 w.getRoadRouting=async(a,b,c,d)=>({durationSec:85,coordinates:[[a,b],[c,d]]});
 w.Math.random=()=>.77;
 const unit=s.unitsPSP.find(u=>u.name==='JRG 2 Lublin');
 const v={...unit.vehicles.find(v=>v.id==='302[L]25'),phase:'ONSITE',unitName:unit.name};
 const e={id:1,status:'ACTIVE',city:'Lublin',street:'Zadębie 1',lat:51.24,lng:22.64,type:'P',desc:'Pożar samochodu osobowego',vehicles:[v],radioLogs:[],kdrVehicleId:v.id,people:{injured:0,dead:0},reconReport:'Pożar pojazdu',fireStage:2,services:{},remainingSeconds:300,firstArrived:true};
 s.events.push(e);
 const radio=async text=>{await g.command({op:'radio',id:1,text});return e.radioLogs.at(-1)};
 const more=()=>e.vehicles.push({id:'V'+e.vehicles.length,name:'GBA',unitName:'OSP Test',phase:'TRAVEL',travelTime:60});
 e.contained=true;w.commandTick(e);assert(!e.officerRequested);
 e.contained=false;
 while(e.vehicles.length<10){w.commandTick(e);assert(!e.officerRequested);more()}
 more();e.vehicles[10].awaitAlarm=true;w.commandTick(e);assert(!e.officerRequested);
 delete e.vehicles[10].awaitAlarm;e.contained=true;w.commandTick(e);assert(!e.officerRequested);
 e.contained=false;w.commandTick(e);assert(e.officerRequested);
 while(e.vehicles.length<14)more();
 w.commandTick(e);assert(!e.officerAsked);assert.equal(e.radioLogs.filter(x=>x.includes('zadysponowanie oficera')).length,1);
 more();w.commandTick(e);assert(e.officerAsked);assert.equal(e.vehicles.length,16);
 e.vehicles.length=3;e.type='MZ';e.desc='Zderzenie samochodów, oba pasy zablokowane';e.people.injured=2;
 w.roadProgress(e);
 const response=await radio('Ile osób, jakie siły potrzebujesz i czy droga przejezdna?');
 assert.match(response,/2 osoby/);assert.match(response,/siły|zastęp|wsparcia/i);assert.match(response,/zablokowana/);
 await radio('kto jedzie?');e.vehicles[2].travelTime=47;
 assert.match(await radio('a co z tym drugim?'),/V2.*0:47/);
 e.remainingSeconds=120;w.roadProgress(e);assert.equal(e.roadFlow.stage,1);
 e.remainingSeconds=3;w.roadProgress(e);assert.equal(e.roadFlow.stage,2);
 e.kdrQuestion={key:'count',time:s.simClockSeconds,question:'Ile zastępów?'};
 tick(480);w.radioProgress(e);w.radioProgress(e);assert.equal(e.radioLogs.filter(x=>x.includes('Ponawiam pytanie')).length,1);
 e.desc+=' Brakuje pasażera.';w.incidentIntelligence(e);assert(e.story);assert(!e.story.result);
 tick(610);w.incidentIntelligence(e);assert(e.story.result);assert.equal(e.people.injured,3);w.incidentIntelligence(e);assert.equal(e.people.injured,3);
 e.people.critical=true;e.rko=true;w.Math.random=()=>.01;
 assert.match(w.medicalUpdate(e),/zgon/);assert.equal(e.people.injured,2);
 w.incidentIntelligence(e);assert(e.flags.includes('Ofiara śmiertelna'));assert(w.reportDue(e));assert(e.inquiry.support);
 await assert.rejects(g.command({op:'finish',id:e.id}),/SKKW/);
 const key=await g.command({op:'phoneDial',label:'SKKW Lublin',id:1});
 w.openSwdPhone(key);const button=[...w.document.querySelectorAll('button')].find(x=>x.textContent.includes('Wstaw meldunek'));assert(button);button.click();
 const summary=w.document.querySelector('input[placeholder="Wpisz wiadomość"]').value;
 await g.command({op:'phoneMessage',key,text:summary});assert(!w.reportDue(e));
 e.serviceArrivals={police:true};w.inquiryTick(e);assert(e.inquiry.arrival);assert.match(w.inquiryStatus(e),/Prokurator za/);
 assert(w.closureStep(e));assert.equal(e.closure.stage,'inquiry');
 tick(4000);w.inquiryTick(e);tick(11000);w.inquiryTick(e);assert(e.inquiry.done);assert(!w.closureStep(e));
 const next=await engine(JSON.parse(JSON.stringify(g.state())),()=>{});try{const restored=next.state().events[0];assert.equal(restored.province.report,summary);assert.equal(restored.story.result,e.story.result)}finally{next.close()}
 const osp=s.unitsOSP.find(x=>x.name.includes('Babin'));assert(osp);
 const incoming={...osp.vehicles[0],phase:'TRAVEL',travelTime:35,baseRouteSeconds:100,unitName:osp.name};
 const fire={...e,id:2,type:'P',story:null,desc:'Rozwinięty pożar budynku',vehicles:[incoming],radioLogs:[],reconReport:'',firstArrived:false,closure:null,search:null,kdrQuestion:null};
 s.events.push(fire);w.enRouteFacts(fire,incoming);assert(fire.smokeSeen);assert(fire.enRouteQuestion.location);
 await g.command({op:'radio',id:2,text:'Wjazd od ulicy Zadębie'});assert.match(fire.confirmedAccess,/Zadębie/);
 const flat={...fire,desc:'Zadymienie w mieszkaniu',smokeSeen:false,people:{injured:0,dead:0},vehicles:[v],kdrVehicleId:v.id};assert(w.alternateFinding(flat));assert.match(w.findingReport(flat),/potrawa/);
 console.log('OK 8.12.2 • oficer, radio, ruch, świadkowie, ZRM, SKKW, Policja i zapis');
 }finally{g.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
