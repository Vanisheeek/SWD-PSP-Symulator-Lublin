const a=require('node:assert/strict');process.env.SWD_OFFLINE='1';
const make=require('./engine');
(async()=>{
for(const county of ['pulawski','lubelski','opolski','leczynski']){
 const g=await make(null,()=>{},county);
 try{
 const w=g.window;
 console.log(county,w.eval('audioCpr.src'));a.equal(w.eval('audioCpr.src').includes('pulawy'),county==='pulawski');
 if(county!=='leczynski')continue;
 const s=g.state();
 a.equal(s.unitsOSP.length,20);a.equal(s.unitsPSP.length,2);
 a.equal(w.ewidNumber({id:1,ewidYear:2026}),'460[L]0001/2026');
 for (const [name,p] of Object.entries(s.unitExactLocations))a.equal(w.getJRGForCoordinates(p.lat,p.lng),'JRG Łęczna');
 const ids=new Set();
 for(const u of [...s.unitsPSP,...s.unitsOSP])for(const v of u.vehicles){
 ids.add(v.id);a(v.id.startsWith('46'));
 if(!w.gearKind(v))a(w.kwFleet().some(x=>x.car.id===v.id),v.id);
 }
 a.equal(ids.size,52);const unit=s.unitsOSP[0],car=unit.vehicles[0];console.log(w.departure84({city:'Ludwin'},[car],unit));
 a.equal(w.opoleNumber(car.id),'469-61');a.equal(w.opoleNumber(car.id,true),'9-61');
 const other=await make(JSON.parse(JSON.stringify(s)),()=>{},county);
 try{a.equal(other.state().unitsOSP.length,20);console.log('restore OK')}finally{other.close()}
 }finally{g.close()}
}
})()
