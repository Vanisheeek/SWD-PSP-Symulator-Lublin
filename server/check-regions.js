const assert=require('node:assert/strict');
process.env.SWD_OFFLINE='1';
const engine=require('./engine');
(async()=>{
 const g=await engine(null,()=>{}),w=g.window;
 try{
  const names=['JRG 1 Lublin','JRG 2 Lublin','JRG 3 Lublin','JRG 4 Lublin','JRG Bełżyce','JRG Bychawa'];
  for(const name of names){
   const {lat,lng}=g.state().unitExactLocations[name];
   assert.equal(w.getJRGForCoordinates(lat,lng),name);
   assert.equal(w.autoSelectJRGByCity('Garbów','',lat,lng),name);
  }
  assert.equal(w.getJRGForCoordinates(52.23,21.01),'');
  assert.equal(w.getJRGForCoordinates(null,null),'');
  assert.equal(w.autoSelectJRGByCity('Lublin','',52.23,21.01),'');
  // Przykład, w którym punkt należy do rejonu 2, choć bliżej ma do JRG 3.
  assert.equal(w.getJRGForCoordinates(51.21,22.619),'JRG 2 Lublin');
  // Zapis przez silnik multiplayer dla wszystkich 6 regionów.
  for(const [i,name] of names.entries()){
   const {lat,lng}=g.state().unitExactLocations[name];
   const city=i<4?'Lublin':i===4?'Bełżyce':'Bychawa';
   const q={op:'save',id:null,city,street:'Test rejonu '+i,type:'P',subtype:'',desc:'Test',jrg:'',time:'09:15',services:{},vehicles:[]};
   w.rememberPoint(city,q.street,{lat,lng});
   await g.command(q);
   const e=g.state().events.at(-1);
   assert.equal(e.jrg,name);assert.equal(e.lead,name);assert.equal(e.area,name);
   // Zapis edycji zachowuje ustalony rejon.
   await g.command({...q,id:e.id,rev:e.revision||0,jrg:name,desc:'Test edycji'});
   assert.equal(e.jrg,name);
  }
  // Rozpoznany adres poza mapą nie może otrzymać najbliższego rejonu.
  const q={op:'save',id:null,city:'Lublin',street:'Test poza rejonem',type:'MZ',subtype:'',desc:'Test',jrg:'',time:'09:15',services:{},vehicles:[]};
  w.rememberPoint(q.city,q.street,{lat:52.23,lng:21.01});
  await assert.rejects(g.command(q),/Nie ustalono jednoznacznego rejonu JRG/);
  assert.equal(g.state().events.length,6);
  console.log('OK • komplet 6 rejonów Abakus, niezależność od odległości, zapis i edycja kart multiplayer, punkt poza obszarem');
 }finally{g.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
