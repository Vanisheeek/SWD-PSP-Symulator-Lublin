// Stan wspólny nie zawiera otwartych okien ani niezapisanych formularzy gracza.
function swdState() {
  if(window.swdEngine)swdPhoneTick();
  return {
    countyId: currentCountyId,
    events,
    unitsPSP,
    unitsOSP,
    unitExactLocations,
    shiftStats,
    cprCounter,
    mainRadioLogs,
    simClockSeconds,
    simClockBaseDate,
    plannedOutings,
    nextSecurityRealAt,
    nextExerciseRealAt,
    currentCPRData,
    eremizaRecords,
    simSpeed,
    currentWeather,
    selectedSeasonOverride,
    activeWeatherEpisode,
    regional,cprSourceQueue,swdPhoneCalls,communicatorLogs,
  };
}
function swdRestore(snapshot, base) {
  const data = { ...(base || swdState()), ...snapshot };
  ({
    events,
    unitsPSP,
    unitsOSP,
    unitExactLocations,
    shiftStats,
    cprCounter,
    mainRadioLogs,
    simClockSeconds,
    simClockBaseDate,
    plannedOutings,
    nextSecurityRealAt,
    nextExerciseRealAt,
    currentCPRData,
    eremizaRecords,
    simSpeed,
    currentWeather,
    selectedSeasonOverride,
    activeWeatherEpisode,
    regional,cprSourceQueue,swdPhoneCalls,communicatorLogs,
  } = data);
  if(window.swdEngine){normalizeOspCrews();if(regional.notice)delete regional.notice.busy;}
}
function pzrAssignments(list) {
  return JSON.stringify(list.filter(e=>e.type==='PZR'&&e.status==='ACTIVE')
    .map(e=>[e.id,e.city,e.vehicles.map(v=>v.id)]));
}
function swdGearSignature(list){return JSON.stringify(list.flatMap(e=>(e.vehicles||[]).filter(v=>v.gear&&v.phase!=='DONE').map(v=>[v.gear.id,v.phase])));}
function swdFrame(json) {
  window.swdSharedWeather=true;
  const old = swdState(), incoming=JSON.parse(json);
  if(incoming.eventDelta){const d=incoming.eventDelta, byId=new Map(old.events.map(e=>[e.id,e]));for(const id of d.removed)byId.delete(id);for(const e of d.changed)byId.set(e.id,e);incoming.events=d.order.map(id=>byId.get(id)).filter(Boolean);delete incoming.eventDelta;}
  const data = { ...old, ...incoming },
    get = (id) => document.getElementById(id);
  const changed = (k) => old[k] !== data[k];
  swdRestore(data, old);
 frame90(old.regional?.desk90?.seq);
  if(changed("swdPhoneCalls")||changed("regional")&&swdPhonePanel?.isConnected)swdPhoneRefresh();
  if(changed("communicatorLogs")&&communicatorPanel?.isConnected)communicatorPanel.refresh();
  if(changed("regional"))renderRegionalNotice();
  if(changed("events")||changed("simClockSeconds"))refreshServiceBoard();
  if (
    changed("events") || changed("simClockBaseDate") || Math.floor((old.simClockSeconds-28800)/86400)!==Math.floor((data.simClockSeconds-28800)/86400) ||
    changed("unitsPSP") ||
    changed("unitsOSP") ||
    changed("unitExactLocations") ||
    (changed("events") && (pzrAssignments(old.events)!==pzrAssignments(events)||swdGearSignature(old.events)!==swdGearSignature(events)))
  ) {
    renderUnits();
    if (get("modal-sis")?.style.display === "flex") renderSiSManagerList();
  }
  if (changed("mainRadioLogs")) updateMainRadioChat();
  if(changed("events")){
  const prev=new Map(old.events.map(ev=>[ev.id,ev]));
  for (const ev of events) {
    const before = prev.get(ev.id);
    if(before&&before!==ev&&openRadioWindows[ev.id])updateRadioChatDynamic(ev.id);
    if (before && radioReady83(ev) && (!radioReady83(before)||(ev.radioLogs?.length || 0) > (before.radioLogs?.length || 0)))
      showIncomingEventRadio(ev.id);
  }
  if (!events.some((e) => e.id === selectedEvIdForRadio) && events.length)
    selectEvent(events.at(-1).id);
  else {
    renderEvents();
    if(old.events.find(e=>e.id===selectedEvIdForRadio)!==events.find(e=>e.id===selectedEvIdForRadio))renderSelectedEventDetails();
  }
  }
  if (
    changed("events") ||
    changed("regional") || (changed('simClockSeconds')&&(regional.team||regional.kw||regional.roads?.length)) ||
    changed("plannedOutings") || (changed('simClockSeconds')&&plannedOutings.some(p=>['departed','returning'].includes(p.state))) ||
    changed("currentCPRData") ||
    changed("unitExactLocations") ||
    changed("unitsPSP") ||
    changed("unitsOSP")
  )
    updateMapMarkers();
  if ((changed("events")||changed("shiftStats")) && get("modal-reports")?.style.display === "flex") openReportsModal();
  if (
    changed("eremizaRecords") &&
    get("modal-eremiza-history")?.style.display === "flex"
  ) {
    const active = document.activeElement,
      form = get("eremiza-history-detail");
    const pending =
      form.contains(active) && active.dataset.field
        ? readEremizaForm(form)
        : null;
    renderEremizaHistory();
    if (pending)
      for (const x of form.querySelectorAll("[data-field]"))
        if (Object.hasOwn(pending, x.dataset.field)) {
          x.value = pending[x.dataset.field];
          if (x.dataset.field === active.dataset.field) x.focus();
        }
  }
  if(changed("events") && get("modal-osp-alarm")?.style.display==="flex" && ospAlarmMode==="eremiza"){
    const e=ospAlarmEvent(),f=get("osp-alarm-details");
    if(e && !f.contains(document.activeElement) && JSON.stringify(old.events.find(x=>x.id===e.id)?.eremizaForm)!==JSON.stringify(e.eremizaForm))renderOspAlarm();
  }
  if (old.currentCPRData?.id !== currentCPRData?.id) {
    const modal = get("cpr-modal");
    document.querySelectorAll("#minimized-bar .minimized-item").forEach((x) => {
      if (x.textContent.includes("Zgłoszenie CPR")) x.remove();
    });
    if (currentCPRData) {
      for (const k of ["id", "city", "street", "caller", "desc"])
        safeSetElementText("cpr-" + k, k==="street"?formatCprAddress(currentCPRData):currentCPRData[k]);
      Object.assign(modal.style, {
        display: "flex",
        visibility: "visible",
        opacity: 1,
        position: "fixed",
        top: "54px",
        right: "18px",
        left: "auto",
        zIndex: 99999,
      });
      startCprFormatkaAlarm();
    } else {
      modal.style.display = "none";
      stopCprFormatkaAlarm();
    }
  }
  get("clock-box").textContent = getSimulationClockLabel();
  get("clock-box").classList.toggle("simulation-night", isSimulationNight());
  if(changed("currentWeather")||changed("selectedSeasonOverride")||changed("activeWeatherEpisode")||activeWeatherEpisode?.kind==="wiatr"&&Math.floor(old.simClockSeconds/86400)!==Math.floor(simClockSeconds/86400))updateWeatherDisplay(false);
  if(changed("simSpeed")){
  ensureVersionBadgeInStatusBar();
  for (const n of [1, 2, 5, 10]) {
    const btn = get("btn-speed-" + n + "x");
    if (btn)
      Object.assign(btn.style, {
        background: n === simSpeed ? "#0a246a" : "#e1e1e1",
        color: n === simSpeed ? "white" : "black",
      });
  }
  }
  document.documentElement.style.visibility = "visible";
}
function swdSound(src) {
  if(typeof src==='string' && /^selekt(?:ksrg|-osp-[a-z-]+)?\.wav$/.test(src))src='selekty/'+src;
  if (src === "eremiza-alarm.mp3") return playEremizaAlarm();
  if(validOspSelectFiles.has(src))return enqueueOspSound(src);
  if(src==="motorola.ogg"){
    audioMotorola.currentTime=0;
    audioMotorola.play().catch(()=>{});
  }
}
const contacts=new Map();
function swdReset() {
  window.shared841=[];window.summary843=null;
  resetOspSounds();
  document.querySelectorAll(".swd-extra").forEach(d=>{d.stopTest?.();d.remove();});
  contacts.clear();
  clearPendingRadioCalls();ospDispatchQuestions.clear();
  document.getElementById('history847')?.setAttribute('hidden','');
  pendingDepartureGroups.forEach(x=>clearTimeout(x.timer));pendingDepartureGroups.clear();
  document.querySelectorAll("#local-order,#regional-order").forEach(d=>d.remove());
  stopCprFormatkaAlarm();
  for (const k in openRadioWindows) closeRadioWindow(k);
  document
    .querySelectorAll(".modal-overlay,#cpr-modal")
    .forEach((x) => (x.style.display = "none"));
  selectedEvIdForRadio = activeEditingId = eremizaSelected = null;
  selectedVehicles = [];
  ospAlarmSelections.clear();
  document.getElementById("minimized-bar")?.replaceChildren();
  document.getElementById("details-sis-body")?.replaceChildren();
  document.getElementById("details-title")?.replaceChildren();
  document.getElementById("eremiza-history-detail")?.replaceChildren();
  document.getElementById("eremiza-history-list")?.replaceChildren();
}
if (!window.swdEngine) {
  window.swdOnline = true;
  confirmDispatch = async () => {
    const selected = [
      ...document.querySelectorAll("#dispatch-list input:checked"),
    ];
    let plan;try{plan=gearChoices(selected);}catch(e){alert(e.message);return;}
    selectedVehicles = plan.cars.map(c=>({... (selectedVehicles.find(v=>v.id===c.value&&v.unitName===c.dataset.unit)||{id:c.value,unitName:c.dataset.unit}),gear:plan.links.get(c.value)}));
    document.getElementById("lbl-selected-count").textContent =
      "Wybrano pojazdów: " + selectedVehicles.length;
    closeModal("modal-dispatch");
  };
  const send = (q) => swdRequest(q).catch((e) => alert(e.message));
  const originalAccept = acceptCPRToEvent,
    originalClose = closeCPR;
  setSimulationSpeed = (speed) => send({ op: "speed", speed });
  setSimulationSeason = (season) => send({ op: "season", season });
  simulateIncomingCPR = () => send({ op: "generate" });
  acceptCPRToEvent = async () => {
    if (!currentCPRData) return;
    try {
      const cpr = await swdRequest({ op: "accept", id: currentCPRData.id });
      const stats = shiftStats.cprAccepted;
      currentCPRData = cpr;
      originalAccept();
      shiftStats.cprAccepted = stats;
    } catch (e) {
      alert(e.message);
    }
  };
  closeCPR = (accepted) => {
    if (accepted || !currentCPRData) return originalClose(true);
    return send({
      op: "reject",
      id: currentCPRData.id,
      reason:
        prompt(
          "Podaj powód odrzucenia formatki CPR",
          "Zgłoszenie niepotwierdzone / fałszywe",
        ) || "Inne",
    });
  };
  let chain=Promise.resolve();
  function transmit(op,id,text){
    const channel=op==="main"?op:id;
    chain=chain.then(async()=>{
      const pa=await swdRequest({op,id,text,pa:contacts.get(channel)});
      if(pa)contacts.set(channel,pa);else contacts.delete(channel);
    }).catch(err=>alert(err.message));
    return chain;
  }
  sendMainRadioDispatchMsg=text=>transmit("main",selectedEvIdForRadio,text);
  sendRadioReplyDynamic=(id,text)=>transmit("radio",id,text);
  setVehicleStatusManual = (id, status) => send({ op: "status", id, status });
  addCustomUnit = (type) => {
    const fields = ["Nazwa jednostki", "Miejscowość", "Adres strażnicy"].map(
      (x) => prompt(x),
    );
    if (fields.every(Boolean)) send({ op: "unit", type, fields });
  };
  addCustomVehicle = (type) => {
    const fields = ["Nazwa jednostki", "Numer operacyjny", "Typ i marka"].map(
      (x) => prompt(x),
    );
    if (fields.every(Boolean)) send({ op: "vehicle", type, fields });
  };
  finishCurrentEvent = () =>
    send({ op: "finish", id: activeEditingId ?? selectedEvIdForRadio }).then(
      () => closeModal("modal-event"),
    );
  let saving = false;
  saveEvent = async () => {
    if (saving) return;
    saving = true;
    const q = {
      op: "save",
      cprId: pendingCprPoint?.id,
      id: activeEditingId,
      rev: swdRevision,
      services: servicesState,
      flags: readEventFlags(),
      notes: document.getElementById('event-notes').value,
      manual: eventJrgManualOverride,
      road: pendingExpresswayEventLocation,
      type: document.querySelector('[name="ev-type"]:checked')?.value,
      vehicles: cardVehicles(selectedVehicles),
      original: activeEditingId===null?null:editBaseline,
    };
    for (const k of ["city", "street", "time", "desc", "jrg", "subtype","lead","area", ...locationFields])
      q[k] = document.getElementById("inp-ev-" + k)?.value || "";
    // Automatyczne pola muszą być wyliczone z ostatecznego rejonu na serwerze,
    // a nie zapisane jako ręczna blokada ze wstępnego podglądu miejscowości.
    for(const k of ["lead","area"])if(!document.getElementById("inp-ev-"+k)?.dataset.pinned)q[k]="";
    try {
      await swdRequest(q);
      closeModal("modal-event");
    } catch (e) {
      alert(e.message);
    } finally {
      saving = false;
    }
  };
  sendOspAlarm = async () => {
    if (ospAlarmBusy) return;
    const ev = ospAlarmEvent();
    if (!ev) return;
    const ids = [
      ...document.querySelectorAll(
        "#osp-alarm-list input:checked:not(:disabled)",
      ),
    ].map((c) => c.value);
    if (!ids.length) return alert("Wybierz zastępy OSP.");
    ospAlarmBusy = true;
    try {
      await swdRequest({
        op: "alarm",
        id: ev.id,
        ids,
        mode: ospAlarmMode,
        form: readEremizaForm(document.getElementById("osp-alarm-details")),
      });
      renderOspAlarm();
    } catch (e) {
      alert(e.message);
    } finally {
      ospAlarmBusy = false;
    }
  };
  let resetting847=false;
  resetShiftState = async () => {
    if(resetting847||!confirm('Zresetować zmianę '+swdRoom+' • '+commandStation+' dla wszystkich graczy?'))return;
    resetting847=true;
    try{
      const res=await swdRequest({op:'resetCounty',county:currentCountyId,id:Number(swdRoom)});
      if(!res?.reset847)throw Error('Brak potwierdzenia zapisu. Sprawdź wersję serwera i stan zmiany.');
      alert('Zresetowano zmianę '+res.id+' • '+commandStation+'.');
    }catch(err){alert(err.message)}finally{resetting847=false}
  };
  importShiftStateFromFile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      try {
        const data = JSON.parse(await input.files[0].text());
        if (confirm("Zastąpić bieżącą służbę zapisem?"))
          await swdRequest({ op: "import", id: swdRoom, data });
      } catch (e) {
        alert(e.message);
      }
    };
    input.click();
  };
}
