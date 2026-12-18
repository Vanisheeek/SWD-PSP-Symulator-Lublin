const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const g=await require('./engine')(null,()=>{}),w=g.window;
 try{
 const unit=g.state().unitsPSP.find(u=>u.name==='JRG 3 Lublin');
 const base={op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'',desc:'Pożar hali',jrg:'',time:'09:15',services:{},vehicles:[['303[L]25',unit.name]],flags:[],notes:''};
 w.rememberPoint(base.city,base.street,{lat:51.2465,lng:22.5684});await g.command(base);
 const e=g.state().events[0],v=e.vehicles[0];v.phase='ONSITE';e.reconReport='Pożar hali, ugaszono.';
 const send=(op,text,id=e.id)=>g.command({op,text,id});
 const ready=()=>{const c=g.state().swdPhoneCalls[0];c.ringAt=Date.now()-1;w.swdPhoneTick();return c};
 const line='3-25 jak mozesz przedzwon do mnie celem podania danych do meldunku';
 await send('radio',line);
 const call=ready();assert.equal(call.status,'ringing');assert.match(e.radioLogs.at(-1),/dla 3-25.*meldunku/);
 const count=e.radioLogs.length;w.swdPhoneTick();assert.equal(e.radioLogs.length,count);
 await send('radio','nadaj');assert.match(e.radioLogs.at(-1),/Karta nr 1.*Strat/);assert.equal(call.status,'ended');
 w.triggerEventFinishAndReturn(e);v.phase='DONE';
 const n=e.radioLogs.length;
 await send('main',line);
 const c=ready();assert.equal(c.status,'ringing');assert.equal(e.radioLogs.length,n);
 assert.match(g.state().mainRadioLogs.at(-1),/dla 3-25.*meldunku/);
 await g.command({op:'phoneAccept',key:c.key});assert.equal(c.status,'active');
 await g.command({op:'phoneEnd',key:c.key});
 await send('main','3-25 zgłoś się na kanale zdarzenia z danymi do meldunku');
 const only=ready();assert(only.radioOnly);assert.equal(only.status,'ended');
 assert.match(e.radioLogs.at(-1),/dla 3-25.*meldunku/);
 await send('radio','słucham');assert.match(e.radioLogs.at(-1),/Karta nr 1.*Strat/);
 await send('radio','3-25 podaj dane do meldunku na głównym');
 assert.match(g.state().mainRadioLogs.at(-1),/Karta nr 1.*Strat/);
 console.log('OK: 3-25, oba kanały, telefon, bez kryptonimu i po powrocie');
 }finally{g.close()}
})()
