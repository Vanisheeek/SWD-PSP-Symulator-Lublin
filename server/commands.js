// Jedna instancja na zmianę. Polecenia przechodzą przez kolejkę serwera.
function pauseShift() {
  clearInterval(simIntervalId);
  clearTimeout(autoCprTimeoutId);
  clearTimeout(weatherRefreshTimeoutId);
}
function resumeShift() {
  startSimulationLoop();
  scheduleNextAutoCPR();
  scheduleAutomaticWeatherChange();
}
function checkCommand(ok, msg = "Nieprawidłowe dane") {
  if (!ok) throw Error(msg);
}
function clean(x, max = 2000) {
  checkCommand(
    typeof x === "string" &&
      x.length <= max &&
      !/[<>\u0000]/.test(x) &&
      !["__proto__", "constructor", "prototype"].includes(x),
  );
  return x;
}
function editAlarm(r, form) {
  for (const k of ["type", "subtype", "desc"]) r[k] = clean(form[k]);
}
const acceptedLocations=new Map();
async function engineCommand(q) {
  const result=await applyCommand6(q);
  fleetLog6();
  track8();
  return result;
}
async function applyCommand6(q) {
  const ev = events.find((e) => e.id === q.id);
  const el = (id) => document.getElementById(id);
  switch (q.op) {
    case 'relay846':{
      const data=ev?.relay846,targets=ev?.vehicles.filter(v=>v.phase==='TRAVEL'&&!v.detachedReturn&&!data?.received?.includes(v.id));
      checkCommand(ev?.status==='ACTIVE'&&data&&!data.sent&&targets.length,'Brak oczekujących zastępów.');
      data.sent=true;
      dispatchLine(ev,currentCountyCallsign,targets.map(v=>radioVehicleLabel(v.id)).join(', '),'KDR przekazuje. '+data.note,true);
      for(const v of targets)v.access6=data.note;
      log8(ev,commandDesk,'Przekazano do jadących • '+data.note);return;
    }
    case 'operations':return await operationsCommand(q,ev);
    case "staffCrew": {
 const u=unitsPSP.find(x=>x.name===q.unit),v=u?.vehicles[q.index];
 checkCommand(staffLimit(u)&&v&&!withdrawn(v)&&!gearKind(v)&&v.status==='green'&&!staffBusy(u.name).has(v.id),"Zastęp niedostępny do edycji.");
 const max=v.staffCapacity||staffCrew(v);checkCommand(Number.isInteger(q.crew)&&q.crew>=1&&q.crew<=max,"Nieprawidłowa obsada.");v.staffCapacity=max;v.obsada=q.crew;return;
 }
    case 'phoneDial':{const prior=swdPhoneCalls.find(x=>x.key===q.key&&x.source==='ewid8'&&x.status==='ended');if(prior)return ewCall8(events.find(x=>x.id===prior.id),true,q.operator);const key=callStation(q);dialDelay(swdPhoneCalls.find(x=>x.key===key),q);return key;}
    case 'phoneAid':return await decideAid(q);
    case 'phoneService':{swdPhoneCommand(q);dialDelay(swdPhoneCalls[0],q);return swdPhoneCalls[0].key;} case 'phoneHold': case 'phoneResume': case 'phoneReturn': case 'phonePass': case 'phonePad': case "phoneAccept": case "phoneCancel813": case "phoneEnd": case "phoneMessage": return swdPhoneCommand(q);
    case "ewid":return recordEwid(ev,q);
    case "recall":{
      checkCommand(ev?.status==='ACTIVE',"Karta nie jest aktywna.");
      const v=ev.vehicles.find(v=>v.id===q.vehicle&&!v.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(v.phase));
      checkCommand(v,"Zastęp nie jest aktualnie zadysponowany.");
      recallVehicle(ev,v);return;
    }
    case "communicator":return communicatorCommand(q);
    case "speed":
      checkCommand([1, 2, 5, 10].includes(q.speed));
      return setSimulationSpeed(q.speed);
    case "season":
      return setSimulationSeason(q.season);
    case 'crew91':{
      checkCommand(ev?.status==='ACTIVE'&&!ev.plannedOuting&&!ev.regionalTrip&&ev.type!=='PZR','Wybierz aktywną kartę.');
      const v=ev.vehicles.find(v=>v.id===q.vehicle&&eligible91(v));
      checkCommand(v,'Zastęp nie jest w przygotowaniu.');
      if(q.action==='cancel'){delete v.mission91;return}
      if(q.action==='load')checkCommand(loads91(ev).includes(q.load)&&carrier91(v),'Nieprawidłowy transport.');
      checkCommand(['allow','wait','full','load'].includes(q.action));
      const decision=['allow','wait'].includes(q.action);
      if(decision)checkCommand(v.mission91?.ask||v.mission91?.wait,'Brak pytania o obsadę.');
      const reply=decision?decision91(ev,v,q.action==='allow'):assign91(ev,v,q.action==='full',q.action==='load'?q.load:null,ev);
      if(!v.awaitAlarm)dispatchLine(ev,radioVehicleLabel(v.id),currentCountyCallsign,reply,false);
      return;
    }
    case 'order900':return order900(ev,q.action,q.operator);
    case "generate":
      if (!cprBusy && !currentCPRData)
        simulateIncomingCPR().catch(console.warn);
      return;
    case "discard112": {
      if(acceptedLocations.get(q.id)?.openLine&&!events.some(e=>e.cprRef===q.id)){
        cancel112(q.id);
        acceptedLocations.delete(q.id);
      }
      return;
    }
    case "accept":
    case "reject": {
      checkCommand(
        currentCPRData && q.id === currentCPRData.id,
        "Formatka już obsłużona.",
      );
      const data = currentCPRData;
      if (q.op === "accept") {
        cprServices83(data);
        if(q.attach6!=null){
          const site=events.find(e=>e.id===q.attach6&&e.status==='ACTIVE'&&e.type!=='PZR'&&!e.plannedOuting&&!e.regionalTrip);
          checkCommand(site,'Karta już nie jest aktywna.');
          data.relatedId=site.id;
        }
        shiftStats.cprAccepted++;
        if(data.relatedId!=null&&attachRelated(data))data.attached=true;
        else {
        if(acceptedLocations.size>=128)acceptedLocations.delete(acceptedLocations.keys().next().value);
        acceptedLocations.set(data.id,{...data});
        }
      }
      else {
        const reason = clean(q.reason, 200);
        cancel112(data.id);
        shiftStats.cprRefused++;
        shiftStats.refusalReasons[reason] =
          (Number(shiftStats.refusalReasons[reason]) || 0) + 1;
      }
      currentCPRData = null;
      el("cpr-modal").style.display = "none";
      return data;
    }
    case "main": case "radio": {
      if(q.op==="radio")checkCommand(ev);
      const raw88=q.text==='__SWD_ACK__'?'Zgłaszam się.':clean(q.text),channel88=q.op==='radio'?ev:null;
 const key89=channel88?'event:'+ev.id:'main',prio=priority89.get(key89);
 if(!prio&&q.text!=='__SWD_ACK__'){
  const response92=radio92(q,raw88,channel88);if(response92!==undefined)return response92;
  const response91=radio91(q,raw88,channel88);
  if(response91!==undefined)return response91;
  const parsed=await radio847(q,raw88,channel88);
  if(parsed!==undefined)return parsed;
 }
 if(!prio&&channel88&&reply90(ev,raw88))return;
      if(prio&&pauseRadio89(key89)&&(q.text==='__SWD_ACK__'||radioAck(raw88)||/^zglaszam sie$/.test(normalizeRadioText(raw88)))){
        dispatchLine(channel88,currentCountyCallsign,radioVehicleLabel(prio.id),q.text==='__SWD_ACK__'?'Przyjąłem.':raw88,true);
        for(const [key,hold] of priority89)if(hold.event===prio.event)hold.until=simClockSeconds;
        resume89();return {last:prio.id,event:prio.event,until:Date.now()+120000};
      }
      if(channel88&&ev.power89&&/slup|transformator|numer stacj|oznaczenie stacj/.test(normalizeRadioText(raw88))){
        const lead=incidentLead(ev);
        if(lead&&ev.status==='ACTIVE'){
          dispatchLine(ev,currentCountyCallsign,radioVehicleLabel(lead.id),raw88,true);
          actionReport(ev,'Numer '+ev.power89.object+' to '+ev.power89.code+'.',lead);
          return {last:lead.id,event:ev.id,until:Date.now()+120000};
        }
      }
      const brief88=q.text==='__SWD_ACK__'&&pendingRadioCalls?.get(q.op==='main'?'main':'event:'+ev.id)?.items?.length?null:briefReply88(raw88,channel88,q.pa);
      if(brief88)return brief88;
      if(q.text!=='__SWD_ACK__'){
        const watch=await watchOrder88(q,raw88,channel88);
        if(watch)return watch;
      }
      if(q.text==='__SWD_ACK__'&&q.op==='radio'&&ev.enRouteQuestion&&Date.now()-ev.enRouteQuestion.askedAt<180000){
        throw Error('Zastęp zadał pytanie. Wpisz odpowiedź radiową lub wybierz ją w oknie radia.');
      }
      // Samo wywołanie wymaga nawiązania łączności. Potwierdzenia losujemy dopiero po meldunku.
      if(q.text==='__SWD_ACK__'){
        const main=q.op==='main',key=main?'main':'event:'+ev.id;
        const id=radioLastSender.get(key)?.id;
        if(main&&regional.inspections?.rows.some(r=>r.state==='check'&&r.dialog==='call'&&r.car===id)){
          if(inspectionExchange('Zgłaszam się.'))return null;
        }
        if(id&&pendingRadioCalls?.get(key)?.items[0]?.id===id&&acceptPendingRadio(key,'Zgłaszam się.')){
          return {last:id,until:Date.now()+120000};
        }
        if(main&&id){
          const prep=[...ospDispatchQuestions.values()].find(x=>x.stage==='call'&&x.v.id===id&&x.v.phase==='PREP'&&x.ev.status==='ACTIVE'&&x.ev.vehicles.includes(x.v));
          const moving=events.some(e=>e.status==='ACTIVE'&&e.vehicles.some(v=>v.id===id&&v.phase==='TRAVEL'&&v.address6?.stage===1&&v.address6.until>Date.now()));
          if(prep||moving){
            const reply=ospLocation81(q,'Zgłaszam się.',ev);
            if(reply!==undefined)return reply;
          }
        }
      }
      const text=q.text==='__SWD_ACK__'?quickRadioAck():clean(q.text),call=paMatch(text,q.pa);
      if(/^(?:(?:lublin )?(?:998|98) dla )?(?:pa |punkt alarmowy )?(?:30)?1 10(?: |$)/.test(normalizeRadioText(text)))return null;
      swdPhoneTick();
      if(!call&&q.text!=='__SWD_ACK__'){
        const leadAnswer=leadTraffic861(q,text,ev);
        if(leadAnswer)return leadAnswer;
      }
      const location81=ospLocation81(q,text,ev);
      if(location81)return location81;
      const order6=radioOrders6(q,text,ev);
      if(order6!==undefined)return order6;
      if(call&&paMatch(text))return await paExchange(q,text,call);
      if(q.op==='main'&&(inspectionExchange(text)||await offerExchange(text)))return null;
      if(q.op==='main'&&/gdzie|dokad|jedzie|jedziesz|cel wyjazdu|co robicie|w jakim celu|status|ile jeszcze/.test(normalizeRadioText(text))){
        const target=resolveRadioTarget(text,null,'main');
        const id=target?.vehicle.id,reply=id&&outingAnswer(id,normalizeRadioText(text));
        if(reply){
          const label=radioVehicleLabel(id);
          dispatchLine(null,currentCountyCallsign,label,text,true);dispatchLine(null,label,currentCountyCallsign,reply,false);
          rememberRadioSender('main',id);return {last:id,until:Date.now()+120000};
        }
      }
      const linked=q.op==='radio'?ev:events.find(x=>x.status==='ACTIVE'&&x.kdrVehicleId===radioLastSender.get('main')?.id);
      const decision=q.op==='radio'&&choice813(ev,normalizeRadioText(text));
      if(decision){
        const label=radioVehicleLabel(decision.lead.id);
        dispatchLine(ev,currentCountyCallsign,label,text,true);dispatchLine(ev,label,currentCountyCallsign,decision.reply,false);
        return {last:decision.lead.id,event:ev.id,until:Date.now()+120000};
      }
      if(linked?.waterSupply&&linked.status==='ACTIVE'){
        const lead=linked.vehicles.find(x=>x.id===linked.kdrVehicleId&&x.phase==='ONSITE');
        const reply=lead&&waterReply(linked,normalizeRadioText(text));
        if(reply){
          lead.dialogue=[...(lead.dialogue||[]),{question:text.slice(0,250),reply}].slice(-12);
          const channel=q.op==='radio'?linked:null,label=radioVehicleLabel(lead.id);
          dispatchLine(channel,currentCountyCallsign,label,text,true);dispatchLine(channel,label,currentCountyCallsign,reply,false);
          rememberRadioSender(channel?'event:'+linked.id:'main',lead.id);
          return {last:lead.id,event:linked.id,until:Date.now()+120000};
        }
      }
      const answerEvent=q.op==='radio'?ev:events.find(x=>x.status==='ACTIVE'&&x.kdrQuestion?.vehicle&&x.kdrQuestion.vehicle===radioLastSender.get('main')?.id);
      const ackKdr=!call&&answerKdr(answerEvent,text);
      if(ackKdr){
        const channel=q.op==='radio'?answerEvent:null,label=radioVehicleLabel(ackKdr.lead.id);
        dispatchLine(channel,currentCountyCallsign,label,text,true);dispatchLine(channel,label,currentCountyCallsign,ackKdr.reply,false);
        rememberRadioSender(channel?'event:'+answerEvent.id:'main',ackKdr.lead.id);
        return {last:ackKdr.lead.id,event:answerEvent.id,until:Date.now()+120000};
      }
      const contact=await handleStationContact(q,text,ev);
      if(contact!==undefined)return contact;
      const report=reportRadioReply(q,text,ev);
      if(report!==undefined)return report;
      if(swdPhoneRequest(text,q.id,q.op,q.pa))return null;
      if(q.op==='main'){
        const stop=handleRoadStop(q,text);
        if(stop)return stop;
      }
      const recalled=radioRecallOrder(q,text,ev);
      if(recalled!==undefined)return recalled;
      if(call)return await paExchange(q,text,call);
      const contextual=contextRadioAnswer(q,text,ev);
      if(contextual!==undefined)return contextual;
      const personal=await staffRadioConversation(q,text,ev);
      if(personal!==undefined)return personal;
      const response=await dispatchConversation(q,text,ev);
      if(response!==undefined)return response;
      if(q.op==="radio")sendRadioReplyDynamic(ev.id,text).catch(console.warn);
      else sendMainRadioDispatchMsg(text).catch(console.warn);
      const addressed=explicitGroupTargets(text);
      if(addressed.length===1)return {last:addressed[0].vehicle.id,until:Date.now()+120000};
      return radioAck(text)?q.pa||null:null;
    }
    case "regional":return await handleRegional(q);
    case "finish":
      checkCommand(ev?.status === "ACTIVE");
      checkCommand(!ev.hold900||simClockSeconds>=ev.hold900.until,'Miejsce oczekuje na przekazanie.');
      checkCommand(ev.case900?.k!=='flight'||ev.case900.stage,'Oczekiwanie na wynik lądowania.');
      checkCommand(!reportDue(ev),'Przekaż meldunek telefoniczny do SKKW.');
      checkCommand(!ev.story||ev.story.result,'Poczekaj na weryfikację relacji świadków.');
      checkCommand(!ev.inquiry?.support||ev.inquiry.done,'Policja potrzebuje wsparcia przy oględzinach.');
      triggerEventFinishAndReturn(ev);
      return;
    case "status":
      checkCommand(["red", "yellow", "green"].includes(q.status));
      return setVehicleStatusManual(q.id, q.status);
    case "unit":
    case "vehicle": {
      const args = q.fields.map((x) => clean(x, 100));
      checkCommand(
        ["PSP", "OSP"].includes(q.type) &&
          args.length === 3 &&
          args.every((x) => x.trim() && !/['"\\]/.test(x)),
      );
      if (q.op === "vehicle")
        checkCommand(
          ![...unitsPSP, ...unitsOSP].some((u) =>
            u.vehicles.some((v) => v.id === args[1].trim()),
          ),
          "Numer jest już zajęty.",
        );
      else checkCommand(!Object.hasOwn(unitExactLocations, args[0].trim()));
      window.prompt = () => args.shift();
      return q.op === "unit" ? addCustomUnit(q.type) : addCustomVehicle(q.type);
    }
    case "group":
      checkCommand(ev?.status==="ACTIVE"&&!ev.plannedOuting&&!ev.regionalTrip&&ev.type!=="PZR"&&
          !q.external&&typeof q.kind==="string"&&Object.hasOwn(localGroups,q.kind),"Dostępne są tylko grupy z Lublina.");
      await mobilizeGroup(ev,q.kind,q.codes);
      return;




    case "history": {
      const row=q.key && eremizaRecords.find(x=>x.key===q.key);
      const event=q.key?events.find(x=>x.id===row?.event):ev;
      checkCommand(q.key?row:event);
      const form={};
      editAlarm(form,q.form);
      const id=row?.event??event.id;
      if(event)event.eremizaForm=form;
      for(const r of eremizaRecords)if(r.event===id)Object.assign(r,form);
      return;
    }
    case "alarm": {
      checkCommand(
        ev?.status === "ACTIVE" &&
          ["digitex", "eremiza"].includes(q.mode) &&
          q.ids.length,
      );
      selectedEvIdForRadio = ev.id;
      openOspAlarm();
      switchOspAlarm(q.mode);
      const boxes = [...document.querySelectorAll("#osp-alarm-list input")];
      for (const c of boxes) c.checked = !c.disabled && q.ids.includes(c.value);
      checkCommand(
        boxes.filter((c) => c.checked).length === q.ids.length,
        "Zastęp już zajęty lub zaalarmowany.",
      );
      if (q.mode === "eremiza") {
        const form = {};
        editAlarm(form, q.form);
        for (const x of el("osp-alarm-details").querySelectorAll(
          "[data-field]",
        ))
          if (Object.hasOwn(form, x.dataset.field)) {
            x.value = form[x.dataset.field];
            if (x.onchange) x.onchange();
          }
      }
      await sendOspAlarm();
      if(q.mode==="eremiza"){
        const record=eremizaRecords.find(r=>r.event===ev.id&&q.ids.includes(r.vehicle));
        if(record){
          ev.eremizaForm={};
          editAlarm(ev.eremizaForm,record);
          for(const r of eremizaRecords)if(r.event===ev.id)Object.assign(r,ev.eremizaForm);
        }
      }
      return;
    }
    case "save": {
      // Gdy dyspozytor nie ruszał SiS, zachowujemy bieżące przydziały silnika.
      const keepUnits=!!ev&&!!q.original&&JSON.stringify(q.vehicles)===JSON.stringify(q.original.vehicles);
      const unchanged=keepUnits&&q.original.fields===cardBaseline(ev).fields;
      if (q.id !== null) {
        checkCommand(
          ev?.status === "ACTIVE" && ((ev.revision || 0) === q.rev || unchanged),
          "Karta zmieniona. Otwórz ją ponownie.",
        );
        openEditEventModal(ev.id);
      } else {
        openNewEventModal();
        const point=acceptedLocations.get(q.cprId);
        if(point&&(point.openLine||point.city===q.city&&point.street===q.street))pendingCprPoint=point;
      }
      for (const k of ["city", "street", "time", "desc", "jrg"])
        el("inp-ev-" + k).value = clean(q[k]);
      for (const k of locationFields) {
        if (typeof q[k] === "string") el("inp-ev-" + k).value = clean(q[k], 120);
      }
      const radio = [...document.getElementsByName("ev-type")].find(
        (x) => x.value === q.type,
      );
      checkCommand(
        radio && resolveTownKey(q.city),
        "Sprawdź miejscowość i rodzaj zdarzenia.",
      );
      radio.checked = true;
      updateSubtypes(q.type);
      el("inp-ev-subtype").value = clean(q.subtype);
      eventJrgManualOverride = !!q.manual||!!ev;
      for(const key of ["lead","area"]){
        const field=el("inp-ev-"+key);
        if(q[key]&&[...field.options].some(o=>o.value===q[key])){field.value=q[key];field.dataset.pinned="1"}
      }
      if (q.road) {
        const { lat, lng, road, area, direction } = q.road;
        checkCommand(
          Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat > 49 &&
            lat < 55 &&
            lng > 14 &&
            lng < 25,
        );
        pendingExpresswayEventLocation = {
          lat,
          lng,
          road: clean(road),
          area: clean(area || ""),
          direction: clean(direction || ""),
        };
      }
      if(q.notes!==undefined)el('event-notes').value=clean(q.notes,2000);
      if(q.flags!==undefined){checkCommand(Array.isArray(q.flags)&&q.flags.every(f=>EVENT_FLAGS.includes(f)),"Nieprawidłowe flagi.");setEventFlags(q.flags);}
      for (const k of Object.keys(servicesState))
        servicesState[k] = !!q.services[k];
      if(!keepUnits){
      const choices = q.vehicles.map(([value, unit]) => ({
        value,
        dataset: { unit },
      }));
      await confirmDispatch(choices);
      checkCommand(
        selectedVehicles.length === choices.filter(c=>!gearKind(gearProfile(c.value,c.dataset.unit))).length,
        "Zastęp już zajęty. Sprawdź dysponowanie.",
      );
      }
      await saveEvent();
      if(q.id===null&&events.some(e=>e.cprRef===q.cprId))acceptedLocations.delete(q.cprId);
      inspectionTick();
      return;
    }
    default:
      throw Error("Nieznane polecenie");
  }
}
// Obsługa PA w kolejce poleceń zmiany.
function paUnit(no){
  return unitsPSP.find(u=>u.vehicles.some(v=>v.id.startsWith('30'+no+'[L]')));
}
function paAvailable(v){
  if(!v||gearKind(v)||withdrawn(v))return false;
  return !isVehicleInCombatAction(v.id)&&(v.status==='green'&&!getActivePzrForVehicle(v.id)||!!getReturningVehicleState(v.id));
}
function paMatch(text,context){
  const n=normalizeRadioText(text).replace(/^(?:dla |wywoluje )/,'').replace(/^(?:pa )?((?:30)?[2-6]) l 10\b/,'$1 10');
  const m=n.match(/^(?:(?:lublin )?(?:998|98) dla )?(?:pa |punkt alarmowy )?(?:30)?([2-6]) ?10(?: dla (?:lublin )?(?:998|98))?(?: |$)/);
  if(m)return {number:+m[1],rest:n.slice(m[0].length)};
  if(context&&context.until>=Date.now()&&context.until<=Date.now()+125000&&/^[2-6]$/.test(String(context.number))&&(radioLinkTest(n)||/^(ile |kto |jaka |jaki |czy |macie |kiedy |co macie|dacie |kogo )/.test(n)))return {number:Number(context.number),rest:n};
  if(context && /^[2-6]$/.test(String(context.number)) && Number.isFinite(context.until)&&context.until>=Date.now()&&context.until<=Date.now()+125000 && /^(?:prosze |to |no )?(?:(?:30)?[1-6] (?:l )?\d{2}\b|wyje|wyjazd|jedz|wyslij|dysponuj|zadyspon|alarmuj|pierwsz|drugim|drabin|podnosnik|karta|zdarzenie|id |srednim|ciezkim)/.test(n))
    return {number:Number(context.number),rest:n};
}
function paEvent(n,q){
  n=n.replace(/\b(?:30)?[1-6] (?:l )?\d{2}\b/g,' ').replace(/\s+/g,' ').trim();
  const eligible=events.filter(e=>e.status==='ACTIVE'&&!e.regionalTrip&&!e.plannedOuting&&e.type!=='PZR');
  const id=n.match(/\b(?:karta|karty|karcie|zdarzenie|zdarzenia|id)(?: nr| numer)? (\d+)\b/);
  const norm=s=>normalizeRadioText(s).replace(/^(?:ul|ulica|al|aleja) /,'');
  const words=' '+n+' ';
  let candidates=eligible;
  if(id)candidates=candidates.filter(e=>e.id===Number(id[1]));
  else{
    const street=candidates.filter(e=>norm(e.street)&&(words.includes(' '+norm(e.street)+' ')||
      (/^[a-z].+ [0-9]+[a-z]?$/.test(norm(e.street))&&words.includes(' '+norm(e.street).split(' ').slice(-2).join(' ')+' ')))&&
      (!/^\d+[a-z]?$/.test(norm(e.street))||words.includes(' '+norm(getTownBaseName(e.city))+' ')));
    const city=candidates.filter(e=>words.includes(' '+norm(getTownBaseName(e.city))+' '));
    if(street.length)candidates=street;
    if(city.length)candidates=candidates.filter(x=>city.includes(x));
    if(!street.length&&(/\b(ul|ulica|aleja|al)\b/.test(n)||/\b\d+[a-z]?\b/.test(n)))return null;
    if(!street.length&&!city.length){
      if(/\b(?:na|do|adres) [a-z]/.test(n)&&!/(?:do zdarzenia|do karty|na karte|na zdarzenie|na miejsce)/.test(n))return null;
      if(q.id!=null)candidates=candidates.filter(x=>x.id===q.id);
    }
  }
  if(q.op==='radio')candidates=candidates.filter(x=>x.id===q.id);
  return candidates.length===1?candidates[0]:null;
}
const paOrdinalTowns=[...new Set(RAW_PROFILES.flatMap(p=>p.towns.map(t=>normalizeRadioText(t[0]))))]
  .filter(t=>/\b(?:pierwsz|drug)/.test(t)&&t.includes(' ')).sort((a,b)=>b.length-a.length);
function paVehicles(unit,n){
  // Usuń nazwy miejscowości z części interpretowanej jako skład.
  for(const town of paOrdinalTowns){
    if((' '+n+' ').includes(' '+town+' '))n=(' '+n+' ').replaceAll(' '+town+' ',' ').trim();
  }
  const list=unit.vehicles.filter(v=>!withdrawn(v)),fire=list.filter(v=>/^G(?:C|L)?BA/i.test(v.name));
  const result=[];
  const add=(re,pick)=>{if(re.test(n))result.push(pick)};
  const first=firstEngine847(unit);
  if(first&&fire.includes(first))fire.unshift(...fire.splice(fire.indexOf(first),1));
  add(/\bpierwsz|(?:^| )1 (?:wyjazd|rzut)/,fire[0]);
  add(/\bdrug(?:i|a)/,fire[1]);
  add(/\bsredni/,list.find(v=>/^GBA/i.test(v.name)));
  add(/\bciezk/,list.find(v=>/^GCBA/i.test(v.name)));
  add(/\b(?:drabin|podnosnik|sd\b|sh\b)/,list.find(v=>/^S(?:D|H)/i.test(v.name)));
  add(/\b(?:technik|techniczn|scrt\b)/,list.find(v=>/^SCRt/i.test(v.name)));
  for(const match of n.matchAll(/\b(?:30)?([1-6]) (?:l )?(\d\d)\b/g))result.push(list.find(v=>v.id==='30'+match[1]+'[L]'+match[2]));
  return [...new Set(result)];
}
async function attachPSP(ev,unit,vehicles,groupKind){
  checkCommand(ev?.status==='ACTIVE'&&vehicles.length>0&&vehicles.every(paAvailable),'Brak dostępnego składu.');
  const returning=new Map(vehicles.map(v=>[v.id,getReturningVehicleState(v.id)]));
  const routes=new Map();
  for(const v of vehicles){
    const r=returning.get(v.id);if(!r)continue;
    const pos=getVehicleCurrentCoords(v.id,unit.name),target=r.vehicleEntry.recalledReturnTarget||unitExactLocations[unit.name];
    const outbound=recalledRoute(r,pos,ev.lat,ev.lng)||await getRoadRouting(...pos,ev.lat,ev.lng,true);
    const back=outbound.homeGeometry?.length>1?{coordinates:outbound.homeGeometry,durationSec:r.vehicleEntry.recallOriginalSeconds||outbound.durationSec}:target?await getRoadRouting(ev.lat,ev.lng,target.lat,target.lng,true):null;
    routes.set(v.id,{r,pos,target,outbound,back});
  }
  const route=vehicles.some(v=>!returning.get(v.id))?await getUnitProximityAsync(unit.name,ev.city,ev.lat,ev.lng):{sec:5,coordinates:[]};
  checkCommand(ev.status==='ACTIVE'&&vehicles.every(v=>paAvailable(v)&&getReturningVehicleState(v.id)?.vehicleEntry===returning.get(v.id)?.vehicleEntry),'Zmieniła się dostępność zastępów lub stan karty.');
  const crews=vehicles.map(v=>({...v,unitName:unit.name}));
  staffValidate(crews);
  const sec=Math.max(5,Math.round(route.sec)),coords=route.coordinates||[];
  for(const v of vehicles){
    const redirect=routes.get(v.id);
    if(redirect){
      const {r,pos,target,outbound,back}=redirect;
      const duration=Math.max(5,Math.round(outbound.durationSec||5)),ret=Math.max(5,Math.round(back?.durationSec||duration));
      Object.assign(r.vehicleEntry,{phase:'DONE',returnTime:0,nextCard88:ev.id});r.event.revision=(r.event.revision||0)+1;
      ev.vehicles=ev.vehicles.filter(old=>old.id!==v.id||old.phase!=='DONE');
      ev.vehicles.push({...v,obsada:r.vehicleEntry.obsada??v.obsada,unitName:unit.name,phase:'TRAVEL',prepTime:0,travelOrigin:pos,travelTime:duration,baseRouteSeconds:duration,returnTime:ret,returnRouteSeconds:ret,travelGeometry:outbound.coordinates||[],returnGeometry:back?.coordinates?.length>1?back.coordinates:outbound.homeGeometry||[],recalledReturnTarget:target,gear:r.vehicleEntry.gear,specialistKind:groupKind||r.vehicleEntry.specialistKind||null,confirmedOspCrew:true,reassignedFromRoute:true,depart6:Date.now(),brief88:true,addressChecked:true});
      v.status='orange';continue;
    }
    ev.vehicles=ev.vehicles.filter(old=>old.id!==v.id||old.phase!=='DONE');
    ev.vehicles.push({...crews.find(c=>c.id===v.id),unitName:unit.name,phase:'PREP',prepTime:generateDeparturePrepSeconds(unit.name),
      baseRouteSeconds:sec,travelTime:sec,returnTime:sec,returnRouteSeconds:sec,travelGeometry:coords,
      returnGeometry:[...coords].reverse(),specialistKind:groupKind||null});
    v.status='orange';
  }
  ev.revision=(ev.revision||0)+1;
  ev.needsReplacement=false;
}
async function paExchange(q,text,call){
  const {number,rest}=call,unit=paUnit(number),pa='30'+number+'-10';
  const channel=q.op==='radio'?events.find(e=>e.id===q.id):null;
  const say=(body,fromSK=false)=>{
    const header=fromSK?currentCountyCallsign+' ➔ '+pa:pa+' ➔ '+currentCountyCallsign;
    const safe=body.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    if(!channel)logToMainRadio(header,safe,fromSK?'#00ffff':'#ffcc00',true,true);
    else{
      channel.radioLogs ||= [];
      channel.radioLogs.push('<div style="color:'+(fromSK?'#00ffff':'#ffcc00')+'">['+getSimulationTimeOnly()+'] '+header+'<br>'+safe+'</div>');
      audioMotorola.play().catch(()=>{});
    }
  };
  say(text,true);
  const pending=(msg)=>{say(msg);return {number,until:Date.now()+120000}};
  if(!unit)return pending('Nie odnaleziono jednostki.');
  if(radioLinkTest(rest))return pending(linkTestReply());
  if(!rest||/^(?:zglos sie|zglaszaj sie|odbior|tu (?:998|98))$/.test(rest))return pending(pa+', zgłaszam się.');
  const short=number+'-10';
  if(/\b(?:doszlo|doszla|doszly|doszllo|doszlo wam|wplynelo|macie (?:karte|formatke|zgloszenie|zdarzenie)|dostaliscie|otrzymaliscie|przyjeliscie)\b/.test(rest)&&!/dysponuj|wyslij|wyjedz|alarmuj/.test(rest)){
   const cards=events.filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&e.vehicles.some(v=>v.unitName===unit.name&&!v.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(v.phase)));
   const ref=rest.match(/(?:id|kart\w*|zdarzeni\w*) (?:nr )?(\d+)\b/)?.[1];
   const event=ref?cards.find(e=>e.id===+ref):cards.find(e=>e.id===q.id)||cards.at(-1);
   if(!event)return pending(short+', nie mamy jeszcze dyspozycji. Podaj skład i numer karty.');
   const fleet=event.vehicles.filter(v=>v.unitName===unit.name&&!v.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(v.phase));
   const stage=fleet.some(x=>x.phase==='PREP')?outingPick(['doszło, alarmujemy.','mamy kartę, ogłaszam alarm.']):fleet.some(x=>x.phase==='TRAVEL')?'doszło, zastęp już w drodze.':'zastęp jest już na miejscu.';
   return pending(short+', '+stage);
  }
  if(/pierwsz/.test(rest)&&/kto|ktory|jaki|czym|co macie|co jest/.test(rest)&&!/dysponuj|wyslij|wyjedz/.test(rest)){
   const first=paVehicles(unit,'pierwszy')[0];
   return pending(first?'Pierwszy wyjazd '+first.id+(paAvailable(first)?', dostępny.':', obecnie zajęty lub niedostępny.'):'Brak pojazdu pierwszowyjazdowego.');
  }
  const info=paInfo(unit,number,rest);if(info)return pending(info);
  const vehicles=paVehicles(unit,rest);
  if(!vehicles.length||vehicles.includes(undefined))return pending('Powtórz skład wyjazdu. Podaj pojazdy z naszej JRG.');
  const ev=paEvent(rest.replace(/\b1 (wyjazd|rzut)/,'pierwszy $1'),q);
  if(!ev)return pending('Nie mam jednoznacznego adresu. Powtórz skład i numer zapisanej karty.');
  const busy=vehicles.filter(v=>!paAvailable(v));
  if(busy.length)return pending(busy.map(v=>v.id).join(', ')+' niedostępny. Powtórz skład wyjazdu.');
  await attachPSP(ev,unit,vehicles);
  say('Przyjąłem. '+vehicles.map(v=>v.id+(/^(SD|SH)/.test(v.name)?(/^SD/.test(v.name)?' (drabina)':' (podnośnik)'):'')).join(' i ')+', karta nr '+ev.id+', '+getSafePlace(ev)+'. Alarmuję.');
  return null;
}
async function mobilizeGroup(ev,k,codes){
  const spec=localGroups[k];
  checkCommand(spec&&!localGroupActive(ev,k),'Grupa została już zadysponowana.');
  const unit=paUnit(spec.jrg);
  const chosen=codes??spec.codes;
  checkCommand(Array.isArray(chosen)&&chosen.length&&chosen.every(c=>spec.codes.includes(c)),"Sprawdź skład grupy.");
  const vehicles=[...new Set(chosen)].map(code=>unit?.vehicles.find(v=>v.id==='30'+spec.jrg+'[L]'+code));
  checkCommand(vehicles.every(paAvailable),'Dowódca JRG zgłasza brak pełnego składu. Wybierz dostępne pojazdy.');
  await attachPSP(ev,unit,vehicles,k);
  ev.radioLogs ||= [];
  ev.radioLogs.push('<div style="color:#ffcc00">['+getSimulationTimeOnly()+'] '+'Dowódca JRG '+spec.jrg+' ➔ '+currentCountyCallsign+': Zarządzam wyjazd '+spec.name+'. Skład '+vehicles.map(v=>v.id).join(', ')+'.</div>');
}
async function handleRegional(q){
  const notice=regional.notice;
  checkCommand(notice&&notice.key===q.key&&!notice.busy,'Dyspozycja została już obsłużona.');
  if(!q.accept){regional.notice=null;logToMainRadio('SKKM ➔ SKKW','Odmowa wyjazdu do '+notice.city+'.');return;}
  const spec=localGroups[notice.kind];
  const ev={id:Math.max(0,...events.map(x=>x.id))+1,time:getSimulationTimeOnly(),city:notice.city,region:notice.county,
    lat:notice.lat,lng:notice.lng,street:'',type:'MZ',subtype:'MZ - Pomoc innym służbom',desc:notice.desc,regionalTrip:true,
    jrg:paUnit(spec.jrg).name,remainingSeconds:180,firstArrived:false,radioLogs:[],services:{},vehicles:[],status:'ACTIVE'};
  notice.busy=true;
  try{
    await mobilizeGroup(ev,notice.kind,q.codes);
    events.push(ev);regional.notice=null;
    logToMainRadio('SKKW ➔ SKKM',spec.name+', przyjęto wyjazd do '+ev.city+'.');
  }finally{delete notice.busy}
}

// Kontekst jest zwracany wyłącznie do sesji nadającej, osobno dla każdego kanału.
function dispatchWords(text){
 return normalizeRadioText(text).replace(/\b(doszlo|doszla|doszly|doslzo|doszllo|doszlo wam|dotarl[oa]|dostalisci[e]?)\b/g,'doszlo')
   .replace(/\b(zderzeniee|zdarzneie|zdarzeniee|zdarzeni|zdazenie|zdarznie)\b/g,'zdarzenie')
   .replace(/\b(zawrocic|zawroc|zawrcic|odeslac|odwolac|cofnac|zwolnic|zawracac)\b/g,'zawrocic')
   .replace(/\b(trojeczki|trojka|trojecki)\b/g,'trojki');
}
function radioCandidates(list,n){
 if(isDistrictDesk&&/\b(?:(?:48|50)[01789]|[789]) (?:l )?\d{2}\b/.test(n))
   return list.filter(v=>radioHasId(n,v.id));
 const has=word=>word&&(' '+n+' ').includes(' '+word+' ');
 const code=n.match(/\b(?:30)?([1-6]) (?:l )?(\d\d)\b/);
 if(code)return list.filter(v=>v.id==='30'+code[1]+'[L]'+code[2]||commanderForVehicle(v.id)===code[1]+'-'+code[2]);
 const groups=['','jedynki','dwojki','trojki','czworki','piatki','szostki'];
 const no=groups.findIndex((x,i)=>i&&(has(x)||has('jrg '+i)||has('z '+i)));
 const kind=[['sredni','GBA'],['sredn','GBA'],['ciezk','GCBA'],['drabin','SD'],['podnosnik','SH'],['lekki','GLBA']].find(([word])=>n.split(' ').some(x=>x.startsWith(word)));
 const osp=unitsOSP.filter(u=>{
   const name=ospRadioName(u).slice(4);
   return [name,ospGenitive(u),name.replace(/a$/,'y'),name.replace(/a$/,'ę'),name.replace(/a$/,'ą'),name.replace(/ki$/,'ek')].some(x=>has(normalizeRadioText(x)));
 });
 if(no<1&&!kind&&!osp.length&&!has('osp'))return null;
 return list.filter(v=>(no<1||pspParts(v.id)?.[1]===String(no))&&(!kind||v.name.toUpperCase().startsWith(kind[1]))&&
    (osp.length?osp.some(u=>u.name===v.unitName):!has('osp')||/OSP/.test(v.unitName)));
}
function dispatchLine(channel,from,to,body,sk){
 if(channel&&sk&&from===currentCountyCallsign)body=deskLine843(body);
 const safe=body.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const color=sk?'#00ffff':'#ffcc00',label=from+' ➔ '+to;
 if(!channel)return logToMainRadio(label,safe,color,true,true);
 const post=()=>{
 (channel.radioLogs ||= []).push('<div style="color:'+color+'">['+getSimulationTimeOnly()+'] '+label+'<br>'+safe+'</div>');
 audioMotorola.play().catch(()=>{});
 };
 if(sk)post();else airQueue846('event:'+channel.id,body,post);
}
// Rozkaz dyspozytora nie jest pytaniem o zgodę KDR.
function radioRecallOrder(q,text,selected){
 const n=normalizeRadioText(text), channel=q.op==='radio'?selected:null;
 if(text.includes('?')||/\b(?:czy|moge|mozna|mozemy|powinnismy|nie|zawrocic|wrocic)\b/.test(n))return;
 if(!/\b(?:zawroc|zawroccie|zawracaj|zawracajcie|zwrot do koszar|wracaj|wracajcie|wroc|wroccie|odwoluje dyspozycje|(?:odwoluje|odwolac|anuluje|przerwac|przerwij|odwolaj) (?:alarmowanie|alarm|wyjazd|selekty?)|pozostancie w remizie|powrot do (?:koszar|bazy|remizy|jednostki))\b/.test(n))return;
 const pool=events.filter(e=>e.status==='ACTIVE'&&(!channel||channel===e))
   .flatMap(e=>e.vehicles.filter(v=>!v.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(v.phase)).map(v=>({e,v})));
 const candidates=pool.filter(({v})=>{
   const parts=pspParts(v.id), alias=commanderForVehicle(v.id);
   return [v.id,v.id.replace('[L]','-'),parts?parts[1]+'-'+parts[2]:null,alias,alias?'30'+alias:null].filter(Boolean).some(id=>radioHasId(text,id));
 });
 const explicitCode=(isDistrictDesk&&/\b(?:(?:48|50)[01789]|[789]) (?:l )?\d{2}\b/.test(n))||/\b(?:30[1-6]|[1-6]) (?:l )?\d{2}\b|\b3[0-9]{2} (?:l )?[a-z]?\d{2}\b/.test(n);
 const group=explicitGroupTargets(text);
 const named=group.length===1&&unitsOSP.includes(group[0].unit)?group[0].unit:null;
 const byName=named&&!explicitCode?pool.filter(({v})=>v.unitName===named.name):[];
 let picks=byName.length?byName:candidates;
 if(!picks.length&&!explicitCode&&group.length)picks=pool.filter(({v})=>group.some(t=>t.vehicle.id===v.id));
 if(!picks.length&&!explicitCode&&!group.length){
   // Kontekst ostatniego wywołania, oddzielnie dla każdego dyspozytora.
   const ctx=q.pa?.until>Date.now()&&q.pa.until<=Date.now()+121000?q.pa:null;
   const last=radioLastSender.get(channel?'event:'+channel.id:'main');
   const id=last&&Date.now()-last.at<120000?last.id:ctx?.last;
   if(id)picks=pool.filter(({v})=>v.id===id);
 }
 if(/po (?:zakonczeniu|zakonczeniu sie|skonczeniu|zrealizowaniu|wykonaniu|dzialaniach|akcji)|jak (?:skonczycie|zakonczycie)/.test(n)){
   if(picks.length&&new Set(picks.map(x=>x.e.id)).size===1&&(picks.length===1||byName.length)){
     const {e,v}=picks[0],label=byName.length?ospRadioName(named):radioVehicleLabel(v.id);
     for(const x of picks)x.v.returnAfterWork=true;
     dispatchLine(channel,currentCountyCallsign,label,text,true);
     dispatchLine(channel,label,currentCountyCallsign,'Przyjąłem, po zakończeniu działań wracamy do koszar.',false);
     rememberRadioSender(channel?'event:'+channel.id:'main',v.id);
     return {last:v.id,event:e.id,until:Date.now()+120000};
   }
   dispatchLine(channel,currentCountyCallsign,'Radio',text,true);
   dispatchLine(channel,'Radio',currentCountyCallsign,'Wskaż zastęp i kartę zdarzenia do późniejszego powrotu.',false);
   return null;
 }
 if(picks.length!==1){
   dispatchLine(channel,currentCountyCallsign,'Radio',text,true);
   dispatchLine(channel,'Radio',currentCountyCallsign,picks.length?'Podaj jeden kryptonim zastępu.':'Nie znaleziono aktywnej dyspozycji dla wskazanego zastępu. Podaj jego kryptonim.',false);
   return null;
 }
 const {e,v}=picks[0];
 recallVehicle(e,v,channel,text);
 return {last:v.id,event:e.id,until:Date.now()+120000};
}
async function dispatchConversation(q,text,selected){
 const channel=q.op==='radio'?selected:null,n=dispatchWords(text);
 const ctx=q.pa?.until>Date.now()&&q.pa.until<=Date.now()+121000?q.pa:null;
 const active=events.filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&e.type!=='PZR');
 const working=v=>['PREP','TRAVEL','ONSITE'].includes(v.phase)&&!v.detachedReturn;
 const available=active.flatMap(e=>e.vehicles.filter(working).map(v=>({e,v})));
 const recall=/\bzawrocic\b/.test(n)&&!/zmiana dyspozycji/.test(n);
 const replyToRecall=Array.isArray(ctx?.ask)&&(/^(?:(?:ten|tego|chodzi o|to|zastep|z|osp|jrg) )*(?:\d|sredni|ciezk|drabin|podnosnik|lekki|jedynki|dwojki|trojki|czworki|piatki|szostki)/.test(n)||unitsOSP.some(u=>[ospRadioName(u).slice(4),ospGenitive(u)].map(normalizeRadioText).includes(n)))&&!/\bdla\b|doszlo|adres|rozpozn|zdarzenie|dyspozycji/.test(n);
 const answer=(v,e,msg,ask)=>{
    const label=radioVehicleLabel(v.id);
    const spoken=(recall||replyToRecall||targets[0]?.alias)?commanderForVehicle(v.id)||movementRadioLabel(v):movementRadioLabel(v);
    dispatchLine(channel,currentCountyCallsign,label,text,true);
    dispatchLine(channel,label,currentCountyCallsign,(spoken===v.id?'':spoken+', ')+msg,false);
    return {last:v.id,event:e?.id,ask,until:Date.now()+120000};
 };
 const targets=explicitGroupTargets(text);
 if(recall||replyToRecall){
    const explicit=recall?targets[0]?.vehicle.id:null;
    const event=replyToRecall?active.find(e=>e.id===ctx.event):channel||available.find(x=>x.v.id===explicit)?.e||selected||active.find(e=>e.id===ctx?.event)||(active.length===1?active[0]:null);
    if(!event||!active.includes(event)||(channel&&channel!==event))return replyToRecall?null:undefined;
    const leader=event.vehicles.find(v=>v.id===(replyToRecall?ctx.last:explicit||event.kdrVehicleId)&&v.phase==='ONSITE')||event.vehicles.find(v=>v.phase==='ONSITE'&&v.id===event.kdrVehicleId)||event.vehicles.find(v=>v.phase==='ONSITE');
    if(!leader)return;
    const team=event.vehicles.filter(v=>working(v)&&v!==leader);
    const pool=replyToRecall&&Array.isArray(ctx.ask)?team.filter(v=>ctx.ask.includes(v.id)):team;
    const part=recall?n.split('zawrocic').at(-1).trim():n;
    let picks=radioCandidates(pool,part);
    if(picks===null)picks=/^(?:(?:jeszcze|jeden|jednego|zastep|ich|auto|samochod|woz|z|miejsca|zdarzenia|do|koszar|jednostki) *)*$/.test(part)?pool:[];
    if(!team.length)return answer(leader,event,'Nie mam innego zastępu przy tym zdarzeniu.');
    if(picks.length!==1){
       const options=picks.length?picks:team;
       return answer(leader,event,(picks.length?'Który zastęp masz na myśli? ':'Nie rozpoznałem zastępu. ')+options.map(v=>movementRadioLabel(v)).join(' czy ')+'?',options.map(v=>v.id));
    }
    const v=picks[0];
    return answer(leader,event,'Tak, możesz '+(v.phase==='ONSITE'?'odesłać ':'zawrócić ')+movementRadioLabel(v)+'. Pozostałe zastępy zostają przy zdarzeniu.');
 }
 const receipt=/\bdoszlo\b|macie (?:juz )?(?:formatke|zdarzenie|zgloszenie)|przyjeliscie|otrzymaliscie/.test(n);
 const address=/macie (?:juz )?adres|jaki adres|powtorz(?:cie)? adres|podaj(?:cie)? adres/.test(n);
 const eta=/ile jeszcze|ile (?:wam )?(?:to )?zajmie|kiedy (?:skonczycie|konczycie|koniec)|czas (?:dzialan|zakonczenia)/.test(n);
 const move=/\b(zmiana dyspozycji|przedysponowuje|przedysponowanie|zmiana adresu)\b/.test(n)&&!text.includes('?')&&!/\b(nie|czy|moge|mozna)\b/.test(n);
 if(targets.length>1)return;
 if(!receipt&&!address&&!eta&&!move)return;
 const key=channel?'event:'+channel.id:'main';
 const last=radioLastSender.get(key);
 const named=radioCandidates(available.filter(x=>!channel||x.e===channel).map(x=>x.v),n.split(/zmiana dyspozycji|zmiana adresu|przedyspon/)[0]);
 if(!targets.length&&named&&named.length!==1){
    dispatchLine(channel,currentCountyCallsign,'WSZYSCY',text,true);
    dispatchLine(channel,'Radio',currentCountyCallsign,'Podaj jednoznaczny kryptonim zastępu.',false);return null;
 }
 const id=targets[0]?.vehicle.id||named?.[0]?.id||ctx?.last||(last&&Date.now()-last.at<120000?last.id:null);
 let pair=available.find(x=>x.v.id===id&&(!channel||channel===x.e));
 if(!id&&channel&&!move)pair=available.find(x=>x.e===channel&&x.v.id===channel.kdrVehicleId);
 if(!pair){
    if(targets[0])return answer(targets[0].vehicle,null,'Nie mamy aktywnej dyspozycji na tym kanale.');
    dispatchLine(channel,currentCountyCallsign,'SK','Podaj kryptonim zastępu.',false);return null;
 }
 const {e,v}=pair;
 if(move){
    const msg=await changeAssignment(e,v,n);
    return answer(v,active.find(x=>x.vehicles.some(car=>car.id===v.id&&working(car)))||e,msg);
 }
 if(v.awaitAlarm)return answer(v,e,'Jeszcze nie otrzymaliśmy alarmu.');
 if(eta){
   if(v.phase==='PREP')return answer(v,e,'Jeszcze nie wyjechaliśmy.');
   if(v.phase==='TRAVEL')return answer(v,e,'W drodze, przewidywany dojazd za '+driveETA(v)+'.');
   if(!allDispatchedUnitsArrived(e)||e.recognitionPending)return answer(v,e,'Po rozpoznaniu i dojeździe wszystkich zastępów podam czas zakończenia.');
   return answer(v,e,'Do zakończenia działań około '+Math.max(1,Math.ceil(e.remainingSeconds*12/60))+' min czasu służby.');
 }
 const status={PREP:'przygotowujemy wyjazd',TRAVEL:'jesteśmy w drodze',ONSITE:'jesteśmy już na miejscu'}[v.phase];
 return answer(v,e,(address?'Potwierdzam adres, '+getSafePlace(e):/format/.test(n)?'Formatka dotarła':'Doszło')+', '+status+'.');
}
async function changeAssignment(source,v,n,chosen847){
 const destination=n.split(/\b(?:zmiana dyspozycji|przedysponowuje|przedysponowanie|zmiana adresu)\b/).at(-1).trim();
 if(!chosen847&&!/\d/.test(destination))return 'Podaj dokładny adres z numerem albo numer karty.';
 const dest=chosen847||paEvent(destination,{op:'main'});
 if(!dest||source===dest)return 'Nie rozpoznaję innej karty. Powtórz zmianę dyspozycji z numerem karty.';
 if(source.regionalTrip||v.specialistKind||getActivePzrForVehicle(v.id)||v.phase==='ONSITE')return 'Ten zastęp wymaga zmiany przydziału w karcie.';
 const valid=()=>source.status==='ACTIVE'&&dest.status==='ACTIVE'&&source.vehicles.includes(v)&&['TRAVEL','PREP'].includes(v.phase)&&!dest.vehicles.some(x=>x.id===v.id&&x.phase!=='DONE');
 if(!valid())return 'Sprawdź aktualny przydział zastępu.';
 const home=unitExactLocations[v.unitName];
 if(!home||![dest.lat,dest.lng,home.lat,home.lng].every(Number.isFinite))return 'Brak pozycji do wyznaczenia trasy. Pozostajemy przy dotychczasowej dyspozycji.';
 const position=()=>{
   if(v.phase==='PREP')return [home.lat,home.lng];
   if(v.delayPlan?.rail&&v.delayPlan.sent&&!v.delayPlan.cleared)return v.delayPlan.point;
   const f=Math.max(0,Math.min(1,1-v.travelTime/Math.max(1,v.baseRouteSeconds)));
   const path=v.travelGeometry;
   return path?.length?path[Math.floor(f*(path.length-1))]:[NaN,NaN];
 };
 const start=position();
 if(!start.every(Number.isFinite))return 'Nie ustalono pozycji pojazdu.';
 const [out,back]=await Promise.all([getRoadRouting(...start,dest.lat,dest.lng,true),getRoadRouting(dest.lat,dest.lng,home.lat,home.lng,true)]);
 if(!valid()||!out?.durationSec||!back?.durationSec)return 'Przydział lub status uległ zmianie. Sprawdź kartę.';
 const seconds=Math.max(5,Math.round(out.durationSec)),ret=Math.max(5,Math.round(back.durationSec));
 const moved={...v,travelGeometry:out.coordinates||[],travelTime:seconds,baseRouteSeconds:seconds,
    returnTime:ret,returnRouteSeconds:ret,returnGeometry:back.coordinates||[],reassignedFromRoute:true,eremizaInformed:true};
 for(const k of ['delayPlan','railStops','alarmQuestionAt','detourExtra','report6','address6','order6','deskNote5','access6','recall6'])delete moved[k];
 if(ospDispatchQuestions.get(v.unitName)?.v===v)ospDispatchQuestions.delete(v.unitName);
 if(v.phase==='PREP'){
    cancelAlert83(v);delete moved.wait88;delete moved.check88;moved.brief88=true;
    for(const r of eremizaRecords)if(r.event===source.id&&r.vehicle===v.id&&r.status==='Alarmowanie w toku'){r.event=dest.id;r.previous847=source.id}
    persistEremiza();
 }
 source.vehicles=source.vehicles.filter(x=>x!==v);
 dest.vehicles=dest.vehicles.filter(x=>x.id!==v.id);
 dest.vehicles.push(moved);
 source.needsReplacement=!source.vehicles.some(x=>['PREP','TRAVEL','ONSITE'].includes(x.phase));
 dest.needsReplacement=false;
 for(const e of [source,dest])e.revision=(e.revision||0)+1;
 return 'Przyjąłem zmianę dyspozycji. '+getSafePlace(dest)+', karta nr '+dest.id+'.';
}

function recordEwid(e,q){
 checkCommand(ewEligible8(e),'Brak karty.');
 checkCommand(q.version===(e.ewid?.version||0),'Zmieniono meldunek. Wczytaj bieżącą wersję.');
 const user=clean(q.operator||commandDesk,250);
 if(q.unlock){
  checkCommand(q.canUnlock===true&&ewidLocked(e),'Wymagany administrator.');
  ewLog8(e,user,'Blokada',true,false);e.ewid.unlocked=true;e.ewid.version++;return e.ewid;
 }
 checkCommand(!ewidLocked(e),'Po 7 dniach wymagane odblokowanie.');
 if(e.status==='FINISHED'&&!e.hold8)ewidFinish(e);
 const f=e.flow8,state=ewState8(e);
 checkCommand(state!=='kw'&&state!=='fix','Poczekaj na odpowiedź.');
 if(q.action==='reject'){
  const reason=clean(q.reason,400).trim();
  checkCommand(reason&&['review','change'].includes(state)&&f.vehicle&&!f.osp,'Podaj powód zwrotu do JRG.');
  ewStage8(e,'fix',user,reason);f.due=simClockSeconds+600;return e.ewid;
 }
 const final=q.action==='approve';
 checkCommand(['approve','partial','save'].includes(q.action)&&q.data,'Wybierz rodzaj zapisu.');
 const d={partial:!final,rescue:ewidType(e)==='MZ'?!!q.data.rescue:ewidType(e)==='P'};
 for(const k of Object.keys(ewidLabels))if(!Object.hasOwn(d,k))d[k]=clean(q.data[k]??'',k==='actions'?5000:1000).trim();
 if(final){
  checkCommand(f&&['desk','review','change'].includes(state)&&(!f.osp||f.received),'Najpierw odbierz meldunek jednostki.');
  const problems=ewCheck8(e,d).errors;
  checkCommand(!problems.length,problems.join('\n'));
  checkCommand(state!=='change'||d.remarks&&d.remarks!==f.oldReply,'Wpisz wynik weryfikacji w polu Uwagi (34).');
 }
 const old=e.ewid?.data||{};
 for(const [k,label] of Object.entries(ewidLabels))if(d[k]!==old[k])ewLog8(e,user,label,old[k]??'',d[k]);
 ewLog8(e,user,'Zapis',ewidStatus(e),final?'Końcowy':q.action==='partial'?'Częściowy':'Roboczy');
 e.ewid.data=d;e.ewid.author=user;
 if(final){ewStage8(e,'kw',user);f.due=simClockSeconds+300;}
 else if(state==='done')ewStage8(e,'review',user,'Ponowna edycja');
 else e.ewid.version++;
 return e.ewid;
}

// Rozmowa imienna: kontekst osobny dla sesji i kanału, bez zmiany dyspozycji.
function staffNameForms(name){
 const words=normalizeRadioText(name).split(' '), first=words.at(-2), last=words.at(-1);
 if(!first||!last)return [];
 const voc={michal:'michale',pawel:'pawle',tomasz:'tomaszu',mateusz:'mateuszu',marcin:'marcinie',lukasz:'lukaszu',piotr:'piotrze',adam:'adamie',krzysztof:'krzysztofie',rafal:'rafale',grzegorz:'grzegorzu',daniel:'danielu',kamil:'kamilu',bartosz:'bartoszu',robert:'robercie',artur:'arturze',damian:'damianie',marek:'marku',adrian:'adrianie',jakub:'jakubie',karol:'karolu',wojciech:'wojciechu',jan:'janie',maciej:'macieju'};
 return [...new Set([first,last,first+' '+last,voc[first],first+'a',last+'a'].filter(Boolean))];
}
async function staffRadioConversation(q,text,selected){
 const channel=q.op==='radio'?selected:null,n=normalizeRadioText(text),ctx=q.pa?.until>Date.now()?q.pa:null;
 const pairs=events.filter(e=>e.status==='ACTIVE'&&(!channel||e===channel)).flatMap(e=>(e.vehicles||[]).filter(v=>['PREP','TRAVEL','ONSITE','RETURN'].includes(v.phase)&&!v.detachedReturn&&commanderForVehicle(v.id)).map(v=>({e,v,code:commanderForVehicle(v.id),name:v.staffCommander||staffCommander(commanderForVehicle(v.id))})));
 const code=n.match(/^(?:(?:lublin )?(?:998|98) dla )?(?:30)?([1-6]) (1[1-6])(?: |$)/);
 const explicit=explicitGroupTargets(text);
 if(explicit.length>1)return;
 const named=pairs.filter(p=>staffNameForms(p.name).some(f=>n===f||n.startsWith(f+' ')));
 const previous=pairs.find(p=>p.v.id===ctx?.last&&(!ctx.event||p.e.id===ctx.event));
 let picks=code?pairs.filter(p=>p.code===code[1]+'-'+code[2]):named;
 if(!code&&!named.length&&explicit.length)return;
 if(picks.length>1&&previous&&picks.includes(previous))picks=[previous];
 if(picks.length>1){dispatchLine(channel,currentCountyCallsign,'Radio',text,true);dispatchLine(channel,'Radio',currentCountyCallsign,'Którego dowódcę wywołujesz? Podaj kryptonim.',false);return null;}
 const p=picks[0]||(!code&&!named.length&&!explicit.length&&ctx?.personal?previous:null);
 if(!p)return;
 const body=n.replace(/^(?:30)?[1-6] 1[1-6] /,'');
 const ack=/^(?:dobra |ok )?(?:daj znac|zglos|zameld|poinformuj)/.test(body);
 if(!code&&!named.length&&!ack&&!radioAck(text)&&!(/^(?:a |no |dobra )?(?:jak|czy|co|ile|gdzie|kiedy|potrzeb|podaj|macie|mozesz|powtorz|rozpozn|sytuac)/.test(n)))return;
 if(/zawroc|odeslac|przedyspon|zmiana dyspozycji/.test(n))return;
 let reply;
 if(isSimpleRadioCall(text)||staffNameForms(p.name).includes(n))reply='Zgłaszam.';
 else if(ack)reply='Przyjąłem, zgłoszę.';
 else if(!radioAck(text))reply=situationReply(n,p.e,p.v)||(/wszystko ok|jak tam|jak idzie/.test(n)?situationReply('sytuacja',p.e,p.v):'Doprecyzuj, o co pytasz.');
 dispatchLine(channel,currentCountyCallsign,p.code,text,true);
 if(reply){
   dispatchLine(channel,p.code,currentCountyCallsign,reply,false);
   rememberRadioSender(channel?'event:'+channel.id:'main',p.v.id);
 }
 return {last:p.v.id,event:p.e.id,personal:true,until:Date.now()+120000};
}


async function communicatorCommand(q){
 const text=clean(q.text,1000).trim(), recipient=clean(q.recipient,100), unit=unitsPSP.find(u=>u.name===recipient&&/^P?JRG/.test(u.name));
 checkCommand(text&&(unit||['SKKW','Dyspozytorzy'].includes(recipient)),"Nieprawidłowy adresat.");
 const sender=clean(String(q.operator||'Dyspozytor'),100);
 communicatorAdd(sender,recipient,text);
 if(!unit){if(recipient==='SKKW')communicatorAdd('SKKW',sender,'Przyjąłem wiadomość.');return;}
 const n=normalizeRadioText(text), code=n.match(/\b(?:30)?([1-6]) (?:l )?(\d{2})\b/), reply=msg=>communicatorAdd(recipient,sender,msg);
 if(!code){reply('Przyjąłem wiadomość. W przypadku dyspozycji podaj kryptonim zastępu i numer karty.');return;}
 const v=unit.vehicles.find(v=>v.id==='30'+code[1]+'[L]'+code[2]);
 if(!v){reply('Nie rozpoznaję tego zastępu w naszej jednostce.');return;}
 if(text.includes('?')||/\b(czy|nie|mozna|moge)\b/.test(n)){reply('Potwierdź jednoznaczne polecenie.');return;}
 if(/\b(zawroc\w*|odwolaj|cofnij)\b/.test(n)){
  const e=events.find(e=>e.status==='ACTIVE'&&e.vehicles.some(x=>x.id===v.id&&!x.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(x.phase)));
  if(!e){reply('Nie mamy aktywnej dyspozycji dla tego zastępu.');return;}
  recallVehicle(e,e.vehicles.find(x=>x.id===v.id&&!x.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(x.phase)));reply('Przyjąłem odwołanie '+v.id+'.');return;
 }
 if(!/\b(wyjazd|wyjedz\w*|dysponuj|zadysponuj|wyslij)\b/.test(n)){reply('Przyjąłem wiadomość.');return;}
 const id=n.match(/\b(?:karty|karta|karte|zdarzenia|zdarzenie|id)(?: nr)? (\d+)\b/);
 const ev=id&&events.find(e=>e.id===+id[1]&&e.status==='ACTIVE'&&!e.regionalTrip&&!e.plannedOuting&&e.type!=='PZR');
 if(!ev){reply('Podaj numer aktywnej karty zdarzenia.');return;}
 if(!paAvailable(v)||withdrawn(v)){reply('Zastęp niedostępny.');return;}
 try{await attachPSP(ev,unit,[v]);reply('Przyjąłem, alarmuję '+v.id+' do karty '+ev.id+'.');}catch(e){reply('Nie można zadysponować: '+e.message);}
}

function radioLinkTest(n){return /test lacznosci|proba lacznosci|sprawdzenie lacznosci|jak (?:mnie |nas )?slyszysz|jak slychac|slyszysz mnie|czy mnie slyszysz|czytelnosc/.test(n);}
function linkTestReply(){return ['Słyszę cię głośno i wyraźnie.','Czytelność pięć, łączność dobra.','Słychać bardzo dobrze.'][Math.floor(Math.random()*3)];}
function handleRoadStop(q,text){
 const n=normalizeRadioText(text),targets=explicitGroupTargets(text);
 if(!targets.length&&/\b(?:3\d\d|[1-6]) (?:l )?\d\d\b/.test(n))return;
 if(targets.length>1||radioLinkTest(n)||/wszys|^pa |^punkt alarmowy/.test(n))return;
 const last=radioLastSender.get('main');
 const recent=last&&Date.now()-last.at<180000?last.id:null;
 const id=targets[0]?.vehicle.id||recent||(q.pa?.until>Date.now()?q.pa.last:null);
 const v=events.flatMap(e=>e.vehicles).find(v=>v.phase==='RETURN'&&v.roadStop&&v.id===id);
 if(!v)return;
 const label=radioVehicleLabel(v.id);
 dispatchLine(null,currentCountyCallsign,label,text,true);
 if(!radioAck(text))dispatchLine(null,label,currentCountyCallsign,roadStopAnswer(v,n,text.includes('?')),false);
 return {last:v.id,until:Date.now()+120000};
}
function askOspVehicle(unit,n){
 if(!unit||!/wyjed|wyjazd|mozecie|pojed|dostepn|obsad|woln|gotow/.test(n)||/\b(?:wyjedzcie|wyjazd do|wyslij|dysponuj|jedzcie)\b/.test(n))return;
 const words=n.split(' ');
 const ranked=unit.vehicles.filter(v=>!gearKind(v)).map(v=>{
   const tokens=normalizeRadioText(v.name).split(' ');
   const byId=[v.id,v.id.replace('[L]','-')].some(id=>radioHasId(n,id));
   const kind=normalizeRadioText(ospVehicleKind(v)).slice(0,5);
   const model=tokens.some(t=>t.length>=3&&!/^\d+$/.test(t)&&words.some(w=>w===t||t.length>=4&&[t+'a',t+'em',t+'y'].includes(w)));
   return {v,score:model?4:byId?3:kind&&words.some(w=>w.startsWith(kind))?1:0};
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score);
 if(!ranked.length)return;
 if(ranked[1]?.score===ranked[0].score)return 'Mamy kilka takich pojazdów. Podaj numer boczny.';
 const car=ranked[0].v, prefix=car.id+' '+car.name+' – ';
 const assigned=events.flatMap(e=>e.vehicles).find(v=>v.id===car.id&&v.unitName===unit.name&&['TRAVEL','PREP','ONSITE','RETURN'].includes(v.phase));
 if(assigned)return prefix+({PREP:'kompletujemy obsadę.',TRAVEL:'już w drodze.',ONSITE:'jest przy zdarzeniu.',RETURN:'w trakcie powrotu.'}[assigned.phase]);
 if(withdrawn(car)||car.failureUntil>Date.now())return prefix+'pojazd wycofany lub uszkodzony.';
 if(!ospExtraAvailable(car))return prefix+'obecnie niedostępny.';
 const ask=ospDispatchQuestions.get(unit.name);
 const crew=ask?ospExtraCrew(ask,car):Number(car.obsada)>=(smallOsp(car)?1:3);
 return prefix+(crew?'może wyjechać, obsada '+car.obsada+' os.':'brak wymaganej obsady do wyjazdu.');
}
async function handleStationContact(q,text,selected){
 const channel=q.op==='radio'?selected:null,key=channel?'event:'+channel.id:'main';
 const n=normalizeRadioText(text);
 const ack=/\b(?:zglaszam(?: sie)?|slucham|nadaj|nadawaj)\b/.test(n)&&!/\b(?:ile|czy|jak|gdzie|podaj|rozpoznanie|meldunek|ewid|dane|status)\b/.test(n);
 const address=/\b(?:plam\w*|olej\w*|pozar\w*|wypadek|kolizj\w*|zadym\w*|zalani\w*|drzew\w*|pomoc|alarm\w*|wyciek\w*)\b/.test(n)&&/\b\d+[a-z]?\b/.test(n)&&!text.includes('?')&&!/\b(?:ile|czy|jak|gdzie|podaj|rozpoznanie|zmiana|przedysponowanie|zawrocic|zawroc|jedzie|doszlo)\b/.test(n);
 if(!ack&&!address)return;
 const targets=explicitGroupTargets(text);
 if(targets.length>1)return;
 const target=targets[0],last=radioLastSender.get(key);
 const recent=last&&Date.now()-last.at<180000?last.id:null;
 const unit=target?.unit||unitsOSP.find(u=>u.vehicles.some(v=>v.id===recent));
 const pending=pendingRadioCalls?.get(key)?.items[0];
 if(ack&&!address&&pending&&(target||!recent||pending.id===recent)&&acceptPendingRadio(key,text))
    return {last:pending.id,until:Date.now()+120000};
 if(!unitsOSP.includes(unit))return;
 const query=ospDispatchQuestions.get(unit.name);
 const active=events.filter(e=>e.status==='ACTIVE'&&(!channel||channel===e))
   .flatMap(e=>e.vehicles.filter(v=>v.unitName===unit.name&&!v.detachedReturn&&['PREP','TRAVEL','ONSITE'].includes(v.phase)).map(v=>({v,e})));
 const requested=target&&/\b\d{3} (?:l )?\d{2}\b/.test(n)?target.vehicle.id:null;
 const pair=active.find(p=>p.v.id===(requested||query?.v.id||recent))||(!requested&&active.length===1?active[0]:null);
 if(!pair)return;
 const {e,v}=pair, label=radioVehicleLabel(v.id);
 if(!channel&&query?.v===v&&v.phase==='PREP'&&query.stage!=='offer'){
   if(ack&&!address){
      dispatchLine(null,currentCountyCallsign,label,text,true);
      query.contactEstablished=true;query.stage='address';repeatOspDispatch(query);
   }else if(!await handleOspDispatchReply(text,unit))return;
   return {last:v.id,event:e.id,until:Date.now()+120000};
 }
 if(address&&query?.stage==='offer')return;
 let reply;
 if(address){
    const place=normalizeRadioText(getSafePlace(e));
    const number=place.match(/\b\d+[a-z]?$/)?.[0];
    if(!number||!(' '+n+' ').includes(' '+number+' '))return;
    if(!(' '+n+' ').includes(' '+normalizeRadioText(e.city)+' ')&&!n.includes(place))return;
    reply='Przyjąłem, '+getSafePlace(e)+'. '+({PREP:'Przygotowujemy wyjazd.',TRAVEL:'Jesteśmy w drodze.',ONSITE:'Jesteśmy już na miejscu.'}[v.phase]);
 }else reply=({PREP:'Przygotowujemy wyjazd. Potwierdź proszę adres.',TRAVEL:'Jesteśmy w drodze, cel: '+getSafePlace(e)+'.',ONSITE:'Jesteśmy na miejscu.'})[v.phase];
 dispatchLine(channel,currentCountyCallsign,label,text,true);
 dispatchLine(channel,label,currentCountyCallsign,reply,false);
 rememberRadioSender(key,v.id);
 return {last:v.id,event:e.id,until:Date.now()+120000};
}
function contextRadioAnswer(q,text,selected){
 const channel=q.op==='radio'?selected:null,n=normalizeRadioText(text);
 const targets=explicitGroupTargets(text);
 if(targets.length>1)return;
 const ctx=q.pa?.until>=Date.now()&&q.pa.until<=Date.now()+125000?q.pa:null;
 const last=radioLastSender.get(channel?'event:'+channel.id:'main');
 const recent=last&&Date.now()-last.at<180000?last.id:null;
 const preferred=targets[0]?.vehicle.id||recent||ctx?.last;
 if(/^(?:do )?wszystkich|^wszystkie jednostki/.test(n))return;
 const working=v=>!v.detachedReturn&&!v.refusalReason&&['TRAVEL','PREP','ONSITE'].includes(v.phase);
 const active=events.filter(e=>e.status==='ACTIVE'&&(!channel||e===channel));
 const pairs=active.flatMap(e=>e.vehicles.filter(working).map(v=>({e,v})));
 const say=(e,v,reply)=>{
 if(e&&e.vehicles.includes(v)&&!text.includes('?')&&/^(?:dobra |przyjalem )?(?:jedzie do|wyslalem|wysylam|dysponuje|zostaw|nie wysylaj|drugi niepotrzebny|pozostan|przekaz|podjedz|kieruj)/.test(n))e.lastDirection={text:text.slice(0,200),time:simClockSeconds};
 if(e&&e.vehicles.includes(v)&&!/ostatni|o czym|co (?:bylo|mowil|przekaz|pisal)/.test(n)){
   v.dialogue=[...(v.dialogue||[]),{question:text.slice(0,250),reply:reply.slice(0,500)}].slice(-12);
 }
 const label=radioVehicleLabel(v.id);dispatchLine(channel,currentCountyCallsign,label,text,true);dispatchLine(channel,label,currentCountyCallsign,reply,false);rememberRadioSender(channel?'event:'+channel.id:'main',v.id);return {last:v.id,event:e?.id,until:Date.now()+120000};};
 const officerEvent=channel||pairs.find(p=>p.v.id===preferred)?.e;
 const officerReply=officerReason(officerEvent,n);
 if(officerReply){
   const lead=incidentLead(officerEvent);
   if(lead)return say(officerEvent,lead,officerReply);
 }
 if(radioLinkTest(n)){
  const v=targets[0]?.vehicle||pairs.find(p=>p.v.id===preferred)?.v||(!preferred&&channel?pairs.find(p=>p.v.id===channel.kdrVehicleId)?.v:null);
  if(v)return say(pairs.find(p=>p.v.id===v.id)?.e,v,linkTestReply());
 }
 const osp=targets[0]?.unit||unitsOSP.find(u=>u.vehicles.some(v=>v.id===preferred));
 if(unitsOSP.includes(osp)){
   const answer=askOspVehicle(osp,n);
   if(answer)return say(channel,targets[0]?.vehicle||osp.vehicles.find(v=>v.id===preferred),answer);
 }
 // Informacja od dyspozytora odpowiada na konkretne wcześniejsze pytanie z dojazdu.
 const pending=active.filter(e=>e.enRouteQuestion&&Date.now()-e.enRouteQuestion.askedAt<300000);
 const task=/ladowisk|ladowani|smiglow|\blpr\b|ratownik 7/.test(n)&&/tylko|zabezpiec|jedziesz|jedziecie|lecicie|wasze zadanie/.test(n);
 const asked=pending.find(e=>targets.length?targets[0].vehicle.id===e.enRouteQuestion.vehicleId:channel||preferred===e.enRouteQuestion.vehicleId||(!preferred&&pending.length===1));
 const reporter=asked?.vehicles.find(v=>v.id===asked.enRouteQuestion.vehicleId&&working(v));
 const contact=pairs.find(p=>p.v.id===preferred)||(!targets.length&&channel&&pairs.length===1?pairs[0]:null);
 if(reporter&&/\b(?:gdzie|za ile|kiedy|jak daleko|ile wam|dojechaliscie)\b/.test(n)){
   const status=crewFacts5(asked,reporter,n);
   if(status)return say(asked,reporter,status);
 }
 if(reporter&&asked.enRouteQuestion.flat83&&!text.includes('?')&&/lokal|mieszkan|pietr|parter|klatk|brak danych|nie wiemy|nie ma informacji|ustalam|sprawdzam|^\d+$/.test(n)){
   if(/ustalam|sprawdzam/.test(n))return say(asked,reporter,'Przyjąłem, czekam na dane od zgłaszającego.');
   asked.enRouteInfo=text;delete asked.enRouteQuestion;
   const unknown=/brak|nie wiem|nie ma/.test(n);
   if(!unknown)asked.flatNote83=text.slice(0,200);
   return say(asked,reporter,unknown?'Przyjąłem, ustalimy lokal na miejscu.':'Przyjąłem, '+text.replace(/[.!]+$/,'')+'.');
 }
 if(reporter&&asked.enRouteQuestion.location&&!text.includes('?')&&!/^(?:odwol|zawroc|zmiana dyspozycji|przedyspon|ile |co |czy |gdzie |jak |kiedy )/.test(n)){
   if(/sprawdzam|ustalam|chwile/.test(n)||radioAck(text))return say(asked,reporter,'Czekamy na potwierdzenie lokalizacji.');
   asked.confirmedAccess=text.slice(0,200);asked.enRouteInfo=asked.confirmedAccess;delete asked.enRouteQuestion;
   return say(asked,reporter,'Przyjąłem dojazd, '+asked.confirmedAccess+'.');
 }
 if(task&&!text.includes('?')&&(reporter||contact)){
   const {e,v}=reporter?{e:asked,v:reporter}:contact;
   e.enRouteInfo=text;
   if(e.enRouteQuestion?.vehicleId===v.id)delete e.enRouteQuestion;
   return say(e,v,'Przyjąłem, naszym zadaniem jest tylko zabezpieczenie lądowiska dla śmigłowca.');
 }
 if(reporter&&!/zmiana dyspozycji|przedyspon|zmiana adresu|zawrocic|jak |jaki|kto |co jest|co objete|co tam|co robicie|jakie|dlaczego/.test(n)&&!text.includes('?')&&!/wymiar|powierzch|wysokosc|podaj|meldunek|potrzeb|co sie pali|jakich|rozpozn|zabezpieczcie|zadysponuj|\bile\b/.test(n)&&!/\b(?:czy|kiedy|gdzie|zawroc|wracaj|wyjazd|dysponuj|test)\b/.test(n)){
   const noNews=/nic (?:nowego |wiecej |jeszcze )?(?:nie )?(?:wplyn|dosz|przysz|ma|wiadom)|nic nowego|brak (?:nowych |dalszych |dodatkowych )?(?:inform|danych|zglosz)|nie (?:ma|mamy|mam) (?:nic|nowych|dodatkowych|wiecej|inform)|bez zmian|^nie$/.test(n);
   if(/sprawdzam|chwile prosze|ustalam/.test(n)||radioAck(text)){
      asked.enRouteQuestion.askedAt=Date.now();
      return say(asked,reporter,'Czekamy na informację.');
   }
   if((!targets.length&&n.length>2&&!/^(?:pa |dla |karta |zmiana dyspozycji|wywoluje )/.test(n))||noNews||/nie mam|nie mamy|brak inform|nie wiadomo|nie potwierdz|nie ustal|zglosz|wedlug|podobno|informac|^(?:tak|nie)(?: |$)|hala|budyn|osob|dym|ogien|plomien|cpr|wplyn/.test(n)){
     const people=/osob/.test(normalizeRadioText(asked.enRouteQuestion.question));
     asked.enRouteInfo=text;delete asked.enRouteQuestion;
     const reply=noNews&&!people?'Przyjąłem, brak nowych informacji.':people&&/brak inform|nie wiadomo|nie ma inform/.test(n)?'Przyjąłem, liczba zagrożonych niepotwierdzona.':people&&/potwierdzil osoby|sa osoby/.test(n)?'Przyjąłem, są osoby zagrożone.':'Przyjąłem informację, sprawdzimy po dojeździe i zameldujemy.';
     return say(asked,reporter,reporter.phase==='ONSITE'?'Przyjąłem, jesteśmy już na miejscu.':reply);
   }
 }
 if(/^(?:30)?[1-6] 1[1-6]\b/.test(n))return;
 let pair=pairs.find(p=>p.v.id===preferred);
 if(!pair&&!targets.length&&channel)pair=pairs.find(p=>p.v.id===channel.kdrVehicleId)||pairs.find(p=>p.v.phase==='ONSITE')||pairs[0];
 if(!pair)return;
 if(/zmiana dyspozycji|przedyspon|zmiana adresu|zawrocic/.test(n))return;
 const fact=deskReadback(pair.e,pair.v,text)||situationReply(n,pair.e,pair.v);
 if(fact)return say(pair.e,pair.v,fact);
 const statement=!text.includes('?')&&!/^(?:(?:a|no) )?(?:jak\w*|co|kto|ile|gdzie|kiedy|czy|ktory|po co|dlaczego|podaj\w*|powtorz\w*|prosze|zglaszam|nadaj|slucham$|wyjazd|wyjedz\w*|jedzcie|udaj\w*|zadysponuj|wyslij|wywoluje|dla|osp|jrg|pa|karta|potrzeb\w*|czas|adres|doszlo|zrozumiales|\d+)\b/.test(n);
 if(!targets.length&&preferred===pair.v.id&&!radioAck(text)&&statement&&n.length>1&&!ospDispatchQuestions.has(pair.v.unitName)){
   pair.e.enRouteInfo=text;
   return say(pair.e,pair.v,pair.v.phase==='ONSITE'?'Przyjąłem.':'Przyjąłem, sprawdzimy na miejscu.');
 }
}

// Zgłoszenie wiążemy z pierwotną kartą również po powrocie zastępu.
function reportRadioReply(q,text,selected){
 const n=normalizeRadioText(text),main=q.op==='main';
 if(/zadzwon|oddzwon|przedzwon|zglos sie|zgloscie sie|odezwij/.test(n))return;
 const full=/dan\w* do (?:meldunk|ewid)|caly meldunek/.test(n);
 const go=/\b(nadaj|nadawaj|podawaj|podaj|przekaz|slucham|zglaszam sie|mow|dawaj)\b/.test(n);
 if(!full&&!ewidTopic(n)&&!go)return;
 const targets=explicitGroupTargets(text);
 if(targets.length>1)return;
 const key=main?'main':'event:'+selected.id,last=radioLastSender.get(key);
 const id=targets[0]?.vehicle.id||(last&&Date.now()-last.at<180000?last.id:null);
 if(!id)return;
 const c=swdPhoneCalls.find(c=>c.vehicle===id&&(main||c.id===selected.id)&&c.reportChannel===q.op&&c.reportUntil>Date.now());
 if(!c&&!full)return;
 const cards=events.filter(e=>e.vehicles.some(v=>v.id===id));
 const e=c?events.find(e=>e.id===c.id):!main?selected:cards.slice().reverse().find(e=>e.status==='ACTIVE'&&e.vehicles.some(v=>v.id===id&&!['DONE','RETURN'].includes(v.phase)))||cards.at(-1);
 const v=e?.vehicles.find(v=>v.id===id);
 if(!v)return;
 const all=full||(c&&c.forReport&&!c.delivered&&go&&!ewidTopic(n)&&!/(?:wymiar|wysokosc|sytuac|rozpozn|adres|obsad|dojazd|status|powierzch)/.test(n));
 if(!all&&!ewidTopic(n))return;
 const channel=reportChannel(n,q.op);
 const body=ewidReply(all?'dane do meldunku':n,e,v);
 if(!body)return;
 dispatchLine(main?null:selected,currentCountyCallsign,radioVehicleLabel(v.id),text,true);
 reportTransmit(e,v,channel,'Karta nr '+e.id+'. '+body);
 if(c){
   c.delivered=true;c.reportUntil=Date.now()+180000;c.reportChannel=channel;
   if(c.status==='ringing'){c.status='ended';c.logs.push('Dane przekazano przez radio.');}
 }
 return {last:v.id,event:e.id,until:Date.now()+120000};
}

function paInfo(u,no,n){
 if(/^(?:prosze |to )?(?:jedz|wyslij|wyjazd|wyje|dysponuj|zadyspon|alarmuj)/.test(n))return '';
 const free=Math.max(0,staffFree(u.name)),cars=u.vehicles.filter(v=>!gearKind(v));
 const ready=cars.filter(v=>v.status==='green'&&paAvailable(v)&&!staffBusy(u.name).has(v.id));
 const list=a=>a.map(v=>v.id).join(', ')||'brak';
 if(/kierown|(?:dowod|zastepc).*(?:jednostk|jrg)/.test(n)&&!n.includes('zmian'))return unitLeadership(no);
 if(/dowod|kto dzis|kto ma sluz/.test(n))return 'Dowódca zmiany – '+staffCommander(no+'-13')+'.';
 if(/wycofan|co nie jezdzi|co stoi na warszt/.test(n))return 'Wycofane – '+list(cars.filter(withdrawn))+'.';
 if(/kiedy|o ktorej|wrac|sport|boisk/.test(n)){
  const ps=plannedOutings.filter(p=>p.unit===u.name&&['departed','returning'].includes(p.state));
  return ps.map(p=>p.vehicleId+' • '+p.kind+', powrót około '+formatGameTime(p.endGame+p.routeTicks*12)).join('. ')||'Brak załóg na wyjazdach planowych.';
 }
 if(/grup|sgr/.test(n)){
  const g=Object.values(localGroups).find(x=>x.jrg===no);
  if(!g)return 'Nie mamy przypisanej grupy specjalistycznej.';
  const miss=g.codes.filter(c=>!ready.some(v=>v.id.endsWith(']'+c)));
  return g.name+(miss.length?' – brakuje pojazdów '+miss.join(', '):' – pojazdy dostępne')+'. Wolna obsada – '+free+' os.';
 }
 if(!/ile|jak[ia]|stan|kto|czy |moz|macie|mamy|obsad|woln|gotow|dostep|dacie|co jest|jest |kierow/.test(n))return '';
 if(/kierow|kontener|nosnik/.test(n)&&/kontener|kierow|sc[k]|nosnik kont/.test(n)){
  const a=ready.filter(v=>/SC[K]|nosnik kont/i.test(normalizeRadioText(v.name).toUpperCase())&&free>0);
  return /kontener|nosnik/.test(n)?(a.length?'Możemy obsadzić '+list(a)+'.':'Brak wolnego nośnika z obsadą.'):'Wolna obsada – '+free+' os. Nie mam osobnej listy kierowców.';
 }
 if(/dwa|dwoch|dwi[e]|2 (?:auta|zastep|wozy)/.test(n)){
  const a=ready.filter(v=>/^G(C|L)?BA/i.test(v.name)).sort((a,b)=>staffCrew(a)-staffCrew(b)).slice(0,2);
  return a.length===2&&free>=2?'Możemy wysłać '+list(a)+'.':'Nie wystawimy teraz dwóch zastępów gaśniczych. Wolnych '+free+' os.';
 }
 const id=n.match(/(?:^| )(?:30)?[1-6] (?:l )?(\d\d)\b/);
 if(id||/ciezk|gcba|sredni|podnosnik|drabin/.test(n)){
  const a=cars.filter(v=>id?v.id.endsWith(']'+id[1]):(/ciezk|gcba/.test(n)?/^GCBA/:/sredni/.test(n)?/^GBA/:/^S[HD]/).test(v.name));
  return a.map(v=>v.id+(withdrawn(v)?' wycofany':!ready.includes(v)?' poza dyspozycją':free<1?' brak obsady':' gotowy, '+Math.min(free,staffCrew(v))+' os.')).join('. ')||'Brak takiego pojazdu.';
 }
 return 'Stan zmiany '+staffLimit(u)+' os., wolnych '+free+' os. W koszarach – '+list(ready)+'.';
}

async function decideAid(q){
 const c=swdPhoneCalls.find(x=>x.key===q.key&&x.aid&&!x.decision&&x.status==='active');
 checkCommand(c&&typeof q.accept==='boolean','Prośba jest już obsłużona lub nie odebrano telefonu.');
 if(!q.accept){
   c.decision='declined';c.status='ended';c.logs.push(commandDesk+': Brak wolnych sił.','SKKW: Przyjąłem odmowę.');
   return;
 }
 const a=c.aid,spec=localGroups[a.kind];
 checkCommand(Array.isArray(q.ids)&&q.ids.length>0,'Wybierz zastęp lub skład grupy.');
 const chosen=aidVehicles(a).filter(x=>q.ids.includes(x.car.id));
 checkCommand(chosen.length===q.ids.length,'Sprawdź dostępność pojazdów.');
 const e={time:getSimulationTimeOnly(),city:a.city,region:a.county,lat:a.lat,lng:a.lng,street:'',
  type:spec?'MZ':'P',subtype:spec?'MZ - Pomoc innym służbom':'P - Pożar budynku',desc:a.desc+' Pomoc sąsiedzka – '+a.need+'.',
  regionalTrip:true,neighborAid:true,jrg:spec?paUnit(spec.jrg).name:chosen[0].u.name,remainingSeconds:180,firstArrived:false,radioLogs:[],services:{},vehicles:[],status:'ACTIVE'};
 const units=[...new Set(chosen.map(x=>x.u))];
 const routes=await Promise.all(units.map(u=>getUnitProximityAsync(u.name,e.city,e.lat,e.lng)));
 checkCommand(!c.decision&&c.status==='active'&&chosen.every(x=>ospExtraAvailable(x.car)),'Zmieniono dyspozycję lub dostępność zastępu.');
 e.id=Math.max(0,...events.map(x=>x.id))+1;
 for(const {u,car} of chosen){
   const route=routes[units.indexOf(u)],sec=Math.max(5,Math.round(route.sec||60)),path=route.coordinates||[];
   const v={...car,unitName:u.name,phase:'PREP',prepTime:generateDeparturePrepSeconds(u.name),travelTime:sec,baseRouteSeconds:sec,returnTime:sec,returnRouteSeconds:sec,travelGeometry:path,returnGeometry:[...path].reverse(),specialistKind:spec?a.kind:null,staffCommander:staffCommander(commanderForVehicle(car.id))};
   if(unitsOSP.includes(u)){
     const reason=getOspTurnoutRefusal(u,v);
     checkCommand(!reason,u.name+' – '+reason+'. Wybierz inny zastęp.');
     v.confirmedOspCrew=true;
   }
   e.vehicles.push(v);
 }
 staffValidate(e.vehicles);
 for(const v of e.vehicles)if(v.confirmedOspCrew)takeOffer843(v);
 events.push(e);
 for(const {u,car} of chosen){
   car.status='orange';
   if(unitsOSP.includes(u))recordEremiza(e,u.name,car.id);
 }
 playOspAlarmRepeated(e.vehicles);
 c.id=e.id;c.decision='accepted';c.status='ended';
 c.logs.push(commandDesk+': Wysyłam '+q.ids.join(', ')+'.','SKKW: Przyjąłem. Karta '+e.id+'.');
 logToMainRadio('SKKW ➔ SKKM','Pomoc sąsiedzka – '+e.city+', karta '+e.id+', '+q.ids.join(', ')+'.');
}


// Radio główne i zdarzenia. Adresaci są ustalani w chwili nadania.
function radioOrders6(q,text,ev){
 const n=normalizeRadioText(text),main=q.op==='main',channel=main?null:ev;
 const group=/^(?:(?:lublin )?(?:998|98) )?(?:(?:komunikat )?do )?(?:wszystkie|wszystkich) (?:zastep|jednost|sil|osp|jrg)/.test(n);
 const timer=n.match(/\bza (\d{1,3}|piec|dziesiec|kwadrans|pol)\s*(min\w*|godz\w*)?\b/);
 const scheduled=timer&&/odezw|daj(?:cie)? znac|meldun|melduj|zamelduj|zglos|aktualizac|daj(?:cie)? (?:mi )?(?:sytuac|informac)|podaj.*sytuac/.test(n);
 const candidates=events.filter(e=>e.status==='ACTIVE'&&(!channel||channel===e));
 const pairs=candidates.flatMap(e=>activeSupportVehicles(e).map(v=>({e,v})));
 const last=radioLastSender.get(main?'main':'event:'+ev.id);
 const known=last&&Date.now()-last.at<180000?last.id:null;
 const answer=({e,v},body)=>{
  const label=radioVehicleLabel(v.id);
  dispatchLine(channel,currentCountyCallsign,label,text,true);
  dispatchLine(channel,label,currentCountyCallsign,body,false);
  rememberRadioSender(main?'main':'event:'+e.id,v.id);
  return {last:v.id,event:e.id,until:Date.now()+120000};
 };
 if(group){
  if(/\b(?:zawroc|wracaj|odwol|powrot|przedyspon|zawroccie|wracac)/.test(n))return;
  const road=/dojazd|wjazd|wjezdz|kieruj|bram|od strony|objazd/.test(n);
  const moving=road||/jadac|jadacym|w drodze|dojezdz/.test(n);
  const id=n.match(/\b(?:id|karty|zdarzenia|numer|nr) (\d+)\b/)?.[1];
  const destination=n.match(/\bdo (?!wszystkich\b|karty\b|zdarzenia\b|wiadomosci\b)(.+?)(?= dojazd| wjazd| od strony| przez | uwaga| kieruj|$)/)?.[1];
  const towns={niemiec:'niemce',lublina:'lublin',belzyc:'belzyce',bychawy:'bychawa',jastkowa:'jastkow',garbowa:'garbow',moszenek:'moszenki',dysu:'dys',dysa:'dys',wolki:'wolka',ciecierzyna:'ciecierzyn',krasienina:'krasienin',gluska:'glusk'};
  let cards=candidates.filter(e=>e.type!=='PZR'&&!e.plannedOuting&&(!id||String(e.id)===id));
  if(!id&&destination)cards=cards.filter(e=>{
   const city=normalizeRadioText(getTownBaseName(e.city));
   return city&&[city,...Object.keys(towns).filter(k=>towns[k]===city)].some(t=>destination===t||destination.startsWith(t+' '));
  });
  const targets=pairs.filter(({e,v})=>cards.includes(e)&&(moving?v.phase==='TRAVEL'&&!v.staged:/na miejscu/.test(n)?v.phase==='ONSITE':true)&&(!/wszystki\w* (?:zastep\w* )?osp\b/.test(n)||/OSP/.test(v.unitName)));
  checkCommand(targets.length,'Brak pasujących zastępów. Podaj numer karty lub nadaj na radiu zdarzenia.');
  checkCommand(new Set(targets.map(x=>x.e.id)).size===1,'Kilka zdarzeń. Podaj numer karty lub wybierz radio zdarzenia.');
  const e=targets[0].e;
  dispatchLine(channel,currentCountyCallsign,'Zastępy • ID '+e.id,text,true);
  const hint=text.match(/(?:dojazd|wjazd|od strony|przez|objazd).*/iu)?.[0]?.replace(/[.!]+$/,'');
  targets.forEach(({v},i)=>{
   v.deskNote5=text.slice(0,240);
   if(road)v.access6=hint||v.deskNote5;
   v.order6={main,road,at:Date.now()+1000+i*2500,ack:i===0&&hint?'przyjąłem, '+hint+'.':['przyjąłem.','zrozumiałem.','przyjąłem informację.'][i%3]};
   if(scheduled)setReport6(v,timer,main);
  });
  return null;
 }
 if(!scheduled&&!pairs.some(({v})=>v.address6))return;
 const named=explicitGroupTargets(text);
 const match=p=>named.some(t=>t.vehicle.id===p.v.id);
 if(scheduled){
   const target=named.length?pairs.find(match):pairs.find(p=>p.v.id===known)||(!main&&pairs.find(p=>p.v===incidentLead(ev)))||(pairs.length===1&&pairs[0]);
   checkCommand(target&&named.length<=1,'Wskaż jeden zastęp do meldunku.');
   setReport6(target.v,timer,main);
   return answer(target,'Przyjąłem, zgłoszę się o '+formatGameTime(target.v.report6.at)+'.');
 }
 const waiting=pairs.filter(p=>p.v.phase==='TRAVEL'&&p.v.address6?.until>Date.now());
 const target=waiting.find(p=>p.v.id===known&&p.v.address6.stage===2&&n.startsWith(normalizeRadioText(getTownBaseName(p.e.city))+' '))||waiting.find(p=>named.length?match(p):p.v.id===known)||(!named.length&&waiting.length===1&&(!main||!known)&&waiting[0]);
 if(!target||text.includes('?'))return;
 const {e,v}=target,a=v.address6;
 if(/\b(?:zglaszam|slucham|nadaj|mow|podaj|jestem|prosze mowic)\b/.test(n)){
   a.stage=2;a.until=Date.now()+60000;
   return answer(target,'Wyjazd do zdarzenia, potwierdź mi jeszcze adres.');
 }
 if(/\b(?:zawroc|odwol|wracaj|zmiana dyspozycji|zadysponuj|ile|kto|kiedy|gdzie)\b/.test(n))return;
 const street=normalizeRadioText(e.street).replace(/^ul /,'');
 const town=normalizeRadioText(getTownBaseName(e.city));
 const number=street.match(/\b\d+[a-z]?$/)?.[0];
 const streetName=street.replace(/\s*\d+[a-z]?$/,'');
 const hasStreet=streetName&&n.includes(streetName);
 if(!hasStreet&&!(town&&n.includes(town))&&!/jak (?:w|na) (?:karcie|terminalu|tablecie|e remizie)|adres (?:bez zmian|zgodny)/.test(n))return;
 if(number&&/\b\d+[a-z]?$/.test(n)&&!n.endsWith(' '+number)&&n!==number)return answer(target,'Na terminalu mam '+getSafePlace(e)+'. Potwierdź numer.');
 delete v.address6;v.deskNote5=text.slice(0,200);
 return answer(target,'Przyjąłem, wyjeżdżamy.');
}
function setReport6(v,timer,main){
 const mins=({piec:5,dziesiec:10,kwadrans:15,pol:30})[timer[1]]??Number(timer[1])*(timer[2]?.startsWith('godz')?60:1);
 checkCommand(mins>0&&mins<=1440,'Podaj czas od 1 do 1440 minut.');
 v.report6={at:simClockSeconds+60*mins,main};
}

// Odpowiedź na prośbę o adres ma pierwszeństwo przed wyszukiwaniem nazwy OSP.
function ospLocation81(q,text,selected){
 const channel=q.op==='radio'?selected:null,key=channel?'event:'+channel.id:'main';
 const n=normalizeRadioText(text),now=Date.now();
 if(!n||text.includes('?')||/\b(?:mieszkanie|pietro|lokal|klatka|gdzie|ile|kto|czy|kiedy|podaj|zawroc\w*|odwol\w*|przedyspon\w*|wszystki\w*|status|obsad\w*|drugim|dwoma|dojazd|wjazd|zmiana dyspozycji|za \d+ minut\w*)\b/.test(n))return;
 const ack=radioAck(text)||/^(?:zglaszam sie|slucham|nadaj|nadawaj|mow|jestem)$/.test(n);
 const incident=/\b(?:pozar\w*|pali sie|wypad\w*|koliz\w*|zadym\w*|zalani\w*|drzew\w*|wyciek\w*|plam\w*|alarm\w*|szerszen\w*|gniazdo|traw\w*|pomoc|adres)\b/.test(n);
 if(!ack&&!incident&&!/\d/.test(n)&&!ospDispatchQuestions.size&&!events.some(e=>e.vehicles.some(v=>v.address6)))return;
 const last=radioLastSender.get(key),recent=now-last?.at<180000?last.id:null;
 const prior=q.pa?.until>now?q.pa.last:null;
 const active=[];
 for(const e of events){
  if(e.status!=='ACTIVE'||e.type==='PZR'||e.plannedOuting||e.regionalTrip||channel&&channel!==e)continue;
  for(const v of e.vehicles){
   if(v.detachedReturn||v.awaitAlarm||!['PREP','TRAVEL'].includes(v.phase))continue;
   const unit=unitsOSP.find(u=>u.name===v.unitName);
   if(!unit)continue;
   const ask=ospDispatchQuestions.get(unit.name);
   const prep=ask?.v===v&&ask.ev===e&&['call','address'].includes(ask.stage);
   const waiting=prep||v.address6?.until>now;
   const town=normalizeRadioText(getTownBaseName(e.city)),street=normalizeRadioText(e.street).replace(/^ul /,'');
   const road=street.replace(/(?:^| )\d+[a-z]?$/,'').trim();
   const body=n.replace(/^(?:lublin )?(?:998|98) /,'');
   const has=s=>s&&(' '+body+' ').includes(' '+s+' ');
   const location=!!(has(town)||has(road)||has(street)&&/[a-z]/.test(street));
   active.push({e,v,unit,ask,prep,waiting,location,town,road,street});
  }
 }
 if(!active.length)return;
 const explicit=(isDistrictDesk&&/^(?:[789]) \d{2}\b/.test(n))||/^(?:osp |jrg |[0-9]{3} (?:l )?[0-9]{2}\b|[1-6] [1-9]\d\b)/.test(n);
 const named=explicitGroupTargets(text);
 const eligible=active.filter(p=>p.waiting||p.location&&(incident||/\d/.test(n)));
 const match=eligible.filter(p=>p.location&&(p.waiting||incident&&p.v.askedPrep6&&(p.v.id===recent||p.v.id===prior)));
 let pair;
 if(!explicit){
  pair=match.find(p=>p.v.id===recent)||match.find(p=>p.v.id===prior)||(match.length===1?match[0]:null);
  if(!pair&&!named.length)pair=eligible.find(p=>p.v.id===recent)||eligible.find(p=>p.v.id===prior)||(!recent&&eligible.length===1?eligible[0]:null);
 }
 if(!pair&&named.length===1)pair=eligible.find(p=>p.v.id===named[0].vehicle.id);
 if(!pair)return;
 const {e,v,unit,ask,prep,waiting,location,street}=pair;
 const say=body=>{
  const label=radioVehicleLabel(v.id);
  dispatchLine(channel,currentCountyCallsign,label,text,true);
  dispatchLine(channel,label,currentCountyCallsign,body,false);
  rememberRadioSender(key,v.id);return {last:v.id,event:e.id,until:now+120000};
 };
 if(ack&&waiting){
  if(prep){ask.contactEstablished=true;ask.stage='address';ask.next=now+40000;}
  if(v.address6){v.address6.stage=2;v.address6.until=now+65000;}
  return say((opoleNumber(v.id)?opoleSpoken(v.id):ospRadioName(unit))+', potwierdź mi jeszcze adres zdarzenia.');
 }
 if(!location&&!incident&&!/^(?:jak na (?:tablecie|terminalu)|adres zgodny|jak w karcie)$/.test(n))return;
 const number=street.match(/(?:^| )(\d+[a-z]?)$/)?.[1];
 const spoken=n.replace(/^(?:lublin )?(?:998|98) /,'').replace(/^\d{3} (?:l )?\d{2} /,'').match(/\b\d+[a-z]?\b/)?.[0];
 if(spoken&&(!location||number&&spoken!==number))return say('Na terminalu mam '+getSafePlace(e)+'. Potwierdź proszę adres.');
 if(!location&&!waiting)return;
 if(prep&&ospExtraWarranted(e)&&!channel&&v.phase==='PREP'&&location&&incident){
  // Zachowaj możliwość zaproponowania drugiego pojazdu.
  const offer=ospExtraCandidates(ask).find(x=>ospExtraCrew(ask,x));
  if(offer){
   v.secondOffer={id:offer.id,until:simClockSeconds+1800};ask.stage='offer';ask.offer=offer;ask.next=now+40000;
   return say('Przyjąłem, '+getSafePlace(e)+'. Mamy też obsadę na '+offer.id+'. Wysłać oba?');
  }
 }
 if(prep)ospDispatchQuestions.delete(unit.name);
 delete v.address6;delete v.alarmQuestionAt;v.askedPrep6=true;v.deskNote5=text.slice(0,200);
 return say('Przyjąłem, '+getSafePlace(e)+'. '+(v.phase==='TRAVEL'?'Jesteśmy w drodze.':'Przygotowujemy wyjazd.'));
}

// Rozróżnij adresata wypowiedzi od OSP wymienionej w jej treści.
function leadTraffic861(q,text,selected){
 const n=normalizeRadioText(text),channel=q.op==='radio'?selected:null;
 if(!n||/^(?:wszyst|do wszyst|zadysponuj|wyslij|odwol|zawroc|przedyspon|wyjedzcie)/.test(n))return;
 const code=n.match(/^(?:(?:lublin )?(?:998|98) (?:dla )?|dla |do )?(?:30)?([1-6]) (?:l )?(\d\d)(?: |$)/);
 const key=channel?'event:'+channel.id:'main',last=radioLastSender.get(key);
 const id=code?'30'+code[1]+'[L]'+code[2]:last&&Date.now()-last.at<120000?last.id:null;
 const e=channel||events.find(event=>event.status==='ACTIVE'&&id&&incidentLead(event)?.id===id);
 if(!e||e.status!=='ACTIVE'||e.type==='PZR'||e.regionalTrip||e.plannedOuting)return;
 const v=incidentLead(e);
 if(!v||code&&v.id!==id)return;
 const body=code?n.slice(code[0].length):n;
 if(!body||/^(?:wyslij|zadysponuj|odwol|zawroc|wracaj|przedyspon|wyjedzcie|wszystkie|do wszystkich)\b/.test(body))return;
 if(!code&&/^(?:osp |jrg |\d+ )/.test(body)&&!/(?:ma mozliwosc|moga wyjechac|ma wyjechac|moge wyslac)/.test(body))return;
 let reply=proposal861(e,body);
 if(!reply&&code&&/kontakt|lacznosc|co z|za ile|kiedy|jak daleko|gdzie/.test(body)){
  const unit=mentioned861(e,body);
  if(unit){
   const peer=activeSupportVehicles(e).find(x=>x.unitName===unit&&x.phase==='TRAVEL');
   if(peer&&/kontakt|lacznosc/.test(body)&&!spoke861(e,peer))reply='Jeszcze nie mieliśmy kontaktu. Według karty dojadą za '+eta861(peer)+'.';
   else reply=contact861(e,v,body);
  }
 }
 if(!reply)return;
 const label=radioVehicleLabel(v.id);
 dispatchLine(channel,currentCountyCallsign,label,text,true);
 dispatchLine(channel,label,currentCountyCallsign,reply,false);
 rememberRadioSender(key,v.id);
 v.dialogue=[...(v.dialogue||[]),{question:text.slice(0,250),reply}].slice(-12);
 return {last:v.id,event:e.id,until:Date.now()+120000};
}

async function watchOrder88(q,text,channel){
 const n=normalizeRadioText(text).replace(/^(?:lublin )?(?:998|98) (?:dla )?/,'').replace(/^dla /,'');
 if(!n||text.includes('?')||/wszystk|odwol|status|ile |za ile|czy |gdzie|wroc|sygnal|powtorz/.test(n))return;
 const pool=[];
 for(const e of events)for(const v of e.vehicles)if(v.phase==='RETURN'&&!v.reliefFor&&!v.dutyOfficer)pool.push({e,v});
 if(!pool.length)return;
 const ids=n.match(/\b(?:karta|karte|karty|karcie|zdarzenie|zdarzenia|id)(?: nr| numer)? (\d+)\b/);
 const matches=pool.filter(({v})=>[v.id,v.id.replace('[L]','-'),code88(v)].map(normalizeRadioText).some(s=>s&&(n===s||n.startsWith(s+' '))));
 const named=matches.length?matches:pool.filter(({v})=>ospOnCard861(v)&&[label88(v),label88(v).slice(4)].some(x=>(' '+n+' ').startsWith(' '+normalizeRadioText(x)+' ')));
 const pair=named.length===1?named[0]:!named.length&&ids?pool.find(p=>p.v.askCard88>Date.now()&&p.v.id===q.pa?.last):null;
 if(!pair)return;
 const {e,v}=pair,who=radioVehicleLabel(v.id);
 const answer=msg=>{
  dispatchLine(channel,currentCountyCallsign,who,text,true);dispatchLine(channel,who,currentCountyCallsign,msg,false);
  rememberRadioSender(channel?'event:'+channel.id:'main',v.id);
  return {last:v.id,until:Date.now()+120000};
 };
 if(!ids&&!/wyjazd|jedzcie|dyspon|do zdarzenia/.test(n))return;
 const validDest=x=>x&&x!==e&&x.status==='ACTIVE'&&!x.regionalTrip&&!x.plannedOuting&&x.type!=='PZR'&&!x.closure;
 const choices=events.filter(validDest);
 const dest=channel||(ids?choices.find(x=>x.id===+ids[1]):choices.length===1?choices[0]:null);
 if(!validDest(dest)||ids&&dest.id!==+ids[1]){
  v.askCard88=Date.now()+120000;return answer('Zgłaszam się. Podaj numer aktywnej karty.');
 }
 const home=unitExactLocations[v.unitName],car=gearProfile(v.id,v.unitName);
 const free=()=>validDest(dest)&&car&&!withdrawn(car)&&v.phase==='RETURN'&&!v.reliefFor&&!v.dutyOfficer&&!getActivePzrForVehicle(v.id)&&!events.some(x=>x.vehicles.some(z=>z!==v&&z.id===v.id&&z.phase!=='DONE'&&!(x===dest&&z.awaitAlarm)))&&(v.phase==='RETURN'||car.status==='green'&&!plannedOutings.some(o=>o.vehicleId===v.id&&['departed','returning'].includes(o.state))&&(!staffLimit(v.unitName)||staffFree(v.unitName)>=staffCrew(v)));
 if(!free()||!home)return answer('Sprawdź dostępność zastępu.');
 const path=v.returnGeometry||[],f=Math.max(0,Math.min(1,1-v.returnTime/Math.max(1,v.returnRouteSeconds)));
 const i=f*(path.length-1),k=Math.floor(i),from=v.phase==='DONE'?[home.lat,home.lng]:path[k]?.map((x,j)=>x+((path[k+1]||path[k])[j]-x)*(i-k));
 if(!from||![...from,dest.lat,dest.lng].every(Number.isFinite))return answer('Brak pozycji do wyznaczenia trasy.');
 let out,back;
 try{[out,back]=await Promise.all([getRoadRouting(...from,dest.lat,dest.lng,true),getRoadRouting(dest.lat,dest.lng,home.lat,home.lng,true)])}catch{}
 if(!free()||!out?.durationSec||!back?.durationSec||!out.coordinates?.length||!back.coordinates?.length)return answer('Nie potwierdzam wyjazdu. Sprawdź trasę i przydział.');
 const t=Math.max(1,Math.round(out.durationSec)),r=Math.max(1,Math.round(back.durationSec));
 const next={...car,gear:v.gear,specialistKind:v.specialistKind,unitName:v.unitName,obsada:v.obsada,phase:'TRAVEL',travelOrigin:from,travelTime:t,baseRouteSeconds:t,travelGeometry:out.coordinates,returnTime:r,returnRouteSeconds:r,returnGeometry:back.coordinates,confirmedOspCrew:true,brief88:true,addressChecked:true,askedPrep6:true,reassignedFromRoute:true,depart6:Date.now()};
 delete v.watch88;v.phase='DONE';v.returnTime=0;if(!v.base83)v.base83=false;v.nextCard88=dest.id;
 dest.vehicles=dest.vehicles.filter(x=>x.id!==v.id);dest.vehicles.push(next);car.status='orange';dest.needsReplacement=false;
 for(const x of [e,dest]){x.revision=(x.revision||0)+1;log8(x,v.id,'Przedysponowanie do karty '+dest.id)}
 return answer('Przyjąłem, jedziemy. '+getSafePlace(dest)+'.');
}

// Operacje międzykomendowe. Wywoływane wyłącznie przez moduł koordynacji serwera.
function kwFleet(){
 return [...unitsPSP,...unitsOSP].flatMap(u=>!unitExactLocations[u.name]?[]:
   (staffLimit(u)&&staffFree(u.name)<1?[]:u.vehicles.filter(car=>ospExtraAvailable(car)&&Number(car.obsada)>0).map(car=>({u,car}))));
}
// Jedna prognoza na numer zmiany. Timery i zdarzenia pozostają w czasie lokalnej komendy.
function kwSky(){
 return {weather:currentWeather,season:selectedSeasonOverride,day:getSimulationClockParts().date.getTime(),
         seconds:simClockSeconds,episode:activeWeatherEpisode};
}
function kwLead(){
 if(!window.kwFollower)return;
 window.kwFollower=false;
 if(!activeWeatherEpisode)scheduleAutomaticWeatherChange();
}
function kwFollow(sky){
 window.kwFollower=true;
 clearTimeout(weatherRefreshTimeoutId);
 const old=activeWeatherEpisode,src=sky.episode;
 const change=selectedSeasonOverride!==sky.season||currentWeather.season!==sky.weather.season;
 if(change&&regional.follow813)regional.follow813=regional.follow813.filter(o=>!o.data.wx87&&!o.data.issue87);
 selectedSeasonOverride=sky.season;
 const day=new Date(sky.day);
 day.setDate(day.getDate()-Math.floor(simClockSeconds/86400));
 simClockBaseDate=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
 if(old&&(!src||src.kind!==old.kind||old.kwId!==src.kwId)){
  if(old.started&&!change)stormTail813(old);
  if(old.id&&old.zones)wxClosed87(old,change||!old.started);
  activeWeatherEpisode=null;
 }
 currentWeather={...sky.weather};
 let replan=change||!!old!==!!src;
 if(src){
  const shift=simClockSeconds-sky.seconds;
  if(!activeWeatherEpisode){
   const zones=isDistrictDesk?opoleZones:[['Niemce','Wólka'],['Garbów','Jastków'],['Konopnica','Lublin'],['Bełżyce','Borzechów'],['Bychawa','Krzczonów']];
   activeWeatherEpisode={id:regional.wxSeq87=(regional.wxSeq87||0)+1,kwId:src.kwId,kind:src.kind,
    local87:src.local87,zones:src.local87?outingPick(zones).slice(0,src.degree===1?1:2):[],
    changes:[],used87:[],count87:0,next87:Math.max(simClockSeconds+60,src.startGame+shift+120)};
  }
  const x=activeWeatherEpisode,began=src.started&&!x.started,changed=x.degree!==src.degree;
  Object.assign(x,{degree:src.degree,started:src.started,startGame:src.startGame+shift,endGame:src.endGame+shift,
   durationMinutes:src.durationMinutes,icon:src.icon,gust:src.gust,endsAt:src.endsAt,review87:src.review87==null?undefined:src.review87+shift});
  windArea848(x,src.scope848);
  if(src.local87)currentWeather.alert87=x.id;
  if(changed||began){
   if(changed&&!src.started&&src.kind==='burza')deskCall('weather','Ostrzeżenie o burzy od '+wxTime87(x.startGame)+'. Proszę potwierdzić przyjęcie.');
   notice87(x,(src.started?'Zjawisko w toku':'Ostrzeżenie od '+wxTime87(x.startGame))+' do '+wxTime87(x.endGame));
   replan=true;
  }
 }
 if(replan)scheduleNextAutoCPR(false);
}
async function kwDispatch(seed,ids,guard){
 const chosen=kwFleet().filter(x=>ids.includes(x.car.id));
 checkCommand(chosen.length===ids.length&&chosen.length>0,'Sprawdź dostępność i obsadę zastępów.');
 const units=[...new Set(chosen.map(x=>x.u))];
 const routes=await Promise.all(units.map(u=>getUnitProximityAsync(u.name,seed.city,seed.lat,seed.lng)));
 guard();
 const old=events.find(e=>e.kwGroup===seed.kwGroup&&e.status==='ACTIVE');
 const e=old||{...seed,id:Math.max(0,...events.map(x=>Number(x.id)||0))+1,time:getSimulationTimeOnly(),
  ewidYear:getSimulationClockParts().date.getFullYear(),regionalTrip:true,jrg:seed.kwJrg||units[0].name,
  remainingSeconds:seed.kwKind==='reserve'?900:240,firstArrived:false,radioLogs:[],services:{},vehicles:[],status:'ACTIVE'};
 const added=chosen.map(({u,car})=>{
   checkCommand(ospExtraAvailable(car)&&!e.vehicles.some(v=>v.id===car.id&&v.phase!=='DONE'),'Zastęp już zajęty.');
   const route=routes[units.indexOf(u)],sec=Math.max(5,Math.round(route.sec||60)),path=route.coordinates||[];
   const v={...car,kwKm:route.kmNum>0?(path.length>1?'':'≈ ')+route.km:'',specialistKind:seed.kwSpecial||null,unitName:u.name,phase:'PREP',prepTime:generateDeparturePrepSeconds(u.name),
    travelTime:sec,baseRouteSeconds:sec,returnTime:sec,returnRouteSeconds:sec,travelGeometry:path,
    returnGeometry:[...path].reverse(),staffCommander:staffCommander(commanderForVehicle(car.id))};
   if(unitsOSP.includes(u)){
    const reason=getOspTurnoutRefusal(u,v);
    checkCommand(!reason,u.name+' – '+reason+'. Wybierz inny zastęp.');
    v.confirmedOspCrew=true;
   }
   return v;
 });
 staffValidate(added);
 for(const v of added)if(v.confirmedOspCrew)takeOffer843(v);
 e.vehicles=e.vehicles.filter(v=>!ids.includes(v.id)).concat(added);
 if(!old)events.push(e);
 for(const {u,car} of chosen){
  car.status='orange';
  if(unitsOSP.includes(u))recordEremiza(e,u.name,car.id);
 }
 playOspAlarmRepeated(added);
 logToMainRadio('SKKW ➔ '+commandDesk,'Karta '+e.id+' • '+ids.join(', ')+'.');
 return e.id;
}
function kwWeather(){return activeWeatherEpisode}

function kwPlatoon(mode,id,operator){
 checkCommand(window.kwHuman&&currentCountyId==='lubelski','Pluton jest dostępny w Lublinie.');
 if(mode==='mobilize'){
  checkCommand(!state90().platoon?.active,'Pluton jest już aktywny.');
  invite90();
  checkCommand(state90().platoon?.active,'Brak trzech wolnych zastępów gaśniczych.');
 }else{
  const p=state90().platoon,e=events.find(x=>x.id===id);
  checkCommand(p?.active&&p.id===id&&(p.stage==='Oczekiwanie na SKKW'&&e?.status==='ACTIVE'||mode==='cancel'&&p.stage==='Kompletowanie'),'Pluton nie czeka na decyzję.');
  if(mode==='cancel'){p.active=false;p.stage='Powrót';if(e)triggerEventFinishAndReturn(e)}
  else p.stage='Rozkaz wyjazdu';
 }
 const p=state90().platoon;
 logToMainRadio('SKKW • '+operator,mode==='mobilize'?plan90(p):mode==='cancel'?'Odwołuję koncentrację.':'Wyjazd do '+p.target[0]+'. Potwierdź wyjazd w panelu Pluton.','#ffcc00',true,true);
}

function kwOptions834(){
 const p=regional.kw;
 return {units:unitsPSP.filter(u=>/^P?JRG/.test(u.name)&&unitExactLocations[u.name]).map(u=>u.name),
  inspection:p&&!['plan','end'].includes(p.state)?p.unit+' • '+kwLabel(p):'',
  groups:isDistrictDesk?[]:Object.entries(localGroups).map(([id,g])=>[id,g.name]),places:isDistrictDesk?[]:regionalCities.map(x=>x[0])};
}
function kwOrder834(q,operator){
 checkCommand(window.kwHuman);
 const opt=kwOptions834(),time=simClockSeconds;
 if(q.mode==='inspection'){
  checkCommand(!opt.inspection&&opt.units.includes(q.unit),'Sprawdź dostępność jednostki.');
  const day=Math.floor((time-28800)/86400);
  checkCommand(time>=day*86400+28800&&time<=day*86400+50400,'Inspekcja JRG • rozpoczęcie od 08:00 do 14:00 czasu gry.');
  checkCommand(!events.some(e=>e.status==='ACTIVE'&&e.vehicles.some(v=>v.unitName===q.unit&&v.phase!=='DONE')),'Jednostka prowadzi działania.');
  regional.kw={day,unit:q.unit,start:time,state:'plan',duration:3600,orderedBy:operator};
  kwTick();
 }else{
  checkCommand(!regional.notice&&opt.groups.some(([id])=>id===q.group)&&opt.places.includes(q.place),'Sprawdź grupę, cel i wcześniejszą dyspozycję.');
  const [city,county,lat,lng]=regionalCities.find(x=>x[0]===q.place),kind=q.group,now=Date.now();
  regional.notice={kind,city,county,lat,lng,desc:localGroups[kind].desc,key:String(now),expires:now+regionalDecisionMs};
  if(regionalGroupReturning(kind))regional.notice.waitingForReturn=true;
 }
 logToMainRadio('SKKW • '+operator,q.mode==='inspection'?'Inspekcja • '+q.unit:localGroups[q.group].name+' → '+q.place,'#ffcc00',true,true);
}

function kwDistance843(unit,seed){
 const p=getUnitProximity(unit,seed.city,seed.lat,seed.lng);
 return p.hasLocation?p.km+' w linii prostej • ':'';
}
function kwSpecial(k,seed){
 const g=Object.hasOwn(localGroups,k)&&localGroups[k];
 checkCommand(!!g,'Nieznana grupa.');
 const ids=g.codes.map(code=>'30'+g.jrg+'[L]'+code);
 const fleet=kwFleet().filter(x=>ids.includes(x.car.id));
 return {name:g.name,rows:fleet.map(({u,car})=>[car.id,(seed?kwDistance843(u.name,seed):'')+u.name+' • '+car.id+' '+car.name+' • '+car.obsada+' os.'])};
}
function kwMapState841(){return {events,unitExactLocations}}

// 8.47 • polecenia w obrębie jednej komendy i jednej zmiany.
function firstEngine847(u){
 const list=u.vehicles.filter(v=>!withdrawn(v)&&/^G(?:C|L)?BA/i.test(v.name));
 return list.find(v=>/^(302|303)\[L\]25$/.test(v.id))||list[0];
}
function location847(cards,n){
 const key=t=>normalizeRadioText(t).replace(/^(ulica|ul|al|aleja) /,'');
 const has=t=>t&&(' '+n+' ').includes(' '+t+' ');
 const rows=cards.map(e=>{
  const city=key(getTownBaseName(e.city)),full=key(e.street),street=full.replace(/(?:^| )\d+[a-z]?$/,'');
  const route=street&&has(street)?street:has(city)?city:'';
  const after=route?(' '+n+' ').split(' '+route+' ').at(-1).trim():'';
  const num=after.match(/^(?:(?:numer|nr|pod) )?(\d+[a-z]?)\b/)?.[1];
  return {e,city,street,full,num,route};
 });
 const id=n.match(/\b(?:kart[aye]|karcie|id|zdarzeni[ae]) (?:nr |numer )?(\d+)\b/);
 if(id)return cards.filter(e=>e.id===+id[1]);
 let list=rows.filter(x=>x.route);
 if(list.some(x=>x.street&&has(x.street)))list=list.filter(x=>x.street&&has(x.street));
 if(list.some(x=>has(x.city)))list=list.filter(x=>has(x.city));
 return list.filter(x=>!x.num||x.full===x.num||x.full.endsWith(' '+x.num)).map(x=>x.e);
}
function support850(e,n){
 const enough=/\b(?:wy)?starcz\w*|\bdacie rade\b|\bporadzicie sobie\b/.test(n);
 const more=/potrzeb|doslac|dysponowac jeszcze|podeslac|poslac jeszcze/.test(n);
 if(!enough&&(!more||!/sis|sil[ya]|srodk|wsparci|pomoc|zastep|woz|auto/.test(n)))return;
 if(/nie potrzeb|nie dos|nie podsy|odwol|zawroc/.test(n))return;
 if(/hydrant|wod[ayęe]|zasilani|czerpani|dowozen|pian|paliw|sorbent|ludzi|osob|ratownik|aparato|pradu|minut|czasu|polic|zrm|karet|butl|weza|wezy/.test(n))return;
 if(!/\b(?:sis|sil[ya]|srodk\w*|pomoc\w*|wsparci\w*|zastep\w*|woz\w*|aut\w*|sredni\w*|ciezk\w*|g[cl]?ba\w*|sh|sd|osp|jrg|drabin\w*|podnosnik\w*|jada|jedzie|drodze|dacie|poradzicie)\b/.test(n)&&! /^(?:to |czy |tyle |wam )?(?:wy)?starcz\w*$/.test(n))return;
 if(!e||e.status!=='ACTIVE')return 'Powtórz, do którego zdarzenia?';
 const cars=activeSupportVehicles(e).filter(x=>!x.dutyOfficer&&!x.toPoint&&!x.staged&&!cargo87(x));
 if(!incidentLead(e))return 'Jeszcze dojeżdżamy. Po rozpoznaniu podam, czego potrzeba.';
 const ok=msg=>(enough?'Tak, ':'Nie, ')+msg;
 const missing=msg=>(enough?'Nie. ':'Tak. ')+msg;
 if(e.contained||e.overhaul||e.falseAlarmDetected||e.closure||e.finding)return ok('na miejscu wystarczymy.');
 if(!e.reconReport)return 'Nie wiem jeszcze. Trwa rozpoznanie, zaraz dam znać.';
 const farm=farmReport921(e);
 if(farm)return farm.sufficient?ok(farm.reason.charAt(0).toLowerCase()+farm.reason.slice(1)):missing(farm.reason);
 const on=cars.filter(x=>x.phase==='ONSITE');
 const sent=cars.filter(x=>x.phase==='TRAVEL'||x.phase==='PREP');
 const trial={...e,vehicles:cars.map(x=>({...x,notified861:e.id}))};
 const pending=reinforcementStatus(trial);
 if(pending.startsWith('Nadal potrzebne'))return missing(pending.split('.')[0]+'.');
 const check=evaluateTacticalForces(trial);
 if(!check.sufficient){
  if(windJob848(e)==='lift')return missing('Potrzebuję jeszcze podnośnika albo drabiny.');
  return missing(detailedSupport(trial,cars));
 }
 const gap=e.waterSupply?.resolved||e.flow90?.ready?0:waterGap(trial,true);
 if(gap)return missing(gap>2?'Potrzebuję jeszcze cysterny albo dwóch ciężkich.':gap===2?'Podeślij jeszcze ciężki do dowożenia wody.':'Podeślij jeszcze jeden gaśniczy do dowożenia wody.');
 if(pending.startsWith('Wsparcie na miejscu'))return ok('wystarczymy. ')+pending;
 if(pending.startsWith('Czekamy na'))return ok('czekamy na dojazd.');
 if(!sent.length||evaluateTacticalForces({...e,vehicles:on}).sufficient&&!waterGap(e)&&!pending)return ok('wystarczymy na miejscu.');
 if(sent.some(x=>x.phase==='PREP'))return ok('jeśli zadysponowane zastępy dojadą, wystarczymy. Część jeszcze nie wyjechała.');
 return ok(sent.some(x=>/^GBA/i.test(x.name))&&sent.some(x=>/^GCBA/i.test(x.name))?'średni i ciężki wystarczą.':'z tymi, co jadą, wystarczymy.');
}
function forces847(e){
 if(!e)return 'Podaj numer karty.';
 if(e.contained||e.overhaul||e.falseAlarmDetected)return 'Nie, na tę chwilę siły wystarczają.';
 const traffic=activeSupportVehicles(e);
 if(!traffic.some(v=>v.phase==='ONSITE'))return 'Jesteśmy w drodze. Potrzeby podam po rozpoznaniu.';
 const wind=spill849(e,traffic)||windForces848(e,traffic);
 if(wind)return (wind.sufficient?'Nie. ':'Tak. ')+wind.reason;
 const pending=reinforcementStatus(e);
 if(pending)return (/Nadal potrzebne/.test(pending)?'Tak. ':'Nie, na tę chwilę wystarczy. ')+pending;
 const enough=evaluateTacticalForces({...e,vehicles:traffic}).sufficient;
 const need=radioNeeds(e)||'';
 if(!enough||waterGap(e)||/potrzebuj|prosze o|brakuje/.test(normalizeRadioText(need))){
  const detail=/potrzebuj|prosze o|brakuje|dysponuj/.test(normalizeRadioText(need))?need:waterGap(e)?'Proszę o dodatkowy zastęp do dowożenia wody.':detailedSupport(e,traffic);
  return 'Tak. '+(detail||'Potrzebujemy dodatkowego zastępu.');
 }
 return traffic.some(v=>v.phase!=='ONSITE')?'Nie, z jadącymi zastępami wystarczymy.':'Nie, siły i środki wystarczają.';
}
async function radio847(q,raw,channel){
 const n=normalizeRadioText(raw);
 const active=events.filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&e.type!=='PZR');
 const cards=active.filter(e=>!e.regionalTrip&&!e.closure);
 const scope=channel?[channel]:active;
 const last=q.pa?.until>Date.now()&&q.pa.until<=Date.now()+121000?q.pa:null;
 const prefix=n.match(/^(?:(?:lublin|opole|pulawy|lubartow|krasnik|ryki|swidnik|leczna) )?(?:998|98) (?:dla )?/);
 let body=n.slice(prefix?.[0].length||0).replace(/^(?:dla|wywoluje) /,'');
 const speak=(who,msg,event,extra={})=>{
  if(event&&who&&incidentLead(event)?.id===who){
   event.history850=[...(event.history850||[]),{at:simClockSeconds,question:raw.slice(0,250),answer:msg.slice(0,350)}].slice(-30);
  }
  const name=who?radioVehicleLabel(who):'Radio';
  dispatchLine(channel,currentCountyCallsign,name,raw,true);
  dispatchLine(channel,name,currentCountyCallsign,msg,false);
  if(who)rememberRadioSender(channel?'event:'+channel.id:'main',who);
  return {last:who,event:event?.id,until:Date.now()+120000,...extra};
 };
 const question=raw.includes('?')||/\b(?:czy|mozna|mozemy|mog[eal]|kto|gdzie|kiedy|jaki|macie|potrzebujecie)\b/.test(n);
 const force=/\b(?:sis|sil[ya]|srodki|wsparci[a-e]|pomoc[y]?)\b/.test(n)&&/potrzeb|dodatkow|wystarcz|starcz|doslac|wiecej/.test(n)||/w drodze.*wystarcz|jada.*wystarcz/.test(n);
 const group=body.match(/^(?:do )?wszystk\w* (?:jednost\w*|zastep\w*|woz\w*) (?:jadac\w*|w drodze) (?:do|na) (.+?) (dojazd|wjazd|wjezdzajcie|kierujcie|uwaga|zachowajcie) (.+)$/);
 if(group&&!question){
  const decl=x=>normalizeRadioText(x).replace(/(?:iego|ego|ia|ach|ow|ie|a|o|u|y|i|e)$/,'');
  const des=group[1],matches=scope.filter(e=>decl(getTownBaseName(e.city))===decl(des)||location847([e],des).length);
  if(matches.length!==1)return speak(null,'Podaj jednoznacznie miejscowość i numer karty.');
  const e=matches[0],rolling=e.vehicles.filter(v=>v.phase==='TRAVEL'&&!v.detachedReturn&&!v.staged);
  if(!rolling.length)return speak(null,'Brak zastępów w drodze do tej karty.');
  const note=raw.slice(raw.toLocaleLowerCase('pl').search(/dojazd|wjazd|wjeżdżajcie|wjezdzajcie|kierujcie|uwaga|zachowajcie/)).replace(/[<>]/g,'');
  for(const v of rolling)v.access6=note;
  log8(e,commandDesk,note+' • '+rolling.map(v=>v.id).join(', '));
  dispatchLine(channel,currentCountyCallsign,rolling.map(v=>v.id).join(', '),raw,true);
  for(const v of rolling)dispatchLine(channel,radioVehicleLabel(v.id),currentCountyCallsign,'Przyjąłem.',false);
  return {last:rolling[0].id,event:e.id,until:Date.now()+120000};
 }
 body=body.replace(/^(?:pierwszy|pierwszowyjazdowy) (?:z )?(?:dwojki|dwójki)\b/,'pierwszy 2').replace(/^(?:pierwszy|pierwszowyjazdowy) (?:z )?trojki\b/,'pierwszy 3');
 const first=body.match(/^(?:pierwsz\w* (?:wyjazd\w* )?(?:z )?(?:jrg )?([23])|(?:jrg )?([23]) (?:pierwsz\w*))(?: |$)/);
 if(first&&!isDistrictDesk){
  const u=paUnit(first[1]||first[2]),car=u&&firstEngine847(u);
  if(car)body=car.id.replace('[L]',' ')+' '+body.slice(first[0].length);
 }
 const follow=Array.isArray(last?.pick847?.ids)&&Array.isArray(last?.pick847?.cards)&&/^(?:numer |nr |pod |karta |id )?\d+[a-z]?$/.test(n);
 let targets=follow?last.pick847.ids.slice(0,30).map(id=>{
  const unit=[...unitsOSP,...unitsPSP].find(u=>u.vehicles.some(v=>v.id===id));
  const vehicle=unit?.vehicles.find(v=>v.id===id);return vehicle?{unit,vehicle}:null;
 }).filter(Boolean):explicitGroupTargets(body);
 const direct=/^(?:udaj(?:cie)? sie|jedz(?:cie)?|kieruj(?:cie)? sie|wyjazd|wyjezdzaj(?:cie)?|przedyspon\w*|zmiana adresu)\b/.test(body);
 if(!follow&&direct&&last?.last&&(!targets.length||targets[0].i>0))targets=[];
 if(!targets.length&&last?.last&&(direct||getReturningVehicleState(last.last)&&location847(cards,body).length)){
  const unit=[...unitsOSP,...unitsPSP].find(u=>u.vehicles.some(v=>v.id===last.last));
  const vehicle=unit?.vehicles.find(v=>v.id===last.last);
  if(vehicle)targets=[{unit,vehicle,i:0,len:0}];
 }
 const target=targets[0]?.vehicle.id;
 const busy=(e,t)=>e.vehicles.filter(v=>!v.detachedReturn&&['TRAVEL','PREP','ONSITE'].includes(v.phase)&&(t.byStation?v.unitName===t.unit.name:v.id===t.vehicle.id));
 const source=target?scope.find(e=>busy(e,targets[0]).length):channel||active.find(e=>e.id===last?.event||e.vehicles.some(v=>v.id===last?.last&&v.phase==='ONSITE'));
 const lead=source&&incidentLead(source);
 const who=target||lead?.id;
 const current=source||(!target&&active.find(e=>e.vehicles.some(v=>v.id===radioLastSender.get('main')?.id&&v.phase==='ONSITE')&&Date.now()-radioLastSender.get('main')?.at<120000));
 if(current&&targets.length<=1){
  const leader=incidentLead(current);
  const answer=(!target||target===leader?.id||targets[0]?.byStation&&leader?.unitName===targets[0].unit.name)&&answer900(current,n,raw,leader);
  if(answer)return speak(leader.id,answer,current);
  const dialogue=await talk850(current,n,raw,leader);
  if(dialogue)return speak(leader.id,dialogue,current);
  const support=support850(current,n);
  if(support)return speak(incidentLead(current)?.id||target||incoming861(current)[0]?.id,support,current);
  const kdr=incidentLead(current);
  if(kdr&&!question&&!raw.includes('?')){
   const reply=promise849(current,n);
   if(reply)return speak(kdr.id,reply,current);
  }
  if(kdr&&current.reconReport&&/jak dlug|dlugosc|ile metr|ile drzew|jaka wysokosc|jak wysoko|powierzchni|rozmiar|wielkosc|ile arow|ile hektar/.test(n)&&sizeText849(current))
    return speak(kdr.id,sizeText849(current),current);
 }
 if(force&&source)return speak(lead?.id||who,forces847(source),source);
 if(lead&&(!target||target===lead.id)&&/co (?:tam )?ma(?:sz|cie) na miejscu|jak (?:tam )?sytuacja na miejscu/.test(n)){
  const status=source.contained?'Pożar opanowany.':source.developmentReport||source.reconReport||'Trwa rozpoznanie.';
  return speak(lead.id,status+(source.reconReport?' '+forces847(source):''),source);
 }
 if(first&&target&&!/jedzcie|dyspon|zawro|wyjazd/.test(body))return speak(target,code88(targets[0].vehicle)+', zgłaszam się.',source);
 if(!question&&!/\bnie\b/.test(n)&&source&&lead&&(!target||target===lead.id||targets[0].byStation&&lead.unitName===targets[0].unit.name)){
  if(/zostaw.*(?:jeden|jedna|1).*osp/.test(n)&&/reszt|pozostal/.test(n)&&/odeslij|odsyla|zwolnij/.test(n)){
   const osp=activeSupportVehicles(source).filter(v=>ospOnCard861(v)&&!v.specialistKind);
   if(!osp.length)return speak(lead.id,'Nie mamy zastępów OSP do pozostawienia.',source);
   const score=v=>100*Number(v===lead)+50*Number(v.phase==='ONSITE')+10*Number(/^G/.test(v.name))+Number(v.obsada||0);
   osp.sort((a,b)=>score(b)-score(a));
   for(const v of osp.slice(1))release847(source,v);
   return speak(lead.id,'Zostaje '+label88(osp[0])+'. '+(osp.length>1?'Pozostałe OSP odsyłam.':'To jedyny zastęp OSP.'),source);
  }
  const later=n.match(/(?:jak .*opanuj\w*|po opanowaniu\w*).*?(?:odeslij|zwolnij|odwolaj|zawroc) (?:mi )?(.+)/);
  if(later){
   const picks=explicitGroupTargets(later[1]).flatMap(t=>busy(source,t)).filter(v=>v!==lead);
   if(!picks.length)return speak(lead.id,'Powtórz kryptonim zastępu do odesłania.',source);
   source.release847=[...new Set([...(source.release847||[]),...picks.map(v=>v.id)])];
   log8(source,lead.id,'Odesłać po opanowaniu • '+source.release847.join(', '));
   commandTick847(source);
   return speak(lead.id,'Przyjąłem, po opanowaniu odeślę '+picks.map(label88).join(' i ')+'.',source);
  }
 }
 if(!target)return;
 const tail=follow?'':body.slice(targets.at(-1).i+targets.at(-1).len).trim();
 if(!follow&&targets.length===1&&isSimpleRadioCall(raw)&&!question&&!pendingRadioCalls?.get(channel?'event:'+channel.id:'main')?.items?.length&&/^(?:|zglos sie|zgloscie sie|dla (?:(?:lublin|opole|pulawy|lubartow|krasnik|ryki|swidnik|leczna) )?(?:998|98))$/.test(tail)&&(!channel||source)){
  const key=(channel?'event:'+channel.id:'main')+'|'+target;
  const prev=calls849.get(key),now=Date.now();
  if(prev)clearTimeout(prev.timer);
  const repeat=prev&&prev.until>now;
  const entry={until:now+60000};
  const label=radioVehicleLabel(target);
  dispatchLine(channel,currentCountyCallsign,label,raw,true);
  calls849.set(key,entry);
  const answer=()=>{
   if(calls849.get(key)!==entry)return;
   calls849.delete(key);
   if(channel&&(channel.status!=='ACTIVE'||!events.includes(channel)))return;
   dispatchLine(channel,label,currentCountyCallsign,'Zgłaszam się.',false);
   rememberRadioSender(channel?'event:'+channel.id:'main',target);
  };
  const roll=repeat?0:Math.random();
  if(roll<.55)answer();
  else if(roll<.94)entry.timer=setTimeout(answer,1500+Math.floor(Math.random()*3500));
  else entry.timer=setTimeout(()=>{if(calls849.get(key)===entry)calls849.delete(key)},60000);
  return {last:target,event:source?.id,until:now+120000};
 }
 if(calls849.size&&target){
  const key=(channel?'event:'+channel.id:'main')+'|'+target;
  clearTimeout(calls849.get(key)?.timer);calls849.delete(key);
 }
 if(!follow&&/^(?:i |oraz )?\d{1,3} (?:l )?\d{2}\b/.test(tail)&&/wyjazd|zawro|wracaj|odeslij/.test(tail))return speak(target,'Nie rozpoznałem wszystkich kryptonimów. Powtórz dyspozycję.',source);
 const denied=question||/\b(?:nie|bez|gdyby|mozliwe)\b/.test(tail);
 if(!denied&&/^(?:(?:prosze|mozecie|wszyscy) )?(?:zawro(?:c|ccie|cie|t)|zawracajcie|wroc(?:cie)?|wracajcie|powrot|do koszar|do remizy|do bazy)\b/.test(tail)&&!/(?:^| )po |jak /.test(tail)){
  const picks=targets.map(t=>scope.flatMap(e=>busy(e,t).map(v=>({e,v}))));
  if(picks.some(x=>!x.length||new Set(x.map(p=>p.e)).size!==1))return speak(target,'Sprawdź kryptonimy lub wskaż kartę. Nie odwołałem zastępów.',source);
  const items=[...new Map(picks.flat().map(x=>[x.v.id,x])).values()];
  dispatchLine(channel,currentCountyCallsign,items.map(x=>x.v.id).join(', '),raw,true);
  for(const {e,v} of items){
   const prep=v.phase==='PREP';release847(e,v);
   dispatchLine(channel,radioVehicleLabel(v.id),currentCountyCallsign,prep?'Przyjąłem odwołanie, zostajemy w jednostce.':'Przyjąłem, zawracamy.',false);
  }
  return {last:target,event:source?.id,until:Date.now()+120000};
 }
 if(!follow&&(targets.length>1||getReturningVehicleState(target)||/^(302|303)\[L\]25$/.test(target))&&/^(?:|zgloscie sie|zglos sie|na odbiorze|dla (?:lublin )?998)$/.test(tail)){
  dispatchLine(channel,currentCountyCallsign,targets.map(t=>t.vehicle.id).join(', '),raw,true);
  for(const t of targets)dispatchLine(channel,radioVehicleLabel(t.vehicle.id),currentCountyCallsign,(t.byStation?ospRadioName(t.unit):code88(t.vehicle))+', zgłaszam się.',false);
  rememberRadioSender(channel?'event:'+channel.id:'main',target);
  return {last:target,until:Date.now()+120000};
 }
 const explicit=/^(?:wyjazd|wyjezdzaj(?:cie)?|jedz(?:cie)?|udaj(?:cie)? sie|kieruj(?:cie)? sie|dysponuje|zmiana adresu|zmiana dyspozycji|przedyspon\w*)\b/.test(tail);
 const redirect=targets.every(t=>getReturningVehicleState(t.vehicle.id)||t.byStation&&t.unit.vehicles.some(v=>getReturningVehicleState(v.id))||active.some(e=>busy(e,t).some(v=>v.phase==='PREP'&&!v.awaitAlarm)));
 if(!explicit&&!follow&&targets.some(t=>active.some(e=>busy(e,t).some(v=>v.phase==='PREP'&&!v.awaitAlarm)&&location847([e],body).length)))return;
 if(denied||!follow&&!explicit&&!(redirect&&/pozar|dym|wypad|koliz|zderz|drzew|plam|zalani|dachow|gaz|woda|wod[ay]|gniazd|podtop|zdarzeni|osob/.test(tail)))return;
 if(!follow&&/^(?:wyjazd|wyjezdzajcie) (?:do )?(?:koszar|remizy|bazy)/.test(tail))return;
 let choices=follow?cards.filter(e=>last.pick847.cards.includes(e.id)&&(/^(karta|id) /.test(n)?e.id===Number(n.split(' ').pop()):normalizeRadioText(e.street).split(' ').at(-1)===n.split(' ').pop())):location847(cards,tail);
 if(!explicit&&!follow&&!choices.length&&targets.some(t=>t.byStation))return;
 if(!choices.length&&channel&&/^(?:wyjazd|wyjezdzajcie|jedzcie)(?: do (?:tej )?karty)?$/.test(tail)&&cards.includes(channel))choices=[channel];
 if(!choices.length)return speak(target,'Nie rozpoznaję aktywnej karty. Powtórz adres i numer budynku.',source);
 if(choices.length>1)return speak(target,'Mamy kilka kart. Podaj numer budynku lub numer karty.',source,{pick847:{ids:targets.map(t=>t.vehicle.id),cards:choices.map(x=>x.id)}});
 const dest=choices[0];
 const groups=new Map(),moving=[],briefed=[];
 const spoken=t=>last?.last===t.vehicle.id&&(direct||follow||explicit);
 const brief=v=>{
  v.brief88=true;v.askedPrep6=true;v.addressChecked=true;v.deskNote5=raw.slice(0,200);
  delete v.wait88;delete v.check88;
  const question=ospDispatchQuestions.get(v.unitName);
  if(question?.v===v&&question.stage!=='offer')ospDispatchQuestions.delete(v.unitName);
 };
 if(![dest.lat,dest.lng].every(Number.isFinite))return speak(target,'Karta nie ma ustalonej pozycji. Sprawdź adres.',dest);
 for(const t of targets){
  const current=active.flatMap(e=>busy(e,t).map(v=>({e,v})));
  if(current.length){
   if(current.length===1&&current[0].e===dest&&current[0].v.phase==='PREP'){
    const v=current[0].v;
    if(v.awaitAlarm&&!spoken(t))return speak(target,'Zastęp jest na karcie. Wywołaj go lub uruchom alarmowanie OSP.',dest);
    briefed.push(v);continue;
   }
   if(current.length!==1||current[0].e===dest||current[0].v.awaitAlarm||current[0].v.phase==='ONSITE'||current[0].v.phase==='TRAVEL'&&!/przedyspon|zmiana/.test(tail))return speak(target,'Sprawdź aktualny przydział '+t.vehicle.id+'.',dest);
   moving.push(current[0]);continue;
  }
  const u=t.unit;
  if(t.byStation&&!spoken(t)){
   const back=u.vehicles.filter(v=>getReturningVehicleState(v.id));
   if(back.length!==1)return speak(target,'Podaj kryptonim wracającego zastępu OSP.',dest);
   t.vehicle=back[0];
  }
  const v=t.vehicle;
  if(!paAvailable(v)||unitsOSP.includes(u)&&!getReturningVehicleState(v.id)&&!spoken(t))return speak(target,'Sprawdź dostępność '+v.id+'. OSP w remizie wymaga alarmowania.',dest);
  if(!groups.has(u))groups.set(u,[]);
  if(!groups.get(u).some(car=>car.id===v.id))groups.get(u).push(v);
 }
 const done=[],errors=[];
 for(const v of briefed){
  if(v.awaitAlarm){
   const car=unitsOSP.find(u=>u.name===v.unitName)?.vehicles.find(c=>c.id===v.id);
   if(!car||withdrawn(car)||active.some(e=>e.vehicles.some(c=>c!==v&&c.id===v.id&&!c.awaitAlarm&&!c.detachedReturn&&['TRAVEL','ONSITE','PREP'].includes(c.phase)))){errors.push(v.id+' niedostępny.');continue}
   delete v.awaitAlarm;car.status='orange';v.prepTime=generateDeparturePrepSeconds(v.unitName);takeOffer843(v);
  }
  brief(v);done.push(v.id);dest.revision=(dest.revision||0)+1;
 }
 for(const [u,cars] of groups){
  try{await attachPSP(dest,u,cars);
   for(const v of dest.vehicles)if(v.phase==='PREP'&&unitsOSP.includes(u)&&cars.some(c=>c.id===v.id)){brief(v);takeOffer843(v)}
   done.push(...cars.map(v=>v.id))}
  catch(err){errors.push(u.name+' • '+err.message)}
 }
 for(const {e,v} of moving){
  let result;
  try{result=await changeAssignment(e,v,tail,dest)}catch{result='Brak potwierdzonej trasy dla '+v.id+'.'}
  if(dest.vehicles.some(x=>x.id===v.id&&x.phase!=='DONE'))done.push(v.id);else errors.push(result);
 }
 if(done.length)log8(dest,commandDesk,'Dyspozycja radiowa • '+done.join(', '));
 return speak(done[0]||target,[(done.length?done.join(' i ')+', przyjąłem. '+getSafePlace(dest)+', '+dest.desc:''),...errors].filter(Boolean).join(' '),dest);
}

const calls849=new Map();

// 8.50 • ustalenia pozostają przy właściwej karcie
function roster850(e){
 return activeSupportVehicles(e).filter(v=>!v.dutyOfficer&&!v.staged&&!v.toPoint&&!cargo87(v));
}
function canSpare850(e,v){
 const lead=incidentLead(e);
 if(!lead||v===lead||v.run90||v.sector||v.specialistKind||v.phase!=='ONSITE'||!e.reconReport)return false;
 const left=roster850(e).filter(c=>c!==v&&!c.run90&&c.phase==='ONSITE');
 if(!left.length)return false;
 if(e.falseAlarmDetected||e.contained||e.overhaul)return true;
 const copy={...e,vehicles:left};
 if(!evaluateTacticalForces(copy).sufficient||waterGap(copy,true)||reinforcementStatus(copy).startsWith('Nadal'))return false;
 const w=e.pump850;
 return !w||!capacity850(v)||!w.dry&&left.some(c=>capacity850(c))&&left.reduce((s,c)=>s+(c.litres850??capacity850(c)),0)>=Math.max(0,w.draw-w.rate)*5;
}
function offer850(e,kind,n,station,earlier=[]){
 const cars=roster850(e);
 const assigned=new Set(cars.map(c=>c.id));
 const prior=earlier.filter(v=>{
  const real=[...unitsPSP,...unitsOSP].find(u=>u.name===v.unitName)?.vehicles.find(c=>c.id===v.id);
  return !assigned.has(v.id)&&real&&paAvailable(real);
 });
 const excluded=new Set([...assigned,...prior.map(v=>v.id)]);
 const distance=v=>{
  const p=unitExactLocations[v.unitName];
  return p?haversineKm(e.lat,e.lng,p.lat,p.lng):Infinity;
 };
 if(!e.reconReport)return 'Jeszcze rozpoznajemy, za chwilę określę potrzeby.';
 if(e.contained||e.overhaul||e.falseAlarmDetected)return 'Na tę chwilę nic więcej nie dosyłaj.';
 const count=/\b(dwa|dwie|dwoch|2)\b/.test(n.replace(/^\d{1,3} (?:l )?\d\d /,''))?2:1;
 const pool=(station?[station]:[...unitsPSP,...unitsOSP]).flatMap(u=>u.vehicles.filter(v=>!excluded.has(v.id)&&(kind==='engine'?capacity850(v)>0:promised849(kind,v))&&(kind!=='medium'||capacity850(v)>=2000)&&paAvailable(v)&&!getReturningVehicleState(v.id)).map(v=>({...v,unitName:u.name,phase:'TRAVEL'})));
 if(!pool.length)return 'Nie widzę dostępnego samochodu tego typu. Co możesz mi jeszcze podesłać?';
 pool.sort((a,b)=>distance(a)-distance(b)||capacity850(b)-capacity850(a));
 const offer=pool.slice(0,count);
 if(offer.length<count)return 'Widzę tylko jeden dostępny. Podaj kryptonim drugiego.';
 const trial={...e,vehicles:[...cars,...prior,...offer]};
 const proposals=[...prior,...offer].map(({id,unitName,name,phase,obsada})=>({id,unitName,name,phase,obsada}));
 e.dialog850.proposals=proposals.slice(-6);
 const total=offer.reduce((s,v)=>s+capacity850(v),0);
 const replacing=kind==='medium'&&/zamiast|w zamian|za ciezk/.test(n);
 const heavy=replacing&&[...unitsPSP,...unitsOSP].flatMap(u=>u.vehicles).filter(v=>promised849('heavy',v)&&paAvailable(v)).sort((a,b)=>capacity850(a)-capacity850(b))[0];
 const required=heavy?capacity850(heavy):5000;
 const water=e.pump850;
 const litres=water?Math.max(0,water.draw-water.rate)*5:0;
 const have=[...cars,...prior].filter(c=>!c.run90).reduce((s,c)=>s+(c.litres850??capacity850(c)),0);
 const specific=e.reinforcement?.kinds?.some(k=>k.startsWith('ciężki'))&&reinforcementStatus(e).startsWith('Nadal');
 const label=station?station.name:offer.map(v=>v.id.replace('[L]','-')).join(' i ');
 if(replacing&&(specific||total<required||waterGap(trial,true)>0||have+total<litres)){e.dialog850.proposals=prior;return 'Nie, potrzebuję ciężkiego. '+label+' mają razem '+total+' l, '+(specific?'a potrzebny jest GCBA.':'przy tej zamianie nadal brakuje zapasu.');}
 const before={...e,vehicles:[...cars,...prior]};
 if(!replacing&&evaluateTacticalForces(before).sufficient&&!waterGap(before,true)&&!reinforcementStatus(before).startsWith('Nadal')&&have>=litres){
  e.dialog850.proposals=proposals.slice(0,prior.length);
  return prior.length?'Nie, z wcześniej proponowanym wsparciem wystarczymy.':'Na razie wystarczamy, zostaw w rezerwie.';
 }
 if(!evaluateTacticalForces(trial).sufficient||waterGap(trial,true)||have+total<litres)
  return 'Możesz podesłać '+label+', ale to jeszcze nie wystarczy. '+(!evaluateTacticalForces(trial).sufficient?detailedSupport(trial,trial.vehicles):'Potrzebuję więcej wody.');
 return 'Tak, podeślij '+label+'.'+(total?' Będzie dodatkowo '+total+' l wody.':'');
}
async function talk850(e,n,raw,lead){
 if(!e||!lead||e.status!=='ACTIVE'||e.plannedOuting||e.regionalTrip||e.type==='PZR')return;
 if(!e.dialog850&&/^(?:a )?jeszcze jed(?:en|nego)\b/.test(n)){
  const request=normalizeRadioText([e.reconReport,e.developmentReport,...(e.reinforcement?.kinds||[])].filter(Boolean).join(' '));
  const types=[/ciezk|gcba/.test(request)&&'heavy',/sredni|\bgba\b/.test(request)&&'medium',/podnos|drabin/.test(request)&&'lift'].filter(Boolean);
  if(types.length===1)e.dialog850={kind:types[0],at:simClockSeconds};
 }
 const prev=e.dialog850;
 if(prev?.release&&simClockSeconds-prev.at<300&&/^(?:tak |to |dobra )?(?:odeslij|zwolnij|oddaj)(?: go)?$/.test(n)&&!raw.includes('?')){
  const v=roster850(e).find(c=>c.id===prev.release);delete prev.release;
  if(!v||!canSpare850(e,v))return 'Sytuacja się zmieniła, nie mogę go zwolnić.';
  release847(e,v);return v.phase==='RETURN'||v.detachedReturn?'Odsyłam '+code88(v)+' do jednostki.':'Nie udało się potwierdzić powrotu.';
 }
 const fresh=prev&&simClockSeconds-prev.at<900;
 if(/^(?:jeszcze |a )?(?:jeden|jednego|drugi|drugiego)(?: tez)?$/.test(n)&&fresh)n='jeszcze jeden';
 const follow=/^(?:a |to )?(?:jeszcze (?:jednego|jeden|jedna|drugi|dwa)|a drugi|drugiego tez|jeszcze jeden zastep|kolejny|jeszcze jeden tez)$/.test(n);
 const question=raw.includes('?')||/\b(czy|moge|mozesz|zadysponowac|podeslac|doslac|pasuje|wystarczy|potrzebujesz|starczy)\b/.test(n);
 const name=n.match(/(?:^| )(?:jedzie do (?:ciebie|was)|jedzie|zadysponowac|zadysponuj|zaalarmuj|podeslac)(?: ci| wam)? (?:osp )?(.+)$/)?.[1];
 const station=name&&unitsOSP.find(u=>normalizeRadioText(ospRadioName(u).replace(/^OSP /,''))===name);
 const kind=station?'engine':follow&&fresh?prev.kind:/sredni|\bgba\b/.test(n)?'medium':/ciezk|gcba/.test(n)?'heavy':/podnos|drabin|\b(?:sd|sh)\b/.test(n)?'lift':'';
 const remember=()=>{e.dialog850={kind,station:station?.name,at:simClockSeconds}};
 if(/(?:ile|jak|stan|podaj|macie|dziala|sprawny|znalaz|sprawdz|gdzie|jest)/.test(n)&&/hydrant|wody|woda|litrow|pradow|zasilanie|punkt czerpania/.test(n)&&e.pump850&&!/zawroc|odeslij/.test(n)){
  const w=e.pump850;
  return (e.flow90?.info||'Hydrant • '+(w.source||'trwa sprawdzanie')+'.')+' '+balance850(e);
 }
 if(/(?:mozesz|mozna|dasz rade|zwolnisz|potrzebuje twoj|oddasz|zwolnij|odeslij|oddaj)/.test(n)&&/zwolni|oddaj|oddasz|odeslij|potrzebuje twoj/.test(n)&&kind&&!station){
  remember();
  const car=roster850(e).find(v=>promised849(kind,v)&&canSpare850(e,v));
  if(!car){
   const same=roster850(e).filter(v=>promised849(kind,v));
   if(same.some(v=>v.run90))return 'Nie, ten samochód jest w trakcie dowożenia wody.';
   if(same.some(v=>v.phase==='ONSITE'))return 'Nie, potrzebuję go jeszcze na miejscu.'+(e.pump850?.dry?' Mamy problem z zasilaniem.':'');
   return 'Nie mam takiego zastępu na miejscu.';
  }
  if(!question&&/^(?:\d{1,3} (?:l )?\d\d )?(?:zwolnij|odeslij|oddaj) /.test(n)){
   release847(e,car);
   return car.phase==='RETURN'||car.detachedReturn?'Odsyłam '+code88(car)+' do jednostki.':'Nie udało się potwierdzić powrotu.';
  }
  e.dialog850.release=car.id;
  return 'Mogę zwolnić '+code88(car)+'. Potwierdź, czy go odesłać.';
 }
 if(station){
  remember();
  const assigned=roster850(e).find(v=>v.unitName===station.name);
  if(!question&&/^(?:\d{1,3} (?:l )?\d\d )?(?:zadysponuj|zaalarmuj) /.test(n)){
   if(assigned)return 'Ten zastęp jest już na karcie.';
   const v=station.vehicles.find(v=>capacity850(v)&&paAvailable(v)&&!getReturningVehicleState(v.id));
   if(!v)return 'Brak dostępnego gaśniczego w '+station.name+'.';
   try{await applyCommand6({op:'alarm',id:e.id,mode:'digitex',ids:[v.id]})}catch{return 'Nie udało się uruchomić alarmowania. Sprawdź dostępność jednostki.'}
   return e.vehicles.some(c=>c.id===v.id&&!c.awaitAlarm&&c.phase==='PREP')?'Przyjąłem, alarmowanie '+station.name+'.':'Sprawdź alarmowanie w karcie.';
  }
  if(assigned)assigned.notified861=e.id;
  if(!question)return 'Przyjąłem informację o '+station.name+'.'+(assigned?'':' Jeszcze nie widzę przydziału na karcie.');
  if(assigned)return 'Już widzę ten zastęp na karcie.';
 }
 if(follow&&!kind)return 'Doprecyzuj, jaki zastęp masz na myśli?';
 if(kind&&(follow||station||/moge (?:ci |wam )?(?:dac|podeslac|wyslac|poslac)|zamiast|w zamian|zadysponowac|podeslac|doslac|pasuje/.test(n))&&!/\bnie\b/.test(n)){
  remember();
  return offer850(e,kind,n,station,follow?prev.proposals:[]);
 }
 if(kind&&/wystarcz|starcz|jedzie|jada|potrzeb|podesle|dosle|wysle/.test(n))remember();
 if(/co (?:ci |wam )?(?:obiecalem|mialem podeslac)|o czym rozmawialismy|ostatnie ustalenia/.test(n))return e.history850?.length?'Ostatnio ustaliliśmy • '+e.history850.at(-1).answer:'Jeszcze nic nie ustaliliśmy.';
}

function answer900(e,n,raw,lead){
 if(!lead||e.type==='PZR'||e.status!=='ACTIVE'||e.plannedOuting||e.regionalTrip)return;
 const t=simClockSeconds,ack=ack900(lead);
 if(e.case900&&/wystarcz|starczy|dacie rade/.test(n)&&!/zamiast|moge ci/.test(n))return e.reconReport?resource900(e):'Jeszcze rozpoznajemy.';
 if(e.hold900&&/zostaw|odeslij reszt|dozor/.test(n)&&!/nie zostaw/.test(n)){
  try{order900(e,'guard');return 'Dozór pełni '+e.hold900.unit+'.'}catch(err){return err.message}
 }
 const x=e.case900;
 if(x&&/co z |jak (?:tam|sytuacja)|podaj sytuacje|jak wyglada/.test(n)&&/ladowan|samolot|dzieck|kajak|gospodar|gazociag|pracownik|tory|przejazd|kolej|pociag|pasazer|zaloga|hala|sytuac/.test(n)){
  if(x.k==='flight'&&!x.stage)return 'Do lądowania około '+Math.ceil(Math.max(0,x.at+720-t)/60)+' minut.';
  if(x.k==='rail'&&!x.confirmed)return 'Nie mam jeszcze potwierdzenia od kolei.';
  if(x.k==='farms'&&e.reconReport)return [x.situation921,farmReport921(e).reason].filter(Boolean).join(' ');
  return e.developmentReport||e.reconReport||'Trwa rozpoznanie.';
 }
 const a=e.ask900;
 if(a&&!a.answer&&t-a.at<900&&/juz dojezdza|za \d+|minel|minut|dopiero wyjech|organizuje|nie bedzie|jeszcze nie mam|jest wycofan|jedzie z /.test(n)&&!raw.includes('?')){
  a.answer=raw.slice(0,200);
  if(/nie bedzie|wycofan/.test(n))return 'Przyjąłem. Sprawdź możliwość zastępstwa za '+a.id+'.';
  if(/organizuje|jeszcze nie mam/.test(n))return 'Dobrze, daj znać jak potwierdzisz.';
  return ack;
 }
 if(/ostatnie ustalenia|co (?:ci |wam )?obiecalem|co ustalilismy/.test(n)&&e.memo900?.length)return [...Object.values(e.status900||{}),e.reserve900?.note].filter(Boolean).join('. ')||e.memo900.at(-1);
 if(/(?:za ile|gdzie|daleko|kiedy).*(?:wsparcie|drabin|ciezk|sredni|podnosnik)/.test(n)){
  const car=incoming861(e).find(v=>/drabin|podnosnik/.test(n)?lift848(v):/ciezk/.test(n)?promised849('heavy',v):/sredni/.test(n)?promised849('medium',v):true);
  return car?code88(car)+' w drodze, według karty jeszcze około '+Math.ceil((car.travelTime+(car.queue27?.extra||0))/5)+' min.':'Nie widzę takiego zastępu w drodze na tej karcie.';
 }
 const kind=/ciezk|gcba/.test(n)?'heavy':/sredni|\bgba/.test(n)?'medium':/drabin|podnosnik/.test(n)?'lift':'';
 const remember=msg=>{e.memo900=[...(e.memo900||[]),msg].slice(-8);return msg};
 if(/(?:drug|kolejn|jeszcze jed).*(?:moge|zalatw|z |za \d+)/.test(n)&&(kind==='heavy'||!kind&&(e.dialog850?.kind==='heavy'||/ciezk|gcba/.test(normalizeRadioText(e.developmentReport||e.reconReport))))&&!/nie (moge|mam)/.test(n)){
  const place=raw.match(/\bz\s+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż-]+)/gu)?.at(-1)||'z sąsiedniego rejonu';
  const need=waterGap(e)>1||e.pump850?.dry;
  if(e.status900)delete e.status900.heavy;
  e.reserve900={from:place,check:t+240,stage:e.fireStage||0,before:activeSupportVehicles(e).map(v=>v.id),expected:activeSupportVehicles(e).some(v=>v.phase!=='ONSITE'&&promised849('heavy',v))?1:2,closed:!!need,note:need?'Prośba o oba ciężkie.':'Drugi ciężki '+place+' w rezerwie, bez dyspozycji.'};
  return remember(need?'Potrzebuję obu ciężkich. Potwierdź po zadysponowaniu.':'Podeślij pierwszego. Z drugim '+place+' na razie się wstrzymaj.');
 }
 if(kind&&!raw.includes('?')&&!/\b(?:czy|jesli|gdyby|moze|moge|zamiast|wystarczy|starczy)\b/.test(n)){
  const labels={heavy:'ciężki',medium:'średni',lift:'sprzęt wysokościowy'};
  const no=/nie (?:wysylam|wysle|podsy[lł]am|posylam|dysponuje|bedzie|pojedzie|jedzie|podesle|dosle|mam)|odwoluje/.test(n);
  if(no||/jednak|tez (?:jedzie|pojedzie)|jedzie tylko/.test(n)){
   const parts=[];
   for(const [key,re] of [['heavy',/ciezk|gcba/],['medium',/sredni|\bgba/],['lift',/drabin|podnosnik/]]){
    if(!re.test(n))continue;
    const clause=n.split(/(?: ale | tylko | jednak |,|\bjedzie tylko\b)/).find(s=>re.test(s))||n;
    const cancel=/\bnie\b|odwoluje/.test(clause);
    if(cancel){if(e.promises849)delete e.promises849[key];if(key==='heavy'&&e.reserve900){e.reserve900.closed=true;e.reserve900.note='Rezerwa odwołana.'}}
    const assigned=activeSupportVehicles(e).some(v=>v.phase!=='ONSITE'&&promised849(key,v));
    parts.push((e.status900??={})[key]=labels[key]+(cancel?(assigned?' nadal w karcie, potwierdź odwołanie':' nie przyjedzie'):assigned?' w drodze':' zapowiedziany, czekam na przydział'));
   }
   return remember('Przyjąłem, '+parts.join(', ')+'.');
  }
 }
 if(/^(?:tak |no |dobra )?(?:juz jedzie|juz jada|w drodze|przyjalem|zrozumialem|prawidlowo|ok|dzieki|przekazalem|wyslane)$/.test(n)&&!e.kdrQuestion&&!e.dialog850?.release)return ack;
 if(/^(?:a |no )?(?:czego (?:ci )?potrzeba|potrzeba ci czegos|co jeszcze potrzebujesz|co ci podeslac)$/.test(n)){
  if(!e.reconReport)return 'Jeszcze rozpoznajemy.';
  if(e.bottleRequest&&!bottlesComing(e))return 'Potrzebuję zastępu z zapasem butli do aparatów.';
  if(e.logisticRequest87&&!e.cargoDelivered87&&e.load87)return 'Potrzebne będą '+e.load87+'.';
  if(x?.k==='gas'&&!e.services?.gas)return 'Potrzebuję pogotowia gazowego.';
  if(e.people?.injured&&!e.services?.prm)return 'Podeślij ZRM.';
  return radioNeeds(e);
 }
}

function radio91(q,text,channel){
 const n=normalizeRadioText(text);
 const full=/\b(?:peln\w* (?:obsad|sklad|zalog|stan)|komplet(?:na|nej|na)? obsad|na podmian|na zmiane zalog|w komplecie|obsad\w* (?:ma byc )?peln)/.test(n);
 const cargo=/\b(?:zabierz|bierz|wez|wezm|zabier|dowiez|dostarc|przywiez|zaladuj|pojedz|jedz|wyjazd|wyjedz|wyjezdz|macie jechac|z butl)/.test(n);
 const load=cargo?(/butl|aodo/.test(n)?'butle do aparatów':/oswietl/.test(n)?'oświetlenie':/paliw/.test(n)?'paliwo':/posilk|jedzeni/.test(n)?'posiłki':/weze|wezy/.test(n)?'węże':/plandek/.test(n)?'plandeki i linki':''):'';
 const wait=/\b(?:czekaj|poczekaj|zaczekaj|czekac|poczekac|zaczekac|nie jedz|nie wyjezdz|nie zezwalam|bez zgody|do kompletu|czekacie)/.test(n);
 const allow=!wait&&/\b(?:mozecie|mozesz|pozwalam|zgoda|zezwalam|jedzcie|jedz|wyjezdzajcie|wyjezdzaj|ruszajcie|wyjazd|tak)\b/.test(n);
 if(!full&&!load&&!wait&&!allow)return;
 if(/\b(?:czy|kiedy|ilu|ile was|nie zabieraj|nie bierz|nie wez|nie przywoz|nie potrzeba)\b/.test(n)||text.includes('?'))return;
 const targets=explicitGroupTargets(text),all=/\b(?:wszystki|zastepy|kazdy|obie jednostki)/.test(n);
 const scope=(channel?[channel]:events).filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&!e.regionalTrip&&e.type!=='PZR');
 const same=(v,t)=>t.byStation?v.unitName===t.unit.name:v.id===t.vehicle.id;
 const pairs=scope.flatMap(e=>e.vehicles.filter(eligible91).map(v=>({e,v})));
 const pending=({v})=>v.mission91?.ask||v.mission91?.wait;
 const matches=targets.length?pairs.filter(({v})=>targets.some(t=>same(v,t))):pairs;
 let list=matches.filter(p=>pending(p));
 const prior=q.pa?.until>Date.now()?q.pa.last:null;
 const priorMatch=arr=>arr.filter(p=>p.v.id===prior);
 if(!targets.length&&!all&&list.length>1&&priorMatch(list).length===1)list=priorMatch(list);
 const decision=list.length&&(wait||allow&&!full&&!load)&&!/(?:do koszar|do bazy|do remizy|powrot|ulica|zawroc|zmiana adresu)/.test(n);
 if(!decision&&!full&&!load)return;
 if(!channel&&!targets.length&&!all&&priorMatch(list).length!==1&&decision)return;
 if(!channel&&!targets.length&&!all&&priorMatch(matches).length!==1&&!decision)return;
 if(!decision){
  if(wait||/\bnie\b/.test(n))return;
  list=matches;
  if(!targets.length&&!all&&priorMatch(list).length===1)list=priorMatch(list);
 }
 const sk=msg=>{dispatchLine(channel,currentCountyCallsign,'Dyspozycja',text,true);dispatchLine(channel,'SWD',currentCountyCallsign,msg,false);return null};
 if(!list.length){
  if(!channel&&!targets.length&&!all)return;
  return sk('Brak pasującego zastępu przed wyjazdem. Najpierw przypisz samochód do karty.');
 }
 if(new Set(list.map(p=>p.e.id)).size>1||(!targets.length&&!all&&list.length>1)||(!targets.length&&!channel&&!all&&!prior&&!decision))return sk('Podaj kryptonim zastępu albo wybierz kanał karty.');
 const e=list[0].e;
 dispatchLine(channel,currentCountyCallsign,list.map(p=>p.v.id).join(', '),text,true);
 for(const {v} of list){
  const msg=decision?decision91(e,v,!wait):assign91(e,v,full,load,channel);
  dispatchLine(channel,radioVehicleLabel(v.id),currentCountyCallsign,msg,false);
 }
 return {last:list.length===1?list[0].v.id:null,event:e.id,until:Date.now()+120000};
}

function radio92(q,raw,channel){
 const n=normalizeRadioText(raw),last=q.pa?.until>Date.now()?q.pa.last:null;
 if(!/status|na miejscu|dojecha|dotarl|terminal|numer|popraw|adres|\d/.test(n))return;
 const targets=explicitGroupTargets(raw);
 const pairs=(channel?[channel]:events).filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&!e.regionalTrip&&e.type!=='PZR').flatMap(e=>e.vehicles.filter(v=>!v.detachedReturn&&['TRAVEL','PREP','ONSITE'].includes(v.phase)&&(targets.length?targets.some(t=>t.byStation?v.unitName===t.unit.name:v.id===t.vehicle?.id):last?v.id===last:channel&&e.vehicles.length===1)).map(v=>({e,v})));
 if(pairs.length!==1)return;
 const [{e,v}]=pairs;
 const say=msg=>{
  dispatchLine(channel,currentCountyCallsign,radioVehicleLabel(v.id),raw,true);
  dispatchLine(channel,radioVehicleLabel(v.id),currentCountyCallsign,msg,false);
  return {last:v.id,event:e.id,until:Date.now()+120000};
 };
 if(v.lost8&&v.phase==='ONSITE'&&/status|na miejscu|dojecha|dotarl/.test(n)){
  fixStatus92(e,v,v.id);
  return say('Tak, jesteśmy od '+ewTime8(v.arrivedGame??simClockSeconds)+'. Już poprawiam status.');
 }
 if(v.address92&&/prawidlowo na terminalu|wedlug terminala|jak na terminalu|zgodnie z karta|^terminal|z terminala/.test(n)){
  delete v.address92;return say('Przyjąłem, według karty. '+getSafePlace(e)+'.');
 }
 if(v.address92&&/wedlug radia|na radiu|wedlug tego/.test(n))return say('Potwierdź zmianę w karcie, mam nadal '+e.street+'.');
 if(v.phase==='ONSITE'||!e.street||e.road822||/przedyspon|zawroc|zawroccie|koszar|do innego|do kolejnego|zamiast|nowe zdarzenie/.test(n))return;
 const street=streetNorm(e.street),m=street.match(/^(.*?)(?:\s+|^)(\d+[a-z]?)$/);
 if(!m)return;
 const road=m[1]||streetNorm(e.city);
 const i=(' '+n+' ').indexOf(' '+road+' ');
 const number=i>=0?n.slice(i+road.length+1).trim().match(/^(?:numer |nr )?(\d+[a-z]?)\b/)?.[1]:n.match(/\b(?:numer|nr|poprawiam) (\d+[a-z]?)\b/)?.[1];
 if(!number)return;
 if(number===m[2]){
  if(v.address92){delete v.address92;return say('Zgadza się, '+e.street+'.')}
  return;
 }
 if(events.some(a=>a!==e&&a.status==='ACTIVE'&&a.city===e.city&&streetNorm(a.street)===(m[1]?road+' ':'')+number))return;
 v.address92=number;log8(e,v.id,'Niezgodność numeru '+number+' z kartą '+e.street);
 return say('Potwierdź numer. Podałeś '+number.toUpperCase()+', na karcie mamy '+e.street+'.');
}
