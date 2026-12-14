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
    case "main":
      sendMainRadioDispatchMsg(clean(q.text)).catch(console.warn);
      return;
    case "radio":
      checkCommand(ev);
      sendRadioReplyDynamic(ev.id, clean(q.text)).catch(console.warn);
      return;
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
    case "history": {
      const r = eremizaRecords.find((x) => x.key === q.key);
      checkCommand(r);
      editAlarm(r, q.form);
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
      eventJrgManualOverride = !!q.manual;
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
