'use strict';
const {createHash}=require('node:crypto');
const token=e=>createHash('sha256').update(JSON.stringify([e.id,e.ewidYear,e.ewidFinishedAt,e.flow8?.stage,e.ewid,e.province,e.city,e.street])).digest('base64url');
const summary=e=>({
 stage:e.flow8?.stage,version:e.ewid?.version,hasData:!!e.ewid?.data,
 phone:!!(e.province&&!e.province.report&&e.status==='ACTIVE')
});
module.exports={summary,make({rooms,requireOk:ok,enqueue,onDuty,nick,persist,saved,frame}){
 return async function review(s,q){
  ok(onDuty(s));
  const r=rooms.find(n=>n.id===q.id&&n.county===q.county);
  ok(r&&['read','approve','return','phone','go','cancel','mobilize','options','inspection','group'].includes(q.mode));
  return enqueue(r,async()=>{
   ok(onDuty(s));
   const w=r.game?.window;
   if(['go','cancel','mobilize','options','inspection','group'].includes(q.mode)){
    ok(w&&r.players.size,'Zmiana nieobsadzona.');
    if(q.mode==='options')return w.kwOptions834();
    if(['inspection','group'].includes(q.mode))w.kwOrder834(q,nick(s));
    else w.kwPlatoon(q.mode,q.card,nick(s));
    frame(r);await persist(r);return;
   }
   const state=r.game?r.game.state():JSON.parse((await r.ref.get()).val()||'null');
   ok(onDuty(s));
   const e=state?.events?.find(e=>e.id===q.card);
   ok(e,'Nie znaleziono karty.');
   const f=e.flow8,a=e.ewid;
   if(q.mode==='read'){
    const check=w&&a?.data?w.ewCheck8(e,a.data):null;
    return {token:token(e),...summary(e),data:a?.data,author:a?.author,note:f?.note,unit:f?.unit,
     participants:Object.values(e.arrivals8||{}),history:a?.history?.slice(-25),check,
     place:[e.city,e.street].filter(Boolean).join(', '),desc:e.desc,recon:e.reconReport,
     update:e.province?.report,proposed:w&&e.province?w.provinceSummary(e):''};
   }
   ok(q.token===token(e),'Meldunek zmienił się. Otwórz go ponownie.');
   const user='SKKW • '+nick(s),reason=String(q.reason||'').trim();
   ok(reason.length<=1000&&!/[<>\0]/.test(reason),'Wpisz do 1000 znaków bez nawiasów ostrych.');
   if(q.mode==='phone'){
    ok(w&&r.players.size&&summary(e).phone&&reason,'Wpisz treść odebranego meldunku na czynnej zmianie.');
    Object.assign(e.province,{report:reason,time:w.getSimulationTimeOnly(),operator:user});
    e.deskNote=reason;e.revision=(e.revision||0)+1;
    w.logToMainRadio(user,'Karta '+e.id+' • przyjęto meldunek telefoniczny.','#81eeb9',true,true);
   }else{
    ok(e.status==='FINISHED'&&f?.stage==='kw'&&a?.data,'Meldunek nie oczekuje już na decyzję.');
    ok(!e.ewidFinishedAt||Date.now()-e.ewidFinishedAt<604800000||a.unlocked,'Po 7 dniach wymagane odblokowanie przez administratora.');
    const back=q.mode==='return';
    ok(!back||reason,'Podaj powód zwrotu.');
    if(back){f.kwAsked=true;f.oldReply=a.data.remarks||''}
    const stage=back?'change':'done',msg=user+' • '+(back?'Do poprawy • '+reason:'Zatwierdzono meldunek.');
    if(w){
     w.ewStage8(e,stage,user,back?reason:'');w.ewNotice8(e,msg,back);
    }else{
     f.stage=stage;f.note=back?reason:'';e.ewidDue=state.simClockSeconds+900;
     a.version=(a.version||0)+1;
     (a.history??=[]).push({user,time:Date.now(),game:state.simClockSeconds,field:'Obieg',before:'Oczekuje na KW',after:msg});
     f.pendingNotice={msg,back};
    }
   }
   if(w){frame(r);await persist(r)}
   else{await r.ref.set(JSON.stringify(state));saved(r,state)}
   return {stage:f?.stage,version:a?.version};
  })
 }
}};
