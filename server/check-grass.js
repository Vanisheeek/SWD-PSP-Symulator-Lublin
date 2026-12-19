const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
(async()=>{
 const g=await require('./engine')(null,()=>{}),w=g.window;
 try{
 const county=w.eval("townsList.filter(t=>locationsDatabase[t]&&t!=='Lublin'&&PRG_ADDRESS_DATA[t]?.length)");
 const areas=w.eval('locationsDatabase'),counts={};
 let seed=684;
 w.Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<2000;i++){
   const city=i<1000,p=w.grassLocation(city?'Lublin':'Niemce',county);
   assert(p&&w.getJRGForCoordinates(p.lat,p.lng));
   assert.equal(city,p.city==='Lublin');
   assert(w.prgExact(p.city,p.street));
   const group=city?(/^(Zadębie|Tadeusza Grodzickiego|Łysakowska|Pliszczyńska)$/.test(p.base)?p.base:'other'):areas[p.city].split(',')[0];
   counts[group]=(counts[group]||0)+1;
 }
 for(const street of w.eval('grassStreets'))assert(counts[street]>150);
 assert(counts.other<150&&counts['gm. Wólka']>340&&counts['gm. Niemce']>340&&counts['gm. Garbów']>80&&counts['gm. Garbów']<180);
 const names=new Set();
 for(let j=1;j<=6;j++)for(const role of [11,12]){
   const person=w.staffCommander(j+'-'+role);
   assert(w.unitLeadership(j).includes(person));names.add(person);
 }
 assert.equal(names.size,12);
 const pool=new Set();
 for(let i=0;i<365;i++){
   w.eval('simClockSeconds='+i*86400);
   const person=w.dutyOfficer().name;
   assert(names.has(person));pool.add(person);
 }
 assert.equal(pool.size,10);
 w.eval("currentWeather={season:'Wiosna',condition:'słonecznie',temperature:18}");
 let grass=0;
 for(let i=0;i<100;i++){
   w.eval('currentCPRData=null');await w.simulateIncomingCPR();
   const c=g.state().currentCPRData;
   if(c?.desc.includes('punkt dojazdu do terenu')){assert(w.prgExact(c.city,c.street));grass++;}
 }
 assert(grass>0);
 console.log('OK',grass,JSON.stringify(counts));
 }finally{g.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
