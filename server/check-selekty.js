const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
process.env.SWD_OFFLINE='1';
const engine=require('./engine');
(async()=>{const sounds=[],g=await engine(null,x=>sounds.push(x)),w=g.window;try{
 const expected={
 'OSP Jakubowice Konińskie - Kolonia':'jakubowice-koninskie-kolonia',
 'OSP KSRG Nasutów':'nasutow',
 'OSP Jastków':'jastkow',
 'OSP KSRG Borzechów':'borzechow',
 'OSP KSRG Pawlin':'pawlin',
 'OSP KSRG Chmiel':'chmiel','OSP Lublin - Głusk':'lublin-glusk','OSP KSRG Niemce':'niemce','OSP KSRG Bełżyce':'belzyce',
 'OSP Dys':'dys','OSP KSRG Garbów':'garbow','OSP KSRG Kozubszczyzna':'kozubszczyzna','OSP KSRG Moszenki':'moszenki',
 'OSP KSRG Piotrków':'piotrkow','OSP KSRG Płouszowice':'plouszowice','OSP KSRG Radawiec Duży':'radawiec-duzy',
 'OSP KSRG Strzeszkowice Duże':'strzeszkowice-duze','OSP KSRG Tarnawka':'tarnawka','OSP KSRG Turka':'turka',
 'OSP KSRG Wilczopole':'wilczopole','OSP KSRG Wola Przybysławska':'wola-przybyslawska','OSP Zagórze':'zagorze','OSP KSRG Świdnik Duży':'swidnik-duzy'};
 const units=g.state().unitsOSP;
 for(const u of units){
  const file=expected[u.name]?'selekty/selekt-osp-'+expected[u.name]+'.wav':u.name.includes('KSRG')?'selekty/selektksrg.wav':'selekty/selekt.wav';
  assert.equal(w.ospSelectFile(u),file,u.name);
  const buffer=fs.readFileSync(path.resolve(__dirname,'..',file));
  assert.equal(buffer.toString('ascii',0,4),'RIFF');assert.equal(buffer.toString('ascii',8,12),'WAVE');
 }
 assert(!fs.existsSync(path.resolve(__dirname,'../selektospwybrane.wav')));
 assert.equal(Object.keys(expected).filter(n=>units.some(u=>u.name===n)).length,23);
 const mosz=units.find(u=>u.name==='OSP KSRG Moszenki'),dys=units.find(u=>u.name==='OSP Dys');
 sounds.length=0;w.playOspAlarmRepeated([{...mosz.vehicles[0],unitName:mosz.name},{...mosz.vehicles[1],unitName:mosz.name},{...dys.vehicles[0],unitName:dys.name}]);
 assert.deepEqual(sounds,['selekty/selekt-osp-moszenki.wav','selekty/selekt-osp-dys.wav']);
 const clips=[];const Audio=w.Audio;
 w.Audio=class extends Audio{constructor(src){super(src);clips.push(this)}};
 w.swdSound('selekty/selekt-osp-moszenki.wav');w.swdSound('selekty/selekt-osp-dys.wav');w.swdSound('selekty/selektksrg.wav');assert.equal(clips.length,1);
 clips[0].onended();assert.equal(clips[1].src,'selekty/selekt-osp-dys.wav');clips[1].onended();assert.equal(clips[2].src,'selekty/selektksrg.wav');clips[2].onended();
 w.Audio=Audio;
 console.log('OK: 23 indywidualne selekty, fallback dla wszystkich innych OSP, jeden selekt na jednostkę, kolejka multiplayer');
}finally{g.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
