const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
const engine=require('./engine');
(async()=>{const g=await engine(null,()=>{}),w=g.window;
try{
// Menu urządzeń i kolejność testowania wielu OSP bez alarmowania.
const stateBefore=JSON.stringify(g.state().unitsOSP);
const toggle=w.document.getElementById('menu-devices-toggle'),menu=w.document.getElementById('devices-popup');
assert(menu.hidden);toggle.click();assert(!menu.hidden);w.document.getElementById('menu-dsp').click();assert(menu.hidden);
const d=w.document.getElementById('dsp-panel');assert(d);
assert.equal(d.querySelectorAll('.dsp-unit input').length,g.state().unitsOSP.length);
const button=t=>Array.from(d.querySelectorAll('button')).find(b=>b.textContent===t);
button('Zaznacz wszystkie').click();assert.equal(d.querySelectorAll('.dsp-unit input:checked').length,g.state().unitsOSP.length);
button('Odznacz wszystkie').click();assert.equal(d.querySelectorAll('.dsp-unit input:checked').length,0);
const search=d.querySelector('.dsp-search');search.value='Moszenki';search.dispatchEvent(new w.Event('input'));
assert.equal(d.querySelectorAll('.dsp-unit input').length,1);d.querySelector('.dsp-unit input').click();
search.value='Babin';search.dispatchEvent(new w.Event('input'));d.querySelector('.dsp-unit input').click();
const clips=[];const Audio=w.Audio;
w.Audio=class extends Audio{constructor(src){super(src);clips.push(this)}};
button('Uruchom test').click();assert.equal(clips.length,1);assert(clips[0].src.includes('selektksrg.wav'));
clips[0].onended();assert.equal(clips.length,2);assert(clips[1].src.includes('selekt-osp-moszenki.wav'));
clips[1].onended();assert(d.querySelector('.dsp-status').textContent.includes('Zakończono test: 2'));
button('Zamknij').click();assert(!w.document.getElementById('dsp-panel'));w.Audio=Audio;
assert.equal(JSON.stringify(g.state().unitsOSP),stateBefore);
const osp=g.state().unitsOSP, original=osp.map(u=>u.name), sorted=Array.from(w.sortedOspUnits(osp),u=>u.name);
const k=n=>/^\s*\.?\s*OSP\s+KSRG(?:\s|$)/i.test(n), name=n=>n.replace(/^\s*\.?\s*OSP\s+(?:KSRG\s+)?/i,'').trim();
const collator=new Intl.Collator('pl-PL',{sensitivity:'base',numeric:true});
assert(sorted.length===osp.length);assert.deepEqual(osp.map(u=>u.name),original);
for(let i=1;i<sorted.length;i++){assert(!(k(sorted[i])&&!k(sorted[i-1])));if(k(sorted[i])===k(sorted[i-1]))assert(collator.compare(name(sorted[i-1]),name(sorted[i]))<=0);}
w.swdEngine=false;w.renderUnits();w.swdEngine=true;
const shown=Array.from(w.document.querySelectorAll('#grid-osp .unit-header'),x=>x.textContent.trim());
assert.deepEqual(shown,sorted);
const unit=g.state().unitsPSP.find(u=>u.name==='JRG 2 Lublin'),v=unit.vehicles.find(v=>!w.withdrawn(v)&&!w.gearKind(v));
const base={op:'save',id:null,city:'Lublin',street:'Test 1',type:'P',subtype:'',desc:'Pożar budynku',jrg:'',time:'09:15',services:{},vehicles:[],flags:['Do wiadomości KW','Tlenek węgla'],notes:'Test notatki'};
w.rememberPoint(base.city,base.street,{lat:51.2465,lng:22.5684});
await g.command(base);
assert.equal(g.state().events.length,1);assert.deepEqual(Array.from(g.state().events[0].flags),base.flags);assert.equal(g.state().events[0].notes,base.notes);
w.openEditEventModal(1);assert.equal(w.document.querySelectorAll('#event-flags input:checked').length,2);w.openNewEventModal();assert.equal(w.document.querySelectorAll('#event-flags input:checked').length,0);assert.equal(w.document.querySelectorAll('#event-flags input').length,71);assert.equal(w.document.getElementById('event-notes').value,'');
assert.equal(w.autoSelectJRGByCity('Garbów'),'JRG 1 Lublin');assert.equal(w.autoSelectJRGByCity('Bychawa'),'JRG Bychawa');
await g.command({op:'communicator',recipient:unit.name,text:'wyjazd '+v.id.replace('[L]','-')+' do karty 1',operator:'Tester'});
assert.equal(g.state().events[0].vehicles.length,1);const e=g.state().events[0],assigned=e.vehicles[0];assert.equal(assigned.phase,'PREP');
const home=g.state().unitExactLocations[unit.name];assigned.phase='TRAVEL';assigned.baseRouteSeconds=100;assigned.travelTime=50;assigned.travelGeometry=[[home.lat,home.lng],[home.lat+.001,home.lng+.001],[home.lat+.002,home.lng+.002]];await g.command({op:'recall',id:1,vehicle:v.id});assert.equal(assigned.phase,'RETURN');assert.equal(assigned.detachedReturn,true);assert.equal(assigned.returnGeometry[0][0],home.lat+.001);assert.equal(assigned.returnGeometry.at(-1)[0],home.lat);
await g.command({...base,flags:[],notes:''});assert.equal(g.state().events[1].flags.length,0);
// Zgłoszenie 1-21 → rozkaz w dowolnej pozycji tekstu → faktyczne zawrócenie.
const jrg1=g.state().unitsPSP.find(u=>u.name==='JRG 1 Lublin');
await g.command({op:'communicator',recipient:jrg1.name,text:'wyjazd 301-21 do karty 2',operator:'Tester'});
const radioCar=g.state().events[1].vehicles.find(v=>v.id==='301[L]21');assert(radioCar);
const h1=g.state().unitExactLocations[jrg1.name];radioCar.phase='TRAVEL';radioCar.baseRouteSeconds=100;radioCar.travelTime=50;radioCar.travelGeometry=[[h1.lat,h1.lng],[h1.lat+.001,h1.lng+.001],[h1.lat+.002,h1.lng+.002]];
// Pytanie nie jest rozkazem.
assert.equal(w.radioRecallOrder({op:'main'},'Czy 1-21 może zawrócić?',null),undefined);
assert.equal(radioCar.phase,'TRAVEL');
await g.command({op:'main',text:'zawroc do koszar 1-21'});
assert.equal(radioCar.phase,'RETURN');assert.equal(radioCar.detachedReturn,true);assert.equal(radioCar.returnGeometry[0][0],h1.lat+.001);assert.equal(radioCar.returnGeometry.at(-1)[0],h1.lat);

await g.command({op:'phoneService',id:1,service:'police'});
const call=g.state().swdPhoneCalls.find(c=>c.source==='service');assert(call&&call.status==='active');
await g.command({op:'phoneMessage',key:call.key,text:'Proszę o przyjazd'});assert.equal(e.services.police,true);
assert.equal(w.startOverhaul({...e,vehicles:[{...assigned,phase:'ONSITE'}],falseAlarmDetected:true}),false);
const copy=await engine(JSON.parse(JSON.stringify(g.state())),()=>{});assert.equal(copy.state().communicatorLogs.length,4);assert.equal(copy.state().events[0].flags.length,2);copy.close();
console.log('OK • DSP (menu i kolejka selektów), mapa Abakus, 71 flag, komunikator, radiowy rozkaz zawrócenia, zapis multiplayer');
}finally{g.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
