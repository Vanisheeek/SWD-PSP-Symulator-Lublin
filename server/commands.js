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
async function engineCommand(q) {
  const ev = events.find((e) => e.id === q.id);
  const el = (id) => document.getElementById(id);
  switch (q.op) {
    case "speed":
      checkCommand([1, 2, 5, 10].includes(q.speed));
      return setSimulationSpeed(q.speed);
    case "season":
      return setSimulationSeason(q.season);
    case "generate":
      if (!cprBusy && !currentCPRData)
        simulateIncomingCPR().catch(console.warn);
      return;
    case "accept":
    case "reject": {
      checkCommand(
        currentCPRData && q.id === currentCPRData.id,
        "Formatka już obsłużona.",
      );
      const data = currentCPRData;
      if (q.op === "accept") shiftStats.cprAccepted++;
      else {
        const reason = clean(q.reason, 200);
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
      const text=clean(q.text),call=paMatch(text,q.pa);
      if(/^(?:(?:lublin )?(?:998|98) dla )?(?:pa |punkt alarmowy )?(?:30)?1 10(?: |$)/.test(normalizeRadioText(text)))return null;
      if(call)return await paExchange(q,text,call);
      if(q.op==="radio")sendRadioReplyDynamic(ev.id,text).catch(console.warn);
      else sendMainRadioDispatchMsg(text).catch(console.warn);
      return null;
    }
    case "regional":return await handleRegional(q);
    case "finish":
      checkCommand(ev?.status === "ACTIVE");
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
    case "handover":
      checkCommand(ev?.status==="ACTIVE"&&Object.hasOwn(serviceTypes,q.service)&&ev.services?.[q.service]&&ev.serviceArrivals?.[q.service]&&ev.firstArrived);
      ev.handover=q.service;
      triggerEventFinishAndReturn(ev);
      return;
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
      if (q.id !== null) {
        checkCommand(
          ev?.status === "ACTIVE" && (ev.revision || 0) === q.rev,
          "Karta zmieniona. Otwórz ją ponownie.",
        );
        openEditEventModal(ev.id);
      } else openNewEventModal();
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
      for (const k of Object.keys(servicesState))
        servicesState[k] = !!q.services[k];
      const choices = q.vehicles.map(([value, unit]) => ({
        value,
        dataset: { unit },
      }));
      await confirmDispatch(choices);
      checkCommand(
        selectedVehicles.length === choices.length,
        "Zastęp już zajęty. Sprawdź dysponowanie.",
      );
      await saveEvent();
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
  return v && v.status==='green' && !isVehicleInCombatAction(v.id) &&
    !getReturningVehicleState(v.id) && !getActivePzrForVehicle(v.id);
}
function paMatch(text,context){
  const n=normalizeRadioText(text);
  const m=n.match(/^(?:(?:lublin )?(?:998|98) dla )?(?:pa |punkt alarmowy )?(?:30)?([2-6]) ?10(?: dla (?:lublin )?(?:998|98))?(?: |$)/);
  if(m)return {number:+m[1],rest:n.slice(m[0].length)};
  if(context && /^[2-6]$/.test(String(context.number)) && Number.isFinite(context.until)&&context.until>=Date.now()&&context.until<=Date.now()+125000 && /^(?:prosze |to |no )?(?:wyje|wyjazd|jedz|wyslij|dysponuj|zadyspon|alarmuj|pierwsz|drugim|drabin|podnosnik|karta|zdarzenie|id |srednim|ciezkim)/.test(n))
    return {number:Number(context.number),rest:n};
}
function paEvent(n,q){
  const eligible=events.filter(e=>e.status==='ACTIVE'&&!e.regionalTrip&&!e.plannedOuting&&e.type!=='PZR');
  const id=n.match(/\b(?:karta|karty|karcie|zdarzenie|zdarzenia|id)(?: nr| numer)? (\d+)\b/);
  const norm=s=>normalizeRadioText(s).replace(/^(?:ul|ulica|al|aleja) /,'');
  const words=' '+n+' ';
  let candidates=eligible;
  if(id)candidates=candidates.filter(e=>e.id===Number(id[1]));
  else{
    const street=candidates.filter(e=>norm(e.street)&&words.includes(' '+norm(e.street)+' ')&&
      (!/^\d+[a-z]?$/.test(norm(e.street))||words.includes(' '+norm(getTownBaseName(e.city))+' ')));
    const city=candidates.filter(e=>words.includes(' '+norm(getTownBaseName(e.city))+' '));
    if(street.length)candidates=street;
    if(city.length)candidates=candidates.filter(x=>city.includes(x));
    if(!street.length&&(/\b(ul|ulica|aleja|al)\b/.test(n)||/\b\d+[a-z]?\b/.test(n)))return null;
    if(!street.length&&!city.length&&q.id!=null)candidates=candidates.filter(x=>x.id===q.id);
  }
  if(q.op==='radio')candidates=candidates.filter(x=>x.id===q.id);
  return candidates.length===1?candidates[0]:null;
}
function paVehicles(unit,n){
  const list=unit.vehicles,fire=list.filter(v=>/^G(?:C|L)?BA/i.test(v.name));
  const result=[];
  const add=(re,pick)=>{if(re.test(n))result.push(pick)};
  add(/\bpierwsz/,fire[0]);
  add(/\bdrug(?:i|a)/,fire[1]);
  add(/\bsredni/,list.find(v=>/^GBA/i.test(v.name)));
  add(/\bciezk/,list.find(v=>/^GCBA/i.test(v.name)));
  add(/\b(?:drabin|podnosnik|sd\b|sh\b)/,list.find(v=>/^S(?:D|H)/i.test(v.name)));
  add(/\b(?:technik|techniczn|scrt\b)/,list.find(v=>/^SCRt/i.test(v.name)));
  for(const match of n.matchAll(/\b30([1-6]) (?:l )?(\d\d)\b/g))result.push(list.find(v=>v.id==='30'+match[1]+'[L]'+match[2]));
  return [...new Set(result)];
}
async function attachPSP(ev,unit,vehicles,groupKind){
  checkCommand(ev?.status==='ACTIVE'&&vehicles.length>0&&vehicles.every(paAvailable),'Brak dostępnego składu.');
  const route=await getUnitProximityAsync(unit.name,ev.city,ev.lat,ev.lng);
  checkCommand(ev.status==='ACTIVE'&&vehicles.every(paAvailable),'Zmieniła się dostępność zastępów lub stan karty.');
  const sec=Math.max(5,Math.round(route.sec)),coords=route.coordinates||[];
  for(const v of vehicles){
    ev.vehicles.push({...v,unitName:unit.name,phase:'PREP',prepTime:generateDeparturePrepSeconds(unit.name),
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
  if(!rest||/^(?:zglos sie|zglaszaj sie|odbior|tu (?:998|98))$/.test(rest))return pending(pa+', zgłaszam się.');
  const vehicles=paVehicles(unit,rest);
  if(!vehicles.length||vehicles.includes(undefined))return pending('Powtórz skład wyjazdu. Podaj pojazdy z naszej JRG.');
  const ev=paEvent(rest,q);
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
