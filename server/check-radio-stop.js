const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const g=await require('./engine')(null,()=>{}),w=g.window;
 try{
 const unit=g.state().unitsPSP.find(u=>u.name==='JRG 2 Lublin');
 const cars=['21','25','51'].map(code=>unit.vehicles.find(v=>v.id.endsWith(']'+code)));
 const base={op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'',desc:'Pożar hali',jrg:'',time:'09:15',services:{},vehicles:[],flags:[],notes:''};
 w.rememberPoint(base.city,base.street,{lat:51.2465,lng:22.5684});
 await g.command(base);
 const e=g.state().events[0];assert.equal(e.vehicles.length,0);
 await g.command({...base,id:e.id,jrg:e.jrg,rev:e.revision,vehicles:cars.map(v=>[v.id,unit.name])});
 assert.deepEqual(Array.from(e.vehicles,v=>v.obsada),[3,4,1]);assert.equal(cars[1].obsada,5);
 assert.throws(()=>w.staffValidate([6,6,6].map((obsada,i)=>({obsada,id:'301[L]'+[21,25,51][i],unitName:'JRG 1 Lublin'}))));
 const car=e.vehicles[0];car.phase='TRAVEL';
 e.enRouteQuestion={vehicleId:car.id,askedAt:Date.now(),question:'Czy wpłynęło coś nowego od CPR?'};
 w.answerEventPrompt(e.id);assert.match(w.document.querySelector('.swd-extra').textContent,/Nic nowego/);
 await g.command({op:'radio',id:e.id,text:'Nie 2-21 nic nie wplynelo'});
 assert.match(e.radioLogs.at(-1),/brak nowych informacji/);assert(!e.enRouteQuestion);
 w.groupDialog('height',{op:'group',id:e.id,kind:'height'});
 const box=w.document.getElementById('local-order'),c=box.querySelector('input');c.checked=false;
 box.lastChild.click();assert(box.dataset.mini);box.lastChild.click();assert(!c.checked);assert(!box.dataset.mini);
 const osp=g.state().unitsOSP.find(u=>u.name.includes('Niemce')),v=osp.vehicles.find(v=>v.id.includes('30'))||osp.vehicles[0];
 const stop={...v,unitName:osp.name,phase:'RETURN',detachedReturn:true,returnTime:50,returnRouteSeconds:100,returnGeometry:[[51.246,22.568],[51.247,22.569]]};
 e.vehicles.push(stop);
 const random=w.Math.random;w.Math.random=()=>0;w.returningCrewReport(e,stop);w.Math.random=random;
 assert(stop.roadStop);
 w.runSimulationTick();assert.equal(stop.returnTime,50);
 await g.command({op:'main',text:'Przyjąłem, a co tam się dzieje?'});
 assert.match(g.state().mainRadioLogs.at(-1),/konar/);
 await g.command({op:'main',text:v.id+' wracajcie do remizy'});
 assert(!stop.roadStop);w.runSimulationTick();assert.equal(stop.returnTime,49);
 console.log('OK • obsady, zapis, CPR, grupy, postój i wznowienie powrotu');
 }finally{g.close()}
})()
