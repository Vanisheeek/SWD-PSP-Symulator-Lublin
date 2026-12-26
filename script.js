// --- STAŁA WERSJI APLIKACJI SWDST ---
const APP_VERSION = window.RAW_PROFILES?.[0]?.id==="opolski"?"SWDST 8.23 • SKKP Opole Lubelskie • mapa orientacyjna":"SWDST 8.22.0 (Lublin KM PSP - Powiat Lubelski)";

// --- MODUŁ AUDIO ---
const audioSelekt = new Audio('selekty/selekt.wav'); // OSP spoza KSRG
const audioSelektKSRG = new Audio('selekty/selektksrg.wav'); // OSP KSRG
const audioCpr = new Audio('nowe zdarzenie odbierz.mp3');
audioCpr.loop = true;
const audioMonitoring = new Audio('monitoring.mp3');
audioMonitoring.loop = true;
const audioEremiza = new Audio('eremiza-alarm.mp3');
audioEremiza.volume = 0.5;
let erStop; function playEremizaAlarm(){clearTimeout(erStop);erStop=setTimeout(()=>audioEremiza.pause(),2000); audioEremiza.currentTime=0; audioEremiza.play().catch(()=>{}); }
const audioMotorola = new Audio('motorola.ogg');

function currentLine112(){
 return currentCPRData?.openLine&&swdPhoneCalls.find(c=>c.ref112===currentCPRData.id&&c.source==='line112'&&c.status==='active');
}
function updateLine112(){
 if(window.swdEngine)return;
 const b=document.getElementById('line112');
 if(b)b.hidden=!currentLine112();
}
function startCprFormatkaAlarm() {
    updateLine112();
    stopCprFormatkaAlarm();
    const alarm=currentCPRData;
    const monitoring=alarm && (alarm.monitoringAlarm || alarm.dispatchKind==='monitor' ||
        /alarm z monitoringu pożarowego/i.test(alarm.desc||''));
    const player=monitoring?audioMonitoring:audioCpr;
    player.play().catch(() => {
        if(player===audioMonitoring && player.error && currentCPRData===alarm)
            audioCpr.play().catch(()=>{});
    });
}

function stopCprFormatkaAlarm() {
    for(const player of [audioCpr,audioMonitoring]){
        player.pause();
        player.currentTime=0;
    }
}

function playSound(type) {
    if (type === 'cpr') startCprFormatkaAlarm();
    else if (type === 'motorola') { audioMotorola.currentTime = 0; audioMotorola.play().catch(() => {}); }
}

// Indywidualne selekty dostarczone dla konkretnych OSP.
const OSP_SELECT_FILES = Object.freeze({
  "OSP KSRG Nasutów": "selekty/selekt-osp-nasutow.wav",
  "OSP Jastków": "selekty/selekt-osp-jastkow.wav",
  "OSP KSRG Borzechów": "selekty/selekt-osp-borzechow.wav",
  "OSP KSRG Pawlin": "selekty/selekt-osp-pawlin.wav",
  "OSP KSRG Chmiel": "selekty/selekt-osp-chmiel.wav",
  "OSP Lublin - Głusk": "selekty/selekt-osp-lublin-glusk.wav",
  "OSP KSRG Niemce": "selekty/selekt-osp-niemce.wav",
  "OSP KSRG Bełżyce": "selekty/selekt-osp-belzyce.wav",
  "OSP Dys": "selekty/selekt-osp-dys.wav",
  "OSP KSRG Garbów": "selekty/selekt-osp-garbow.wav",
  "OSP KSRG Kozubszczyzna": "selekty/selekt-osp-kozubszczyzna.wav",
  "OSP KSRG Moszenki": "selekty/selekt-osp-moszenki.wav",
  "OSP KSRG Piotrków": "selekty/selekt-osp-piotrkow.wav",
  "OSP KSRG Płouszowice": "selekty/selekt-osp-plouszowice.wav",
  "OSP KSRG Radawiec Duży": "selekty/selekt-osp-radawiec-duzy.wav",
  "OSP KSRG Strzeszkowice Duże": "selekty/selekt-osp-strzeszkowice-duze.wav",
  "OSP KSRG Tarnawka": "selekty/selekt-osp-tarnawka.wav",
  "OSP KSRG Turka": "selekty/selekt-osp-turka.wav",
  "OSP KSRG Wilczopole": "selekty/selekt-osp-wilczopole.wav",
  "OSP KSRG Wola Przybysławska": "selekty/selekt-osp-wola-przybyslawska.wav",
  "OSP Jakubowice Konińskie - Kolonia": "selekty/selekt-osp-jakubowice-koninskie-kolonia.wav",
  "OSP Zagórze": "selekty/selekt-osp-zagorze.wav",
  "OSP KSRG Świdnik Duży": "selekty/selekt-osp-swidnik-duzy.wav"
});
function normalizeOspSelectUnitName(name) {
    return normalizeRadioText(name).replace(/^osp\s+/, '').replace(/^ksrg\s+/, '');
}
const ospSelectByName = new Map(Object.entries(OSP_SELECT_FILES).map(([name,file])=>[normalizeOspSelectUnitName(name),file]));
const validOspSelectFiles = new Set(['selekty/selekt.wav','selekty/selektksrg.wav',...Object.values(OSP_SELECT_FILES)]);
function ospSelectFile(unit){
    return ospSelectByName.get(normalizeOspSelectUnitName(unit?.name)) ||
        (/\bKSRG\b/i.test(unit?.name||'')?'selekty/selektksrg.wav':'selekty/selekt.wav');
}
// Kolejka odtwarzania na kliencie: pełny selekt, potem następny.
const ospSoundQueue=[];
let currentOspSound=null;
function resetOspSounds(){
    ospSoundQueue.length=0;
    if(currentOspSound){currentOspSound.onended=null;currentOspSound.onerror=null;currentOspSound.pause();currentOspSound=null;}
}
function enqueueOspSound(src){
    if(!validOspSelectFiles.has(src))return;
    ospSoundQueue.push(src);
    const next=()=>{
        if(currentOspSound||!ospSoundQueue.length)return;
        const clip=new Audio(ospSoundQueue.shift());
        currentOspSound=clip;
        const done=()=>{if(currentOspSound!==clip)return;clip.onended=null;clip.onerror=null;currentOspSound=null;next();};
        clip.onended=done;clip.onerror=done;clip.play().catch(done);
    };
    next();
}

function playOspAlarmRepeated(ospVehicles) {
    if (!Array.isArray(ospVehicles) || ospVehicles.length === 0) return;

    // Jeden selekt na jednostkę OSP, niezależnie od liczby jednocześnie
    // dysponowanych zastępów. Kolejne dodysponowanie uruchomi nowy selekt,
    // ponieważ do funkcji trafiają wyłącznie nowo dodane zastępy.
    const uniqueUnits = new Map();
    ospVehicles.forEach(vehicle => {
        if (!vehicle || vehicle.reassignedFromRoute) return;
        const unit = unitsOSP.find(candidate =>
            vehicle.unitName ? candidate.name === vehicle.unitName :
            (Array.isArray(candidate.vehicles) && candidate.vehicles.some(v => String(v.id) === String(vehicle.id)))
        );
        if (!unit) return;
        const key = String(unit.name || vehicle.unitName || vehicle.id);
        if (!uniqueUnits.has(key)) uniqueUnits.set(key, unit);
    });

    for(const unit of uniqueUnits.values()){
        const src=ospSelectFile(unit);
        // Serwer rozsyła zdarzenia audio; każdy klient odtwarza kolejkę samodzielnie.
        if(window.swdEngine)new Audio(src).play().catch(()=>{});
        else enqueueOspSound(src);
    }
}

// --- SILNIK AI (bez kluczy API zapisanych w publicznym kodzie strony) ---
async function callUniversalAI(systemPrompt, userPrompt, jsonMode = false) {
    const combinedPrompt = `${systemPrompt}\n\nPolecenie:\n${userPrompt}`;
    const timeoutMs = 14000;

    // Główny endpoint zgodny z formatem OpenAI.
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch('https://text.pollinations.ai/openai', {
                method: 'POST',
                signal: controller.signal,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'openai',
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    temperature: jsonMode ? 0.55 : 0.62,
                    max_tokens: jsonMode ? 420 : 620,
                    jsonMode: jsonMode
                })
            });
            if (response.ok) {
                const data = await response.json();
                const content = data?.choices?.[0]?.message?.content;
                if (typeof content === 'string' && content.trim()) return content.trim().replace(/[<>]/g,'');
            }
        } finally {
            clearTimeout(timeoutId);
        }
    } catch (err) {}

    // Drugi wariant tego samego dostawcy – przydaje się, gdy API POST jest chwilowo niedostępne.
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const url = `https://text.pollinations.ai/${encodeURIComponent(combinedPrompt)}?model=openai&temperature=0.58`;
            const response = await fetch(url, { method: 'GET', signal: controller.signal, cache: 'no-store' });
            if (response.ok) {
                const content = (await response.text()).trim();
                if (content) return content.replace(/[<>]/g,'').replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
            }
        } finally {
            clearTimeout(timeoutId);
        }
    } catch (err) {}

    throw new Error('AI Offline');
}

// --- BEZPIECZNE FORMATOWANIE ADRESU (BEZ UNDEFINED) ---
function getSafePlace(ev) {
    if (!ev || !ev.street || ev.street.includes('undefined') || ev.street.trim() === '') {
        return ev && ev.city ? ev.city : "Lublin";
    }
    return /^\d+[a-z]?(?:\/\d+)?$/i.test(ev.street.trim()) ? `${ev.city} ${ev.street.trim()}` : `${ev.city}, ${ev.street}`;
}

// Formatowanie wyłącznie kolumny lokalizacji; dane adresowe i GPS bez zmian.
function formatEventListPlace(ev) {
    const city = String(ev?.city || '').trim();
    const address = String(ev?.street || '').trim();
    if (!address || address.includes('undefined')) return city;
    if (/^\d/i.test(address)) return `${city} ${address}`;
    if(/^(?:Brak dokładnego adresu|Punkt wskazany)/.test(address))return city+', '+address;
    if (ev.highway || /^(?:[SAD]\d+|DK\s*\d+|DW\s*\d+|droga|las|pole|teren|łąka|nieużytek|kompleks leśny)\b/i.test(address)) return `${city}, ${address}`;
    const key = resolveTownKey(city) || city;
    const row = prgLookupRow(key,address);
    if (row && !row[0]) return `${city} ${address}`;
    if (!row && !/\d/.test(address)) return `${city}, ${address}`;
    const prefix = /^(?:ul\.|ulica\b|al\.|alej[ae]\b|pl\.|plac\b|os\.|osiedle\b|rondo\b|skwer\b|bulwar\b)/i.test(address) ? '' : 'ul. ';
    return `${city}, ${prefix}${address}`;
}

function formatCprAddress(ev) {
    const city=String(ev?.city||'').trim(), full=formatEventListPlace(ev);
    return full.startsWith(city+', ')?full.slice(city.length+2):full.startsWith(city+' ')?full.slice(city.length+1):String(ev?.street||'');
}
// --- ZOPTYMALIZOWANY DEKOMPRESOR PROFILI POWIATÓW ---
function unpackProfile(raw) {
    const locationsDatabase = {}, gpsCoords = {}, realStreetsByTown = {}, unitExactLocations = {};
    if (raw && raw.towns) {
        // Niektóre gminy mają miejscowości o identycznych nazwach.
        // Klucz z nazwą gminy zapobiega nadpisywaniu współrzędnych i ulic.
        const townNameCounts = {};
        raw.towns.forEach(([tName]) => {
            townNameCounts[tName] = (townNameCounts[tName] || 0) + 1;
        });

        raw.towns.forEach(([tName, regionDesc, lat, lng, streets]) => {
            const townKey = townNameCounts[tName] > 1
                ? `${tName} (${regionDesc})`
                : tName;
            const administrativeArea = regionDesc === "m. Lublin"
                ? "miasto na prawach powiatu Lublin"
                : `${regionDesc}, ${raw.countyName}`;

            locationsDatabase[townKey] = `${administrativeArea}, woj. ${raw.voivodeship}`;
            gpsCoords[townKey] = townReference(tName,regionDesc,lat,lng);
            realStreetsByTown[townKey] = streets || [];
        });
    }
    const mapUnitList = (list) => (list || []).map(([uName, town, addr, lat, lng, locked, vehs]) => {
        unitExactLocations[uName] = { town, address: addr, lat, lng, locked: !!locked };
        return {
            name: uName,
            vehicles: (Array.isArray(vehs) ? vehs : []).filter(v => Array.isArray(v) && v.length >= 2 && v[0] != null).map(([id, name, obsada]) => ({ id, name, status: "green", obsada: obsada ?? 6 }))
        };
    });
    return {
        id: raw.id, name: raw.name, radioCallsign: raw.radioCallsign, desc: raw.desc,
        voivodeship: raw.voivodeship, countyName: raw.countyName, mapCenter: raw.mapCenter,
        bbox: raw.bbox, jrgList: raw.jrgList, defaultTown: raw.defaultTown,
        locationsDatabase, gpsCoords, realStreetsByTown, unitExactLocations,
        unitsPSP: mapUnitList(raw.psp), unitsOSP: mapUnitList(raw.osp)
    };
}

const COUNTY_PROFILES = {};
if (typeof RAW_PROFILES !== 'undefined') {
    RAW_PROFILES.forEach(rp => { COUNTY_PROFILES[rp.id] = unpackProfile(rp); });
} else {
    console.error("Błąd: Plik profiles.js nie został załadowany przed script.js!");
}

// Profil domyślny pochodzi z profiles.js (np. ID "lubelski").
const DEFAULT_COUNTY_ID = Object.keys(COUNTY_PROFILES)[0] || "lublin";
let currentCountyId = DEFAULT_COUNTY_ID;
let currentCountyCallsign = (COUNTY_PROFILES[currentCountyId] && COUNTY_PROFILES[currentCountyId].radioCallsign) || "Lublin 998";
let currentUserRank = "asp.";
let currentUserName = "";

let locationsDatabase = COUNTY_PROFILES[currentCountyId] ? { ...COUNTY_PROFILES[currentCountyId].locationsDatabase } : {};
let townsList = Object.keys(locationsDatabase);
let realStreetsByTown = COUNTY_PROFILES[currentCountyId] ? { ...COUNTY_PROFILES[currentCountyId].realStreetsByTown } : {};
let gpsCoords = COUNTY_PROFILES[currentCountyId] ? { ...COUNTY_PROFILES[currentCountyId].gpsCoords } : {};
let unitExactLocations = COUNTY_PROFILES[currentCountyId] ? JSON.parse(JSON.stringify(COUNTY_PROFILES[currentCountyId].unitExactLocations)) : {};
let unitsPSP = COUNTY_PROFILES[currentCountyId] ? JSON.parse(JSON.stringify(COUNTY_PROFILES[currentCountyId].unitsPSP)) : [];
let unitsOSP = COUNTY_PROFILES[currentCountyId] ? JSON.parse(JSON.stringify(COUNTY_PROFILES[currentCountyId].unitsOSP)) : [];

function getStorageKeyForCounty(countyId) { return `SWDST_SAVED_SHIFT_STATE_${countyId}_V2`; }

function getFormattedOperatorName() {
    return (currentUserName && currentUserName.trim() !== "")
        ? `${currentUserRank} ${currentUserName.trim()}`
        : "Nazwa Użytkownika (Niezalogowany)";
}

function updateStatusBarUserDisplay() {
    const firstSpan = document.querySelector('.status-bar span');
    if (!firstSpan || !COUNTY_PROFILES[currentCountyId]) return;
    const pName = COUNTY_PROFILES[currentCountyId].name;
    firstSpan.innerHTML = (currentUserName && currentUserName.trim() !== "")
        ? `Zalogowano jako: <b>${currentUserRank} ${currentUserName.trim()}</b> <span style="color:#0a246a; font-weight:bold; margin-left:6px;">[${pName}]</span>`
        : `Zalogowano jako: <b style="color:#777; font-style:italic;">Nazwa Użytkownika</b> <span style="color:#0a246a; font-weight:bold; margin-left:6px;">[${pName}]</span>`;
}

function updateJrgSelectOptions() {
    if (!COUNTY_PROFILES[currentCountyId]) return;
    const jrgList = COUNTY_PROFILES[currentCountyId].jrgList || [];
    const eventJrg = document.getElementById('inp-ev-jrg');
    // Pole rejonu zdarzenia nie może domyślnie wskazywać JRG 1.
    // Pusta wartość pozostaje do czasu ustalenia lokalizacji zdarzenia.
    if (eventJrg) eventJrg.innerHTML = `<option value="">-- ustalany z lokalizacji zdarzenia --</option>` + jrgList.map(j => `<option value="${j}">${j}</option>`).join('');
    ['inp-ev-lead', 'inp-ev-area'].forEach(selId => {
        const el = document.getElementById(selId);
        if(el)delete el.dataset.pinned; if (el) el.innerHTML = "<option></option>"+ jrgList.map(j => `<option value="${j}">${j}</option>`).join('');
    });
}

function ensureLauncherModalExists() {
    if (document.getElementById('modal-launcher')) return;
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'modal-launcher';
    modal.style.cssText = 'display:flex; background:rgba(10, 36, 106, 0.45); z-index:12000;';

    // Lista rejonów pobierana z profili. Zabezpieczenie na wypadek,
    // gdy RAW_PROFILES nie jest dostępne, ale profile zostały już rozpakowane.
    const rawProf = (typeof RAW_PROFILES !== 'undefined' && Array.isArray(RAW_PROFILES) && RAW_PROFILES.length)
        ? RAW_PROFILES
        : Object.values(COUNTY_PROFILES || {});
    const radiosHtml = rawProf.map((rp) => `
        <label style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border: 1.5px solid #0a246a; background: ${rp.id === currentCountyId ? '#f0f5ff' : '#ffffff'}; cursor: pointer; border-radius: 3px;">
            <input type="radio" name="launcher-county" value="${rp.id}" ${rp.id === currentCountyId ? 'checked' : ''}>
            <div>
                <div style="font-weight: bold; color: #0a246a; font-size: 12px;">${rp.name}</div>
                <div style="font-size: 10px; color: #444;">${rp.desc} • Kryptonim: <b>${rp.radioCallsign}</b></div>
            </div>
        </label>
    `).join('');

    modal.innerHTML = `
        <div class="modal-window" style="width: 520px; background: #ece9d8; border: 2px solid #0a246a; box-shadow: 0 6px 25px rgba(0,0,0,0.6);">
            <div class="modal-header" style="background: linear-gradient(90deg, #0a246a, #1d4f91); color: #fff; padding: 6px 10px; font-size: 13px;">
                <span>🚒 ${APP_VERSION} — Logowanie Dyspozytora KM PSP Lublin</span>
            </div>
            <div class="modal-body" style="padding: 12px; display: flex; flex-direction: column; gap: 10px;">
                <div class="form-box" style="padding: 8px;">
                    <div class="form-title" style="font-size: 12px; margin-bottom: 6px;">1. Dane Dyspozytora Stanowiska Kierowania</div>
                    <div style="display: flex; gap: 8px;">
                        <div class="form-group" style="width: 135px;">
                            <label>Stopień służbowy:</label>
                            <select id="launcher-rank" style="padding: 4px;">
                                <option value="str.">strażak</option><option value="st. str.">st. strażak</option>
                                <option value="sekc.">sekcyjny</option><option value="st. sekc.">st. sekcyjny</option>
                                <option value="mł. ogn.">mł. ogniomistrz</option><option value="ogn.">ogniomistrz</option>
                                <option value="st. ogn.">st. ogniomistrz</option><option value="mł. asp.">mł. aspirant</option>
                                <option value="asp." selected>aspirant</option><option value="st. asp.">st. aspirant</option>
                                <option value="asp. szt.">asp. sztabowy</option><option value="mł. kpt.">mł. kapitan</option>
                                <option value="kpt.">kapitan</option><option value="st. kpt.">st. kapitan</option>
                            </select>
                        </div>
                        <div class="form-group" style="flex: 1;">
                            <label>Identyfikator / Nazwa operatora:</label>
                            <input type="text" id="launcher-username" placeholder="Nazwa Użytkownika" style="padding: 4px 8px; font-size: 12px; font-weight: bold;" onkeypress="if(event.key==='Enter') confirmLauncherLogin()">
                        </div>
                    </div>
                </div>
                <div class="form-box" style="padding: 8px;">
                    <div class="form-title" style="font-size: 12px; margin-bottom: 6px;">2. Wybór Rejonu Operacyjnego</div>
                    <div style="display: flex; flex-direction: column; gap: 5px; max-height: 270px; overflow-y: auto; padding-right: 4px;">
                        ${radiosHtml || '<div style="padding:8px;color:#8b0000;font-weight:bold;">Nie udało się wczytać listy rejonów. Sprawdź, czy plik profiles.js znajduje się obok index.html.</div>'}
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="btn-win" style="padding: 6px 18px; font-weight: bold; font-size: 12px; background: #e2f0d9; border: 1.5px solid #155724; color: #155724;" onclick="confirmLauncherLogin()">🚀 Rozpocznij służbę w SWD ➔</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function openLauncherModal() {
    if(!window.swdEngine)return swdProfile();
    ensureLauncherModalExists();
    const inpUser = document.getElementById('launcher-username');
    const selRank = document.getElementById('launcher-rank');
    if (inpUser) inpUser.value = currentUserName;
    if (selRank) selRank.value = currentUserRank;
    const rad = document.querySelector(`input[name="launcher-county"][value="${currentCountyId}"]`);
    if (rad) rad.checked = true;
    document.getElementById('modal-launcher').style.display = 'flex';
}

function confirmLauncherLogin() {
    const inpUser = document.getElementById('launcher-username');
    const selRank = document.getElementById('launcher-rank');
    const chosenCountyRadio = document.querySelector('input[name="launcher-county"]:checked');

    currentUserRank = selRank ? selRank.value : "asp.";
    currentUserName = inpUser ? inpUser.value.trim() : "";
    const newCountyId = chosenCountyRadio ? chosenCountyRadio.value : currentCountyId;

    localStorage.setItem('SWDST_USER_SESSION', JSON.stringify({
        rank: currentUserRank, username: currentUserName, countyId: newCountyId
    }));

    applyCountyProfile(newCountyId);
    updateStatusBarUserDisplay();

    const modal = document.getElementById('modal-launcher');
    if (modal) modal.style.display = 'none';
}

function applyCountyProfile(countyId) {
    if(countyId==="opolski"){document.title=APP_VERSION;const desk=document.getElementById('desk90');if(desk)desk.textContent='Dyżurny SKKP';document.getElementById("inp-ev-city").placeholder="Opole Lubelskie, Poniatowa, Chodel…";}
    clearPendingRadioCalls();
    const profile = COUNTY_PROFILES[countyId] || COUNTY_PROFILES[DEFAULT_COUNTY_ID];
    if (!profile) return;
    
    currentCountyId = profile.id;
    currentCountyCallsign = profile.radioCallsign;

    locationsDatabase = { ...profile.locationsDatabase };
    townsList = Object.keys(locationsDatabase);
    realStreetsByTown = { ...profile.realStreetsByTown };
    gpsCoords = { ...profile.gpsCoords };
    unitExactLocations = JSON.parse(JSON.stringify(profile.unitExactLocations));
    unitsPSP = JSON.parse(JSON.stringify(profile.unitsPSP));
    unitsOSP = JSON.parse(JSON.stringify(profile.unitsOSP));

    unitsOSP.forEach(u => {
        u.vehicles.forEach(v=>v.obsada=ospCrew(v,true));
    });

    plannedOutings = []; nextSecurityRealAt = 0; nextExerciseRealAt = 0;
    events = []; selectedEvIdForRadio = null; activeEditingId = null;
    mainRadioLogs = []; communicatorLogs=[]; cprCounter = 101;
    shiftStats = { cprTotalGenerated: 0, cprAccepted: 0, cprRefused: 0, refusalReasons: {} };
    Object.keys(openRadioWindows).forEach(k => closeRadioWindow(k));

    const restoredShift = false;
    if (!restoredShift) initializeSimulationCalendar(selectedSeasonOverride);
    updateJrgSelectOptions();
    renderUnits();
    renderEvents();
    renderSelectedEventDetails();

    const mainHdr = document.querySelector('#main-radio-modal .main-radio-header span');
    if (mainHdr) mainHdr.innerText = `📻 Główne Radio ${currentCountyId==="opolski"?"SKKP":"SKKM"} (${currentCountyCallsign})`;
    updateMainRadioChat();

    stationsGeocoded = false;
    if(window.swdEngine) geocodeAllFireStationsExact();
    if (leafletMap) {
        leafletMap.setView(profile.mapCenter, 12);
        updateMapMarkers();
    }
}

function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// --- ROBUST OSRM ROUTING Z SZYBSZYM DOJAZDEM UPRZYWILEJOWANYM I AUTOMATYCZNYM FALLBACKEM ---
// Łącz równoczesne zapytania o ten sam adres lub trasę w obrębie zmiany.
const routeCache=new Map(),addressCache=new Map();
function cachedLookup(cache,key,lookup,ttl,limit){
    const hit=cache.get(key);
    if(hit&&hit.until>Date.now())return hit.promise;
    if(cache.size>=limit)cache.delete(cache.keys().next().value);
    const item={until:Infinity};
    item.promise=lookup().then(result=>{
        item.until=Date.now()+(result&&!result.approximate&&result.coordinates!==null?ttl:15000);
        return result;
    },error=>{cache.delete(key);throw error});
    cache.set(key,item);
    return item.promise;
}
function getRoadRouting(a,b,c,d,geometry=true){
    const target=target822(c,d)||target822(a,b);
    return cachedLookup(routeCache,[a,b,c,d,geometry,target?.kind,target?.bearing].join(','),()=>loadRoadRouting(a,b,c,d,geometry),120000,64).then(clearRoute);
}
async function loadRoadRouting(lat1, lon1, lat2, lon2, withGeometry = true) {
    const straightLineKm = haversineKm(lat1, lon1, lat2, lon2);
    const highwayTarget=target822(lat2,lon2),origin=target822(lat1,lon1);
    const constraint=x=>Number.isFinite(x?.bearing)?Math.round(x.bearing)%360+',48':'';
    const extra=highwayTarget||origin?'&steps=true&radiuses='+(origin?(origin.kind==='mop'?110:22):'unlimited')+';'+(highwayTarget?(highwayTarget.kind==='mop'?110:22):'unlimited')+((constraint(origin)||constraint(highwayTarget))?'&bearings='+constraint(origin)+';'+constraint(highwayTarget):''):'';
    for(const host of ['router.project-osrm.org/route/v1/driving','routing.openstreetmap.de/routed-car/route/v1/driving']){
    try {
        const controller = new AbortController();
        // OSRM czasem odpowiada wolniej dla długich tras do ekspresówek.
        // Krótki timeout powodował prostą linię zamiast rzeczywistej trasy.
        const timeoutId = setTimeout(() => controller.abort(), highwayTarget||origin?3500:12000);
        try {
            const geomParam = withGeometry ? '?overview=full&geometries=geojson&alternatives=false' : '?overview=false';
            const params=host.startsWith('routing.')?extra.replaceAll('unlimited','600') : extra;
            const url = `https://${host}/${lon1},${lat1};${lon2},${lat2}${geomParam}${params}`;
            const res = await fetch(url, { signal: controller.signal });
            if (res.ok) {
                const data = await res.json();
                if (data.routes && data.routes.length > 0) {
                    const route = data.routes[0];
                    if(highwayTarget||origin){
                      for(const [x,index] of [[highwayTarget,1],[origin,0]]){
                       if(!x)continue;
                       const snap=data.waypoints?.[index]?.location;
                       if(!snap||haversineKm(x.lat,x.lng,snap[1],snap[0])>(x.kind==='mop'?.11:.023))throw Error('Punkt poza drogą');
                       const steps=route.legs?.[0]?.steps?.filter(k=>k.distance>0)||[];
                       if(x.kind==='mop'){if(!steps.some(k=>/S ?19\b/.test(k.ref||'')))throw Error('Brak wjazdu przez S19');continue}
                       const last=index?steps.at(-1):steps[0];
                       if(['road','tail'].includes(x.kind)&&! /S ?(?:12|17|19)\b/.test([last?.ref,last?.name,data.waypoints[index]?.name].join(' ')))throw Error('Inna droga');
                       const coords=route.geometry?.coordinates;
                       if(coords?.length>1){
                        const edge=index?coords.at(-1):coords[0];
                        const nearby=(index?[...coords].reverse():coords).find(c=>haversineKm(edge[1],edge[0],c[1],c[0])>=.006);
                        if(!nearby)throw Error('Brak kierunku');
                        const segment=index?[nearby,edge]:[edge,nearby];
                        const heading=bear822(...segment.map(p=>[p[1],p[0]]));
                        if(x.kind==='upper'&&(/S ?(?:12|17|19)\b/.test(last?.ref||'')||Math.abs(angle822(x.axis,heading)-90)<48))throw Error('Nie ten poziom');
                        if(angle822(x.bearing,heading)>65)throw Error('Inny kierunek');
                       }
                      }
                    }
                    if (route && typeof route.distance === 'number' && typeof route.duration === 'number') {
                        const distKm = route.distance / 1000;
                        if (distKm > Math.max(45,straightLineKm * 15)) throw new Error("Abnormal OSRM route");

                        let coordinates = null;
                        if (withGeometry && route.geometry && Array.isArray(route.geometry.coordinates)) {
                            coordinates = route.geometry.coordinates
                                .filter(c => Array.isArray(c) && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])))
                                .map(c => [Number(c[1]), Number(c[0])]);
                            // Jeśli router zakończył trasę daleko od zgłoszenia, nie pokazuj
                            // błędnej geometrii prowadzącej do innej drogi/miejscowości.
                            if (coordinates.length > 1) {
                                const end = coordinates[coordinates.length - 1];
                                if (haversineKm(end[0], end[1], lat2, lon2) > 0.6) throw new Error("OSRM destination snap too far");
                                if(haversineKm(...coordinates[0],lat1,lon1)>0.6)throw Error("Odległy start");
                            } else coordinates = null;
                        }
                        if(withGeometry&&!coordinates)throw Error("Brak trasy");
                        const alt=data.routes.slice(1).find(r=>r.duration>route.duration && r.duration<route.duration*1.8 && r.geometry?.coordinates?.length>1);
                        let detour=null;
                        if(alt){
                            const points=alt.geometry.coordinates.map(([x,y])=>[y,x]);
                            if(points.every(([y,x])=>Number.isFinite(y)&&Number.isFinite(x)) && haversineKm(...points.at(-1),lat2,lon2)<0.6 && haversineKm(...points[0],lat1,lon1)<0.6){
                                
                                detour={points,km:alt.distance/1000,sec:Math.ceil(alt.duration*0.4)};
                            }
                        }
                        return {
                            detour,
                            distanceKm: distKm,
                            durationSec: Math.max(5, route.duration * 0.4),
                            coordinates: coordinates
                        };
                    }
                }
            }
        } finally {
            clearTimeout(timeoutId);
        }
    } catch (e) {}

    }
    // Bez danych drogowych zachowaj czas przejazdu, bez fikcyjnego śladu GPS.
    const kmRounded=Math.max(0.1,Math.round(straightLineKm*11.5)/10);
    const travelSec=Math.max(5,Math.round(kmRounded*20));
    const fallbackCoords=null;
    return {
        distanceKm: kmRounded,
        durationSec: travelSec,
        coordinates: fallbackCoords
    };
}

function getTownBaseName(townKey) {
    return String(townKey || '').replace(/\s+\(gm\. [^)]+\)$/i, '').trim();
}

let townIndexSource;
const exactTownIndex=new Map(), baseTownIndex=new Map();
function resolveTownKey(cityName){
    const value=String(cityName||'').trim();
    if(!value)return null;
    if(Object.hasOwn(locationsDatabase,value))return value;
    if(townIndexSource!==locationsDatabase){
        townIndexSource=locationsDatabase;
        exactTownIndex.clear();baseTownIndex.clear();
        for(const k of Object.keys(locationsDatabase)){
            const full=k.toLocaleLowerCase('pl-PL'),base=getTownBaseName(k).toLocaleLowerCase('pl-PL');
            if(!exactTownIndex.has(full))exactTownIndex.set(full,k);
            baseTownIndex.set(base,baseTownIndex.has(base)?null:k);
        }
    }
    const key=value.toLocaleLowerCase('pl-PL');
    return exactTownIndex.get(key)||baseTownIndex.get(key)||null;
}

function getEventJrgLocationKey(city, street = '') {
    return `${String(resolveTownKey(city) || city || '').trim().toLocaleLowerCase('pl-PL')}|${String(street || '').trim().toLocaleLowerCase('pl-PL')}`;
}

function syncTownFields(cityName) {
    const townKey = resolveTownKey(cityName);
    if (!townKey) return false;
    const streetNow = document.getElementById('inp-ev-street')?.value || '';
    const newLocationKey = getEventJrgLocationKey(townKey, streetNow);
    if (activeEditingId===null && eventJrgLocationKey && eventJrgLocationKey.split('|')[0] !== newLocationKey.split('|')[0]) eventJrgManualOverride = false;
    eventJrgLocationKey = newLocationKey;
    const cityInput = document.getElementById('inp-ev-city');
    const regionInput = document.getElementById('inp-ev-region');
    if (cityInput) cityInput.value = townKey;
    if (regionInput) regionInput.value = locationsDatabase[townKey] || '';
    const assigned = eventJrgManualOverride?null:autoSelectJRGByCity(townKey);
    updateEventJrgRegionDisplay(assigned);
    return true;
}

async function getUnitProximityAsync(unitName, city, targetLat = null, targetLng = null) {
    const firstUnitKey = Object.keys(unitExactLocations)[0];
    const unitLoc = unitExactLocations[unitName];
    const defaultTown = COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].defaultTown : "Lublin";
    const targetTown = resolveTownKey(city) || defaultTown;
    const hasTargetCoords = targetLat !== null && targetLat !== undefined &&
        targetLng !== null && targetLng !== undefined &&
        Number.isFinite(Number(targetLat)) && Number.isFinite(Number(targetLng));
    const tCoords = hasTargetCoords ? [Number(targetLat), Number(targetLng)] : (gpsCoords[targetTown] || COUNTY_PROFILES[currentCountyId].mapCenter);

    let kmRounded = 1.5;
    let travelSec = 10;
    let routeCoords = null, detour=null, diverted=false;

    if (unitLoc && tCoords) {
        const roadRoute = await getRoadRouting(unitLoc.lat, unitLoc.lng, tCoords[0], tCoords[1], true);
        if (roadRoute && !isNaN(roadRoute.durationSec) && roadRoute.durationSec > 0) {
            kmRounded = Math.max(1.0, Math.round(roadRoute.distanceKm * 10) / 10);
            travelSec = Math.max(5, Math.round(roadRoute.durationSec));
            routeCoords = roadRoute.coordinates;diverted=!!roadRoute.diverted;detour=roadRoute.detour;
        }
    }
    return { diverted, detour, sec: travelSec, kmNum: kmRounded, km: `${kmRounded.toFixed(1)} km`, coordinates: routeCoords };
}

function getUnitProximity(unitName, city, targetLat = null, targetLng = null) {
    const unitLoc = unitExactLocations[unitName];
    const townKey = resolveTownKey(city) || String(city || '').trim();
    const hasExactTarget = targetLat !== null && targetLat !== undefined && targetLng !== null && targetLng !== undefined &&
        Number.isFinite(Number(targetLat)) && Number.isFinite(Number(targetLng));
    const townCoords = gpsCoords[townKey] || null;
    const tLat = hasExactTarget ? Number(targetLat) : (townCoords ? Number(townCoords[0]) : NaN);
    const tLng = hasExactTarget ? Number(targetLng) : (townCoords ? Number(townCoords[1]) : NaN);

    // Nie podstawiaj lokalizacji pierwszej jednostki ani fikcyjnego dystansu.
    // Brak współrzędnych oznacza brak danych i jednostka trafia na koniec listy.
    if (!unitLoc || !Number.isFinite(Number(unitLoc.lat)) || !Number.isFinite(Number(unitLoc.lng)) ||
        !Number.isFinite(tLat) || !Number.isFinite(tLng)) {
        return { sec: Number.MAX_SAFE_INTEGER, kmNum: Number.POSITIVE_INFINITY, km: 'brak danych', hasLocation: false };
    }

    const dist = haversineKm(Number(unitLoc.lat), Number(unitLoc.lng), tLat, tLng);
    const kmRounded = Math.max(0.1, Math.round(dist * 10) / 10);
    return { sec: Math.max(1, Math.round(kmRounded * 20)), kmNum: kmRounded, km: `${kmRounded.toFixed(1)} km`, hasLocation: true };
}

function generateDeparturePrepSeconds(unitName) {
    const isPSP = unitName.includes("JRG") || unitName.includes("KP PSP") || unitName.includes("KM PSP");
    const isKSRG = unitName.includes("KSRG");
    
    if (isPSP) {
        return Math.floor(Math.random() * (10 - 5 + 1)) + 5; // JRG/PSP: 5-10s
    } else if (isKSRG) {
        return 50 + Math.floor(Math.random()*36); // OSP KSRG: 50-85s
    } else {
        return 70 + Math.floor(Math.random()*31); // OSP zwykłe: 70-100s
    }
}

function calculateActionDurationSeconds(desc, subtype, type) {
    if (type === 'PZR') return -1;
    const text = ((desc || "") + " " + (subtype || "")).toLowerCase();
    const isBig = /poszukiwan|zaginion|hala|hali|magazyn|zakład|produkcyjn|las|leśn|mieszkan|kamienic|budynk|dach|poddasz|gospodarcz|stodoł|tartak|szkoł|składowisk/.test(text);
    if (isBig) return Math.floor(Math.random() * 601) + 300;
    if (/wypadek|zderzenie|chemiczn/.test(text)) return Math.floor(Math.random() * 181) + 240;
    return Math.floor(Math.random() * 121) + 150;
}

// Odczyt rejonu z indeksu publicznej warstwy WMS AbakusOSM.
function getJRGForCoordinates(lat,lng){
    if(lat===null||lat===undefined||lat===''||lng===null||lng===undefined||lng==='')return '';
    const x=Number(lng),y=Number(lat);
    if(currentCountyId==="opolski")return x>21.74&&x<22.26&&y>50.93&&y<51.34?"JRG Opole Lubelskie":"";
    if(!Number.isFinite(x)||!Number.isFinite(y)||currentCountyId!=='lubelski'||typeof SWD_ABAKUS_RASTER==='undefined')return '';
    // Najdokładniejszy dostępny obraz najpierw. Nie zgadujemy w pasie niepewności.
    for(let i=SWD_ABAKUS_RASTER.length-1;i>=0;i--){
        const r=SWD_ABAKUS_RASTER[i],[west,south,east,north]=r.bounds;
        if(x<west||x>=east||y<=south||y>north)continue;
        const col=Math.floor((x-west)/(east-west)*r.size),row=Math.floor((north-y)/(north-south)*r.size);
        const spans=r.rows[row]||[];
        for(let j=0;j<spans.length;j+=3){
            if(col<spans[j])break;
            if(col<spans[j+1])return COUNTY_PROFILES.lubelski.jrgList[spans[j+2]-1]||'';
        }
        return ''; // granica, napis lub sąsiedni powiat: nie podstawiamy najbliższej JRG
    }
    return '';
}
function autoSelectJRGByCity(cityName,streetName='',targetLat=null,targetLng=null){
    const profile=COUNTY_PROFILES[currentCountyId];
    if(!profile?.jrgList?.length)return '';
    const townKey=resolveTownKey(cityName)||String(cityName||'').trim();
    // Potwierdzone współrzędne są nadrzędne: żadnego doboru na podstawie odległości
    // ani podstawiania centrum miejscowości dla punktu poza granicami.
    if(targetLat!==null&&targetLat!==undefined&&targetLat!==''&&targetLng!==null&&targetLng!==undefined&&targetLng!==''&&Number.isFinite(Number(targetLat))&&Number.isFinite(Number(targetLng)))
        return getJRGForCoordinates(targetLat,targetLng);
    const local=streetName?prgExact(townKey,streetName):null;
    if(local)return getJRGForCoordinates(local.lat,local.lng);
    // Wstępny podgląd po wpisaniu miejscowości. Ostateczne przypisanie po
    // ustaleniu dokładnego adresu. W Lublinie czekamy na adres (kilka rejonów).
    if(townKey==='Lublin')return '';
    const townCoords=profile.gpsCoords?.[townKey]||gpsCoords[townKey];
    return townCoords?getJRGForCoordinates(townCoords[0],townCoords[1]):'';
}

async function refreshEventJrgForAddress() {
    const cityInput = document.getElementById('inp-ev-city');
    const streetInput = document.getElementById('inp-ev-street');
    const city = cityInput ? cityInput.value.trim() : '';
    const street = streetInput ? streetInput.value.trim() : '';
    if (!resolveTownKey(city)) return '';
    const locationKey = getEventJrgLocationKey(city, street);
    if (activeEditingId===null && eventJrgLocationKey && eventJrgLocationKey !== locationKey) eventJrgManualOverride = false;
    eventJrgLocationKey = locationKey;
    if (eventJrgManualOverride) {
        const manuallySelected = document.getElementById('inp-ev-jrg')?.value || '';
        updateEventJrgRegionDisplay(manuallySelected);
        return manuallySelected;
    }
    const editingEvent = activeEditingId !== null ? events.find(ev => ev.id === activeEditingId) : null;
    if(editingEvent?.jrg){updateEventJrgRegionDisplay(editingEvent.jrg);return editingEvent.jrg;}
    const expresswayCoords = editingEvent && editingEvent.highway &&
        Number.isFinite(Number(editingEvent.lat)) && Number.isFinite(Number(editingEvent.lng))
        ? { lat: Number(editingEvent.lat), lng: Number(editingEvent.lng) }
        : null;
    const coords = expresswayCoords || getCurrentIncidentCoordinates(city,street) || await resolveExactCoordinates(street, city);
    // Użytkownik mógł zmienić adres w trakcie geokodowania — nie stosuj starego wyniku.
    if (getEventJrgLocationKey(document.getElementById('inp-ev-city')?.value, document.getElementById('inp-ev-street')?.value) !== locationKey) return '';
    if (eventJrgManualOverride) {
        const manuallySelected = document.getElementById('inp-ev-jrg')?.value || '';
        updateEventJrgRegionDisplay(manuallySelected);
        return manuallySelected;
    }
    const assigned = coords
        ? autoSelectJRGByCity(city, street, coords.lat, coords.lng)
        : autoSelectJRGByCity(city, street);
    eventJrgLocationKey = locationKey;
    updateEventJrgRegionDisplay(assigned);
    return assigned;
}

function updateEventJrgRegionDisplay(name=null){
    const main=document.getElementById("inp-ev-jrg");
    if(!main)return;
    if(name!==null)main.value=name;
    for(const key of ["lead","area"]){
        const el=document.getElementById("inp-ev-"+key);
        if(el&&!el.dataset.pinned)el.value=main.value;
    }
}
const subtypesData = {
    "P": [
        "P - Inne pożary", "P - Instytucje, obiekty użyteczności publicznej", "P - Obiekty gospodarcze i inne rolnicze",
        "P - Obiekty magazynowe, place składowe", "P - Obiekty mieszkalne", "P - Obiekty produkcyjne, instalacje technologiczne",
        "P - Śmietniska, wysypiska", "P - Środki transportu drogowego", "P - Środki transportu kolejowego",
        "P - Środki transportu lotniczego", "P - Środki transportu wodnego", "P - Trawy, torfowiska, lasy, pola, stogi"
    ],
    "MZ": [
        "Inne MZ", "MZ - Atmosferyczne", "MZ - Budowlane", "MZ - Chemiczne", "MZ - Drogowe", "MZ - Kolejowe",
        "MZ - Kolizja", "MZ - Lotnicze", "MZ - Wodne", "MZ - Palenie ognisk w miejscach niedozwolonych",
        "MZ - Podejrzenie podłożenia ładunku", "MZ - Pomoc innym służbom", "MZ - Pomoc Policji", "MZ - Pomoc PRM",
        "MZ - Pomoc w otwarciu mieszkania, podejrzenie zgonu", "MZ - Poszukiwanie osób zaginionych", "MZ - Próba samobójcza",
        "MZ - Sanitarno-epidemiologiczne", "MZ - Topienie się", "MZ - Wypadek", "MZ - Zabezpieczenie ładunku", "MZ - Zwierzęta"
    ],
    "AF": ["AF - Fałszywy z instalacji", "AF - Złośliwy", "AF - W dobrej wierze"],
    "CW": ["CW - Zagrożenie chemiczne", "CW - Ćwiczenia"],
    "WG": ["WG - Wyjazd Gospodarczy", "WG - Inne zagrożenie wybuchem", "WG - Zabezpieczenie imprezy"],
    "BL": ["BL - Budynek zagrożony zawaleniem"],
    "ZPR": ["ZPR - Zakończenie zabezpieczenia rejonu"],
    "PZR": []
};

const cprEventTemplates = {
    P: [
        { desc: "Pali się sadza w kominie, z komina lecą iskry na dach", subtype: "P - Inne pożary" },
        { desc: "Mieszkaniec zgłasza gęsty czarny dym z budynku gospodarczego", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Widzę płomienie wydostające się przez dach pustostanu", subtype: "P - Obiekty mieszkalne" },
        { desc: "Właściciel zgłasza pożar trawy i suchego ścierniska blisko lasu", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar samochodu osobowego na poboczu drogi, ogień pod maską", subtype: "P - Środki transportu drogowego" },
        { desc: "Pali się altana śmietnikowa przy budynku mieszkalnym", subtype: "P - Śmietniska, wysypiska" },
        { desc: "Gęsty dym wydostający się spod dachu warsztatu stolarskiego", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Pożar komory silnika w autobusie komunikacji miejskiej", subtype: "P - Środki transportu drogowego" },
        { desc: "Widoczne płomienie w oknie na poddaszu budynku mieszkalnego", subtype: "P - Obiekty mieszkalne" },
        { desc: "Pali się sterta opon na terenie prywatnej posesji", subtype: "P - Śmietniska, wysypiska" },
        { desc: "Pożar podkładów kolejowych przy nieczynnej bocznicy torowej", subtype: "P - Środki transportu kolejowego" },
        { desc: "Gęsty dym wydobywa się z szybu towarowego w markecie budowlanym", subtype: "P - Instytucje, obiekty użyteczności publicznej" },
        { desc: "Pali się suszarnia zbóż na terenie gospodarstwa rolnego", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pożar kabiny ciągnika siodłowego na parkingu przy obwodnicy", subtype: "P - Środki transportu drogowego" },
        { desc: "Pali się drewniany mostek dla pieszych nad lokalną rzeką", subtype: "P - Inne pożary" },
        { desc: "Zgłoszenie pożaru stacji bazowej telefonii komórkowej na dachu", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Pali się sterta gałęzi i zrębków drzewnych na skraju lasu", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar oleju w smażalni w lokalu gastronomicznym w centrum", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Zadymienie w szybie wentylacyjnym szpitala, uruchomiony system SSP", subtype: "P - Instytucje, obiekty użyteczności publicznej" },
        { desc: "Pali się pustostan po starej cegielni, widoczne iskry i ogień", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pożar przyczepy kempingowej na terenie posesji prywatnej", subtype: "P - Środki transportu drogowego" },
        { desc: "Pali się rozdzielnia średniego napięcia w zakładzie produkcyjnym", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Zgłoszenie pożaru torfowiska na terenach podmokłych za wsią", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pali się ambona myśliwska na skraju kompleksu leśnego", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar kosiarki spalinowej i kanistra z paliwem w garażu", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pali się izolacja rur ciepłowniczych w wykopie przy ulicy", subtype: "P - Inne pożary" },
        { desc: "Pożar kombajnu podczas prac żniwnych, ogień przenosi się na zboże", subtype: "P - Środki transportu drogowego" },
        { desc: "Zadymienie na klatce schodowej w kamienicy, pali się wózek dziecięcy", subtype: "P - Obiekty mieszkalne" },
        { desc: "Pożar nagrzewnicy olejowej w hali namiotowej na placu budowy", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Pali się trzcina nad brzegiem zalewu, silny wiatr rozdmuchuje ogień", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pali się trawa ok. 110m2", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pali się stóg słomy w pobliżu zabudowań gospodarczych", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar naczepy samochodu ciężarowego przewożącego palety", subtype: "P - Środki transportu drogowego" },
        { desc: "Pożar naczepy samochodu ciężarowego i ciągnika siodłowego z makulaturą", subtype: "P - Środki transportu drogowego" },
        { desc: "Pożar składowanych palet przy hali magazynowej", subtype: "P - Obiekty magazynowe" },
        { desc: "Pali się siano w stodole, dym widoczny nad dachem.", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pożar ciągnika rolniczego na podwórzu gospodarstwa.", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pali się poddasze domu jednorodzinnego.", subtype: "P - Obiekty mieszkalne" },
        { desc: "Z komina domu wydobywają się iskry, podejrzenie pożaru sadzy.", subtype: "P - Obiekty mieszkalne" },
        { desc: "Pożar trawy na powierzchni około 30 arów przy zabudowaniach.", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pali się poszycie leśne przy drodze gruntowej.", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Zgłoszenie pożaru agregatu prądotwórczego na zapleczu sklepu", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" }
    ],
    MZ: [
        { desc: "Samochód uderzył w przydrożne drzewo, kierowca zakleszczony", subtype: "MZ - Wypadek" },
        { desc: "Silny wiatr zerwał połowę dachu z budynku mieszkalnego", subtype: "MZ - Atmosferyczne" },
        { desc: "Podejrzenie silnego wycieku gazu z instalacji w piwnicy", subtype: "MZ - Chemiczne" },
        { desc: "Duże drzewo całkowicie zablokowało pas ruchu na drodze", subtype: "MZ - Atmosferyczne" },
        { desc: "Zderzenie czołowe dwóch aut, wyciek płynów na jezdnię", subtype: "MZ - Wypadek" },
        { desc: "Konar drzewa zerwał linie energetyczne nad drogą", subtype: "MZ - Atmosferyczne" },
        { desc: "Kierowca uderzył w słup oświetleniowy, auto zablokowało przejazd", subtype: "MZ - Wypadek" },
        { desc: "Plama oleju napędowego na skrzyżowaniu na długości 200 metrów", subtype: "MZ - Chemiczne" },
        { desc: "Łódka wędkarska przewróciła się na środku stawu, dwie osoby w wodzie", subtype: "MZ - Wodne" },
        { desc: "Wyciek amoniaku z instalacji chłodniczej w zakładzie przetwórstwa", subtype: "MZ - Chemiczne" },
        { desc: "Krowa wpadła do głębokiego kanału melioracyjnego na pastwisku", subtype: "MZ - Zwierzęta" },
        { desc: "Zawalenie się fragmentu starego muru oporowego na chodnik", subtype: "MZ - Budowlane" },
        { desc: "Samochód dostawczy zaklinował się pod zbyt niskim wiaduktem kolejowym", subtype: "MZ - Drogowe" },
        { desc: "Samochód osobowy dachował na drodze lokalnej, kierowca pozostaje w środku.", subtype: "MZ - Wypadek" },
        { desc: "Zderzenie samochodu osobowego z ciągnikiem rolniczym.", subtype: "MZ - Wypadek" },
        { desc: "Dwa samochody zderzyły się na wąskiej drodze powiatowej.", subtype: "MZ - Kolizja" },
        { desc: "ZRM prosi o pomoc w dotarciu do pacjenta na terenie gospodarstwa.", subtype: "MZ - Pomoc PRM" },
        { desc: "Wyciek oleju hydraulicznego z maszyny rolniczej na drodze.", subtype: "MZ - Chemiczne" },
        { desc: "Zwierzę gospodarskie wpadło do rowu i nie może się wydostać.", subtype: "MZ - Zwierzęta" },
        { desc: "Uszkodzona ściana budynku gospodarczego grozi zawaleniem.", subtype: "MZ - Budowlane" },
        { desc: "Silny wiatr powalił drzewo na drogę lokalną.", subtype: "MZ - Atmosferyczne" },
        { desc: "Po ulewie woda zalewa posesję i piwnicę domu.", subtype: "MZ - Atmosferyczne" },
        { desc: "Policja prosi o oświetlenie miejsca zdarzenia na drodze powiatowej.", subtype: "MZ - Pomoc Policji" },
        { desc: "Sarna zaplątała się w metalowe ogrodzenie ogródków działkowych", subtype: "MZ - Zwierzęta" },
        { desc: "Podejrzenie podłożenia nieznanego pakunku na dworcu autobusowym", subtype: "MZ - Podejrzenie podłożenia ładunku" },
        { desc: "Silny podmuch wiatru przewrócił rusztowanie budowlane przy bloku", subtype: "MZ - Atmosferyczne" },
        { desc: "Osoba starsza zaklinowała się w wannie i nie może samodzielnie wstać", subtype: "MZ - Pomoc PRM" },
        { desc: "Ciągnik rolniczy przewrócił się podczas prac polowych, kierowca przygnieciony", subtype: "MZ - Wypadek" },
        { desc: "Wyciek kwasu z uszkodzonego akumulatora wózków widłowych w magazynie", subtype: "MZ - Chemiczne" },
        { desc: "Zerwana trakcja trolejbusowa leży na jezdni, wstrzymany ruch", subtype: "MZ - Drogowe" },
        { desc: "Bocian ze złamanym skrzydłem chodzi po ruchliwej drodze krajowej", subtype: "MZ - Zwierzęta" },
        { desc: "Zatkana studzienka burzowa powoduje zalanie skrzyżowania po ulewie", subtype: "MZ - Atmosferyczne" },
        { desc: "Pomoc Policji w oświetleniu miejsca wypadku ze skutkiem śmiertelnym", subtype: "MZ - Pomoc Policji" },
        { desc: "Ulatniający się gaz z rozszczelnionej butli turystycznej w piwnicy", subtype: "MZ - Chemiczne" },
        { desc: "Kierowca wjechał autem na schody prowadzące do przejścia podziemnego", subtype: "MZ - Wypadek" },
        { desc: "Zagrożenie zawaleniem się starej drewnianej stodoły po wichurze", subtype: "MZ - Budowlane" },
        { desc: "Zabezpieczenie miejsca znalezienia niewybuchu z czasów II wojny światowej", subtype: "MZ - Pomoc Policji" },
        { desc: "Samochód uderzył w przydrożne drzewo, kierowca zakleszczony", subtype: "MZ - Wypadek" },
        { desc: "Podejrzenie tlenku węgla w łazience, lokator z zawrotami głowy", subtype: "MZ - Chemiczne" },
        { desc: "Zablokowane drzwi do mieszkania, w środku starsza osoba nie odpowiada", subtype: "MZ - Pomoc Policji" },
        { desc: "Pomoc ZRM w zniesieniu ciężkiego pacjenta z 4. piętra", subtype: "MZ - Pomoc PRM" },
        { desc: "Usuwanie gniazda szerszeni przy wejściu do przedszkola", subtype: "MZ - Zwierzęta" },
        { desc: "Zalane pomieszczenia piwniczne budynku mieszkalnego po intensywnych opadach", subtype: "MZ - Atmosferyczne" },
        { desc: "Nadłamany konar drzewa zwisa nad placem zabaw", subtype: "MZ - Atmosferyczne" },
        { desc: "Na jezdni rozsypane szkło stwarzające zagrożenie dla uczestników ruchu", subtype: "MZ - Drogowe" },
        { desc: "Silny wiatr uszkodził poszycie dachu hali magazynowej", subtype: "MZ - Atmosferyczne" },
        { desc: "Powalone drzewo na zaparkowanym samochodzie osobowym", subtype: "MZ - Atmosferyczne" },
        { desc: "Zerwany fragment blachy dachowej zwisa nad chodnikiem", subtype: "MZ - Atmosferyczne" },
        { desc: "Zalanie przejścia podziemnego po intensywnych opadach deszczu", subtype: "MZ - Atmosferyczne" },
        { desc: "Pies wpadł do niezabezpieczonej studni na terenie posesji", subtype: "MZ - Zwierzęta" },
        { desc: "Zgłoszenie o osobie zaginionej podczas kąpieli w zbiorniku wodnym", subtype: "MZ - Wodne" },
        { desc: " Osoba wsadziła rękę w maszyne, nie może jej wyciągnąć powoli mdleje.", subtype: "MZ - Pomoc PRM" },
        { desc: "Zabezpieczenie miejsca znalezienia niewybuchu z czasów II wojny światowej", subtype: "MZ - Pomoc Policji" }
    ]
};


// Dodatkowa pula nowych, autorskich zgłoszeń. Nie zmieniamy ani jednego
// wpisu w cprEventTemplates — to pozostaje dotychczasowa lista użytkownika.
// Dodatkowe zdarzenia: edytuj osobno miasto (city) i powiat (rural).
const regionalExtraTemplates = {
  "city": {
    "P": [
      {
        "desc": "Dym z mieszkania na trzecim piętrze bloku, lokatorzy wyszli na klatkę schodową.",
        "subtype": "P - Obiekty mieszkalne"
      },
      {
        "desc": "Pali się wyposażenie balkonu, ogień zbliża się do okna sąsiedniego mieszkania.",
        "subtype": "P - Obiekty mieszkalne"
      },
      {
        "desc": "Dym spod maski samochodu na parkingu podziemnym.",
        "subtype": "P - Środki transportu drogowego"
      },
      {
        "desc": "Zadymienie zaplecza sklepu, obsługa wyprowadza klientów.",
        "subtype": "P - Instytucje, obiekty użyteczności publicznej"
      },
      {
        "desc": "Pali się pojemnik na odpady przy osiedlowym parkingu.",
        "subtype": "P - Śmietniska, wysypiska"
      },
      {
        "desc": "Pali się trawa na niezabudowanej działce przy ulicy.",
        "subtype": "P - Trawy, torfowiska, lasy, pola, stogi"
      }
    ],
    "MZ": [
      {
        "desc": "Zderzenie trzech samochodów na skrzyżowaniu, zablokowany jeden pas.",
        "subtype": "MZ - Kolizja"
      },
      {
        "desc": "Potrącenie pieszego na przejściu, osoba leży na jezdni.",
        "subtype": "MZ - Wypadek"
      },
      {
        "desc": "Zderzenie rowerzysty z samochodem na skrzyżowaniu.",
        "subtype": "MZ - Wypadek"
      },
      {
        "desc": "ZRM prosi o otwarcie mieszkania, brak kontaktu z lokatorem.",
        "subtype": "MZ - Pomoc w otwarciu mieszkania, podejrzenie zgonu"
      },
      {
        "desc": "ZRM prosi o pomoc w zniesieniu pacjenta z bloku bez windy.",
        "subtype": "MZ - Pomoc PRM"
      },
      {
        "desc": "Plama oleju na rondzie, pojazdy mają utrudniony przejazd.",
        "subtype": "MZ - Chemiczne"
      },
      {
        "desc": "Fragment tynku odspoił się od elewacji nad chodnikiem.",
        "subtype": "MZ - Budowlane"
      },
      {
        "desc": "Osoby utknęły w windzie między piętrami.",
        "subtype": "MZ - Inne miejscowe zagrożenia"
      },
      {
        "desc": "Po ulewie woda zalewa garaż podziemny.",
        "subtype": "MZ - Atmosferyczne"
      },
      {
        "desc": "Silny wiatr uszkodził dach wiaty przystankowej.",
        "subtype": "MZ - Atmosferyczne"
      }
    ]
  },
  "rural": {
    "P": [
      {
        "desc": "Pali się siano w stodole, dym widoczny nad dachem.",
        "subtype": "P - Obiekty gospodarcze i inne rolnicze"
      },
      {
        "desc": "Pożar ciągnika rolniczego na podwórzu gospodarstwa.",
        "subtype": "P - Obiekty gospodarcze i inne rolnicze"
      },
      {
        "desc": "Pali się poddasze domu jednorodzinnego.",
        "subtype": "P - Obiekty mieszkalne"
      },
      {
        "desc": "Z komina domu wydobywają się iskry, podejrzenie pożaru sadzy.",
        "subtype": "P - Obiekty mieszkalne"
      },
      {
        "desc": "Pożar trawy na powierzchni około 30 arów przy zabudowaniach.",
        "subtype": "P - Trawy, torfowiska, lasy, pola, stogi"
      },
      {
        "desc": "Pali się poszycie leśne przy drodze gruntowej.",
        "subtype": "P - Trawy, torfowiska, lasy, pola, stogi"
      }
    ],
    "MZ": [
      {
        "desc": "Samochód osobowy dachował na drodze lokalnej, kierowca pozostaje w środku.",
        "subtype": "MZ - Wypadek"
      },
      {
        "desc": "Zderzenie samochodu osobowego z ciągnikiem rolniczym.",
        "subtype": "MZ - Wypadek"
      },
      {
        "desc": "Dwa samochody zderzyły się na wąskiej drodze powiatowej.",
        "subtype": "MZ - Kolizja"
      },
      {
        "desc": "ZRM prosi o pomoc w dotarciu do pacjenta na terenie gospodarstwa.",
        "subtype": "MZ - Pomoc PRM"
      },
      {
        "desc": "Wyciek oleju hydraulicznego z maszyny rolniczej na drodze.",
        "subtype": "MZ - Chemiczne"
      },
      {
        "desc": "Zwierzę gospodarskie wpadło do rowu i nie może się wydostać.",
        "subtype": "MZ - Zwierzęta"
      },
      {
        "desc": "Uszkodzona ściana budynku gospodarczego grozi zawaleniem.",
        "subtype": "MZ - Budowlane"
      },
      {
        "desc": "Silny wiatr powalił drzewo na drogę lokalną.",
        "subtype": "MZ - Atmosferyczne"
      },
      {
        "desc": "Po ulewie woda zalewa posesję i piwnicę domu.",
        "subtype": "MZ - Atmosferyczne"
      },
      {
        "desc": "Policja prosi o oświetlenie miejsca zdarzenia na drodze powiatowej.",
        "subtype": "MZ - Pomoc Policji"
      }
    ]
  }
};
// Tasowana kolejka 3:1 dla zwykłych zgłoszeń CPR.
let cprSourceQueue = [];
const recentCprDescriptions = [];
function nextCprExtra() {
    if (!cprSourceQueue.length) {
        cprSourceQueue = [false,false,false,true];
        for (let i=3;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [cprSourceQueue[i],cprSourceQueue[j]]=[cprSourceQueue[j],cprSourceQueue[i]]; }
    }
    return cprSourceQueue.pop();
}
function pickCprWithoutRepeat(pool, season, type) {
    const unique = [...new Map(pool.map(x=>[x.desc,x])).values()];
    const fresh = unique.filter(x=>!recentCprDescriptions.includes(x.desc));
    let candidates = fresh.length ? fresh : unique;
    if (type === 'P') {
        const grass = candidates.filter(x=>/traw|ściernisk|nieużyt/i.test(x.desc));
        const other = candidates.filter(x=>!grass.includes(x));
        const chance = {Wiosna:0.55,Lato:0.40,Jesień:0.09,Zima:0}[season] || 0;
        if (grass.length && other.length) candidates = Math.random()<chance ? grass : other;
    }
    const time=getSimulationClockParts(),night=time.phase==='Noc';
    const seasonal={Wiosna:/podtop|nieużyt|traw/i,Lato:/wodn|kąpiel|ściernisk|lasu|żniw/i,Jesień:/drzew|kolizj|wypadek/i,Zima:/sadz|czad|tlenek węgla|oblodz|sople/i}[season];
    const weights=candidates.map(x=>{
      const t=x.desc+' '+x.subtype;
      let w=seasonal?.test(t)?2:1;
      if(night&&/komin|czad|mieszkan|tlenek węgla/i.test(t))w*=2;
      if(night&&/żniw|kombajn|kąpiel|prac polow/i.test(t))w*=.15;
      if([7,8,15,16,17].includes(time.hour)&&isRoadCall(x))w*=2;
      if((currentWeather?.temperature>=30||/upał|gorąc/i.test(currentWeather?.condition))&&/akwen|wodn|traw/i.test(t))w*=2;
      return w;
    });
    let roll=Math.random()*weights.reduce((a,b)=>a+b,0);
    const item=candidates.find((x,i)=>(roll-=weights[i])<0)||candidates.at(-1);
    if (item) { recentCprDescriptions.push(item.desc); if(recentCprDescriptions.length>12) recentCprDescriptions.shift(); }
    return item;
}

const assistantEventTemplates = {
    P: [
        { desc: "Zgłaszający widzi płomienie w garażu przy domu jednorodzinnym, w środku może znajdować się samochód", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pożar sadzy w przewodzie kominowym, iskry wydostają się ponad dach budynku", subtype: "P - Obiekty mieszkalne" },
        { desc: "Dym i ogień w pomieszczeniu kotłowni budynku mieszkalnego", subtype: "P - Obiekty mieszkalne" },
        { desc: "Pali się stodoła, ogień obejmuje już część drewnianej konstrukcji dachu", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Zgłoszenie pożaru prasy rolniczej na polu podczas prac żniwnych", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Płonie sucha trawa przy zabudowaniach, wiatr przesuwa ogień w stronę posesji", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Dym zauważony w lesie, zgłaszający widzi niewielkie ognisko ognia przy ściółce", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar sterty słomy na polu, płomienie widoczne z drogi powiatowej", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Samochód osobowy pali się na parkingu przed blokiem, ogień wydobywa się spod maski", subtype: "P - Środki transportu drogowego" },
        { desc: "Pożar samochodu dostawczego na poboczu, kierowca opuścił pojazd", subtype: "P - Środki transportu drogowego" },
        { desc: "Autobus stoi na przystanku, z komory silnika wydobywa się gęsty dym", subtype: "P - Środki transportu drogowego" },
        { desc: "Pożar kontenera na odpady przy budynku wielorodzinnym, zagrożone są zaparkowane auta", subtype: "P - Śmietniska, wysypiska" },
        { desc: "Pali się wiata śmietnikowa na osiedlu, ogień zajął jeden z pojemników", subtype: "P - Śmietniska, wysypiska" },
        { desc: "Zgłoszenie pożaru w lokalu gastronomicznym, dym wydobywa się z zaplecza kuchennego", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Pożar urządzenia elektrycznego w hali produkcyjnej, pracownicy opuścili obiekt", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Pali się instalacja odpylania w zakładzie stolarskim, widoczny dym na dachu hali", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Zadymienie w piwnicy bloku mieszkalnego, mieszkańcy zgłaszają zapach spalenizny", subtype: "P - Obiekty mieszkalne" },
        { desc: "Płomienie widoczne w jednym z mieszkań na pierwszym piętrze, na klatce jest dym", subtype: "P - Obiekty mieszkalne" },
        { desc: "Pożar drewnianej altany na terenie ogródków działkowych", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Pali się garaż blaszany, w pobliżu znajdują się butle gazowe", subtype: "P - Obiekty gospodarcze i inne rolnicze" },
        { desc: "Zgłoszenie pożaru rozdzielni elektrycznej w budynku użyteczności publicznej", subtype: "P - Instytucje, obiekty użyteczności publicznej" },
        { desc: "Dym wydobywa się z pomieszczenia technicznego szkoły, uruchomił się alarm pożarowy", subtype: "P - Instytucje, obiekty użyteczności publicznej" },
        { desc: "Pożar wyposażenia w magazynie sklepu, pracownicy ewakuowali się na zewnątrz", subtype: "P - Obiekty magazynowe, place składowe" },
        { desc: "Pali się składowana makulatura na placu magazynowym", subtype: "P - Obiekty magazynowe, place składowe" },
        { desc: "Pożar lokomotywy manewrowej na bocznicy kolejowej, widoczny dym z przedziału silnika", subtype: "P - Środki transportu kolejowego" },
        { desc: "Ogień zauważony w wagonie stojącym na bocznicy, teren nie jest dostępny dla osób postronnych", subtype: "P - Środki transportu kolejowego" },
        { desc: "Zgłoszenie pożaru łodzi zacumowanej przy pomoście, płomienie obejmują rufę", subtype: "P - Środki transportu wodnego" },
        { desc: "Dym wydobywa się z niewielkiego samolotu stojącego na płycie lotniska", subtype: "P - Środki transportu lotniczego" },
        { desc: "Pali się sterta gałęzi po wycince, ogień zbliża się do pobliskiego zagajnika", subtype: "P - Trawy, torfowiska, lasy, pola, stogi" },
        { desc: "Pożar sadzy i elementów drewnianych przy kominie w domu jednorodzinnym", subtype: "P - Obiekty mieszkalne" },
        { desc: "Zgłoszenie pożaru transformatora na terenie ogrodzonej stacji energetycznej", subtype: "P - Obiekty produkcyjne, instalacje technologiczne" },
        { desc: "Płonie nieużytkowany budynek gospodarczy, ogień widoczny przez otwory okienne", subtype: "P - Obiekty gospodarcze i inne rolnicze" }
    ],
    MZ: [
        { desc: "Dwa samochody zderzyły się na skrzyżowaniu, jeden z pojazdów blokuje pas ruchu", subtype: "MZ - Kolizja" },
        { desc: "Samochód osobowy wypadł z jezdni do rowu, kierowca jest poza pojazdem", subtype: "MZ - Wypadek" },
        { desc: "Po zderzeniu dwóch aut na jezdni znajduje się rozlany olej i odłamki karoserii", subtype: "MZ - Kolizja" },
        { desc: "Ciężarówka przewróciła się na bok na drodze, rozsypał się przewożony ładunek", subtype: "MZ - Wypadek" },
        { desc: "Samochód uderzył w ogrodzenie posesji i uszkodził przyłącze gazowe", subtype: "MZ - Wypadek" },
        { desc: "Motocyklista przewrócił się na łuku drogi, wymaga zabezpieczenia miejsca zdarzenia", subtype: "MZ - Wypadek" },
        { desc: "Drzewo przewróciło się na drogę gminną i całkowicie blokuje przejazd", subtype: "MZ - Atmosferyczne" },
        { desc: "Silny wiatr zerwał fragment poszycia dachowego, elementy leżą na chodniku", subtype: "MZ - Atmosferyczne" },
        { desc: "Konar zawisł nad chodnikiem przy szkole i stwarza zagrożenie dla przechodniów", subtype: "MZ - Atmosferyczne" },
        { desc: "Po intensywnych opadach woda zalewa posesję i wlewa się do piwnicy", subtype: "MZ - Atmosferyczne" },
        { desc: "Uszkodzona rynna i fragment elewacji zwisają nad wejściem do budynku", subtype: "MZ - Budowlane" },
        { desc: "Pęknięcie ściany budynku gospodarczego, właściciel obawia się zawalenia", subtype: "MZ - Budowlane" },
        { desc: "Samochód dostawczy uderzył w słup energetyczny, przewody zwisają nad jezdnią", subtype: "MZ - Drogowe" },
        { desc: "Na jezdni znajduje się rozlana substancja ropopochodna na odcinku kilkudziesięciu metrów", subtype: "MZ - Chemiczne" },
        { desc: "Z uszkodzonego zbiornika maszyny rolniczej wycieka olej hydrauliczny", subtype: "MZ - Chemiczne" },
        { desc: "W garażu wyczuwalny jest zapach gazu z butli, mieszkańcy opuścili pomieszczenie", subtype: "MZ - Chemiczne" },
        { desc: "Nieznana substancja wyciekła z pojemnika na terenie magazynu, pracownicy zgłaszają drażniący zapach", subtype: "MZ - Chemiczne" },
        { desc: "Pociąg potrącił zwierzę na torach, konieczne sprawdzenie i zabezpieczenie miejsca", subtype: "MZ - Kolejowe" },
        { desc: "Samochód utknął na przejeździe kolejowym, rogatki nie mogą się zamknąć", subtype: "MZ - Kolejowe" },
        { desc: "Łódź z dwoma osobami dryfuje po jeziorze, silnik przestał pracować", subtype: "MZ - Wodne" },
        { desc: "Osoba wpadła do wody przy brzegu stawu, świadkowie wskazują miejsce", subtype: "MZ - Topienie się" },
        { desc: "Kajakarz nie wrócił na przystań o ustalonej porze, rozpoczęto poszukiwania", subtype: "MZ - Poszukiwanie osób zaginionych" },
        { desc: "Starsza osoba nie otwiera drzwi mieszkania, sąsiedzi od dłuższego czasu nie mają z nią kontaktu", subtype: "MZ - Pomoc w otwarciu mieszkania, podejrzenie zgonu" },
        { desc: "Dziecko zatrzasnęło się w mieszkaniu, opiekun nie może dostać się do środka", subtype: "MZ - Pomoc w otwarciu mieszkania, podejrzenie zgonu" },
        { desc: "Policja prosi o oświetlenie i zabezpieczenie miejsca prowadzonych czynności", subtype: "MZ - Pomoc Policji" },
        { desc: "Policja prosi o pomoc w przeszukaniu zadymionego pustostanu po zgłoszeniu zaginięcia", subtype: "MZ - Pomoc Policji" },
        { desc: "Zespół ratownictwa medycznego prosi o pomoc w zniesieniu pacjenta z wysokiego piętra", subtype: "MZ - Pomoc PRM" },
        { desc: "ZRM prosi o zabezpieczenie lądowiska dla śmigłowca LPR na boisku", subtype: "MZ - Pomoc PRM" },
        { desc: "Na drzewie przy ruchliwej drodze znajduje się kot, nie może samodzielnie zejść", subtype: "MZ - Zwierzęta" },
        { desc: "Koń uciekł z ogrodzonej posesji i znajduje się na jezdni", subtype: "MZ - Zwierzęta" },
        { desc: "Bóbr uszkodził przepust, woda podmywa pobocze drogi", subtype: "MZ - Zwierzęta" },
        { desc: "Na drodze rozsypał się przewożony ładunek, elementy stwarzają zagrożenie dla ruchu", subtype: "MZ - Zabezpieczenie ładunku" },
        { desc: "Z samochodu ciężarowego zsunął się niezabezpieczony ładunek, konieczne zabezpieczenie miejsca", subtype: "MZ - Zabezpieczenie ładunku" },
        { desc: "Na przystanku znaleziono pozostawiony pakunek, Policja prosi o zabezpieczenie terenu", subtype: "MZ - Podejrzenie podłożenia ładunku" },
        { desc: "Mieszkańcy zgłaszają silny zapach z przepompowni ścieków, konieczne sprawdzenie zagrożenia", subtype: "MZ - Sanitarno-epidemiologiczne" },
        { desc: "Na chodniku znajduje się duża plama nieznanej cieczy, przechodnie zgłaszają drażniący zapach", subtype: "MZ - Chemiczne" },
        { desc: "Zgłoszenie osoby leżącej na zamarzniętym stawie, świadkowie nie widzą oznak ruchu", subtype: "MZ - Topienie się" }
    ]
};

// Osobna, łatwa do rozbudowy pula zdarzeń na drogach ekspresowych.
// Nie modyfikuje ani nie miesza opisów z cprEventTemplates / assistantEventTemplates.
const expresswayEventTemplates = [
{"type": "P", "desc": "Pożar samochodów przewożonych lawetą.", "subtype": "P - Środki transportu drogowego"},
{"type": "MZ", "desc": "Ciężarówka uderzyła w pojazd obsługi GDDKiA.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Podejrzenie rozszczelnienia cysterny LPG.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wyciek substancji chemicznej z naczepy.", "subtype": "MZ - Drogowe"},
{"type": "P", "desc": "Pożar naczepy chłodni.", "subtype": "P - Środki transportu drogowego"},
{"type": "P", "desc": "Pożar autobusu, pasażerowie opuszczają pojazd.", "subtype": "P - Środki transportu drogowego"},
{"type": "P", "desc": "Pożar samochodu elektrycznego.", "subtype": "P - Środki transportu drogowego"},
{"type": "MZ", "desc": "Ciężarówka przebiła bariery i wjechała na przeciwną jezdnię.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wypadek pojazdu przewożącego zwierzęta.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Samochód dachował w rowie przy ekspresówce.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Pojazd uderzył w osłonę energochłonną.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Kolizja w pobliżu zabezpieczanego zdarzenia.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Ciężarówka najechała na samochody stojące w korku.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Zderzenie pojazdu z dzikim zwierzęciem.", "subtype": "MZ - Drogowe"},
{"type": "P", "desc": "Pożar trawy na pasie rozdzielającym.", "subtype": "P - Środki transportu drogowego"},
{"type": "P", "desc": "Pożar ekranów akustycznych.", "subtype": "P - Środki transportu drogowego"},
{"type": "MZ", "desc": "Uszkodzony ekran akustyczny zagraża kierowcom.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wyciek paliwa z pojazdu na pasie awaryjnym.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Zasłabnięcie kierowcy ciężarówki na pasie awaryjnym.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wypadek podczas prac drogowych.", "subtype": "MZ - Drogowe"},
{"type": "P", "desc": "Pożar kabiny ciągnika siodłowego.", "subtype": "P - Środki transportu drogowego"},
{"type": "MZ", "desc": "Zadymienie autobusu na pasie awaryjnym.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Samochód zawisł na barierach.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Przewrócona cysterna wymaga przepompowania.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wypadek z udziałem pojazdu wojskowego.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Ciężarówka uszkodziła element infrastruktury drogowej.", "subtype": "MZ - Drogowe"},
{"type": "P", "desc": "Pożar ładunku akumulatorów.", "subtype": "P - Środki transportu drogowego"},
{"type": "MZ", "desc": "Zgłoszenie eCall, brak kontaktu z kierowcą.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Samochód spadł z nasypu drogowego.", "subtype": "MZ - Drogowe"},
{"type": "MZ", "desc": "Wyciek nieznanej substancji z ciężarówki.", "subtype": "MZ - Drogowe"},
    { desc: "Zderzenie dwóch samochodów osobowych na pasie ruchu.", type: "MZ", subtype: "MZ - Kolizja" },
    { desc: "Przewrócona naczepa samochodu ciężarowego.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Zderzenie kilku pojazdów, osoby poszkodowane.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Samochód uderzył w bariery energochłonne.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Pożar samochodu ciężarowego.", type: "P", subtype: "P - Środki transportu drogowego" },
    { desc: "Wypadek samochodu ciężarowego z samochodem osobowym.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Pożar samochodu osobowego na pasie awaryjnym.", type: "P", subtype: "P - Środki transportu drogowego" },
    { desc: "Pomoc policji, w posprzątaniu miejsca zdarzenia po kolizji.", type: "MZ", subtype: "MZ - Pomoc Policji" },
    { desc: "Na śliskiej nawierzchni doszło do zderzenia dwóch samochodów osobowych, jeden blokuje pas ruchu.", type: "MZ", subtype: "MZ - Kolizja" },
    { desc: "Samochód osobowy wpadł w poślizg na oblodzonej jezdni i uderzył w bariery energochłonne.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Samochód ciężarowy wpadł w poślizg na zaśnieżonym odcinku drogi ekspresowej i zablokował jeden pas.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "W gęstej mgle doszło do najechania na tył poprzedzającego pojazdu, ruch jest utrudniony.", type: "MZ", subtype: "MZ - Kolizja" },
    { desc: "Podczas intensywnych opadów deszczu samochód wpadł w poślizg i uderzył w bariery energochłonne.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Kilka samochodów zderzyło się na mokrej nawierzchni, zgłoszono możliwe osoby poszkodowane.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Silny wiatr przewrócił lekką przyczepę na pasie awaryjnym drogi ekspresowej.", type: "MZ", subtype: "MZ - Atmosferyczne" },
    { desc: "Po gwałtownej ulewie woda zalega na jezdni, samochód osobowy uderzył w barierę.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Na jezdnię spadły gałęzie podczas silnego wiatru, jeden z pojazdów gwałtownie hamował i doszło do kolizji.", type: "MZ", subtype: "MZ - Kolizja" },
    { desc: "Samochód dostawczy uderzył w bariery po utracie przyczepności na mokrej nawierzchni.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Na pasie awaryjnym stoi unieruchomiony samochód osobowy, z komory silnika wydobywa się dym.", type: "P", subtype: "P - Środki transportu drogowego" },
    { desc: "W gęstej mgle doszło do kilku następujących po sobie kolizji, pojazdy częściowo blokują prawy pas.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Samochód ciężarowy przebił oponę, fragmenty ogumienia leżą na pasie ruchu i pasie awaryjnym.", type: "MZ", subtype: "MZ - Drogowe" },
    { desc: "Na łącznicy węzła samochód osobowy wypadł z jezdni i zatrzymał się na skarpie.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Podczas intensywnego deszczu samochód ciężarowy zsunął się na pas awaryjny i blokuje zjazd.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Na jezdni znajduje się rozlany olej napędowy z uszkodzonego zbiornika pojazdu ciężarowego.", type: "MZ", subtype: "MZ - Chemiczne" },
    { desc: "Silny boczny wiatr przewrócił pustą przyczepę na pasie awaryjnym, elementy wystają w kierunku jezdni.", type: "MZ", subtype: "MZ - Atmosferyczne" },
    { desc: "Z samochodu ciężarowego wysypał się przewożony ładunek, elementy zalegają na prawym pasie.", type: "MZ", subtype: "MZ - Zabezpieczenie ładunku" },
    { desc: "Na oblodzonym zjeździe samochód osobowy uderzył w barierę, kierowca pozostaje przy pojeździe.", type: "MZ", subtype: "MZ - Wypadek" },
    { desc: "Po opadach śniegu samochód ciężarowy stanął w poprzek łącznicy i utrudnia przejazd służbom drogowym.", type: "MZ", subtype: "MZ - Drogowe" },
    { desc: "Zgłoszono pożar komory silnika samochodu osobowego na MOP, kierowca oddalił się od pojazdu.", type: "P", subtype: "P - Środki transportu drogowego" },
    { desc: "Na pasie ruchu leży fragment uszkodzonej bariery energochłonnej po wcześniejszym zdarzeniu.", type: "MZ", subtype: "MZ - Drogowe" }
];

// Lokalizacje zdarzeń ekspresowych nie są już oparte na ręcznej liście punktów.
// Są losowane z pełnej geometrii dróg S12/S17/S19 pobranej w granicach powiatu.

// Usuwa dopisaną przez AI informację o pogodzie z treści formatki CPR.
// Pogoda nadal pozostaje dostępna dla logiki symulatora i doboru zdarzeń.
function stripWeatherFromCPRDescription(description) {
    return String(description || '')
        .replace(/\s*(?:Pogoda|Warunki pogodowe|Aktualna pogoda)\b[^.!?\n]*(?:[.!?]|$)/gi, '')
        .replace(/\b(?:temperatura|temp\.)\s*(?:wynosi|to|około|:)?\s*\d{1,2}\s*°?C\b[^.!?\n]*(?:[.!?]|$)/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([,;])/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

async function generateAIEventTemplate(type, townName = '', extraRules = '') {
    const allowed = subtypesData[type] || [];
    if (!allowed.length) return null;
    const seasonRules = {
        'Zima': 'Preferuj zdarzenia zimowe: kolizje i wypadki na gołoledzi, samochody w rowach, ciężarówki blokujące podjazdy, zaspy, zamiecie, intensywne opady śniegu, oblodzone chodniki, sople, nawisy śnieżne, przeciążone dachy, awarie ogrzewania i pożary sadzy. BEZWZGLĘDNIE NIE GENERUJ pożarów traw, łąk, pól, nieużytków, trzcinowisk ani suchych pozostałości roślinnych. W zimie pożary powinny dotyczyć przede wszystkim budynków, sadzy, instalacji, pojazdów i obiektów.',
        'Wiosna': 'Korzystaj z całej zwykłej puli zdarzeń, ale częściej generuj pożary suchych traw, nieużytków, trzcinowisk, pozostałości roślinnych i lasów; uwzględniaj roztopy, lokalne podtopienia, silny wiatr i powalone drzewa.',
        'Lato': 'Korzystaj z całej zwykłej puli zdarzeń. Częściej generuj pożary traw, lasów, pól, maszyn rolniczych i kombajnów, pożary budynków podczas upału, gwałtowne burze, zalania po nawałnicach oraz wypadki drogowe w okresie wzmożonego ruchu.',
        'Jesień': 'Korzystaj z całej zwykłej puli zdarzeń. Dodawaj zdarzenia związane z silnym wiatrem, spadającymi konarami i liśćmi blokującymi odpływy, zalanymi piwnicami, podtopieniami, mgłą, śliską nawierzchnią, pożarami sadzy i kotłowni w sezonie grzewczym.'
    };
    const weatherNow = String(currentWeather?.condition || '').toLocaleLowerCase('pl-PL');
    const weatherIncidentRules = /śnieg|śnieży|zamieć|oblodz|gołoledź|marznący|przymrozk/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: śnieg, lód lub mróz. Preferuj poślizgi, kolizje, pojazdy w rowach, zablokowane podjazdy, oblodzone chodniki, sople, nawisy śnieżne, uszkodzone dachy pod ciężarem śniegu i problemy z dojazdem. Nie generuj pożaru traw.'
        : /mgł/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: mgła. Preferuj kolizje przy ograniczonej widoczności, samochody poza jezdnią, potrącenia i zabezpieczenie miejsca; nie zakładaj automatycznie poszkodowanych.'
        : /ulew|deszcz|opad/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: deszcz lub ulewa. Preferuj zalane piwnice, posesje, przejazdy i ulice, niedrożne kratki odpływowe, podtopienia, aquaplaning, poślizgi, kolizje oraz uszkodzone studzienki. Nie twierdź, że każde zdarzenie spowodował deszcz.'
        : /wiatr|wichur/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: silny wiatr. Preferuj powalone drzewa, nadłamane konary, zerwane dachówki, obluzowane elewacje, uszkodzone linie, przewrócone lekkie konstrukcje i utrudnienia drogowe.'
        : /burz/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: burza. Preferuj lokalne zalania, drzewa i konary na drogach, zerwane przewody, uszkodzone dachy, awarie zasilania i rzadziej pożary budynków po możliwym wyładowaniu. Nie generuj pożarów traw, pól ani lasów.'
        : /upal|bezchmurnie|słonecz/i.test(weatherNow)
        ? 'AKTUALNE WARUNKI: ciepło lub upał. Możliwe pożary traw i nieużytków, pożary maszyn rolniczych w sezonie prac polowych, zadymienia, zdarzenia na drogach oraz pomoc osobom wymagającym ewakuacji z nagrzanych obiektów; unikaj przesady.'
        : 'Dobierz zdarzenie do aktualnych warunków bez sztucznego dopisywania pogody do zgłoszenia.';
    const townNorm = String(townName).toLocaleLowerCase('pl-PL').replace(/ł/g, 'l').replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const isLublinUrban = townNorm === 'lublin';
    const isBychawaUrban = townNorm === 'bychawa' || townNorm === 'm. bychawa';
    const localityRule = isLublinUrban ? 'LOKALIZACJA: Lublin — obszar miejski. Nie generuj zdarzeń wiejskich ani rolniczych: pól, upraw, kombajnów, ciągników, stodół, gospodarstw, pastwisk, trzcinowisk ani pożarów nieużytków przy lesie. Wybieraj zdarzenia typowo miejskie: bloki, kamienice, lokale, garaże, parkingi, ulice, infrastruktura, zakłady i obiekty publiczne.' : isBychawaUrban ? 'LOKALIZACJA: miasto Bychawa, nie cała gmina. Generuj zdarzenia miejskie i podmiejskie właściwe dla Bychawy: zabudowa mieszkaniowa, lokale usługowe, obiekty publiczne, zakłady, garaże, parkingi, ulice i drogi w granicach miasta. Nie przenoś zdarzenia do wsi gminy Bychawa i nie wymyślaj nazw ulic ani numerów.' : 'LOKALIZACJA: miejscowość poza Lublinem i miastem Bychawa. Dopuszczaj zdarzenia wiejskie i rolnicze, jeśli pasują do miejscowości.';
    const stormRule = isStormWeather()
        ? 'AKTUALNIE TRWA BURZA. Preferuj zdarzenia burzowe: powalone drzewa, zerwane przewody energetyczne, uszkodzone dachy, zalane posesje/piwnice/ulice, lokalne podtopienia i skutki silnego wiatru. Dopuszczalny jest pożar budynku po uderzeniu pioruna. BEZWZGLĘDNIE NIE GENERUJ pożarów traw, pól, lasów, nieużytków ani upraw. Nie twierdź, że piorun na pewno uderzył, jeśli zgłaszający tego nie widział.'
        : '';
    const prompt = `Wygeneruj jedno realistyczne zgłoszenie do polskiego stanowiska kierowania PSP. Typ zdarzenia: ${type === 'P' ? 'P – pożar' : 'MZ – miejscowe zagrożenie'}. Miejscowość: ${townName}. ${extraRules} ${localityRule} Pora roku: ${currentWeather?.season || getSeasonInfo(getSimulationClockParts().date).name}. Czas symulacji: ${getSimulationClockLabel()} (${isSimulationNight() ? 'noc — ograniczona widoczność, brak typowych prac polowych' : 'dzień'}). Aktualna pogoda: ${getWeatherIncidentContext()}. ${weatherIncidentRules} ${stormRule} ZASADY SEZONOWE: ${seasonRules[currentWeather?.season || 'Wiosna']}. Zdarzenia mają być różnorodne, konkretne i wiarygodne, jak zgłoszenie telefoniczne od świadka. W MZ rotuj między wypadkami i kolizjami, otwarciami mieszkań, pomocą osobom, zagrożeniami infrastruktury, zdarzeniami atmosferycznymi, wyciekami i pomocą innym służbom; nie dominuj burzami ani deszczem. Dodawaj nowe, wiarygodne warianty okoliczności i mechanizmu zdarzenia, bez powtarzania szablonów. Za każdym razem zmieniaj okoliczności i mechanizm zdarzenia. Uwzględnij logicznie typ obiektu, porę dnia (${isSimulationNight() ? 'noc — nie generuj typowych dziennych prac polowych ani ruchu szkolnego' : 'dzień'}), dostęp do miejsca i charakter zagrożenia, ale nie twórz sztucznych szczegółów. Dla pożaru opisz co się pali i skąd wydobywa się dym; dla MZ opisz co się stało, gdzie i jakie zagrożenie zauważył świadek. Nie podawaj liczby poszkodowanych, jeśli zgłaszający jej nie zna. Nie powtarzaj w kółko tych samych kolizji. Nie dopisuj jednostek ani sposobu rozwiązania. Nie wymyślaj adresu ani miejscowości. NIE UMIESZCZAJ w polu desc informacji o pogodzie, temperaturze ani warunkach atmosferycznych (np. 'Pogoda słoneczna, około 16°C'). Wybierz subtype dokładnie z listy: ${allowed.join(' | ')}. Zwróć wyłącznie JSON: {"desc":"...","subtype":"dokładna pozycja z listy"}.`;
    try {
        const raw = await callUniversalAI(
            "Jesteś doświadczonym dyspozytorem i autorem realistycznych zgłoszeń CPR do symulatora SWD-PSP. Zwracaj wyłącznie poprawny JSON. Każde zgłoszenie ma mieć logiczny przebieg, wiarygodną skalę, konkretny rodzaj obiektu lub zagrożenia i brzmieć inaczej niż poprzednie. Nie powtarzaj tych samych schematów, nie dopisuj fikcyjnych nazwisk, numerów domów, nazw ulic ani służb już zadysponowanych. Nie mieszaj kategorii P i MZ. Treść zgłoszenia ma opisywać wyłącznie to, co może wiedzieć zgłaszający, a nie rozpoznanie straży pożarnej.",
            prompt,
            true
        );
        const cleaned = String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        const desc = stripWeatherFromCPRDescription(parsed.desc);
        const aiSubtype = String(parsed.subtype || '').trim();
        if (desc.length >= 15 && desc.length <= 240) {
            const winterGrassFire = (currentWeather?.season || getSeasonInfo(getSimulationClockParts().date).name) === 'Zima' && type === 'P' &&
                /pożar|pali się|płonie|ogień/i.test(desc) && /traw|łąk|pól|nieużyt|trzcin|torfow|ściernisk|pozostałości roślin/i.test(desc);
            if (winterGrassFire) return null;
            // Klasyfikacja wynika z treści zgłoszenia. Nazwa podtypu zwrócona
            // przez model jest tylko kontrolą pomocniczą, nie może nadpisać opisu.
            const inferred = inferIncidentClassification(desc, type);
            const inferredIsGeneric = inferred && ((type === 'P' && inferred.subtype === 'P - Inne pożary') || (type === 'MZ' && inferred.subtype === 'Inne MZ'));
            const matchedSubtype = inferred && inferred.type === type && allowed.includes(inferred.subtype)
                ? (inferredIsGeneric && allowed.includes(aiSubtype) ? aiSubtype : inferred.subtype)
                : null;
            if (matchedSubtype) return { desc, subtype: matchedSubtype, source: 'AI' };
        }
    } catch (e) {}
    return null;
}

function inferIncidentClassification(description, fallbackType = 'P') {
    const normalized = String(description || '').trim().toLocaleLowerCase('pl-PL');
    for (const [type, templates] of Object.entries(cprEventTemplates)) {
        const match = templates.find(item => item.desc.toLocaleLowerCase('pl-PL') === normalized);
        if (match) return { type, subtype: match.subtype };
    }

    // Podrodzaje dla opisów autorskich i zgłoszeń generowanych przez AI.
    // Kolejność reguł jest istotna: najpierw rozpoznajemy zdarzenia szczegółowe.
    const rules = [
        { re: /pomoc (?:zespołowi ratownictwa|zrm|prm)|zesp[oó]ł ratownictwa|ratownictw[oa] medyczn|zniesieni[ea] (?:pacjenta|osoby)|ewakuacj[ai] medyczn/i, type: 'MZ', subtype: 'MZ - Pomoc PRM' },
        { re: /pomoc policj|policj[ai].*(?:zabezpiecz|oświetl|kierowan)|niewybuch|niewypał|podejrzenie podłożenia|podejrzan[yai] pakunek|ładunek wybuchow/i, type: 'MZ', subtype: /niewybuch|niewypał|podłożenia|pakunek|ładunek wybuchow/i.test(normalized) ? 'MZ - Podejrzenie podłożenia ładunku' : 'MZ - Pomoc Policji' },
        { re: /otwarci[ae] (?:mieszkania|drzwi|lokalu)|brak kontaktu z lokatorem|podejrzenie zgonu|osoba nie odpowiada w mieszkaniu/i, type: 'MZ', subtype: 'MZ - Pomoc w otwarciu mieszkania, podejrzenie zgonu' },
        { re: /poszukiwani[ea]|zaginion(?:a|y|ego|ej)|osob[ay] zaginion/i, type: 'MZ', subtype: 'MZ - Poszukiwanie osób zaginionych' },
        { re: /pr[oó]b[ay] samob[oó]jc|groźb[ay] samob[oó]jc/i, type: 'MZ', subtype: 'MZ - Próba samobójcza' },
        { re: /topi|tonie|osob[ay] w wodzie|wpadł[ay]? do wody|pod lodem/i, type: 'MZ', subtype: 'MZ - Topienie się' },
        { re: /zwierz|sarna|bocian|krowa|pies|kot|koń|dzik|łoś/i, type: 'MZ', subtype: 'MZ - Zwierzęta' },
        { re: /plam[aęy] oleju|rozlany olej|paliw[oa] na jezdni|wyciek (?:oleju|paliwa|płynów)|substancj[ae] niebezpieczn|amoniak|kwas(?:u)?|chlor|nieznan[ae] substancj|ulatnia(?: się|ją się) gaz|wyciek gazu|tlenek węgla|czad/i, type: 'MZ', subtype: 'MZ - Chemiczne' },
        { re: /zerwan[aeoy] (?:dach|poszycie)|powalon(?:e|y|a|o) drzew|wiatrołom|konar|gałęz|siln(?:y|ego) wiatr|wichur|burz|ulew|zalani|podtop|wod[ay] opadow|studzienk|sople|nawis śnieżn|śnieg zalega na dachu|oblodzon|gołoledź|osuwisk|wyładowani[ue] atmosferyczn/i, type: 'MZ', subtype: 'MZ - Atmosferyczne' },
        { re: /zawaleni|zawalił|zawaliła|pęknięci[ae] konstrukcj|uszkodzon[ae] konstrukcj|rusztowani|mur oporow|budynek zagrożon|strop|ścian[ay].*(?:runę|zawali)/i, type: 'MZ', subtype: 'MZ - Budowlane' },
        { re: /samoch[oó]d.*(?:uderzy|zderz|wpadł|wjechał)|zderzeni[ea].*(?:pojazd|samoch)|wypad(?:ek|ku)|zakleszczon|potrącen|dachowani|pojazd.*(?:w rowie|na dachu)|kolizj[ae]/i, type: 'MZ', subtype: /kolizj|zderzeni[ea] dwóch|dwa samochody.*zderz/i.test(normalized) && !/(?:zakleszczon|potrącen|wypadek|dachowani)/i.test(normalized) && !(/poszkodowan/i.test(normalized) && !/brak.{0,30}poszkodowan|nie ma poszkodowan/i.test(normalized)) ? 'MZ - Kolizja' : 'MZ - Wypadek' },
        { re: /utrudnieni[ae] w ruchu|zablokowan[ay] (?:droga|jezdnia|pas ruchu)|pojazd blokuje przejazd|uszkodzon[ae] oznakowani[ae]|przeszkod[ay] na jezdni|ładunek na drodze/i, type: 'MZ', subtype: 'MZ - Drogowe' },
        { re: /kolej|pociąg|torowisk|trakcj[ai] kolejow/i, type: 'MZ', subtype: 'MZ - Kolejowe' },
        { re: /samolot|śmigłowiec|lotnisk|statek powietrzny/i, type: 'MZ', subtype: 'MZ - Lotnicze' },
        { re: /łód[źz]|statek|kajak|zalew|rzeka|staw|jezior/i, type: 'MZ', subtype: 'MZ - Wodne' },
        { re: /ognisk[oa]|palenie ognia|wypalani[ae]/i, type: 'MZ', subtype: 'MZ - Palenie ognisk w miejscach niedozwolonych' },
        { re: /sanitarn|epidemiolog|nieznan[ae] chorob|zagrożeni[ae] biologiczn/i, type: 'MZ', subtype: 'MZ - Sanitarno-epidemiologiczne' },
        { re: /pożar.*(?:traw|łąk|nieużyt|pól|las|torfow|trzcin|stog)|pali się.*(?:traw|łąk|nieużyt|pól|las|torfow|trzcin|stog)|ogień.*(?:traw|łąk|nieużyt|pól|las|torfow|trzcin|stog)/i, type: 'P', subtype: 'P - Trawy, torfowiska, lasy, pola, stogi' },
        { re: /pożar.*(?:samoch|autobus|ciężar|pojazd|motocykl|pociąg)|pali się.*(?:samoch|autobus|ciężar|pojazd)|ogień.*(?:samoch|autobus|ciężar|pojazd)/i, type: 'P', subtype: 'P - Środki transportu drogowego' },
        { re: /pożar.*(?:magazyn|hala magazyn|skład|plac składow)|pali się.*(?:magazyn|hala magazyn|skład)/i, type: 'P', subtype: 'P - Obiekty magazynowe, place składowe' },
        { re: /pożar.*(?:szkoł|przedszkol|szpital|urząd|sklep|kościół|dworzec|obiekt użyteczności)|zadymieni.*(?:szkoł|przedszkol|szpital|urząd|sklep)/i, type: 'P', subtype: 'P - Instytucje, obiekty użyteczności publicznej' },
        { re: /pożar.*(?:fabryk|zakład|warsztat|instalacj|rozdzielni|maszyn|suszarn)|pali się.*(?:fabryk|zakład|warsztat|instalacj|rozdzielni|maszyn|suszarn)/i, type: 'P', subtype: 'P - Obiekty produkcyjne, instalacje technologiczne' },
        { re: /pożar.*(?:stodoł|obora|budynek gospodarczy|gospodarstw|ciągnik|kombajn|maszyna rolnicza)|pali się.*(?:stodoł|obora|budynek gospodarczy|gospodarstw|ciągnik|kombajn)/i, type: 'P', subtype: 'P - Obiekty gospodarcze i inne rolnicze' },
        { re: /pożar.*(?:śmietnik|śmietnisko|wysypisk|kontener na odpady|opon)|pali się.*(?:śmietnik|śmietnisko|wysypisk|kontener na odpady|opon)/i, type: 'P', subtype: 'P - Śmietniska, wysypiska' },
        { re: /pożar.*(?:mieszkan|domu|bloku|kamienic|pustostan|piwnic|poddasz|dachu)|pali się.*(?:mieszkan|domu|bloku|kamienic|pustostan|piwnic|poddasz|dachu)|zadymieni.*(?:mieszkan|bloku|kamienic)/i, type: 'P', subtype: 'P - Obiekty mieszkalne' },
        { re: /pożar|pali się|płonie|ogień|dym z komina|sadza w kominie|zapalił|zapaliła/i, type: 'P', subtype: 'P - Inne pożary' }
    ];
    for (const rule of rules) {
        if (rule.re.test(normalized)) return { type: rule.type, subtype: rule.subtype };
    }
    return { type: fallbackType === 'MZ' ? 'MZ' : 'P', subtype: fallbackType === 'MZ' ? 'Inne MZ' : 'P - Inne pożary' };
}

function updateSubtypes(type) {
    const select = document.getElementById('inp-ev-subtype');
    const group = document.getElementById('subtype-group');
    if(!select) return;
    select.innerHTML = '';
    if (group) {
        if (type === 'PZR') { group.style.display = 'none'; return; }
        else { group.style.display = 'flex'; }
    }
    (subtypesData[type] || ["Brak"]).forEach(sub => {
        const opt = document.createElement('option');
        opt.value = sub; opt.innerText = sub;
        select.appendChild(opt);
    });
}

let events = [], activeEditingId = null, selectedEvIdForRadio = null, selectedVehicles = [];
// Ręczny wybór JRG w karcie zdarzenia ma pierwszeństwo przed automatycznym wyliczeniem.
let eventJrgManualOverride = false, eventJrgLocationKey = '';
// --- POGODA I SEZONOWOŚĆ ---
// Gracz wybiera wyłącznie porę roku. Warunki pogodowe losują się automatycznie co 10–15 minut.
let selectedSeasonOverride = (() => {
    try { return localStorage.getItem('swdSelectedSeason') || 'auto'; } catch (e) { return 'auto'; }
})();
let selectedWeatherOverride = 'auto'; // Pogody nie można ustawiać ręcznie.
function getWeatherChoicesForSeason(seasonName) {
    if (seasonName === 'Zima') return [
        { name: 'zachmurzenie', icon: '☁️' }, { name: 'opady śniegu', icon: '❄️' },
        { name: 'intensywne opady śniegu', icon: '🌨️' }, { name: 'śnieg z deszczem', icon: '🌨️' },
        { name: 'gołoledź', icon: '🧊' }, { name: 'marznący deszcz', icon: '🌧️' },
        { name: 'mgła', icon: '🌫️' }, { name: 'silny wiatr', icon: '💨' }, { name: 'przejaśnienia', icon: '🌤️' }
    ];
    if (seasonName === 'Wiosna') return [
        { name: 'słonecznie', icon: '☀️' }, { name: 'zachmurzenie', icon: '☁️' },
        { name: 'deszcz', icon: '🌧️' }, { name: 'ulewny deszcz', icon: '🌧️' },
        { name: 'burze', icon: '⛈️' }, { name: 'silny wiatr', icon: '💨' }, { name: 'grad', icon: '🌨️' }, { name: 'mgła', icon: '🌫️' }
    ];
    if (seasonName === 'Lato') return [
        { name: 'słonecznie', icon: '☀️' }, { name: 'bezchmurnie i upalnie', icon: '🌡️' },
        { name: 'zachmurzenie', icon: '☁️' }, { name: 'deszcz', icon: '🌧️' },
        { name: 'ulewny deszcz', icon: '🌧️' }, { name: 'burze', icon: '⛈️' },
        { name: 'gwałtowne burze', icon: '⛈️' }, { name: 'silny wiatr', icon: '💨' }, { name: 'grad', icon: '🌨️' }
    ];
    return [
        { name: 'zachmurzenie', icon: '☁️' }, { name: 'deszcz', icon: '🌧️' },
        { name: 'ulewny deszcz', icon: '🌧️' }, { name: 'silny wiatr', icon: '💨' },
        { name: 'mgła', icon: '🌫️' }, { name: 'przymrozki', icon: '🧊' }, { name: 'przejaśnienia', icon: '🌤️' }
    ];
}
function setSimulationSeason(value) {
    const allowed = ['auto', 'Wiosna', 'Lato', 'Jesień', 'Zima'];
    selectedSeasonOverride = allowed.includes(value) ? value : 'auto';
    try { localStorage.setItem('swdSelectedSeason', selectedSeasonOverride); } catch (e) {}
    selectedWeatherOverride = 'auto';
    clearTimeout(weatherAlertTimeoutId); clearTimeout(weatherEpisodeEndTimeoutId); activeWeatherEpisode = null;
    if(regional.follow813)regional.follow813=regional.follow813.filter(o=>!o.data.wx87&&!o.data.issue87);
    initializeSimulationCalendar(selectedSeasonOverride);
    updateWeatherDisplay(true);
    scheduleAutomaticWeatherChange();
    scheduleNextAutoCPR(false);
}
function getSeasonNameForDate(date = new Date()) {
    const month = date.getMonth() + 1;
    if (month >= 3 && month <= 5) return 'Wiosna';
    if (month >= 6 && month <= 8) return 'Lato';
    if (month >= 9 && month <= 11) return 'Jesień';
    return 'Zima';
}
function getSeasonInfo(date = new Date()) {
    const name = getSeasonNameForDate(date);
    const ranges = { 'Wiosna': [4, 19], 'Lato': [16, 32], 'Jesień': [2, 17], 'Zima': [-12, 5] };
    const range = ranges[name];
    return { name, min: range[0], max: range[1] };
}
function getSeasonDateBounds(season, year) {
    const leap = new Date(year, 1, 29).getMonth() === 1;
    const bounds = {
        'Wiosna': [new Date(year, 2, 1), new Date(year, 4, 31)],
        'Lato': [new Date(year, 5, 1), new Date(year, 7, 31)],
        'Jesień': [new Date(year, 8, 1), new Date(year, 10, 30)],
        'Zima': [new Date(year, 0, 1), new Date(year, 1, leap ? 29 : 28)]
    };
    if (season === 'Zima') return [new Date(year - 1, 11, 1), new Date(year, 1, leap ? 29 : 28)];
    return bounds[season] || bounds[getSeasonNameForDate(new Date())];
}
function randomDateForSeason(season) {
    const year = new Date().getFullYear();
    const [start, end] = getSeasonDateBounds(season, year);
    const days = Math.round((end - start) / 86400000);
    const date = new Date(start);
    date.setDate(start.getDate() + Math.floor(Math.random() * (days + 1)));
    return date.toLocaleDateString('sv-SE');
}
function getWeatherSnapshot(date = new Date()) {
    const season = getSeasonInfo(date);
    let choices = getWeatherChoicesForSeason(season.name);
    // Wiosną i latem stanem bazowym jest pogoda słoneczna. Zjawiska gwałtowne
    // są uruchamiane osobnym, losowym epizodem, a nie losowane jako codzienna pogoda.
    if (season.name === 'Wiosna' || season.name === 'Lato') {
        const calm = choices.filter(x => /słonecznie/i.test(x.name));
        const condition = calm[Math.floor(Math.random() * calm.length)] || {name:'słonecznie',icon:'☀️'};
        const temp = Math.floor(Math.random() * (season.max - season.min + 1)) + season.min;
        return { season: season.name, condition: condition.name, icon: condition.icon, temperature: temp };
    }
    const temp = Math.floor(Math.random() * (season.max - season.min + 1)) + season.min;
    const calm=choices.filter(x=>!/silny wiatr|ulewny deszcz/.test(x.name));
    const condition=calm[Math.floor(Math.random()*calm.length)];
    return { season: season.name, condition: condition.name, icon: condition.icon, temperature: temp };
}
let currentWeather = getWeatherSnapshot(new Date(randomDateForSeason(selectedSeasonOverride === 'auto' ? getSeasonNameForDate(new Date()) : selectedSeasonOverride) + 'T12:00:00'));
let weatherRefreshTimeoutId = null;
let weatherEpisodeEndTimeoutId = null;
let weatherAlertTimeoutId = null;
let activeWeatherEpisode = null;

function isStormWeather() {
 if(activeWeatherEpisode?.local87)return false;
    return /burz|wiatr|wichur|grad|ulew/i.test(String(currentWeather?.condition || ''));
}
function isSpringOrSummer() {
    const season = getSeasonInfo(getSimulationClockParts?.().date || new Date()).name;
    return season === 'Wiosna' || season === 'Lato';
}
function getWeatherWarningWindowOpen() {
    const hour = getSimulationClockParts().hour;
    return hour >= 15 || hour < 3;
}
function weatherWarningText(kind, degree, durationMinutes) {
    const descriptions = {
        burza: {
            1: 'Prognozowane są burze z opadami deszczu i lokalnie silniejszymi porywami wiatru. Możliwe pojedyncze wyładowania.',
            2: 'Prognozowane są burze z intensywnymi opadami, silnymi porywami wiatru i częstymi wyładowaniami. Lokalnie możliwy grad.',
            3: 'Prognozowane są gwałtowne burze, bardzo silne porywy wiatru i intensywne opady. Możliwy duży grad, podtopienia oraz lokalne uszkodzenia.'
        },
        wiatr: {
            1: 'Prognozuje się okresami silniejszy wiatr, który może łamać drobne gałęzie i utrudniać poruszanie się.',
            2: 'Prognozowane są silne porywy wiatru, mogące powodować łamanie konarów, uszkodzenia poszyć dachowych i utrudnienia komunikacyjne.',
            3: 'Prognozowany jest bardzo silny, miejscami gwałtowny wiatr. Możliwe rozległe uszkodzenia dachów, powalone drzewa i przerwy w dostawie energii.'
        },
        deszcz: {
            1: 'Prognozowane są okresami intensywniejsze opady deszczu. Lokalnie możliwe zastoiska wody.',
            2: 'Prognozowane są intensywne opady deszczu, mogące powodować zalania ulic, posesji i piwnic.',
            3: 'Prognozowane są bardzo intensywne opady deszczu. Możliwe gwałtowne podtopienia, zalania budynków i utrudnienia komunikacyjne.'
        }
    };
    const type = descriptions[kind] ? kind : 'burza';
    return `OSTRZEŻENIE METEOROLOGICZNE NR ${String(Math.floor(Math.random()*90)+10).padStart(3,'0')}\nZjawisko: ${type === 'wiatr' ? 'SILNY WIATR' : type === 'deszcz' ? 'INTENSYWNE OPADY DESZCZU' : 'BURZE'}\nStopień: ${degree}\nObszar: Lublin i powiat lubelski\nPoczątek: ${formatGameTime(simClockSeconds+600)}\nPrawdopodobieństwo: ${degree===1?80:90}%\nTreść: ${descriptions[type][degree]}`;
}
function stormParameters(roll=Math.random(),lengthRoll=Math.random()){
    const degree=roll<.50?1:roll<.80?2:3;
    const min=degree*30;
    return {degree,durationMinutes:min+Math.floor(lengthRoll*(min+1))};
}
function weatherDraw(season,windowOpen,roll,hour=getSimulationClockParts().hour){
    if(season==='Lato'){
        const chance=(hour >= 15 || hour < 7) ? 0.40 : hour < 12 ? 0.10 : 0.20;
        if(roll<chance)return 'burza';
        if(!windowOpen)return null;
        return roll<chance+.08?'wiatr':roll<chance+.16?'deszcz':null;
    }
    if(season==='Wiosna'&&windowOpen&&roll<0.16)return ['burza','wiatr','deszcz'][Math.floor(roll*3/0.16)];
    if(season==='Jesień')return roll<.32?'wiatr':roll<.42?'deszcz':null;
    if(season==='Zima')return roll<.24?'wiatr':roll<.40?'snieg':roll<.54?'lod':roll<.67?'mroz':null;
    return null;
}
function startWeatherEpisode() {
    if(activeWeatherEpisode)return false;
    const kind=weatherDraw(getSeasonNameForDate(getSimulationClockParts().date),getWeatherWarningWindowOpen(),Math.random());
    if(!kind)return false;
    const {degree,durationMinutes}=kind==='burza'&&getSeasonNameForDate(getSimulationClockParts().date)==='Lato'
        ?stormParameters()
        :{degree:Math.random()<0.68?1:Math.random()<0.82?2:3,durationMinutes:Math.floor(Math.random()*90)+30};
    if(['wiatr','mroz','snieg','lod'].includes(kind))return wxStart87(kind,durationMinutes+60,degree);
    const icon = kind === 'wiatr' ? '💨' : kind === 'deszcz' ? '🌧️' : '⛈️';
    activeWeatherEpisode = { id:regional.wxSeq87=(regional.wxSeq87||0)+1,zones:[],changes:[],kind, degree, durationMinutes, endsAt: Date.now() + durationMinutes * 60000 };
    const alertText = weatherWarningText(kind, degree, durationMinutes);
    logToMainRadio('IMGW ➔ SKKM', alertText, '#ffb347', false);
    activeWeatherEpisode.startGame = simClockSeconds + 600;
    activeWeatherEpisode.endGame = activeWeatherEpisode.startGame + durationMinutes*60;
    activeWeatherEpisode.icon = icon;
    if(kind==='burza'&&window.swdEngine)deskCall('weather','Za 10 minut możliwa burza. '+alertText+' Proszę potwierdzić przyjęcie.');
    return true;
}
function scheduleAutomaticWeatherChange() {
    if (weatherRefreshTimeoutId) clearTimeout(weatherRefreshTimeoutId);
    const delay = (10 + Math.random() * 5) * 60 * 1000;
    weatherRefreshTimeoutId = setTimeout(() => {
        if(!activeWeatherEpisode&&!startWeatherEpisode()){
            currentWeather=getWeatherSnapshot(getSimulationClockParts().date);
            updateWeatherDisplay(false);
        }
        scheduleNextAutoCPR(false);
        if (!activeWeatherEpisode) scheduleAutomaticWeatherChange();
    }, delay);
}

function updateWeatherDisplay(force = false) {
    const bar = document.querySelector('.status-bar');
    if (!bar) return;
    let display = document.getElementById('swd-weather-box');
    if (!display) {
        display = document.createElement('div');
        display.id = 'swd-weather-box';
        display.className = 'status-box';
        display.style.cssText = 'white-space:nowrap;';
        const clock = document.getElementById('clock-box');
        if (clock) bar.insertBefore(display, clock);
        else bar.appendChild(display);
    }
    let seasonPicker = document.getElementById('swd-season-picker');
    if (!seasonPicker) {
        seasonPicker = document.createElement('select');
        seasonPicker.id = 'swd-season-picker';
        seasonPicker.title = 'Wybierz porę roku symulacji';
        seasonPicker.className = 'status-box';
        seasonPicker.style.cssText = 'height:23px; max-width:120px; padding:1px 3px;';
        seasonPicker.innerHTML = '<option value="auto">Pora roku: auto</option><option value="Wiosna">Wiosna</option><option value="Lato">Lato</option><option value="Jesień">Jesień</option><option value="Zima">Zima</option>';
        seasonPicker.value = selectedSeasonOverride;
        seasonPicker.onchange = () => setSimulationSeason(seasonPicker.value);
        const clock = document.getElementById('clock-box');
        if (clock) bar.insertBefore(seasonPicker, clock);
        else bar.appendChild(seasonPicker);
    } else if (seasonPicker.value !== selectedSeasonOverride) seasonPicker.value = selectedSeasonOverride;

    // Pogoda jest wyłącznie automatyczna — nie wyświetlamy kontrolki jej ręcznej zmiany.
    const oldWeatherPicker = document.getElementById('swd-weather-picker');
    if (oldWeatherPicker) oldWeatherPicker.remove();

    if ((force || !display.dataset.initialized) && !activeWeatherEpisode) {
        currentWeather = getWeatherSnapshot(getSimulationClockParts().date);
        display.dataset.initialized = '1';
    }
    display.title = 'Automatycznie losowana pogoda; ręcznie można zmienić tylko porę roku';
    display.textContent = `${currentWeather.icon} ${currentWeather.season} • ${currentWeather.temperature}°C • ${currentWeather.condition}`;
}

function getWeatherIncidentContext() {
    const w = currentWeather || getWeatherSnapshot();
    return `${w.season}, ${w.temperature}°C, ${w.condition}`;
}

// --- ZEGAR SYMULACJI: 1 godzina gry = 5 minut rzeczywistych przy 1x; naturalny cykl słoneczny Lublina ---
let plannedOutings = [], nextSecurityRealAt = 0, nextExerciseRealAt = 0, planningBusy = false;
let simClockSeconds = 8 * 3600 + 15 * 60;
let simClockBaseDate = randomDateForSeason(selectedSeasonOverride === 'auto' ? getSeasonNameForDate(new Date()) : selectedSeasonOverride);
function initializeSimulationCalendar(season = selectedSeasonOverride) {
    const chosenSeason = season === 'auto' ? getSeasonNameForDate(new Date()) : season;
    simClockBaseDate = randomDateForSeason(chosenSeason);
    simClockSeconds = 8 * 3600 + 15 * 60;
    const clockEl = document.getElementById('clock-box');
    if (clockEl) clockEl.textContent = getSimulationClockLabel();
    saveSimulationState();
}
function getSimulationClockParts() {
    const total = Math.max(0, Math.floor(Number(simClockSeconds) || 0));
    const dayOffset = Math.floor(total / 86400);
    const secondsOfDay = total % 86400;
    const hour = Math.floor(secondsOfDay / 3600);
    const minute = Math.floor((secondsOfDay % 3600) / 60);
    const second = secondsOfDay % 60;
    const date = new Date(`${simClockBaseDate}T00:00:00`);
    date.setDate(date.getDate() + dayOffset);
    const bounds = {Wiosna:[6,19],Lato:[4.5,21.5],Jesień:[6.5,18],Zima:[7.5,16]}[getSeasonNameForDate(date)];
    const sun = {sunrise:bounds[0]*3600,sunset:bounds[1]*3600};
    const phase = secondsOfDay >= sun.sunrise && secondsOfDay < sun.sunset ? 'Dzień' : 'Noc';
    return { dayOffset, hour, minute, second, phase, date, sun };
}
function getSimulationClockLabel() {
    const t = getSimulationClockParts();
    const pad = n => String(n).padStart(2, '0');
    const dateLabel = t.date.toLocaleDateString('pl-PL', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    const season = getSeasonNameForDate(t.date);
    return `${dateLabel.charAt(0).toLocaleUpperCase('pl-PL') + dateLabel.slice(1)} • ${season}\n${pad(t.hour)}:${pad(t.minute)}:${pad(t.second)}\n${t.phase === 'Dzień' ? '☀ Dzień' : '🌙 Noc'} | Prędkość ${simSpeed}×`;
}
// Przybliżone czasy wschodu i zachodu słońca wg położenia Lublina (51.2465 N, 22.5684 E).
function getLublinSunTimes(date) {
    const lat = 51.2465, lon = 22.5684;
    const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
    const calc = isSunrise => {
        const lngHour = lon / 15;
        const t = day + ((isSunrise ? 6 : 18) - lngHour) / 24;
        const meanAnomaly = 0.9856 * t - 3.289;
        let trueLong = meanAnomaly + 1.916 * Math.sin(meanAnomaly * Math.PI / 180) + 0.020 * Math.sin(2 * meanAnomaly * Math.PI / 180) + 282.634;
        trueLong = (trueLong + 360) % 360;
        let rightAscension = Math.atan(0.91764 * Math.tan(trueLong * Math.PI / 180)) * 180 / Math.PI;
        rightAscension = (rightAscension + 360) % 360;
        rightAscension += Math.floor(trueLong / 90) * 90 - Math.floor(rightAscension / 90) * 90;
        rightAscension /= 15;
        const sinDec = 0.39782 * Math.sin(trueLong * Math.PI / 180);
        const cosDec = Math.cos(Math.asin(sinDec));
        const cosH = (Math.cos(90.833 * Math.PI / 180) - sinDec * Math.sin(lat * Math.PI / 180)) / (cosDec * Math.cos(lat * Math.PI / 180));
        if (cosH > 1) return 12 * 3600;
        if (cosH < -1) return 0;
        const hourAngle = (isSunrise ? 360 - Math.acos(cosH) * 180 / Math.PI : Math.acos(cosH) * 180 / Math.PI) / 15;
        const utcHours = hourAngle + rightAscension - 0.06571 * t - 6.622 - lngHour;
        const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + ((utcHours % 24 + 24) % 24) * 3600000);
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(utcDate);
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        return Number(values.hour) * 3600 + Number(values.minute) * 60 + Number(values.second);
    };
    return { sunrise: calc(true), sunset: calc(false) };
}
function advanceSimulationClock() {
    // Jeden tick przesuwa zegar gry o 12 sekund; prędkość zmienia odstęp ticków.
    simClockSeconds += 12;
    if(window.swdEngine)return;
    const clockEl = document.getElementById('clock-box');
    if (clockEl) {
        clockEl.textContent = getSimulationClockLabel();
        clockEl.title = '1 godzina w grze trwa 5 minut rzeczywistych przy 1x; sezonowe godziny dnia i nocy';
        clockEl.classList.toggle('simulation-night', getSimulationClockParts().phase === 'Noc');
    }
}
function getSimulationTimeOnly() {
    const t = getSimulationClockParts();
    return [t.hour, t.minute, t.second].map(n => String(n).padStart(2, '0')).join(':');
}
function isSimulationNight() { return getSimulationClockParts().phase === 'Noc'; }

let servicesState = emptyServices(), currentCPRData = null, cprCounter = 101;
// Współrzędne zgłoszenia ekspresowego przekazywane z CPR do karty zdarzenia.
let pendingCprPoint=null;
let pendingExpresswayEventLocation = null;
let openRadioWindows = {}, mainRadioLogs = [], mainRadioModalEl = null;
let simSpeed = 1, simIntervalId = null, autoCprTimeoutId = null, autoCprBurstRemaining = 0;
let shiftStats = { cprTotalGenerated: 0, cprAccepted: 0, cprRefused: 0, refusalReasons: {} };

function saveSimulationState() {
    try {
        if(window.swdEngine||window.swdOnline)return;
        const stateObj = {
            version: APP_VERSION, countyId: currentCountyId, savedAt: new Date().toISOString(),
            events, unitsPSP, unitsOSP, unitExactLocations, shiftStats, cprCounter,
            mainRadioLogs: mainRadioLogs.slice(-100),
            simClockSeconds, simClockBaseDate, plannedOutings, nextSecurityRealAt, nextExerciseRealAt
        };
        localStorage.setItem(getStorageKeyForCounty(currentCountyId), JSON.stringify(stateObj));
    } catch (e) {}
}

function loadSimulationState() {
    try {
        const raw = localStorage.getItem(getStorageKeyForCounty(currentCountyId));
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.events)) return false;

        events = data.events; plannedOutings = data.plannedOutings || []; nextSecurityRealAt = data.nextSecurityRealAt || 0; nextExerciseRealAt = data.nextExerciseRealAt || 0;

        // Aktualna lista jednostek zawsze pochodzi z profiles.js.
        // Zapis służby może zawierać starszą listę, sprzed dodania nowych jednostek.
        // Zachowujemy jednak zapisane statusy/obsady pojazdów, dopasowując je po nazwie
        // jednostki i identyfikatorze pojazdu.
        const mergeSavedUnitState = (profileUnits, savedUnits) => {
            if (!Array.isArray(profileUnits)) return [];
            if (!Array.isArray(savedUnits)) return profileUnits;

            const savedByName = new Map(
                savedUnits.filter(u => u && u.name).map(u => [String(u.name), u])
            );

            return profileUnits.map(profileUnit => {
                const savedUnit = savedByName.get(String(profileUnit.name));
                if (!savedUnit) return profileUnit;

                const savedVehicles = new Map(
                    (Array.isArray(savedUnit.vehicles) ? savedUnit.vehicles : [])
                        .filter(v => v && v.id !== undefined)
                        .map(v => [String(v.id), v])
                );

                return {
                    ...profileUnit,
                    vehicles: (Array.isArray(profileUnit.vehicles) ? profileUnit.vehicles : []).map(profileVehicle => {
                        const savedVehicle = savedVehicles.get(String(profileVehicle.id));
                        return savedVehicle
                            ? { ...profileVehicle, ...savedVehicle, id: profileVehicle.id, name: profileVehicle.name }
                            : profileVehicle;
                    })
                };
            });
        };

        unitsPSP = mergeSavedUnitState(unitsPSP, data.unitsPSP);
        unitsOSP = mergeSavedUnitState(unitsOSP, data.unitsOSP);
        if (data.unitExactLocations) {
            Object.keys(data.unitExactLocations).forEach(k => {
                if (!unitExactLocations[k]) unitExactLocations[k] = data.unitExactLocations[k];
            });
        }
        for(const u of [...unitsPSP,...unitsOSP])for(const v of u.vehicles)if(v.failureUntil){delete v.failureUntil;if(!isVehicleInCombatAction(v.id))v.status='green';}
        if (data.shiftStats) shiftStats = data.shiftStats;
        if (typeof data.cprCounter === 'number') cprCounter = data.cprCounter;
        if (Number.isFinite(Number(data.simClockSeconds))) simClockSeconds = Math.max(0, Number(data.simClockSeconds));
        if (typeof data.simClockBaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.simClockBaseDate)) simClockBaseDate = data.simClockBaseDate;
        if (Array.isArray(data.mainRadioLogs)) mainRadioLogs = data.mainRadioLogs;

        if (events.length > 0) {
            selectedEvIdForRadio = events[events.length - 1].id;
            const btnOpen = document.getElementById('btn-open-radio');
            if (btnOpen) btnOpen.style.display = 'block';
        }
        return true;
    } catch (e) { return false; }
}

function exportShiftStateToFile() {
    saveSimulationState();
    const raw = JSON.stringify(swdState());
    const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SWDST_${currentCountyId}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importShiftStateFromFile() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const parsed = JSON.parse(ev.target.result);
                if (!parsed || !Array.isArray(parsed.events)) { alert("Nieprawidłowy plik zapisu służby!"); return; }
                if (parsed.countyId && COUNTY_PROFILES[parsed.countyId]) currentCountyId = parsed.countyId;
                localStorage.setItem(getStorageKeyForCounty(currentCountyId), JSON.stringify(parsed));
                applyCountyProfile(currentCountyId);
                alert("✅ Pomyślnie wczytano zapis służby z pliku!");
            } catch (err) { alert("Błąd podczas odczytu pliku zapisu!"); }
        };
        reader.readAsText(file);
    };
    inp.click();
}

function resetShiftState() {
    if (!confirm("Czy na pewno chcesz zresetować obecną służbę w wybranym rejonie?")) return;
    localStorage.removeItem(getStorageKeyForCounty(currentCountyId));
    eremizaRecords.length=0; eremizaSelected=null; persistEremiza(); ospAlarmSelections.clear(); ospDispatchQuestions.clear();
    if(document.getElementById('modal-eremiza-history')?.style.display==='flex') renderEremizaHistory();
    applyCountyProfile(currentCountyId);
    const sisBody = document.getElementById('details-sis-body');
    if (sisBody) sisBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #888;">Brak wybranego zdarzenia</td></tr>';
}

function setSimulationSpeed(speed) {
    simSpeed = speed;
    [1, 2, 5, 10].forEach(s => {
        const btn = document.getElementById(`btn-speed-${s}x`);
        if (btn) {
            btn.style.background = s === speed ? '#0a246a' : '#e1e1e1';
            btn.style.color = s === speed ? '#ffffff' : '#000000';
        }
    });
    startSimulationLoop();
    scheduleNextAutoCPR();
    scheduleAutomaticWeatherChange();
    const clockEl = document.getElementById('clock-box');
    if (clockEl) clockEl.textContent = getSimulationClockLabel();
}

function injectSpeedAndSaveControls() {
    if (document.getElementById('swd-speed-controls')) return;
    const btnOpenRadio = document.getElementById('btn-open-radio');
    if (btnOpenRadio && btnOpenRadio.parentElement) {
        const bar = btnOpenRadio.parentElement;
        bar.style.flexWrap = 'wrap';
        const speedBox = document.createElement('div');
        speedBox.id = 'swd-speed-controls';
        speedBox.style.cssText = 'display: inline-flex; flex-direction: column; align-items: stretch; gap: 4px; background: #d4d0c8; border: 1px solid #808080; padding: 3px 6px; border-radius: 2px; margin-left: auto;';
        speedBox.innerHTML = `
          <div id="swd-speed-buttons" style="display:flex; align-items:center; gap:3px; flex-wrap:wrap;">
            <span style="font-weight:bold; color:#000; margin-right:2px;">⏩ Tempo:</span>
            <button id="btn-speed-1x" class="btn-win" style="padding: 1px 7px; font-weight: bold; background: #0a246a; color: #fff;" onclick="setSimulationSpeed(1)">1x</button>
            <button id="btn-speed-2x" class="btn-win" style="padding: 1px 7px; font-weight: bold;" onclick="setSimulationSpeed(2)">2x</button>
            <button id="btn-speed-5x" class="btn-win" style="padding: 1px 7px; font-weight: bold;" onclick="setSimulationSpeed(5)">5x</button>
            <button id="btn-speed-10x" class="btn-win" style="padding: 1px 7px; font-weight: bold;" onclick="setSimulationSpeed(10)">10x</button>
            <span style="margin: 0 3px; color:#777;">|</span>
            <button class="btn-win" style="padding: 1px 6px; font-weight: bold; background:#eef4ff; color:#0a246a;" onclick="openLauncherModal()">👤 Profil / zmiana</button>
            <button class="btn-win" style="padding: 1px 6px; font-weight: bold;" onclick="exportShiftStateToFile()">💾 Eksportuj</button>
            <button class="btn-win" style="padding: 1px 6px;" onclick="importShiftStateFromFile()">📂 Wczytaj</button>
            <button class="btn-win" style="padding: 1px 6px; background:#ffe6e6; color:#800000;" onclick="resetShiftState()">🗑️ Reset</button>
          </div>
        `;
        const clockEl = document.getElementById('clock-box');
        if (clockEl) {
            clockEl.style.cssText = 'white-space:pre-line; text-align:center; line-height:1.35; min-width:190px; font-weight:bold; background:#f7f7f7;';
            speedBox.appendChild(clockEl);
            clockEl.textContent = getSimulationClockLabel();
        }
        bar.appendChild(speedBox);
    }
}

function injectPzrStyles() {
    if (document.getElementById('swd-pzr-styles')) return;
    const style = document.createElement('style');
    style.id = 'swd-pzr-styles';
    style.innerHTML = `
        .status-dot.yellow { background-color: #f1c40f !important; box-shadow: 0 0 4px #d4ac0d; }
        .vehicle-row.pzr-active { background-color: #fff8c4 !important; border-left: 3px solid #f1c40f !important; }
        .unit-box.unit-on-pzr { border: 1.5px solid #d4ac0d !important; background-color: #fffdf0 !important; }
        .unit-header.header-on-pzr { background-color: #ffe875 !important; color: #000000 !important; }
    `;
    document.head.appendChild(style);
}

function getActivePzrForVehicle(vehId) {
    let foundPzrEv = null;
    events.forEach(ev => {
        if (ev.status === 'ACTIVE' && ev.type === 'PZR') {
            if (ev.vehicles && ev.vehicles.some(v => v.id === vehId && v.phase!=='DONE' && !v.detachedReturn)) foundPzrEv = ev;
        }
    });
    return foundPzrEv;
}

function getReturningVehicleState(vehId) {
    for (const ev of events) {
        if (!Array.isArray(ev.vehicles)) continue;
        const vehicleEntry = ev.vehicles.find(v =>
            v.id === vehId && v.phase === 'RETURN' &&
            (ev.status === 'FINISHED' || ev.hold8 || v.detachedReturn === true)
        );
        if (vehicleEntry) return { event: ev, vehicleEntry };
    }
    return null;
}

// Zastęp wracający do jednostki jest wolny operacyjnie i może dostać nowe wezwanie.
function isVehicleInCombatAction(vehId) {
    if(unitsPSP.some(u=>u.vehicles.some(v=>v.id===vehId&&v.inspectionLabel)))return true;
    if ([...unitsPSP,...unitsOSP].some(u=>u.vehicles.some(v=>v.id===vehId && v.failureUntil>Date.now()))) return true;
    return events.some(ev => {
        if (ev.type === 'PZR' || ev.status !== 'ACTIVE') return false;
        return (ev.vehicles || []).some(v => v.id === vehId && v.phase !== 'DONE' && v.detachedReturn !== true);
    });
}

// Bieżąca pozycja pojazdu na trasie powrotnej (nie pozycja zdarzenia ani jednostki).
function getVehicleCurrentCoords(vehId, unitName) {
    const state = getReturningVehicleState(vehId);
    if (!state) return null;

    const ev = state.event;
    const v = state.vehicleEntry;
    const fallback = gpsCoords[ev.city] || (COUNTY_PROFILES[currentCountyId] && COUNTY_PROFILES[currentCountyId].mapCenter) || [51.2465, 22.5684];
    const evLat = Number(ev.lat) || fallback[0];
    const evLng = Number(ev.lng) || fallback[1];
    const baseLoc = unitExactLocations[unitName || v.unitName];
    const total = Math.max(1, Number(v.returnRouteSeconds) || Number(v.baseRouteSeconds) || Number(v.returnTime) || 1);
    const progress = Math.max(0, Math.min(1, 1 - (Number(v.returnTime) / total)));

    if (Array.isArray(v.returnGeometry) && v.returnGeometry.length) {
        const at=progress*(v.returnGeometry.length-1), idx=Math.floor(at);
        const a=v.returnGeometry[idx], b=v.returnGeometry[Math.min(idx+1,v.returnGeometry.length-1)];
        const point=a?.map((x,i)=>Number(x)+(Number(b[i])-Number(x))*(at-idx));
        if (Array.isArray(point) && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1]))) {
            return [Number(point[0]), Number(point[1])];
        }
    }

    if (baseLoc && Number.isFinite(Number(baseLoc.lat)) && Number.isFinite(Number(baseLoc.lng))) {
        return v.returnOrigin || [evLat,evLng];
    }
    return [evLat, evLng];
}

function ensureMainRadioWindow() {
    if (mainRadioModalEl) return mainRadioModalEl;
    const modal = document.createElement('div');
    modal.id = 'main-radio-modal';
    modal.style.cssText = 'position:fixed; z-index:1045; width:460px; right:20px; bottom:35px;';
    modal.innerHTML = `
        <div style="background: #c0c0c0; border: 2px solid #ffffff; border-right-color: #404040; border-bottom-color: #404040; box-shadow: 2px 2px 6px rgba(0,0,0,0.5); font-family: 'Segoe UI', Tahoma, sans-serif;">
            <div class="main-radio-header" style="background: linear-gradient(90deg, #800000, #b30000); color: #ffffff; padding: 4px 6px; font-weight: bold; font-size: 13px; display: flex; justify-content: space-between; align-items: center; cursor: move; user-select: none;">
                <span>📻 Główne Radio ${currentCountyId==="opolski"?"SKKP":"SKKM"} (${currentCountyCallsign})</span>
                <div style="display: flex; gap: 2px;">
                    <button style="background: #c0c0c0; border: 1px solid #fff; width: 18px; height: 16px; font-size: 10px; font-weight: bold; cursor: pointer; padding: 0;" onclick="minimizeMainRadio()">_</button>
                    <button style="background: #c0c0c0; border: 1px solid #fff; width: 18px; height: 16px; font-size: 10px; font-weight: bold; cursor: pointer; padding: 0;" onclick="closeMainRadio()">✕</button>
                </div>
            </div>
            <div style="padding: 6px; background: #c0c0c0;">
                <div style="font-size:10px; color:#222; margin-bottom:3px; font-weight:bold;">Meldunki wyjazdów, dojazdów, zakończenia działań i powrotów do bazy:</div>
                <div id="main-radio-chat" style="background: #111111; color: #ffffff; font-family: 'Consolas', 'Courier New', monospace; font-weight: bold; font-size: 12px; height: 210px; padding: 6px; overflow-y: auto; border: 2px solid #808080; box-sizing: border-box; line-height: 1.35;"></div>
                <div style="display: flex; gap: 4px; margin-top: 6px; align-items: center;">
                    <button style="padding: 4px 8px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color:#000;" onclick="sendMainRadioDispatchMsg(quickRadioAck())">✔ Przyjąłem</button>
                    <input type="text" id="inp-main-radio" placeholder="Nadaj komunikat ogólny..." style="flex: 1; padding: 4px 6px; font-size: 12px; background: #ffffff; color:#000; border: 2px solid #808080; outline: none;" onkeypress="if(event.key==='Enter') sendMainRadioCustom()">
                    <button style="padding: 4px 10px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color:#000;" onclick="sendMainRadioCustom()">Nadaj</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    makeDraggable(modal, modal.querySelector('.main-radio-header'));
    mainRadioModalEl = modal;
    updateMainRadioChat();
    return modal;
}

function openMainRadio() {
    const modal = ensureMainRadioWindow();
    modal.style.display = 'block';
    const minItem = document.getElementById('min-main-radio');
    if (minItem) minItem.remove();
    updateMainRadioChat();
}

function closeMainRadio() { if (mainRadioModalEl) mainRadioModalEl.style.display = 'none'; }

function minimizeMainRadio() {
    if (mainRadioModalEl) mainRadioModalEl.style.display = 'none';
    const bar = document.getElementById('minimized-bar');
    if (bar && !document.getElementById('min-main-radio')) {
        const item = document.createElement('div');
        item.className = 'minimized-item'; item.id = 'min-main-radio';
        item.innerHTML = `📻 Główne Radio ${currentCountyId==="opolski"?"SKKP":"SKKM"}`;
        item.onclick = () => openMainRadio();
        bar.appendChild(item);
    }
}

// Jedno losowe wywołanie SKKM na początku każdego meldunku do dyspozytora.
function radioTransmission(message) {
    let body=String(message||'').trim().replace(/(?:[,;]?\s*(?:bez odbioru|odbiór|odbior)[.!]?)$/i,'').trim();
    if(!body)return 'Zgłaszam się.';
    if(/^Lublin (?:998|98), (?:OSP |[0-9])/i.test(body))return body;
    // Kryptonim stanowiska zostaje w pierwszym wywołaniu jednostki.
    if(!/^(?:Lublin\s+)?(?:998|98)[, ]+(?:dla|zgłoś się dla)\s/i.test(body)){
        body=body.replace(/^(?:(?:Lublin\s+)?(?:998|98)[\s,.:;!–-]+)+/i,'');
    }
    return body;
}

var pendingRadioCalls;
const ospDispatchQuestions = new Map();
function ospExtraAvailable(v) {
    return !withdrawn(v) && !gearKind(v) && v.status === 'green' && !isVehicleInCombatAction(v.id) && !getReturningVehicleState(v.id) && !getActivePzrForVehicle(v.id) && !plannedOutings.some(p=>p.vehicleId===v.id && ['departed','returning','linked'].includes(p.state));
}
function ospExtraCrew(q, v) {
    q.crewChecks ||= new Map();
    if (!q.crewChecks.has(v.id)) q.crewChecks.set(v.id, Number(v.obsada)>=(smallOsp(v)?1:3) && !getOspTurnoutRefusal(q.unit,v));
    return q.crewChecks.get(v.id);
}
function ospExtraCandidates(q) {
    return q.unit.vehicles.filter(x=>x.id!==q.v.id && ospExtraAvailable(x));
}
function ospExtraWarranted(ev) {
    const n=normalizeRadioText([ev.type,ev.subtype,ev.desc,ev.description].join(' '));
    return /budyn|stod|hal|magazyn|las|karambol|uwiez|rozleg|duzy|duza|hektar|ciezar|zalani|powodz/.test(n);
}
function ospInstrument(v) {
    const k=ospVehicleKind(v); return ({'quad':'quadem','średni':'średnim','ciężki':'ciężkim','lekki':'lekkim','lekki techniczny':'lekkim technicznym','techniczny':'technicznym','drabina':'drabiną','podnośnik':'podnośnikiem'})[k] || ospVehicleBrand(v) || v.id;
}
function ospDispatchSay(q,msg) {
    logToMainRadio(`${q.v.id} ➔ ${currentCountyCallsign}`,msg,'#ffcc00',true,true);
    rememberRadioSender('main',q.v.id); openMainRadio();
}
function askOspDispatch(ev,v) {
    const unit=unitsOSP.find(u=>u.name===v.unitName); if(!unit||v.eremizaInformed||ospDispatchQuestions.has(unit.name))return;
    const q={ev,v,unit,stage:Math.random()<0.5?'call':'address',next:0,offer:null};
    v.askedPrep6=true;ospDispatchQuestions.set(unit.name,q); repeatOspDispatch(q);
}
function ospStation7(){return outingPick(['Lublin 998','Lublin 98','998','98']);}
function ospCall(unit){
    const number=ospStation7();
    const label=Math.random()<.5?ospRadioName(unit):ospGenitive(unit);
    return number+' dla '+label;
}
function repeatOspDispatch(q) {
    if(!events.includes(q.ev)||q.ev.status!=='ACTIVE'||!q.ev.vehicles.includes(q.v)||q.v.phase!=='PREP') {ospDispatchQuestions.delete(q.unit.name);return;}
    q.next=Date.now()+35000+Math.random()*5000;
    if(q.stage==='call') ospDispatchSay(q,`${ospCall(q.unit)}.`);
    else if(q.stage==='offer') ospDispatchSay(q,q.offer && ospExtraAvailable(q.offer)?`Mamy obsadę na dwa samochody, możemy wyjechać ${ospInstrument(q.v)} i ${ospInstrument(q.offer)}?`:'Czy wyjeżdżać tylko jednym samochodem?');
    else {
        const question = q.question ||= 'Potwierdź proszę adres zdarzenia.';
        ospDispatchSay(q,q.contactEstablished ? question : `${ospCall(q.unit)}, ${question.charAt(0).toLowerCase()+question.slice(1)}`);
    }
}
async function handleOspDispatchReply(text, forcedUnit=null) {
    const n=normalizeRadioText(text), named=forcedUnit||findExplicitlyCalledOspUnit(text);
    if(!named&&/^(?:osp |jrg |[0-9])/.test(radioAddressHead(text)))return false;
    const qs=[...ospDispatchQuestions.values()].filter(q=>q.ev.status==='ACTIVE'&&q.ev.vehicles.includes(q.v)&&q.v.phase==='PREP').concat(secondOspOffers());
    const last=radioLastSender.get('main');
    let q=named?qs.find(x=>x.unit===named):qs.find(x=>x.v.id===last?.id)||(qs.length===1?qs[0]:null);
    const crew=/obsad|kierowc|ludzi|ratownik/.test(n)&&/drug|dwa|dwoma|ciezk|sredni|lekki|mercedes|renault|scania/.test(n);
    const order=/wyjed|wyjazd|jedz|bierz|wyslij|dyspon|rusz/.test(n);
    const extraOrder=/dwoma|dwa|drug|ciezk|sredni|lekki|mercedes|renault|scania/.test(n) || (q?.stage==='offer' && /rowniez|tez/.test(n));
    if(!q && (crew || (order&&extraOrder))) {
        const unit=named||resolveRadioTarget(text,null,'main')?.unit;
        if(!unitsOSP.includes(unit))return false;
        const assignments=events.filter(e=>e.status==='ACTIVE').flatMap(ev=>ev.vehicles.filter(v=>v.unitName===unit.name&&['PREP','TRAVEL','ONSITE'].includes(v.phase)).map(v=>({ev,v})));
        if(!assignments.length||new Set(assignments.map(x=>x.ev.id)).size!==1)return false;
        q={...assignments[0],unit,stage:'crew',next:0,offer:null};
    }
    if(!q||q.late&&!named&&(last?.id!==q.v.id||Date.now()-last.at>180000))return false;
    const ack=/zglaszam(?: sie)?|slucham|nadawaj|nadaj|odbior/.test(n)||radioAck(text);
    const address=/pozar|wypadek|koliz|zadym|drzew|zalani|plam|pomoc|alarm|udaj|adres|\d/.test(n)||order;
    const yes=/wyjezdzaj|podeslij|dysponuj|wyslij|ruszaj|\btak\b|zgoda|mozecie|wyjed|jedz|bierz/.test(n);
    const denied=(q.stage==='offer'&&refuseExtra(n))||/tylko|niepotrzeb|nie trzeba|nie wyjezd|nie mozecie|bez drugiego|^nie$/.test(n);
    if(!crew&&!order&&!address&&!ack&&!yes&&!denied)return false;
    if(q.late){if(!yes&&!denied&&!crew)return false;if(yes||denied)delete q.v.secondOffer;}
    logToMainRadio(`${currentCountyCallsign} ➔ ${q.v.id}`,text,'#00ffff',true,true);
    if(q.stage==='offer'&&denied){
        ospDispatchQuestions.delete(q.unit.name);delete q.v.secondOffer;
        q.v.extraAt=-1;
        ospDispatchSay(q,outingPick(['Przyjąłem, drugi zostaje w remizie.','Zrozumiałem, dodatkowa obsada zostaje w jednostce.','Przyjąłem, pozostajemy jednym zastępem.']));
        return true;
    }
    const candidates=ospExtraCandidates(q);
    const match=candidates.filter(x=>[ospVehicleBrand(x),ospVehicleKind(x),x.id].some(k=>k&&n.includes(normalizeRadioText(k).replace(/i$|y$/,''))));
    const extra=q.late?q.offer:match.length===1?match[0]:candidates.includes(q.offer)?q.offer:candidates[0];
    if(crew || (order&&extraOrder&&!denied) || (q.stage==='offer'&&yes&&!denied)) {
        if(!extra || !ospExtraCrew(q,extra)) {
            ospDispatchSay(q,'Nie mamy obsady na drugi samochód.'); ospDispatchQuestions.delete(q.unit.name); return true;
        }
        q.offer=extra;
        if(crew&&!order) {ospDispatchSay(q,`Tak, możemy jeszcze ${ospInstrument(extra)} wyjechać.`); if(q.v.phase==='PREP'){q.stage='offer';q.next=Date.now()+35000+Math.random()*5000;ospDispatchQuestions.set(q.unit.name,q);} return true;}
        ospDispatchQuestions.delete(q.unit.name);
        const route=await getUnitProximityAsync(q.unit.name,q.ev.city,q.ev.lat,q.ev.lng);
        if(q.ev.status==='ACTIVE'&&events.includes(q.ev)&&route.sec>0&&ospExtraAvailable(extra)&&!q.ev.vehicles.some(x=>x.id===extra.id)) {
            const sec=Math.max(1,route.sec||1),geom=route.coordinates||[];
            q.ev.vehicles.push({...extra,unitName:q.unit.name,phase:q.late?'TRAVEL':'PREP',prepTime:q.late?0:Math.max(1,q.v.prepTime||1),travelTime:sec,baseRouteSeconds:sec,returnTime:sec,returnRouteSeconds:sec,travelGeometry:geom,returnGeometry:[...geom].reverse(),confirmedOspCrew:true});
            q.ev.revision=(q.ev.revision||0)+1;extra.status=q.late?'orange':'red'; renderUnits();renderEvents();renderSelectedEventDetails();saveSimulationState();
            ospDispatchSay(q,q.v.phase==='PREP'?'Przyjąłem, przygotowujemy oba zastępy.':`Przyjąłem, ${ospVehicleKind(extra)||extra.id} też wyjeżdża.`);
        } else ospDispatchSay(q,'Drugi samochód nie jest już dostępny.');
        return true;
    }
    if((q.stage==='call'||q.stage==='address')&&ack&&!address) {q.contactEstablished=true;q.stage='address';repeatOspDispatch(q);return true;}
    if((q.stage==='address'||q.stage==='call')&&address&&!denied) {
        const offer=ospExtraWarranted(q.ev)?candidates.find(x=>ospExtraCrew(q,x)):null;
        if(offer){q.offer=offer;q.stage='offer';repeatOspDispatch(q);return true;}
    }
    if(q.stage==='address'&&!address&&!denied)return true;
    ospDispatchQuestions.delete(q.unit.name);ospDispatchSay(q,'Przyjąłem, wyjeżdżamy.');return true;
}

function clearPendingRadioCalls(){
 priority89.clear(); ospDispatchQuestions.clear(); if(!pendingRadioCalls)return; for(const q of pendingRadioCalls.values()) clearTimeout(q.timer); pendingRadioCalls.clear(); }
function queueRadioCall(key,id,deliver,guard83=null){
    // 50% wywołanie, 50% bezpośredni meldunek.
    if(!pauseRadio89(key)&&!guard83&&Math.random() >= 0.50){deliver();return;}
    pendingRadioCalls ||= new Map();
    let q=pendingRadioCalls.get(key);
    if(q){q.items.push({id,deliver,guard83});return;}
    q={items:[{id,deliver,guard83}],timer:null}; pendingRadioCalls.set(key,q);
    announcePendingRadio(key,q);
}
function announcePendingRadio(key,q){
 if(pauseRadio89(key))return;
    const g=q.items[0]?.guard83;
    if(g&&(!events.includes(g.e)||!g.e.vehicles.includes(g.v)||g.e.status!=='ACTIVE'||g.v.phase!==(g.depart?'TRAVEL':'PREP'))){cancelAlert83(g.v);return}
    if(pendingRadioCalls.get(key)!==q)return;
    const ev=key==='main'?null:events.find(e=>`event:${e.id}`===key);
    if(key!=='main'&&!ev){pendingRadioCalls.delete(key);return;}
    const id=q.items[0].id;
    const unit=unitsOSP.find(u=>u.vehicles.some(v=>v.id===id));
    const msg=(unit?ospCall(unit):currentCountyCallsign+' dla '+(plannedOutings.find(p=>p.vehicleId===id&&['departed','returning'].includes(p.state))?.callSign||movementRadioLabel({id})))+'.';
    if(ev){ev.radioLogs ||= [];ev.radioLogs.push(`<div style="color:#ffcc00">[${getSimulationTimeOnly()}] ${radioVehicleLabel(id)} ➔ ${currentCountyCallsign}: ${msg}</div>`);rememberRadioSender(key,id);showIncomingEventRadio(ev.id);audioMotorola.currentTime=0;audioMotorola.play().catch(()=>{});}
    else {logToMainRadio(`${id} ➔ ${currentCountyCallsign}`,msg,'#ffcc00',true,true);openMainRadio();}
    q.timer=setTimeout(()=>announcePendingRadio(key,q),35000+Math.random()*5000);
}
function acceptPendingRadio(key,text){
 if(pauseRadio89(key))return false;
    const q=pendingRadioCalls?.get(key);if(!q)return false;
    const normalized=normalizeRadioText(text);
    if(!radioAck(text)&&! /\b(zglaszam(?: sie)?|slucham|nadaj|nadawaj|podaj meldunek|odbior|prosze mowic)\b/.test(normalized))return false;
    const addressed=explicitGroupTargets(text);if(addressed.length&&!addressed.some(t=>
       t.vehicle.id===q.items[0].id || (unitsOSP.includes(t.unit)&&
       !/\b\d{3} (?:l )?\d{2}\b/.test(normalized)&&t.unit.vehicles.some(v=>v.id===q.items[0].id))))return false;
    const item=q.items[0], ev=key==='main'?null:events.find(e=>`event:${e.id}`===key);
    const target=resolveRadioTarget(text,ev?.vehicles||null,key);
    if(!addressed.length&&target&&target.vehicle.id!==item.id&&!radioAck(text))return false;
    clearTimeout(q.timer);q.items.shift();
    if(ev){ev.radioLogs ||= [];ev.radioLogs.push(`<div style="color:#00ffff">[${getSimulationTimeOnly()}] ${currentCountyCallsign} ➔ ${radioVehicleLabel(item.id)}: Zgłaszam się.</div>`);updateRadioChatDynamic(ev.id);}
    else logToMainRadio(`${currentCountyCallsign} ➔ ${radioVehicleLabel(item.id)}`,'Zgłaszam się.','#00ffff',true,true);
    item.deliver(true);
    if(q.items.length)announcePendingRadio(key,q);else pendingRadioCalls.delete(key);
    return true;
}
function queueEventMeld(ev,id,format){
    const deliver=(answered=false)=>{if(!events.includes(ev))return;const html=format(answered?"":currentCountyCallsign+", ");ev.radioLogs ||= [];ev.radioLogs.push(html.replace(/\[\d\d:\d\d:\d\d\]/,"["+getSimulationTimeOnly()+"]"));rememberRadioSender(`event:${ev.id}`,id);showIncomingEventRadio(ev.id);saveSimulationState();};
    if(/pilne|bezpośrednie zagrożenie życia/i.test(format(""))){deliver();return;}
    queueRadioCall(`event:${ev.id}`,id,deliver);
}
function logToMainRadio(callsign, messageText, color = '#7CFC00', playBeep = true, direct = false, opening = false) {
    const sender = String(callsign).split(' ➔ ')[0];
    const incoming = [...unitsPSP,...unitsOSP].flatMap(u=>u.vehicles).find(v=>sender===v.id||sender.startsWith(v.id+' (')||sender.includes('('+v.id+')'));
    if(incoming && !direct && /wyjazd|wyjeżdż|dojech|na miejscu|przybyci|powrót|powróc|wracamy|zakończ|gotowo|nie możemy wyjechać/i.test(messageText) && !/pilne|bezpośrednie zagrożenie życia/i.test(messageText)) {
        queueRadioCall('main',incoming.id,answered=>logToMainRadio(callsign,messageText,color,playBeep,true,!answered));return;
    }
    if(incoming) rememberRadioSender('main',incoming.id);
    const osp = unitsOSP.find(u => (u.vehicles || []).some(v => sender === v.id || sender.startsWith(v.id + ' (')));
    if (osp) {
        const id = osp.vehicles.find(v => sender === v.id || sender.startsWith(v.id + ' (')).id;
        callsign = radioVehicleLabel(id) + String(callsign).slice(sender.length);
        messageText = String(messageText).split(id).join(radioSpokenCallsign(id));
    }
    messageText = String(messageText).replace(/\bBez odbioru[.!]?/gi, '').trim();
    const recipient = String(callsign).split(' ➔ ')[1];
    if ((recipient === currentCountyCallsign && sender !== currentCountyCallsign) || (incoming && (!recipient || recipient === 'SKKM'))) {
        if(osp&&incoming&&/^(?:wyjeżdżamy|wyjazd)(?: (?:lekkim|średnim|ciężkim),?)? zgodnie z (?:kartą|dyspozycją)[.!]?$/i.test(messageText))
          messageText=ospDeparture85(null,[incoming],osp);
        messageText = radioTransmission(messageText);
        if(opening && !/^(?:Lublin )?(?:998|98)\b/i.test(messageText)) messageText=(/wyjazd|wyjeżdż/i.test(messageText)?outingPick(['Lublin 998','Lublin 98']):osp?ospStation7():currentCountyCallsign)+', '+messageText;
    }
    ensureMainRadioWindow();
    if (playBeep) { audioMotorola.currentTime = 0; audioMotorola.play().catch(() => {}); }
    const timeStr = getSimulationTimeOnly();
    air88.push(Date.now());if(air88.length>10)air88.shift();
    if(currentCountyId==='opolski'){
      const local=x=>String(x).replace(/Lublin (?=998|98)/g,'Opole ').replaceAll('SKKM','SKKP').replaceAll('KM PSP Lublin','KP PSP Opole Lubelskie');
      callsign=local(callsign);messageText=local(messageText);
    }
    mainRadioLogs.push(`<div style="margin-bottom: 6px; color: ${color}; border-bottom: 1px dashed #333; padding-bottom: 3px;"><span style="color:#cccccc;">[${timeStr}]</span> <b>${callsign}:</b><br>"${messageText}"</div>`);
    updateMainRadioChat();
    saveSimulationState();
}

// Zachowaj zaznaczenie, gdy serwer dosyła kolejne meldunki.
function selectionInLog(el){
 const sel=window.getSelection();
 return !!sel&&!sel.isCollapsed&&(el.contains(sel.anchorNode)||el.contains(sel.focusNode));
}
function refreshLog(el,content,html=false,scroll=true){
 const previous=el._logContent;
 if(previous===content)return;
 const selecting=selectionInLog(el);
 const radio=el.id==='main-radio-chat'||el.id.startsWith('radio-chat-');
 const top=el.scrollTop;
 const follow=!radio||previous==null||el.scrollHeight-el.clientHeight-top<=12;
 if(previous&&content.startsWith(previous)){
   const tail=content.slice(previous.length);
   if(html)el.insertAdjacentHTML('beforeend',tail);
   else el.append(document.createTextNode(tail));
 }else if(selecting){
   el._postponed=()=>refreshLog(el,content,html,scroll);
   if(!el._selectionHandler){
    el._selectionHandler=()=>{
     if(el.isConnected&&selectionInLog(el))return;
     document.removeEventListener('selectionchange',el._selectionHandler);
     el._selectionHandler=null;
     if(el.isConnected)el._postponed?.();
    };
    document.addEventListener('selectionchange',el._selectionHandler);
   }
   return;
 }else if(html)el.innerHTML=content;
 else el.textContent=content;
 el._postponed=null;
 el._logContent=content;
 if(scroll&&!selecting&&follow)el.scrollTop=el.scrollHeight;
 else if(radio)el.scrollTop=top;
}
function updateMainRadioChat() {
    if (window.swdEngine) return;
    const chat = document.getElementById('main-radio-chat');
    if (chat) {
        refreshLog(chat,mainRadioLogs.length > 0
            ? mainRadioLogs.join('')
            : `<div style="color:#aaa; font-style:italic;">[System] Kanał główny SKKM (${currentCountyCallsign}) aktywny. Nasłuch statusów SiS...</div>`,true);
    }
}

const commanderAssignments = {1:{11:[90],12:[91],13:[51],14:[43],15:[21],16:[25]},2:{11:[91],13:[25],14:[26,43]},3:{11:[91],12:[90],13:[25],14:[21,43,53]},4:{11:[91],12:[90],13:[21],14:[25,51]},5:{11:[90],13:[21],14:[25,53]},6:{11:[90],13:[25],14:[53,21]}};
const radioConversation = new Map();
function pspParts(id) { return String(id).match(/^30([1-6])(?:\[L\]|[- ])(\d{2})$/i); }
function commanderForVehicle(id) {
    const m=pspParts(id); if(!m) return null;
    const group=commanderAssignments[m[1]], n=Number(m[2]);
    for(const [role,list] of Object.entries(group)) if(list.includes(n)) {
        if(role!=='14')return m[1]+'-'+role;
        const assigned=new Map(),used=new Set();
        for(const e of events)for(const v of e.vehicles||[]){
            const p=pspParts(v.id);
            if(!p||p[1]!==m[1]||!list.includes(+p[2])||!['PREP','TRAVEL','ONSITE','RETURN'].includes(v.phase))continue;
            if(assigned.has(v.id))continue;
            const candidate=v.shiftRole;
            if([14,15,16].includes(candidate)&&!used.has(candidate)){
                assigned.set(v.id,candidate);used.add(candidate);
            }
        }
        for(const e of events)for(const v of e.vehicles||[]){
            const p=pspParts(v.id);
            if(!p||p[1]!==m[1]||!list.includes(+p[2])||!['PREP','TRAVEL','ONSITE','RETURN'].includes(v.phase))continue;
            if(!assigned.has(v.id)){
                const free=[14,15,16].find(x=>!used.has(x));
                assigned.set(v.id,free);used.add(free);
            }
            if(window.swdEngine)v.shiftRole=assigned.get(v.id);
        }
        const slot=assigned.get(id)??[14,15,16].filter(x=>!used.has(x))[list.filter(x=>![...assigned.keys()].some(key=>+pspParts(key)[2]===x)).indexOf(n)];
        return slot?m[1]+'-'+slot:null;



    }
    return null;
}
function ospVehicleKind(v) {
    if(/Q\d+$/i.test(v.id||'') || /\bquad\b/i.test(v.name||''))return 'quad';
    const n=String(v.name||'');
    for(const [re,label] of [[/\bGCBA/i,'ciężki'],[/\bGBA/i,'średni'],[/\bGLBA/i,'lekki'],[/\bSLRt/i,'lekki techniczny'],[/\bSD/i,'drabina'],[/\bSH/i,'podnośnik'],[/\bSLOp/i,'operacyjny'],[/\bSLKw/i,'kwatermistrzowski'],[/\bSRt/i,'techniczny']]) if(re.test(n)) return label;
    return '';
}
function ospVehicleBrand(v) { return String(v.name||'').match(/Mercedes(?:-Benz)?|Renault|Scania|Iveco|MAN|Volvo|Ford|Star|Jelcz|Volkswagen|Toyota|Fiat|Daf/i)?.[0]||''; }
const radioLastSender = new Map();
let previousRadioAck = '';
function answerEventPrompt(id){
 const ev=events.find(e=>e.id===id),ask=ev?.enRouteQuestion;
 if(!ask||Date.now()-ask.askedAt>=180000||!ev.vehicles.some(v=>v.id===ask.vehicleId&&['TRAVEL','ONSITE'].includes(v.phase)))return sendRadioReplyDynamic(id,quickRadioAck());
 const d=extraDialog('Odpowiedź dla '+ask.vehicleId,390);
 const line=document.createElement('p');line.textContent=ask.question;d.append(line);
 const zone=String(ev.desc).match(/strefa pożarowa\s*:\s*(\d+)/i)?.[1];
 const choices=monitoringCall(ev)?[zone&&ask.question.includes('strefa')?'Alarm w strefie '+zone+'.':'Brak potwierdzenia od obsługi obiektu.','Sprawdzam, chwilę proszę.']:isLandingCall(ev)?['Tylko zabezpieczenie lądowiska dla LPR.','Sprawdzam, chwilę proszę.']:ask.question.includes('osobach')?['Brak informacji o osobach zagrożonych.','Zgłaszający potwierdził osoby zagrożone.']:['Nic nowego nie wpłynęło od CPR.','Sprawdzam, chwilę proszę.'];
 for(const msg of choices)extraButton(d,msg,()=>{d.remove();sendRadioReplyDynamic(id,ask.vehicleId+' '+msg)});
 extraButton(d,'Wpiszę odpowiedź ręcznie',()=>d.remove());
}
function quickRadioAck() {
    // W multiplayerze losuje serwer wspólnie dla wszystkich dyspozytorów zmiany.
    if (window.swdOnline) return '__SWD_ACK__';
    const choices = ['Przyjąłem.', 'Zrozumiałem.', 'Prawidłowo.', 'Przyjąłem, dzięki.']
        .filter(line => line !== previousRadioAck);
    previousRadioAck = choices[Math.floor(Math.random() * choices.length)];
    return previousRadioAck;
}
function radioAck(text) {
    const q=normalizeRadioText(text).replace(/^(?:lublin )?998\s+/, '').replace(/\s+(?:lublin )?998$/, '');
    return /^(?:przyjalem|prawidlowo|przyjalem dzieki|przyjeto|doszlo|zrozumialem|ok|dziekuje|odbior|tak jest)(?: (?:odbior|dziekuje|doszlo|przyjalem))*$/.test(q);
}
function rememberRadioSender(key,id) {
    radioLastSender.set(key,{id,alias:commanderForVehicle(id),at:Date.now()});
}
function resolveRadioTarget(text, scope, key) {
    const q=normalizeRadioText(text), all=[...unitsPSP,...unitsOSP].flatMap(unit=>unit.vehicles.map(vehicle=>({unit,vehicle}))).filter(x=>!scope||scope.some(v=>v.id===x.vehicle.id&&v.phase!=='DONE'));
    if(/^(do )?wszystkich|^wszystkie jednostki/.test(q)) {radioConversation.delete(key);radioLastSender.delete(key);return null;}
    const recent = m => {const r=m.get(key); return r&&Date.now()-r.at<180000?r:null;};
    const from = r => {const x=r&&all.find(x=>x.vehicle.id===r.id);return x?{...x,alias:r.alias}:null;};
    if(supportIntent(q)&&!explicitGroupTargets(text).length)return from(recent(radioConversation))||from(recent(radioLastSender));
    if(radioAck(text)&&!explicitGroupTargets(text).length) return from(recent(radioLastSender))||from(recent(radioConversation));
    let target=null;
    const head=q.replace(/^(?:lublin )?(?:998|98)(?: dla)? /,'').replace(/^(?:zglaszam(?: sie)?|nadaje|wywoluje) dla /,'');
    const begins=n=>head===n||head.startsWith(n+' ');
    for(const x of all) {
        const alias=commanderForVehicle(x.vehicle.id);
        const codes=[normalizeRadioText(x.vehicle.id),normalizeRadioText(x.vehicle.id.replace('[L]','-'))];
        const parts=pspParts(x.vehicle.id); if(parts) codes.push(`${parts[1]} ${parts[2]}`);
        if(alias && [normalizeRadioText(alias),normalizeRadioText('30'+alias)].some(begins)) {target={...x,alias};break;}
        if(codes.some(begins)) {target=x;break;}
    }
    if(!target) {
        const choices=all.filter(x=>unitsOSP.includes(x.unit)).filter(x=>{
            const n=normalizeRadioText(ospRadioName(x.unit)).replace(/^osp /,'');
            const variants=[n]; if(n.endsWith('owice')) variants.push(n.slice(0,-1)); if(n.endsWith('ka')) variants.push(n.slice(0,-1)+'i'); if(n.endsWith('enki')) variants.push(n.slice(0,-2)+'ek');
            return variants.some(v=>begins(v)||begins('osp '+v));
        });
        const named=choices.filter(x=>{const b=normalizeRadioText(ospVehicleBrand(x.vehicle)),k=normalizeRadioText(ospVehicleKind(x.vehicle));return (b&&head.includes(' '+b))||(k&&head.includes(' '+k));});
        const candidates=named.length?named:choices;
        const active=candidates.filter(x=>plannedOutings.some(p=>p.vehicleId===x.vehicle.id&&['departed','returning'].includes(p.state))||events.some(e=>e.vehicles?.some(v=>v.id===x.vehicle.id&&['PREP','TRAVEL','ONSITE'].includes(v.phase))));
        if(candidates.length===1) target=candidates[0]; else if(active.length===1) target=active[0];
        else if(candidates.length>1) target=active[0]||candidates[0];
    }
    const named=explicitGroupTargets(text)[0];
    if(named&&(!target||target.unit!==named.unit))target=all.find(x=>x.vehicle.id===named.vehicle.id)||all.find(x=>x.unit===named.unit);
    if(!target&&!named&&!/^(?:osp |jrg |pa |\d+ |do wszystkich|wszystk)/.test(head)){
        target=from(recent(radioLastSender))||from(recent(radioConversation));
    }
    if(target) radioConversation.set(key,{id:target.vehicle.id,alias:target.alias,at:Date.now()});
    return target;
}
function normalizeRadioText(value) {
    return String(value || '').toLocaleLowerCase('pl-PL')
        .replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ').trim();
}

function ospRadioName(unit) {
    return 'OSP ' + String(unit.name || '').replace(/^\s*\.?\s*OSP\s*(KSRG\s*)?/i, '').trim();
}
const ospGenitiveNames = {"Babin": "Babina", "Bełżyce": "Bełżyc", "Borzechów": "Borzechowa", "Chmiel": "Chmielu", "Dragany": "Dragan", "Garbów": "Garbowa", "Kozubszczyzna": "Kozubszczyzny", "Krasienin": "Krasienina", "Maciejów Stary": "Maciejowa Starego", "Matczyn-Wojcieszyn": "Matczyna-Wojcieszyna", "Mętów": "Mętowa", "Moszenki": "Moszenek", "Nasutów": "Nasutowa", "Niedrzwica Kościelna": "Niedrzwicy Kościelnej", "Niedrzwica Duża": "Niedrzwicy Dużej", "Niemce": "Niemiec", "Piotrków": "Piotrkowa", "Pawlin": "Pawlina", "Piotrowice": "Piotrowic", "Płouszowice": "Płouszowic", "Radawiec Duży": "Radawca Dużego", "Stara Wieś Druga": "Starej Wsi Drugiej", "Strzeszkowice Duże": "Strzeszkowic Dużych", "Świdnik Duży": "Świdnika Dużego", "Turka": "Turki", "Wilczopole": "Wilczopola", "Wojciechów": "Wojciechowa", "Wojciechów Kolonia Pierwsza": "Wojciechowa Kolonii Pierwszej", "Wola Przybysławska": "Woli Przybysławskiej", "Zakrzew": "Zakrzewa", "Żabia Wola": "Żabiej Woli", "Żuków": "Żukowa", "Konopnica": "Konopnicy", "Jastków": "Jastkowa", "Piotrowice Wielkie": "Piotrowic Wielkich", "Jakubowice Konińskie - Kolonia": "Jakubowic Konińskich-Kolonii", "Dys": "Dysu", "Bystrzyca": "Bystrzycy", "Lublin - Głusk": "Lublina-Głuska", "Miłocin - Czajki": "Miłocina-Czajek", "Chmielnik - Kolonia": "Chmielnika-Kolonii", "Pliszczyn": "Pliszczyna", "Łuszczów - Pierwszy": "Łuszczowa Pierwszego", "Stoczek - Kolonia": "Stoczka-Kolonii", "Kawka": "Kawki", "Majdan Krasieniński": "Majdanu Krasienińskiego", "Tomaszowice": "Tomaszowic", "Ługów": "Ługowa", "Ożarów": "Ożarowa", "Leśce": "Leśc", "Motycz": "Motycza", "Motycz - Leśny": "Motycza Leśnego", "Zemborzyce": "Zemborzyc", "Tereszyn": "Tereszyna", "Wzgórze": "Wzgórza", "Sobieszczany": "Sobieszczan", "Krężnica Jara": "Krężnicy Jarej", "Stasin": "Stasina", "Palikije Pierwsze": "Palikij Pierwszych", "Ignaców": "Ignacowa", "Podole": "Podola", "Zagórze": "Zagórza", "Wronów": "Wronowa", "Jaroszewice": "Jaroszewic", "Czółna": "Czółen", "Majdan Borzechowski": "Majdanu Borzechowskiego", "Stare Wierzchowiska": "Starych Wierzchowisk", "Kłodnica": "Kłodnicy", "Marianka": "Marianki", "Zalesie": "Zalesia", "Szerokie": "Szerokiego", "Ćmiłów": "Ćmiłowa", "Uniszowice": "Uniszowic", "Jabłonna": "Jabłonny", "Tuszów": "Tuszowa", "Czerniejów": "Czerniejowa", "Prawiedniki": "Prawiednik"};
function ospGenitive(unit) { const name=ospRadioName(unit).replace(/^OSP /,''); return ospGenitiveNames[name] || name; }
function radioHasId(message, id) {
    return (' ' + normalizeRadioText(message) + ' ').includes(' ' + normalizeRadioText(id) + ' ');
}
function findExplicitlyCalledOspUnit(message) {
    return explicitGroupTargets(message).find(t=>unitsOSP.includes(t.unit))?.unit||null;
}
function radioSpokenCallsign(id) {
    const unit = unitsOSP.find(u => (u.vehicles || []).some(v => v.id === id));
    return unit && unit.vehicles.length === 1 ? ospRadioName(unit) : id;
}
function radioVehicleLabel(id) {
    const unit = unitsOSP.find(u => (u.vehicles || []).some(v => v.id === id));
    return unit ? `${id} (${ospRadioName(unit)})` : id;
}
function cleanRadioReply(reply, id, label) {
    let body = String(reply || '').trim();
    for (const name of [id, label]) {
        const prefix = `${currentCountyCallsign}, tu ${name}.`;
        while (body.toLowerCase().startsWith(prefix.toLowerCase())) body = body.slice(prefix.length).trim();
    }
    return (label===id?body:label+', '+body).replace(/\bBez odbioru[.!]?/gi, '').trim().trim();
}
function isSimpleRadioCall(message) {
    const q = normalizeRadioText(message);
    if (!q || /\b(pozar|wypadek|kolizja|jedzie|jedz|udaj|udac|alarm|dysponuje|jak|jaka|jaki|ile|gdzie|kiedy|czy|co|obsada|wyjazd|status|rozpoznanie|sytuacja|podaj|zameld)\b/.test(q)) return false;
    if (/\b(zglos sie|zgloscie sie|odezwij sie|dla (?:lublin )?(?:998|98))\b/.test(q) && q.split(' ').length <= 9) return true;
    if (/^(?:(?:lublin )?(?:998|98) )?(?:zglaszam(?: sie)?|nadaje|wywoluje) dla .+$/.test(q) && q.split(' ').length <= 9) return true;
    if (/^(?:(?:lublin )?(?:998|98) dla )?\d{1,3} (?:l )?\d{2}(?: odbior)?$/.test(q)) return true;
    return false;
}
function isCrewRadioQuestion(message) {
    const q = normalizeRadioText(message);
    if(!/obsad|ratownik|strazak|ilu was|ile was|w jakim skladzie/.test(q)&&/poszkod|rann|ofiar|ewaku|uwiez|zakleszcz|zagin|zgon|nieprzytom|zastep|pojazd|w budynku|w mieszkaniu/.test(q))return false;
    return /\b(?:obsad\w*|ilu\s+(?:was|macie|jest|ratownik\w*|strazak\w*|jedzie\w*|wyjech\w*)|ile\s+(?:osob\w*|ratownik\w*|strazak\w*|was)|w\s+jakim\s+skladzie|w\s+ilu|ileosob)\b/.test(q);
}
function crewRadioReply(vehicle) {
    if (!vehicle || !['TRAVEL','ONSITE','RETURN'].includes(vehicle.phase)) return 'Obsadę potwierdzimy po wyjeździe zastępu.';
    const n = Number(vehicle.obsada);
    if (vehicle.obsada == null || vehicle.obsada === '' || !Number.isInteger(n) || n < 1) return 'Nie mamy potwierdzonej liczby ratowników.';
    return [`Wyjechaliśmy w obsadzie ${n} os.`, `Obsada zastępu: ${n} os.`, `Jest nas ${n} w zastępie.`][Math.floor(Math.random()*3)];
}
function localRadioReply(message, vehicle) {
    const q=normalizeRadioText(message);
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const assignment=events.flatMap(e=>(e.vehicles||[]).filter(v=>v.id===vehicle.id && !['DONE','RETURN'].includes(v.phase)).map(v=>({e,v}))).pop();
    if (isSimpleRadioCall(message)) return 'Zgłaszam się.';
    if (isCrewRadioQuestion(message)) return crewRadioReply(assignment?.v);
    if (/\b(jak|ile|gdzie|kiedy|czy|podaj)\b/.test(q)) {
        if (/obsad|ratownik/.test(q)) return assignment && ['TRAVEL','ONSITE'].includes(assignment.v.phase) && assignment.v.obsada != null ? `Obsada: ${assignment.v.obsada} ratowników.` : 'Obsadę potwierdzimy po skompletowaniu zastępu.';
        if (/mark|model|samochod|pojazd|czym/.test(q)) return `Pojazd: ${vehicle.name}.`;
        if (/rozpozn|poszkodowan|sytuac/.test(q)) return assignment?.v.phase==='ONSITE' ? 'Jesteśmy na miejscu. Szczegóły przekażemy po potwierdzeniu rozpoznania.' : 'Rozpoznanie podamy po dojeździe na miejsce.';
        if (/dojazd|daleko|kiedy|gdzie|status|wyjazd/.test(q)) return assignment ? ({PREP:'Przygotowujemy się do wyjazdu.',TRAVEL:'W drodze, dojazd za '+driveETA(assignment.v)+'.',ONSITE:'Jesteśmy na miejscu zdarzenia.'}[assignment.v.phase]||'Status do potwierdzenia.') : 'Nie mamy dyspozycji wyjazdu.';
    }
    if (/rozpozn|zameld|podaj/.test(q)) return 'Przyjąłem, przekażemy meldunek po potwierdzeniu sytuacji.';
    if (/jedzie|jada|dojedzie|dodyspon|zwyzka/.test(q)) return pick(['Przyjąłem informację o dodatkowych siłach.','Doszło, dziękuję za informację.','Przyjąłem, czekamy na dojazd.']);
    if (/udaj|udac|jedz|wyjazd|dyspon|alarm|pozar|wypadek|kolizj|zadym|otwarcie/.test(q)) return pick(['Przyjąłem dyspozycję.','Doszło, adres mamy.','Zrozumiałem, przyjąłem zgłoszenie.']);
    return 'Proszę powtórzyć.';
}
async function answerMainRadioOspCall(message, unit, selectedVehicle, alias) {
    if (!unit) return;
    const vehicles = Array.isArray(unit.vehicles) ? unit.vehicles : [];
    if (!vehicles.length) return;
    const normalizedMessage = normalizeRadioText(message);
    const calledVehicle = vehicles.find(v => v.id && radioHasId(message, v.id));
    const vehicle = selectedVehicle || calledVehicle || vehicles.find(v => events.some(e => e.vehicles?.some(x => x.id === v.id && x.phase !== 'DONE'))) || vehicles[0];
    const label = alias || radioSpokenCallsign(vehicle.id);
    const activeEvent=events.find(e=>e.vehicles?.some(v=>v.id===vehicle.id&&['PREP','TRAVEL','ONSITE'].includes(v.phase)))
        ||events.find(e=>e.vehicles?.some(v=>v.id===vehicle.id&&v.phase==='RETURN'));
    const directReply=outingAnswer(vehicle.id,normalizedMessage)||situationReply(normalizedMessage,activeEvent,activeEvent?.vehicles.find(v=>v.id===vehicle.id&&v.phase!=='DONE'));
    if(directReply){
        logToMainRadio(radioVehicleLabel(vehicle.id)+' ➔ '+currentCountyCallsign,label+', '+directReply.replace(/[<>]/g,''),'#ffcc00',true,true);
        return;
    }
    if (isCrewRadioQuestion(message)) {
        const assigned = events.flatMap(e => e.vehicles || []).filter(v => v.id === vehicle.id && ['PREP','TRAVEL','ONSITE','RETURN'].includes(v.phase)).pop();
        logToMainRadio(`${alias ? alias+' ('+vehicle.id+')' : radioVehicleLabel(vehicle.id)} ➔ ${currentCountyCallsign}`, `${label}, ${crewRadioReply(assigned)}`, '#ffcc00', true);
        return;
    }
    if (isSimpleRadioCall(message)) {
        logToMainRadio(`${alias ? alias+" ("+vehicle.id+")" : radioVehicleLabel(vehicle.id)} ➔ ${currentCountyCallsign}`, 'Zgłaszam się.', '#ffcc00', true);
        return;
    }
    const activeAssignments = (Array.isArray(events) ? events : []).flatMap(ev =>
        (Array.isArray(ev.vehicles) ? ev.vehicles : [])
            .filter(v => normalizeRadioText(v.unitName) === normalizeRadioText(unit.name))
            .map(v => `Zdarzenie ${ev.id}, ${getSafePlace(ev)}, status ${v.phase || 'nieustalony'}, pojazd ${v.id}`)
    );
    const locationOnly=/\b\d+[a-z]?\b/.test(normalizedMessage)&&/\b(?:pozar\w*|pali sie|koliz\w*|wypad\w*|zadym\w*|zalani\w*|wyciek\w*|traw\w*)\b/.test(normalizedMessage)&&!message.includes('?')&&!/\b(?:ile|gdzie|kiedy|czy|jaki|marka|podaj)\b/.test(normalizedMessage);
    if(locationOnly&&!activeEvent){
        logToMainRadio(radioVehicleLabel(vehicle.id)+' ➔ '+currentCountyCallsign,'Powtórz, do którego zastępu kierujesz dyspozycję?','#ffcc00',true,true);return;
    }
    const isDispatch = locationOnly||/udaj|jedz|zadyspon|dysponuj|wyjazd|udac sie|uda[cć] sie|alarmowac|alarmujcie|do zdarzenia|wyjezdzaj/.test(normalizedMessage);
    const isPSP = /JRG|KP PSP|KM PSP/i.test(String(unit.name || ''));
    const recentMainHistory = mainRadioLogs.slice(-8).map(line => String(line).replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('\n').slice(-1400);
    const vehicleStatus = activeAssignments.filter(x => x.includes(vehicle.id)).join('; ') || 'Brak aktywnego przypisania dla tego pojazdu.';
    const unitVehicleList = vehicles.map(v => `- ${v.id}: ${v.name}; obsada nominalna: ${v.obsada ?? 'brak danych'}; status: ${v.status || 'nieustalony'}`).join('\n');
    const context = `DANE JEDNOSTKI I POJAZDÓW — traktuj jako wiarygodne źródło odpowiedzi:
Jednostka: ${unit.name}.
Zastęp wybrany do odpowiedzi: ${vehicle.id}.
Pojazd: ${vehicle.name}.
Nominalna liczba miejsc/obsada wpisana w profilu: ${vehicle.obsada ?? 'brak danych'}.
Wszystkie pojazdy jednostki:
${unitVehicleList}
Status/przypisanie wybranego pojazdu: ${vehicleStatus}.
Pozostałe aktywne przypisania jednostki: ${activeAssignments.join('; ') || 'Brak.'}
Ostatnia korespondencja kanału: ${recentMainHistory || 'Brak wcześniejszej korespondencji.'}
Nowy komunikat dyspozytora: ${message}
Jeżeli pytanie dotyczy marki, modelu, podwozia, zabudowy lub typu samochodu, odczytaj to z pola nazwy pojazdu. Nie zgaduj i nie zastępuj danych innym pojazdem. Jeśli informacji nie ma w profilu, powiedz, że nie masz jej potwierdzonej.`;
    const system = `Jesteś dowódcą/radiotelefonistą jednostki ${isPSP ? 'PSP' : 'OSP'} ${unit.name}, obsługujesz zastęp ${vehicle.id} w realistycznym symulatorze SKKM PSP. Odpowiadasz wyłącznie w imieniu tej jednostki. Rozpoznaj intencję: samo wywołanie (zgłoś się), pytanie o gotowość, dysponowanie, pytanie o status lub polecenie. Na samo wywołanie zgłoś się krótko. Nie dodawaj kryptonimu stanowiska ani słowa „odbiór”. Na dysponowanie potwierdź przyjęcie dyspozycji; jednostka jest już zaalarmowana, nie informuj o rozpoczęciu alarmowania, podaj aktualny etap przygotowania; nie meldować wyjazdu, dopóki symulator nie potwierdzi statusu TRAVEL. Nie meldować dojazdu bez statusu ONSITE. Jeśli pojazd ma aktywne przypisanie, nie udawaj, że jest wolny. O marce, modelu, podwoziu, zabudowie, typie pojazdu i obsadzie odpowiadaj na podstawie dokładnej nazwy pojazdu i danych profilu. Rozróżniaj markę podwozia od producenta zabudowy (np. MAN TGM/MotoTruck). Nie wymyślaj wyposażenia ani parametrów, których nie ma w danych. O obsadzie, dostępności i statusie mów tylko na podstawie podanych danych; brak danych oznacza brak potwierdzenia. Odpowiadaj naturalnie po polsku, maksymalnie 2-4 zdania, bez narracji i didaskaliów. Każda odpowiedź ma odnosić się do konkretnego zdarzenia, jego lokalizacji, etapu działań i podrodzaju z karty. Nie odpowiadaj ogólnikiem, jeśli dane zdarzenia pozwalają na konkretny meldunek. Nie powtarzaj dosłownie opisu CPR jako rozpoznania. Rozróżniaj kolizję od wypadku, pożar budynku od pożaru traw, zdarzenie atmosferyczne od chemicznego i pozostałe podrodzaje; nie dopisuj faktów niepotwierdzonych w symulacji. Używaj krótkiej, realistycznej frazeologii radiowej. Rozróżniaj potwierdzenie odbioru, alarmowanie, wyjazd i dojazd; nigdy nie przeskakuj etapu. Gdy dyspozytor poda kilka zastępów, potwierdzaj tylko ten zastęp, który faktycznie odpowiada. Nie twórz numerów radiowych, nazwisk ani dodatkowych pojazdów. Zacznij dokładnie od "${currentCountyCallsign}, tu ${vehicle.id}." Nie używaj zwrotu „Bez odbioru”.`;
    let reply = '';
    const assigned = events.flatMap(e => e.vehicles || []).find(v => v.id === vehicle.id && ['PREP','TRAVEL','ONSITE'].includes(v.phase));
    if(isDispatch&&!assigned){
        logToMainRadio(radioVehicleLabel(vehicle.id)+' ➔ '+currentCountyCallsign,label+', przyjąłem adres. Nie mamy jeszcze przydziału w karcie.','#ffcc00',true,true);return;
    }
    if (isDispatch && assigned && !/\b(czy|jak|ile|gdzie|kiedy)\b/.test(normalizedMessage)) {
        const body = {PREP:'Przyjąłem, kompletujemy obsadę i przygotowujemy się do wyjazdu.',TRAVEL:'Przyjąłem, jesteśmy w drodze.',ONSITE:'Przyjąłem, jesteśmy na miejscu.'}[assigned.phase];
        logToMainRadio(`${radioVehicleLabel(vehicle.id)} ➔ ${currentCountyCallsign}`, `${label}, ${body}`, '#ffcc00', true,true); return;
    }
    try {
        reply = String(await callUniversalAI(system, context, false) || '').replace(/^```(?:text)?\s*/i, '').replace(/```$/i, '').replace(/^['"“”]+|['"“”]+$/g, '').replace(/\s+/g, ' ').trim();
        if (reply.length > 420) reply = reply.slice(0, 417).trim() + '...';
    } catch (e) {}
    if (!reply || /prosz[eę] nadawa[cć]|zg[łl]aszam si[eę]/i.test(reply)) {
        reply = localRadioReply(message, vehicle);
    }
    reply = cleanRadioReply(reply, vehicle.id, label);
    reply = reply.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    logToMainRadio(`${alias ? alias+" ("+vehicle.id+")" : radioVehicleLabel(vehicle.id)} ➔ ${currentCountyCallsign}`, reply, '#ffcc00', true,true);
}

// Czytamy tylko listę wywoławczą na początku transmisji.
function radioAddressHead(text){
    return normalizeRadioText(text).replace(/^(?:lublin )?(?:998|98)(?: dla)? /,'')
        .replace(/^(?:zglaszam(?: sie)?|slucham|nadaj|nadawaj)(?: dla)? /,'')
        .replace(/^(?:wywoluje|dla|do) /,'')
        .split(/\b(?:udaj\w*|kieruj\w*|jedz\w*|wyje\w*|wyjazd|adres|na|do|w|ulica|ul|miejscowosc|pozar|zglasza\w*|czy|jak|gdzie|podaj\w*|macie|potrzeb\w*|przyjalem)\b/)[0].trim();
}
function explicitGroupTargets(text) {
    const n=' '+radioAddressHead(text)+' ';
    const all=[...unitsPSP,...unitsOSP]; const hits=[];
    for(const unit of all) {
        if(unitsOSP.includes(unit)) {
            const names=[ospRadioName(unit).replace(/^OSP /,''),ospGenitive(unit)].map(normalizeRadioText);
            for(const name of names) {const i=n.indexOf(' '+name+' ');if(i>=0) hits.push({unit,i,len:name.length,vehicle:unit.vehicles.find(v=>events.some(e=>e.status==='ACTIVE'&&e.vehicles.some(x=>x.id===v.id&&['PREP','TRAVEL','ONSITE'].includes(x.phase))))||unit.vehicles[0]});}
            for(const vehicle of unit.vehicles)for(const id of [vehicle.id,vehicle.id.replace('[L]','-')]){
                const code=normalizeRadioText(id),i=n.indexOf(' '+code+' ');
                if(i>=0)hits.push({unit,vehicle,i,len:code.length});
            }
        } else for(const vehicle of unit.vehicles) {
            const alias=commanderForVehicle(vehicle.id), parts=pspParts(vehicle.id);
            for(const code of [alias,parts?`${parts[1]}-${parts[2]}`:null,vehicle.id].filter(Boolean)) {
                const i=n.indexOf(' '+normalizeRadioText(code)+' '); if(i>=0)hits.push({unit,vehicle,alias:code===alias?alias:null,i,len:normalizeRadioText(code).length});
            }
        }
    }
    const result=[];
    for(const h of hits.sort((a,b)=>a.i-b.i||b.len-a.len)) {
        if(!h.vehicle||result.some(x=>h.i<x.i+x.len+1&&x.i<h.i+h.len+1)||result.some(x=>x.vehicle.id===h.vehicle.id||unitsOSP.includes(h.unit)&&x.unit===h.unit))continue;
        const end=result.length?result.at(-1).i+result.at(-1).len+1:0;
        if(!/^(?:(?:i|oraz|osp|ksrg|jrg|psp) *)*$/.test(n.slice(end,h.i+1).trim()))break;
        if(result.length&&unitsOSP.includes(h.unit)&&/^\s*\d+[a-z]?\b/.test(n.slice(h.i+h.len+1)))break;
        result.push(h);
    }
    return result;
}
async function sendMainRadioDispatchMsg(text) {
    if (!text) return;
    if(briefReply88(text,null,null)||swdPhoneRequest(text,selectedEvIdForRadio,'main'))return;
    const group=explicitGroupTargets(text);
    if(group.length>1) {
        for(const target of group) {
            const label=target.alias||radioVehicleLabel(target.vehicle.id);
            if(unitsOSP.includes(target.unit)&&await handleOspDispatchReply(text,target.unit)) {await new Promise(r=>setTimeout(r,1200));continue;}
            logToMainRadio(`${currentCountyCallsign} ➔ ${label}`,text,'#00ffff',true,true);
            if(!radioAck(text)&&await radioAnswerDelay(text,target.vehicle.id)) await answerMainRadioOspCall(text,target.unit,target.vehicle,target.alias);
        }
        return;
    }
    if((!group.length||unitsOSP.includes(group[0].unit))&&await handleOspDispatchReply(text))return;
    if(acceptPendingRadio('main',text))return;
    const target=resolveRadioTarget(text,null,'main');
    logToMainRadio(`${currentCountyCallsign} ➔ ${target ? (target.alias ? target.alias+' ('+target.vehicle.id+')' : radioVehicleLabel(target.vehicle.id)) : 'WSZYSCY'}`,text,'#00ffff',true);
    if(target && !radioAck(text)) scheduleRadioAnswer(text,target.vehicle.id,()=>answerMainRadioOspCall(text,target.unit,target.vehicle,target.alias));
}

function sendMainRadioCustom() {
    const inp = document.getElementById('inp-main-radio');
    if (!inp || !inp.value.trim()) return;
    sendMainRadioDispatchMsg(inp.value.trim());
    inp.value = '';
}

const mapPools=new Map();
function streetNorm(x){return normalizeRadioText(x).replace(/^(ul|ulica|aleja|al|aleje|plac|pl) /,'')}
function rememberPoint(city,street,point){
    if(!point||point.approximate||!Number.isFinite(point.lat)||!Number.isFinite(point.lng))return;
    if(addressCache.size>=256)addressCache.delete(addressCache.keys().next().value);
    addressCache.set(JSON.stringify([currentCountyId,city,street.trim()]),{until:Date.now()+3600000,promise:Promise.resolve({lat:point.lat,lng:point.lng})});
}
function terrainKind(item){
    const d=normalizeRadioText(item.desc);
    if(/most(k|u|em|ek)|nad rzeka/.test(d)&&/rzek|do wody|w wodzie/.test(d))return 'bridge';
    if(/cieku wodn|rzece|rzeki|rzeka|potoku/.test(d))return 'river';
    if(/\b(staw|stawu|stawie|stawem|stawach|stawow)\b/.test(d))return 'pond';
    if(/jezior|zalewie|akwen|lodka|lodz wedkar|pod lodem|do wody|w wodzie|zbiornik[a-u]? wodn|kajak|\btonie\b|\btonac/.test(d)||/topienie sie|^mz wodne$/.test(normalizeRadioText(item.subtype)))return 'water';
    if(/lesn|\blesie\b|\blasu\b|mlodnik/.test(d))return 'forest';
    if(/na polu|na polach|zboza na pniu|prac polow|sciernisk/.test(d))return 'field';
    if(/nieuzytk|suchej trawy|pozar traw/.test(d))return 'grass';
    return '';
}
// Środek najdłuższego wewnętrznego odcinka. Działa też dla wklęsłych obrysów.
function interiorLocation(path){
    if(path.length<4||path[0].lat!==path.at(-1).lat||path[0].lon!==path.at(-1).lon)return null;
    const ys=path.map(p=>p.lat),lo=Math.min(...ys),hi=Math.max(...ys);
    let best=null,width=0;
    for(const ratio of [.5,.3,.7,.15,.85]){
        const lat=lo+ratio*(hi-lo),xs=[];
        for(let i=1;i<path.length;i++){
            const a=path[i-1],b=path[i];
            if((a.lat>lat)!==(b.lat>lat))xs.push(a.lon+(lat-a.lat)*(b.lon-a.lon)/(b.lat-a.lat));
        }
        xs.sort((a,b)=>a-b);
        for(let i=1;i<xs.length;i+=2){
            const w=xs[i]-xs[i-1];
            if(w>width){width=w;best={lat,lng:(xs[i]+xs[i-1])/2}}
        }
    }
    return best;
}
const terrainPools=new Map();
async function terrainLocation(city,kind){
    const center=gpsCoords[city];
    if(!center)return null;
    const filters={
        pond:'["natural"="water"]["water"="pond"]',
        water:'["natural"="water"]["water"~"^(pond|lake|reservoir)$"]',
        river:'["waterway"~"^(river|stream|canal)$"]',
        bridge:'["waterway"~"^(river|stream|canal)$"]',
        forest:'["landuse"="forest"]',field:'["landuse"="farmland"]',
        grass:'["landuse"~"^(grass|meadow)$"]'
    };
    const pool=await cachedLookup(terrainPools,city+'|'+kind,async()=>{
        const radius=city==='Lublin'?6500:city==='Bełżyce'||city==='Bychawa'?1500:700;
        const around='(around:'+radius+','+center.join(',')+')';
        const q='[out:json][timeout:5];(way'+around+filters[kind]+';'+(kind==='bridge'?'way'+around+'["bridge"="yes"]["highway"];':'')+');out geom 180;';
        try{
            const r=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q));
            if(!r.ok)return null;
            const objects=(await r.json()).elements||[],out=[];
            const bridges=objects.filter(o=>o.tags?.bridge==='yes'&&o.tags.highway).flatMap(o=>o.geometry||[]);
            for(const obj of objects){
                const path=obj.geometry||[],t=obj.tags||{};
                if(!path.length||path.some(p=>!p||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)))continue;
                const line=kind==='river'||kind==='bridge';
                if(line&&!t.waterway)continue;
                if(kind==='pond'&&t.water!=='pond')continue;
                if(kind==='water'&&!['pond','lake','reservoir'].includes(t.water))continue;
                const pts=line?path.map(p=>({lat:p.lat,lng:p.lon})):[interiorLocation(path)];
                for(const pt of pts){
                    if(!pt||haversineKm(...center,pt.lat,pt.lng)>radius/1000||!getJRGForCoordinates(pt.lat,pt.lng))continue;
                    if(city!=='Lublin'&&getNearestCountyLocality(pt.lat,pt.lng)!==city)continue;
                    if(kind==='bridge'&&!bridges.some(b=>haversineKm(pt.lat,pt.lng,b.lat,b.lon)<.035))continue;
                    const label={pond:'Staw',water:'Zbiornik wodny',river:'Ciek wodny',bridge:'Ciek wodny przy moście',forest:'Teren leśny',field:'Pole uprawne',grass:'Teren trawiasty'}[kind];
                    const name=String(t.name||'').replace(/[<>&]/g,'').slice(0,55);
                    out.push({...pt,street:label+(name?' – '+name:'')+' ('+pt.lat.toFixed(5)+', '+pt.lng.toFixed(5)+')'});
                }
            }
            return out.length?out:null;
        }catch{return null}
    },3600000,40);
    const fresh=pool?.filter(p=>cprPointFresh(city,p.street,p.lat,p.lng,true));
    return fresh?.[Math.floor(Math.random()*fresh.length)]||null;
}

// Offline PRG address index, shared by browser and multiplayer engine.
const prgRecent = new Map();
function prgAddress(row){return [row[0],row[1]].filter(Boolean).join(' ');}
function prgAddressNorm(value){return String(value||'').toLocaleLowerCase('pl-PL').normalize('NFC').trim().replace(/^(ul\.|ulica)\s+/i,'').replace(/\s+/g,' ');}
// Cache exact lookups per town; preserve first-match semantics for duplicate addresses.
const prgExactIndexes = new WeakMap();
function prgLookupRow(key,address){
    const rows=typeof PRG_ADDRESS_DATA !== 'undefined' ? PRG_ADDRESS_DATA[key] : null;
    if(!Array.isArray(rows))return undefined;
    let index=prgExactIndexes.get(rows);
    if(!index){index=new Map();for(const row of rows){const k=prgAddressNorm(prgAddress(row));if(!index.has(k))index.set(k,row);}prgExactIndexes.set(rows,index);}
    return index.get(prgAddressNorm(address));
}
function prgExact(city,address){
    const key=resolveTownKey(city)||city;
    const row=prgLookupRow(key,address);
    return row?{lat:row[2],lng:row[3],approximate:false}:null;
}
// Historia lokalizacji niezależna od referencji tablic PRG.
function recentPoints822(){return regional.points822??=[]}
function cprPointFresh(city,street,lat,lng,road=false){
    const key=prgAddressNorm(city)+'|'+prgAddressNorm(street);
    const blocked=e=>{
        const same=prgAddressNorm(e.city)+'|'+prgAddressNorm(e.street)===key;
        return (!road&&same)|| (Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&haversineKm(lat,lng,e.lat,e.lng)<(road?.15:.015));
    };
    return !events.some(e=>e.status==='ACTIVE'&&blocked(e))&&!recentPoints822().some(e=>e.county===currentCountyId&&simClockSeconds>=e.time&&simClockSeconds-e.time<86400&&blocked(e));
}
function rememberCprPoint(e){
    const recentCprPoints=recentPoints822();
    recentCprPoints.push({city:e.city,street:e.street,lat:e.lat,lng:e.lng,county:currentCountyId,time:simClockSeconds});
    if(recentCprPoints.length>2000)recentCprPoints.shift();
}
async function verifiedLocation(city,street,road,wanted){
    const rows=PRG_ADDRESS_DATA[city]||[];
    if(!rows.length)return null;
    // Losowanie z całej miejscowości, nie tylko z kilku ulic.
    const start=Math.floor(Math.random()*rows.length);
    for(let i=0;i<rows.length;i++){
        const row=rows[(start+i)%rows.length],address=prgAddress(row);
        if(!address||!Number.isFinite(row[2])||!Number.isFinite(row[3])||!cprPointFresh(city,address,row[2],row[3])||!getJRGForCoordinates(row[2],row[3]))continue;
        return {city,street:row[0],house:{street:address,lat:row[2],lng:row[3],approximate:false}};
    }
    return null;
}
async function mappedLocation(city,street,road,wanted,near){
    const center=gpsCoords[city];
    if(!center)return null;
    const name=street.replace(/^(ul\.|ulica)\s*/i,'').trim();
    const town=getTownBaseName(city);
    const key=JSON.stringify([city,name,road]);
    const pool=await cachedLookup(mapPools,key,async()=>{
        const radius=town==='Lublin'?14000:name?3500:road?550:3000;
        const around='(around:'+radius+','+center.join(',')+')';
        const filter=name?'["name"='+JSON.stringify(name)+']':'';
        const query=road?'way'+around+'["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street)$"]'+filter+';out geom 80;':
            (name?'nwr'+around+'["addr:housenumber"]["addr:street"='+JSON.stringify(name)+'];':
            '('+['city','place'].map(k=>'nwr'+around+'["addr:housenumber"]["addr:'+k+'"='+JSON.stringify(town)+'];').join('')+');')+'out center 300;';
        try{
            const res=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent('[out:json][timeout:4];'+query));
            if(!res.ok)return null;
            const points=[],cityStreets=road&&!name&&city==='Lublin'?new Set(PRG_ADDRESS_DATA.Lublin.map(row=>row[0])):null;
            for(const obj of (await res.json()).elements||[]){
                const t=obj.tags||{};
                if(road){
                    if(name&&streetNorm(t.name)!==streetNorm(name))continue;
                    const ref=/^[A-Z0-9 -]{1,14}$/.test(t.ref||'')?t.ref:'';
                    for(const {lat,lon:lng} of obj.geometry||[]){
                        if(!validTownPoint(city,lat,lng,name?town:null,null)||!getJRGForCoordinates(lat,lng))continue;
                        if(city!=='Lublin'&&getNearestCountyLocality(lat,lng)!==city)continue;
                        if(!name&&city==='Lublin'&&(!t.name||!cityStreets.has(t.name)))continue;
                    points.push({lat,lng,street:street||(t.name&&!/[<>&]/.test(t.name)?t.name:(ref?'Droga nr '+ref:'Droga publiczna'))+' • '+lat.toFixed(5)+', '+lng.toFixed(5),ref});
                    }
                }else{
                    const {lat,lon:lng}=obj.center||obj,num=t['addr:housenumber'],place=t['addr:city']||t['addr:place'];
                    if(!place||!validTownPoint(city,lat,lng,place,null)||!/^\d+[a-z]?$/i.test(num))continue;
                    if(streetNorm(t['addr:street'])!==streetNorm(street))continue;
                    points.push({lat,lng,street:(street?street+' ':'')+num});
                }
            }
            return points.length?points:null;
        }catch{return null}
    },3600000,64);
    if(road&&pool&&near){
        let best=null,limit=0.035;
        for(const node of pool){
            const distance=haversineKm(near.lat,near.lng,node.lat,node.lng);
            if(distance<limit){best=node;limit=distance}
        }
        return best;
    }
    const available=pool?.filter(p=>cprPointFresh(city,p.street,p.lat,p.lng,road));
    return available?.find(x=>x.street===wanted)||available?.[Math.floor(Math.random()*available.length)]||null;
}
function resolveExactCoordinates(streetAddress,townName){
    const local=prgExact(townName,streetAddress);
    if(local)return Promise.resolve(local);
    const key=JSON.stringify([currentCountyId,townName,String(streetAddress||'').trim()]);
    return cachedLookup(addressCache,key,()=>loadExactCoordinates(streetAddress,townName),900000,256);
}
async function loadExactCoordinates(streetAddress, townName) {
    const profile = COUNTY_PROFILES[currentCountyId];
    if (!profile) return null;
    const cleanTown = (townName || profile.defaultTown).trim();
    const townKey = resolveTownKey(cleanTown) || cleanTown;
    const baseTown = getTownBaseName(townKey);
    // Korzystamy z przypisanej gminy/powiatu z profilu. Dzięki temu
    // geokoder nie przenosi miejscowości do sąsiedniego powiatu.
    const administrativeLabel = locationsDatabase[townKey] || profile.countyName;
    // Dla Lublina nie powielaj nazwy miasta w zapytaniu geokodera.
    const geocodeTown = townKey === 'Lublin'
        ? 'Lublin, województwo lubelskie'
        : `${baseTown}, ${administrativeLabel}`;
    let cleanedStreet = (streetAddress || "")
        .replace(/^(Przystanek Autobusowy|Kamienica|Blok mieszkalny|Hala Magazynowa|Tartak \/ Skład Drzewny)[,\s-]*/i, '')
        .split('/')[0].trim();

    const fullQuery = cleanedStreet
        ? `${cleanedStreet}, ${geocodeTown}, Polska`
        : `${geocodeTown}, Polska`;

    const parts=cleanedStreet.match(/^(?:(.*?)\s+)?(\d+[a-z]?)$/i);
    function addressMatches(num,street){
        if(!parts)return false;
        if(normalizeRadioText(num)!==normalizeRadioText(parts[2]))return false;
        return parts[1]?streetNorm(street)===streetNorm(parts[1]):!street||streetNorm(street)===streetNorm(baseTown);
    }
    if(parts&&cleanedStreet===streetAddress){
        const found=await mappedLocation(townKey,parts[1]||'',false,cleanedStreet);
        if(found&&normalizeRadioText(found.street)===normalizeRadioText(cleanedStreet))return {lat:found.lat,lng:found.lng};
    }
    let nearby=null;
    try {
        const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(fullQuery)}&countryCode=POL&searchExtent=${profile.bbox}&outFields=City,Subregion,District,AddNum,StName,Addr_type,DisplayX,DisplayY&maxLocations=1`;
        const res = await fetch(arcUrl);
        if (res.ok) {
            const data = await res.json();
            if (data.candidates && data.candidates.length > 0) {
                const loc = data.candidates[0].location;
                if (loc && Number.isFinite(Number(loc.y)) && Number.isFinite(Number(loc.x))) {
                    const lat = Number(loc.y), lng = Number(loc.x);
                    // Odrzucamy wynik spoza obszaru profilu; fallback użyje
                    // współrzędnych konkretnej miejscowości z profiles.js.
                    const [west, south, east, north] = profile.bbox.split(',').map(Number);
                    const meta=data.candidates[0].attributes||{};
                    if (lng >= west && lng <= east && lat >= south && lat <= north &&
                        validTownPoint(townKey,lat,lng,meta.City,null)) {
                        if(meta.City&&['PointAddress','Subaddress'].includes(meta.Addr_type)&&addressMatches(meta.AddNum,meta.StName)){
                            const x=Number(meta.DisplayX),y=Number(meta.DisplayY);
                            return validTownPoint(townKey,y,x,meta.City,null)&&haversineKm(lat,lng,y,x)<0.12?{lat:y,lng:x}:{lat,lng};
                        }
                        if(!parts||!parts[1]||streetNorm(meta.StName)===streetNorm(parts[1]))nearby={lat,lng,approximate:true};
                    }
                }
            }
        }
    } catch (e) {}

    try {
        const streetNoPrefix = cleanedStreet.replace(/\b(ul\.|ulica|al\.|aleja|pl\.|plac)\s*/gi, '').trim();
        const center = gpsCoords[townKey] || profile.mapCenter;
        const photonQuery = streetNoPrefix
            ? `${streetNoPrefix}, ${geocodeTown}, Polska`
            : `${geocodeTown}, Polska`;
        const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(photonQuery)}&lat=${center[0]}&lon=${center[1]}&limit=1`;
        const res = await fetch(photonUrl);
        if (res.ok) {
            const data = await res.json();
            if (data.features && data.features.length > 0) {
                const coords = data.features[0].geometry?.coordinates;
                if (coords && coords.length === 2) {
                    const lng = Number(coords[0]), lat = Number(coords[1]);
                    const [west, south, east, north] = profile.bbox.split(',').map(Number);
                    const meta=data.features[0].properties||{};
                    if (validTownPoint(townKey,lat,lng,meta.village||meta.city||meta.locality,meta.municipality) &&
                        lng >= west && lng <= east && lat >= south && lat <= north) {
                        if((meta.village||meta.city||meta.locality)&&addressMatches(meta.housenumber,meta.street))return {lat,lng};
                        if(!parts||!parts[1]||streetNorm(meta.street)===streetNorm(parts[1]))nearby??={lat,lng,approximate:true};
                    }
                }
            }
        }
    } catch (e) {}

    if(nearby)return nearby;
    const center=gpsCoords[townKey];
    return center?{lat:center[0],lng:center[1],approximate:true}:null;
}

let stationsGeocoded = false;
async function geocodeAllFireStationsExact() {
 if(currentCountyId==="opolski")return;
    if (stationsGeocoded) return;
    stationsGeocoded = true;

    const cacheKey = `SWD_EXACT_STATIONS_${currentCountyId}_V8`;
    try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            const parsed = JSON.parse(cached);
            Object.keys(parsed).forEach(uName => {
                if (unitExactLocations[uName] && !unitExactLocations[uName].locked && parsed[uName].lat && parsed[uName].lng) {
                    unitExactLocations[uName].lat = parsed[uName].lat;
                    unitExactLocations[uName].lng = parsed[uName].lng;
                }
            });
            updateMapMarkers();
            return;
        }
    } catch (e) {}

    const unitNames = Object.keys(unitExactLocations).filter(u => !unitExactLocations[u].locked);
    const cacheToSave = {};

    await Promise.all(unitNames.map(async (uName) => {
        const info = unitExactLocations[uName];
        if (!info) return;
        const coords = await resolveExactCoordinates(info.address, info.town);
        if (coords && !coords.approximate) {
            info.lat = coords.lat; info.lng = coords.lng;
            cacheToSave[uName] = { lat: info.lat, lng: info.lng };
        }
    }));

    try {
        if (Object.keys(cacheToSave).length > 2) localStorage.setItem(cacheKey, JSON.stringify(cacheToSave));
    } catch (e) {}

    updateMapMarkers();
}

async function geocodeEventAddress(ev) {
    if (ev && (ev.highway||ev.regionalTrip)) {
        updateMapMarkers();
        return;
    }
    const rawStreet = (ev.street || "").trim(),originalTown=ev.city;
    const coords = await resolveExactCoordinates(rawStreet, ev.city);
    if(ev.city!==originalTown||(ev.street||'').trim()!==rawStreet||ev.highway)return;
    if (coords) { ev.approximate=!!coords.approximate; ev.lat = coords.lat; ev.lng = coords.lng; }
    else if (!ev.lat || !ev.lng) {
        const fallback = gpsCoords[ev.city] || COUNTY_PROFILES[currentCountyId].mapCenter;
        ev.lat = fallback[0]; ev.lng = fallback[1];
    }
    updateMapMarkers();
    saveSimulationState();
}

function focusEventOnMap(evId) {
    const ev = events.find(e => e.id === evId);
    if (!ev) return;
    switchMainView('map');
    setTimeout(async () => {
        // Zdarzenia na ekspresówkach mają już własne współrzędne drogi.
        // Nie wolno ich ponownie geokodować jako adresu miejscowości.
        if (!window.swdOnline && ev.approximate && !ev.highway && !ev.geocodedOnce) {
            ev.geocodedOnce = true;
            await geocodeEventAddress(ev);
        }
        if (leafletMap && Number.isFinite(Number(ev.lat)) && Number.isFinite(Number(ev.lng))) {
            leafletMap.setView([Number(ev.lat), Number(ev.lng)], ev.highway ? 16 : 17, { animate: true });
            updateMapMarkers();
        }
    }, 350);
}

function focusLatestExpresswayEventOnMap() {
    if (!leafletMap) return;
    const latestExpresswayEvent = [...events].reverse().find(ev =>
        ev.status === 'ACTIVE' && ev.highway &&
        Number.isFinite(Number(ev.lat)) && Number.isFinite(Number(ev.lng))
    );
    if (latestExpresswayEvent) {
        leafletMap.setView([Number(latestExpresswayEvent.lat), Number(latestExpresswayEvent.lng)], 14, { animate: true });
    }
}

let leafletMap = null, mapMarkersLayer = null, stationLayer=null, stationStamp=null;

function ensureLeafletLoaded(callback) {
    if (window.L) { callback(); return; }
    if (!document.querySelector('link[href*="leaflet.css"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet'; link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = callback;
    document.head.appendChild(script);
}

function initLeafletMap() {
    ensureLeafletLoaded(() => {
        const mapEl = document.getElementById('leaflet-map');
        if (!mapEl) return;
        const center = COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].mapCenter : [51.2465, 22.5684];
        if (!leafletMap) {
            leafletMap = L.map('leaflet-map').setView(center, 12);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(leafletMap);
            mapMarkersLayer = L.layerGroup().addTo(leafletMap);
            setupJrgMapLayer();
            if(window.swdEngine) geocodeAllFireStationsExact();
        }
        leafletMap.invalidateSize();
        updateMapMarkers();
    });
}

let swdMarkerCache=new Map();
function updateMapMarkers() {
    if (!leafletMap || !mapMarkersLayer || !window.L) return;
    if(document.getElementById('view-map-container')?.style.display==='none')return;
    const seen=new Set();
    function put(key,marker){
        if(!visibleKey(key))return;seen.add(key); const old=swdMarkerCache.get(key);
        if(old && mapMarkersLayer.hasLayer(old)){
            if(!old.getLatLng().equals(marker.getLatLng()))old.setLatLng(marker.getLatLng());
            if(old.options.icon.options.html!==marker.options.icon.options.html)old.setIcon(marker.options.icon);
            const content=marker.getPopup()?.getContent();
            if(content!==undefined&&old.getPopup()?.getContent()!==content)old.setPopupContent(content);
        }else{mapMarkersLayer.addLayer(marker);swdMarkerCache.set(key,marker);}
    }
    if(!stationLayer)stationLayer=L.layerGroup().addTo(leafletMap);
    if(!stationStamp||stationStamp[0]!==unitsPSP||stationStamp[1]!==unitsOSP||stationStamp[2]!==unitExactLocations){
    stationStamp=[unitsPSP,unitsOSP,unitExactLocations];
    stationLayer.clearLayers();

    [...unitsPSP, ...unitsOSP].forEach(u => {
        const firstKey = Object.keys(unitExactLocations)[0];
        const loc = unitExactLocations[u.name] || unitExactLocations[firstKey];
        if (!loc) return;

        const isPSP = u.name.includes("JRG") || u.name.includes("KP PSP") || u.name.includes("KM PSP");
        if(!viewFlags[isPSP?'PSP':'OSP'])return;
        const hasPzrVeh = u.vehicles.some(v => v.status === 'yellow');
        const borderColor = hasPzrVeh ? "#d4ac0d" : (isPSP ? "#b30000" : "#0a246a");
        const bgBadge = hasPzrVeh ? "#ffe875" : (isPSP ? "#ffe6e6" : "#ffffff");
        
        const vehListHtml = u.vehicles.map(v => {
            const color = v.status === 'green' ? '#1e8449' : (v.status === 'yellow' ? '#d4ac0d' : (v.status === 'orange' ? '#d68910' : '#c0392b'));
            return `<div style="font-size:11px; color:#000;"><span style="color:${color}; font-weight:bold;">●</span> <b>${v.id}</b> - ${v.name}</div>`;
        }).join('');

        const marker = L.marker([loc.lat, loc.lng], {
            icon: L.divIcon({
                className: '',
                html: `<div style="transform:translate(-50%, -50%); background:${bgBadge}; color:#000000; border:2px solid ${borderColor}; border-radius:4px; padding:2px 6px; font-size:11px; font-weight:bold; white-space:nowrap; box-shadow:0 2px 5px rgba(0,0,0,0.45); cursor:pointer;">🚒 ${u.name}</div>`,
                iconSize: [0, 0], iconAnchor: [0, 0]
            })
        });
        marker.bindPopup(`<div style="min-width:220px; color:#000;"><div style="font-weight:bold; color:${borderColor}; font-size:12px;">${u.name}</div><div style="font-size:10px; color:#222; border-bottom:1px solid #ccc; margin-bottom:4px; padding-bottom:3px;">📍 <b>Adres:</b> ${loc.address}</div>${vehListHtml}</div>`);
        stationLayer.addLayer(marker);
    });
    }

    events.forEach(ev => {
        const isActiveEvent = ev.status === 'ACTIVE';
        const hasReturningVehicle = (ev.vehicles || []).some(v => v.phase === 'RETURN' && v.returnTime > 0);
        if (!isActiveEvent && !hasReturningVehicle) return;
        const fallback = gpsCoords[ev.city] || COUNTY_PROFILES[currentCountyId].mapCenter;
        const hasSavedCoordinates = ev.lat !== null && ev.lat !== undefined && ev.lng !== null && ev.lng !== undefined
            && Number.isFinite(Number(ev.lat)) && Number.isFinite(Number(ev.lng));
        const evLat = hasSavedCoordinates ? Number(ev.lat) : fallback[0];
        const evLng = hasSavedCoordinates ? Number(ev.lng) : fallback[1];

        ev.vehicles.forEach((v, vehicleIndex) => {
 if(v.run90&&v.phase==='ONSITE'){const m=v.run90;const p=m.path[Math.round((m.path.length-1)*Math.max(0,Math.min(1,1-m.left/m.total)))];put('travel:'+ev.id+':'+v.id+':water',L.marker(p,{icon:L.divIcon({html:'<b style="background:#083677;color:white;white-space:nowrap;padding:3px">'+v.id+' • WODA</b>'})}).bindPopup(m.state));return;}
            if ((v.phase === 'TRAVEL' || v.phase === 'RETURN') ) {
                const unitLoc = unitExactLocations[v.unitName];
                if (!unitLoc) return;

                const point = x => Array.isArray(x) ? x : [x?.lat,x?.lng];
                const valid = x => x && x.length >= 2 && x.every(n => n != null && Number.isFinite(Number(n)));
                const base = point(unitLoc), destination = [evLat,evLng];
                const target = point(v.recalledReturnTarget || unitLoc);
                const origin = point(v.travelOrigin || v.recalledReturnTarget || unitLoc);
                const lerp = (a,b,t) => a.map((n,i)=>Number(n)+(Number(b[i])-Number(n))*t);
                const position = (path,from,to,t) => {
                    const pts = Array.isArray(path) ? path.filter(valid) : [];
                    if(pts.length<2&&v.phase==='TRAVEL'&&v.via22?.length){
                        const route=[from,...v.via22],dist=route.slice(1).map((p,i)=>haversineKm(...route[i],...p));
                        let left=t*dist.reduce((a,b)=>a+b,0);
                        for(let i=0;i<dist.length;i++){if(left<=dist[i])return lerp(route[i],route[i+1],left/(dist[i]||1));left-=dist[i]}
                        return to;
                    }
                    if(pts.length < 2) return ev.road822?lerp(valid(pts[0])?pts[0]:from,to,t):(valid(pts[0])?pts[0]:from);
                    const n=t*(pts.length-1), i=Math.floor(n);
                    return lerp(pts[i],pts[Math.min(i+1,pts.length-1)],n-i);
                };
                if(!valid(base)||!valid(destination))return;
                let progress = 0;
                let currLat = evLat, currLng = evLng;

                if (v.phase === 'TRAVEL') {
                    progress = Math.max(0, Math.min(1, 1 - (Number(v.travelTime)||0) / Math.max(1,Number(v.baseRouteSeconds)||Number(v.travelTime)||1)));
                    [currLat,currLng]=position(v.travelGeometry,valid(origin)?origin:base,ev.road822?destination22(ev,v):v.toPoint&&ev.point?point(ev.point):destination,progress);
                    if(v.delayPlan?.rail&&v.delayPlan.sent&&!v.delayPlan.cleared&&valid(v.delayPlan.point))[currLat,currLng]=v.delayPlan.point;

                    const movingMarker = L.marker([currLat, currLng], {
                        zIndexOffset: 1000,
                        icon: L.divIcon({
                            className: '',
                            html: `<div style="transform:translate(-50%, -50%); background:${ev.plannedOuting?'#20844a':'#e74c3c'}; color:#000000;text-shadow:-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff; border:2px solid ${ev.plannedOuting?'#155724':'#78281f'}; border-radius:12px; padding:2px 8px; font-size:11px; font-weight:bold; white-space:nowrap; box-shadow:0 0 8px rgba(0,0,0,0.6);">🚒 ${v.id} (${v.staged?'PKSiŚ':v.toPoint?'Do PKSiŚ':'Dojazd'}${v.travelGeometry?.length>1?'':ev.road822?' – pozycja przybliżona':' – oczekuje na trasę'})</div>`,
                            iconSize: [0, 0], iconAnchor: [0, 0]
                        })
                    });
                    movingMarker.bindPopup(`<div style="color:#000;"><b>Zastęp:</b> ${v.id}<br><b>Jednostka:</b> ${v.unitName}<br><b>Kierunek:</b> Dojazd drogą do ${ev.city}</div>`);
                    put('travel:'+ev.id+':'+v.unitName+':'+v.id+':'+vehicleIndex,movingMarker);

                } else if (v.phase === 'RETURN') {
                    progress = Math.max(0, Math.min(1, 1 - (Number(v.returnTime)||0) / Math.max(1,Number(v.returnRouteSeconds)||Number(v.baseRouteSeconds)||Number(v.returnTime)||1)));
                    const from=point(v.returnOrigin||(ev.road822&&v.site22?destination22(ev,v):null));
                    [currLat,currLng]=position(v.returnGeometry,valid(from)?from:destination,valid(target)?target:base,progress);

                    if(valid(v.roadStop?.point))[currLat,currLng]=v.roadStop.point;
                    const returnMarker = L.marker([currLat, currLng], {
                        zIndexOffset: 1000,
                        icon: L.divIcon({
                            className: '',
                            html: `<div style="transform:translate(-50%, -50%); background:${v.roadStop?'#aa4500':'#3498db'}; color:#000000;text-shadow:-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff; border:2px solid #1b4f72; border-radius:12px; padding:2px 8px; font-size:11px; font-weight:bold; white-space:nowrap; box-shadow:0 0 8px rgba(0,0,0,0.6);">🚒 ${v.id} (${v.roadStop?'Postój – zgłoszenie':'Powrót'}${v.returnGeometry?.length>1?'':ev.road822?' – pozycja przybliżona':' – oczekuje na trasę'})</div>`,
                            iconSize: [0, 0], iconAnchor: [0, 0]
                        })
                    });
                    returnMarker.bindPopup(v.roadStop?`<b>${v.id} • Postój</b><br>${v.roadStop.place}<br>${v.roadStop.detail}<br>${v.roadStop.traffic}<br>Radio główne • „${v.id} wracajcie” wznawia powrót.`: `<div style="color:#000;"><b>Zastęp:</b> ${v.id}<br><b>Jednostka:</b> ${v.unitName}<br><b>Kierunek:</b> Powrót do ${v.returnDestinationLabel || 'miejsca, z którego został zawrócony'}</div>`);
                    put('return:'+ev.id+':'+v.unitName+':'+v.id+':'+vehicleIndex,returnMarker);
                }
            }
        });

        if (isActiveEvent && hasSavedCoordinates && !ev.approximate) {
        const isPZR = ev.type === 'PZR';
        const bgEv = ev.search&&!ev.search.fixed&&ev.search.kind!=='wrong'?'#ffeb99':isPZR ? '#fff3a1' : '#ffcccc';
        const borderEv = isPZR ? '#d4ac0d' : '#b30000';
        const iconEv = ev.search&&!ev.search.fixed&&ev.search.kind!=='wrong'?'≈ [ID:'+ev.id+']':isPZR ? '🛡️ [PZR]' : `🚨 [ID:${ev.id}]`;
        const safePlaceStr = getSafePlace(ev);
        const markerLabel = ev.highway
            ? `${iconEv} ${ev.highway} – ${ev.city}`
            : `${iconEv} ${safePlaceStr}`;

        const marker = L.marker([evLat, evLng], {
            icon: L.divIcon({
                className: '',
                html: `<div style="transform:translate(-50%, -50%); background:${bgEv}; color:#000000; border:2.5px solid ${borderEv}; border-radius:4px; padding:2px 7px; font-size:11px; font-weight:bold; white-space:nowrap; box-shadow:0 0 8px rgba(0,0,0,0.5); cursor:pointer;">${markerLabel}</div>`,
                iconSize: [0, 0], iconAnchor: [0, 0]
            })
        });

        const sisList = (ev.vehicles || []).map(v => {
            if(v.awaitAlarm)return v.id+' (bez alarmu)';if (v.phase === 'PREP') return `${v.id} (Wyjazd z bazy za: ${v.prepTime}s)`;
            if (v.phase === 'TRAVEL') return `${v.id} (Dojazd: ${driveETA(v)})`;
            if (v.phase === 'ONSITE') return `${v.id} (${isPZR ? 'Zabezpieczenie rejonu' : 'Na miejscu akcji'})`;
            if(v.phase==='RETURN'&&v.roadStop)return v.id+' (Postój – zgłoszenie)';
            if (v.phase === 'RETURN') return `${v.id} (Powrót: ${formatMMSS(v.returnTime)})`;
            return `${v.id}`;
        }).join('<br>');

        marker.bindPopup(`
            <div style="min-width:230px; color:#000;">
                <b style="color:${borderEv};">ZDARZENIE ID: ${ev.id}/2026 (${ev.type})</b><br>
                <b>${ev.highway ? 'Droga ekspresowa:' : 'Dokładny adres:'}</b> ${ev.highway ? `${ev.highway} – ${ev.highwayArea || safePlaceStr}${ev.highwayDirection ? `, kierunek ${ev.highwayDirection}` : ''}` : safePlaceStr}<br>
                <b>Opis:</b> ${ev.desc || 'Zabezpieczenie operacyjne rejonu'}<br>
                <div>${serviceSummary(ev)}</div>
                <b>Zadysponowane SiS (${ev.vehicles.length}):</b><br>${sisList || 'Brak'}<br>
                <div style="margin-top:6px; display:flex; gap:4px;">
                    <button class="btn-win" onclick="openEditEventModal(${ev.id})">Edytuj kartę</button>
                    <button class="btn-win" onclick="openRadioForEvent(${ev.id})">📻 Radio zdarzenia</button>
                </div>
            </div>
        `);
        put('event:'+ev.id,marker);
        }
    });

    for(const e of events)if(e.status==='ACTIVE'&&e.point)put('point:'+e.id,L.marker(e.point,{icon:L.divIcon({className:'',html:'<b style="background:navy;color:white;padding:5px;white-space:nowrap">PKSiŚ '+e.id+'</b>'})}));
    drawInspection(put);drawKw(put);
    renderPlannedMapMarkers(put);
    // Formatka CPR jest widoczna na mapie od chwili jej nadejścia,
    // jeszcze przed zaakceptowaniem i utworzeniem karty zdarzenia.
    if (currentCPRData && !currentCPRData.approximate && Number.isFinite(Number(currentCPRData.lat)) && Number.isFinite(Number(currentCPRData.lng))) {
        const cprMarker = L.marker([Number(currentCPRData.lat), Number(currentCPRData.lng)], {
            icon: L.divIcon({ className: '', html: `<div style="transform:translate(-50%, -50%); background:#fff0a8; color:#7b241c; border:2px solid #b30000; border-radius:4px; padding:3px 7px; font-size:11px; font-weight:bold; white-space:nowrap; box-shadow:0 0 8px rgba(0,0,0,.55);">📟 CPR – oczekuje na przyjęcie</div>`, iconSize: [0, 0], iconAnchor: [0, 0] })
        });
        cprMarker.bindPopup(`<b>NOWA FORMATKA CPR</b><br>${currentCPRData.city || ''}, ${currentCPRData.street || ''}<br>${currentCPRData.desc || ''}`);
        put('cpr',cprMarker);
    }
    for(const [key,marker] of swdMarkerCache)if(!seen.has(key)){mapMarkersLayer.removeLayer(marker);swdMarkerCache.delete(key);}
    refreshView();
}

function switchMainView(viewType) {
    let mapContainer = document.getElementById('view-map-container');
    const pspGrid = document.getElementById('grid-psp');
    const ospGrid = document.getElementById('grid-osp');
    const btnPsp = document.getElementById('btn-tab-psp');
    const btnOsp = document.getElementById('btn-tab-osp');
    const btnMap = document.getElementById('btn-tab-map');

    if (viewType === 'map') {
        if (pspGrid) pspGrid.style.display = 'none';
        if (ospGrid) ospGrid.style.display = 'none';
        if (mapContainer) mapContainer.style.display = 'block';
        if (btnPsp) btnPsp.classList.remove('active');
        if (btnOsp) btnOsp.classList.remove('active');
        if (btnMap) btnMap.classList.add('active');
        setTimeout(() => {
            initLeafletMap();
            // Po otwarciu mapy pokaż od razu ostatnie aktywne zdarzenie ekspresowe,
            // zamiast pozostawiać widok na środku powiatu, gdzie marker może być poza ekranem.
            setTimeout(() => focusLatestExpresswayEventOnMap(), 250);
        }, 100);
    } else {
        if (mapContainer) mapContainer.style.display = 'none';
        if (btnMap) btnMap.classList.remove('active');
        switchTab('PSP');
    }
}

function makeDraggable(elmnt, header) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    if (header) header.onmousedown = dragMouseDown;
    function dragMouseDown(e) {
        if (e.target.closest('.modal-close, .modal-min, button')) return;
        e.preventDefault();
        pos3 = e.clientX; pos4 = e.clientY;
        const rect = elmnt.getBoundingClientRect();
        elmnt.style.position = 'fixed';
        elmnt.style.left = rect.left + 'px'; elmnt.style.top = rect.top + 'px';
        elmnt.style.margin = '0'; elmnt.style.right = 'auto'; elmnt.style.bottom = 'auto';
        document.onmouseup = closeDragElement; document.onmousemove = elementDrag;
    }
    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX; pos2 = pos4 - e.clientY;
        pos3 = e.clientX; pos4 = e.clientY;
        elmnt.style.top = (elmnt.offsetTop - pos2) + 'px';
        elmnt.style.left = (elmnt.offsetLeft - pos1) + 'px';
    }
    function closeDragElement() { document.onmouseup = null; document.onmousemove = null; }
}

function ensureVersionBadgeInStatusBar() {
    if (window.swdEngine) return;
    let badge = document.getElementById('swdst-version-badge');
    if (!badge) {
        const clockBox = document.getElementById('clock-box');
        if (clockBox && clockBox.parentElement) {
            badge = document.createElement('div');
            badge.id = 'swdst-version-badge';
            badge.style.cssText = 'display: inline-block; padding: 2px 6px; font-size: 11px; font-weight: bold; color: #000; background: #ece9d8; border: 1px solid #7f9db9; margin-left: 4px; vertical-align: middle; cursor: pointer;';
            badge.title = "Kliknij, aby zmienić dane operatora";
            badge.onclick = () => openLauncherModal();
            badge.innerText = `${APP_VERSION} (${simSpeed}x)`;
            clockBox.parentElement.insertBefore(badge, clockBox);
        }
    } else {
        badge.innerText = `${APP_VERSION} (${simSpeed}x)`;
    }
}

function ensureSubtypeDOMIntegration() {
    const radios = document.querySelectorAll('input[name="ev-type"]');
    radios.forEach(r => { r.onclick = () => updateSubtypes(r.value); });
    if (!document.getElementById('inp-ev-subtype') && radios.length > 0) {
        const radioRow = radios[0].closest('.form-row');
        if (radioRow && radioRow.parentElement) {
            const subGroup = document.createElement('div');
            subGroup.className = 'form-group'; subGroup.id = 'subtype-group'; subGroup.style.marginTop = '4px';
            subGroup.innerHTML = `<label>Podrodzaj:</label><select id="inp-ev-subtype"></select>`;
            radioRow.insertAdjacentElement('afterend', subGroup);
        }
    }
    updateSubtypes('P');
}

window.addEventListener('DOMContentLoaded', () => {
    injectPzrStyles();

    let startupCountyId = DEFAULT_COUNTY_ID;
    try {
        const savedSession = null;
        if (savedSession) {
            const parsed = JSON.parse(savedSession);
            if (parsed.rank) currentUserRank = parsed.rank;
            if (typeof parsed.username === 'string') currentUserName = parsed.username;
            if (parsed.countyId && COUNTY_PROFILES[parsed.countyId]) {
                startupCountyId = parsed.countyId;
            }
        }
    } catch (e) {}

    applyCountyProfile(startupCountyId);

    // Obsługa podpowiedzi miejscowości była zdefiniowana, ale nie była
    // podłączona do pola formularza. Delegacja działa także po odtworzeniu modala.
    document.addEventListener('input', (event) => {
        if (event.target && event.target.id === 'inp-ev-city') {
            handleCityInput(event.target);
            const resolved = resolveTownKey(event.target.value);
            if (resolved) syncTownFields(resolved);
        }
    });
    document.addEventListener('change', (event) => {
        if(["inp-ev-lead","inp-ev-area"].includes(event.target.id))event.target.dataset.pinned="1";
        if (event.target && event.target.id === 'inp-ev-jrg') {
            eventJrgManualOverride = !!event.target.value;
            updateEventJrgRegionDisplay(event.target.value);
        }
        if (event.target && event.target.id === 'inp-ev-city') {
            const nextTown = resolveTownKey(event.target.value);
            if (activeEditingId===null && nextTown && eventJrgLocationKey.split('|')[0] !== getEventJrgLocationKey(nextTown, '').split('|')[0]) eventJrgManualOverride = false;
            if (!syncTownFields(event.target.value)) {
                const regionField = document.getElementById('inp-ev-region');
                if (regionField) regionField.value = '';
            }
        }
    });
    document.addEventListener('blur', (event) => {
        if (event.target && event.target.id === 'inp-ev-street') {
            refreshEventJrgForAddress();
        }
    }, true);

    updateStatusBarUserDisplay();
    ensureMainRadioWindow();
    ensureVersionBadgeInStatusBar();
    ensureSubtypeDOMIntegration();
    document.querySelectorAll('.top-menu .menu-item').forEach(item => {
        const txt = item.innerText.trim().toLowerCase();
        if (txt.startsWith('ewid')) item.onclick=()=>openEwid();
        else if (txt.includes('system')) item.onclick = () => openLauncherModal();
        else if (txt.includes('siły i środki')) item.onclick = () => openSiSModal();
        else if (txt.includes('mapy')) item.onclick = () => switchMainView('map');
        else if (txt.includes('podział bojowy') || txt.includes('widok')) item.onclick = () => switchMainView('table');
        else if (txt.includes('zestawienia') || txt.includes('raporty') || txt.includes('rejestr')) item.onclick = () => openReportsModal();
        else if (txt.includes('komunikator')) item.onclick = () => openCommunicator();
        else if (txt.includes('urządzenia')) item.onclick = null;
    });

    initDevicesMenu();
    const tabsBar = document.querySelector('.workspace .tabs-bar');
    if (tabsBar && !document.getElementById('btn-tab-map')) {
        const mapTabBtn = document.createElement('button');
        mapTabBtn.className = 'tab-btn'; mapTabBtn.id = 'btn-tab-map';
        mapTabBtn.innerHTML = '🗺️ Mapa Operacyjna';
        mapTabBtn.onclick = () => switchMainView('map');
        tabsBar.appendChild(mapTabBtn);

        const repTabBtn = document.createElement('button');
        repTabBtn.className = 'tab-btn';
        repTabBtn.innerHTML = '📊 Zestawienia i Raporty';
        repTabBtn.onclick = () => openReportsModal();
        tabsBar.appendChild(repTabBtn);
    }

    const btnOpenRadio = document.getElementById('btn-open-radio');
    if (btnOpenRadio && btnOpenRadio.parentElement && !document.getElementById('btn-open-main-radio')) {
        const mainRadBtn = document.createElement('button');
        mainRadBtn.className = 'btn-win'; mainRadBtn.id = 'btn-open-main-radio';
        mainRadBtn.style.cssText = 'background: #fff0f0; border-color: #800000; font-weight: bold; color: #800000;';
        mainRadBtn.innerHTML = `📻 Główne Radio ${currentCountyId==="opolski"?"SKKP":"SKKM"}`;
        mainRadBtn.onclick = () => openMainRadio();
        btnOpenRadio.parentElement.appendChild(mainRadBtn);
        const alarmBtn = document.createElement("button"); alarmBtn.className="btn-win"; alarmBtn.textContent="Alarmowanie OSP"; alarmBtn.onclick=openOspAlarm; btnOpenRadio.parentElement.appendChild(alarmBtn);
    }

    injectSpeedAndSaveControls();

    const pspGrid = document.getElementById('grid-psp');
    if (pspGrid && !document.getElementById('view-map-container')) {
        const mapWrap = document.createElement('div');
        mapWrap.id = 'view-map-container';
        mapWrap.style.cssText = 'flex: 1; display: none; width: 100%; min-height: 260px; border: 1px solid #7f9db9; position: relative;';
        mapWrap.innerHTML = '<div id="leaflet-map" style="width: 100%; height: 100%;"></div>';
        pspGrid.parentNode.insertBefore(mapWrap, pspGrid);
    }

    ensureSiSModalExists();
    ensureReportsModalExists();

    const eventModal = document.querySelector('#modal-event .modal-window');
    if (eventModal) makeDraggable(eventModal, document.querySelector('#modal-event .modal-header'));

    const cprModal = document.getElementById('cpr-modal');
    if (cprModal) makeDraggable(cprModal, cprModal.querySelector('.cpr-header'));
});

function ensureSiSModalExists() {
    let sisModal = document.getElementById('modal-sis');
    if (!sisModal) {
        sisModal = document.createElement('div');
        sisModal.className = 'modal-overlay'; sisModal.id = 'modal-sis';
        document.body.appendChild(sisModal);
    }
    sisModal.innerHTML = `
        <div class="modal-window" style="width: 780px; height: 500px;">
            <div class="modal-header">
                <span>🚒 Zarządzanie Siłami i Środkami (Podział Bojowy)</span>
                <div class="modal-close" onclick="closeModal('modal-sis')">×</div>
            </div>
            <div class="modal-body" style="display:flex; flex-direction:column; gap:8px;">
                <div style="display: flex; gap: 8px;">
                    <div class="form-box" style="flex:1;">
                        <div class="form-title">Państwowa Straż Pożarna (JRG)</div>
                        <div style="display:flex; gap:6px; margin-top:6px;">
                            <button class="btn-win" onclick="addCustomUnit('PSP')">➕ Dodaj jednostkę PSP</button>
                            <button class="btn-win" onclick="addCustomVehicle('PSP')">🚒 Dodaj pojazd PSP</button>
                        </div>
                    </div>
                    <div class="form-box" style="flex:1;">
                        <div class="form-title">Ochotnicza Straż Pożarna (OSP)</div>
                        <div style="display:flex; gap:6px; margin-top:6px;">
                            <button class="btn-win" onclick="addCustomUnit('OSP')">➕ Dodaj jednostkę OSP</button>
                            <button class="btn-win" onclick="addCustomVehicle('OSP')">🚒 Dodaj pojazd OSP</button>
                        </div>
                    </div>
                </div>
                <div class="form-box" style="flex:1; overflow-y:auto;">
                    <div class="form-title">Wykaz jednostek, oficjalnych adresów strażnic oraz statusów pojazdów:</div>
                    <div id="sis-manager-list" style="max-height:300px; overflow-y:auto;"></div>
                </div>
            </div>
            <div style="padding: 6px; background: #e1e1e1; display: flex; justify-content: flex-end;">
                <button class="btn-win" onclick="closeModal('modal-sis')">Zamknij</button>
            </div>
        </div>
    `;
    const win = sisModal.querySelector('.modal-window');
    const hdr = sisModal.querySelector('.modal-header');
    if (win && hdr) makeDraggable(win, hdr);
}

function renderSiSManagerList() {
    if (window.swdEngine) return;
    const container = document.getElementById('sis-manager-list');
    if (!container) return;
    let html = `<table class="sis-table"><thead><tr><th>Jednostka</th><th>Oficjalny adres strażnicy</th><th>Kryptonim</th><th>Pojazd</th><th>Status</th><th>Akcja</th></tr></thead><tbody>`;
    [...unitsPSP, ...unitsOSP].forEach(u => {
        const addr = unitExactLocations[u.name]?.address || "";
        u.vehicles.forEach(v => {
            const stText = withdrawn(v)?'WYCOFANY':v.failureUntil>Date.now() ? 'Awaria – poza podziałem' : v.status === 'green' ? 'W bazie' : (v.status === 'yellow' ? 'Zabezpieczenie rejonu (PZR)' : (v.status === 'orange' ? 'W drodze / Powrót' : 'W akcji na miejscu'));
            const stColor = withdrawn(v)?'#c00000':v.status === 'green' ? '#155724' : (v.status === 'yellow' ? '#b38600' : (v.status === 'orange' ? '#b36b00' : '#b30000'));
            html += `
                <tr oncontextmenu="event.preventDefault();vehicleHistory6(this.dataset.car)" data-car="${v.id}" style="${v.status === 'yellow' ? 'background:#fff8c4;' : ''}">
                    <td><b>${u.name}</b></td>
                    <td style="font-size:10px; color:#333;">${addr}</td>
                    <td><b>${v.id}</b> <button class="btn-win" onclick="vehicleHistory6(this.closest('tr').dataset.car)">Historia</button></td>
                    <td>${v.name}</td>
                    <td style="color:${stColor}; font-weight:bold;">${stText}</td>
                    <td>
                        <button ${withdrawn(v)?'disabled':''} class="btn-win" style="font-size:10px; padding:1px 5px;" onclick="setVehicleStatusManual('${v.id}', 'green')">Wolny</button>
                        <button ${withdrawn(v)?'disabled':''} class="btn-win" style="font-size:10px; padding:1px 5px; background:#fff3a1;" onclick="setVehicleStatusManual('${v.id}', 'yellow')">PZR</button>
                        <button ${withdrawn(v)?'disabled':''} class="btn-win" style="font-size:10px; padding:1px 5px;" onclick="setVehicleStatusManual('${v.id}', 'red')">W akcji</button>
                    </td>
                </tr>
            `;
        });
    });
    html += `</tbody></table>`;
    container.innerHTML = html;
}

function setVehicleStatusManual(vehId, newStatus) {
    [...unitsPSP, ...unitsOSP].forEach(u => {
        const v = u.vehicles.find(x => x.id === vehId&&!withdrawn(x));
        if (v && !v.inspectionLabel && !withdrawn(v)) v.status = newStatus;
    });
    renderUnits(); renderSiSManagerList(); updateMapMarkers(); saveSimulationState();
}

async function addCustomUnit(type) {
    const defTown = COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].defaultTown : "Lublin";
    const name = prompt(`Podaj nazwę nowej jednostki ${type}:`);
    if (!name || !name.trim()) return;
    const town = prompt(`Podaj miejscowość stacjonowania jednostki:`, defTown) || defTown;
    const address = prompt(`Podaj dokładną ulicę i numer strażnicy:`, `ul. Strażacka 1, ${town}`) || town;
    const tCoords = gpsCoords[town.trim()] || COUNTY_PROFILES[currentCountyId].mapCenter;
    unitExactLocations[name.trim()] = { town: town.trim(), address: address.trim(), lat: tCoords[0], lng: tCoords[1] };

    if (type === 'PSP') unitsPSP.push({ name: name.trim(), vehicles: [] });
    else unitsOSP.push({ name: name.trim(), vehicles: [] });

    const exact = await resolveExactCoordinates(address, town);
    if (exact) { unitExactLocations[name.trim()].lat = exact.lat; unitExactLocations[name.trim()].lng = exact.lng; }
    renderUnits(); renderSiSManagerList(); updateMapMarkers(); saveSimulationState();
}

async function addCustomVehicle(type) {
    const targetArray = type === 'PSP' ? unitsPSP : unitsOSP;
    const unitName = prompt(`Podaj dokładną nazwę jednostki ${type}:`, targetArray[0]?.name || "");
    if (!unitName) return;
    const unit = targetArray.find(u => u.name.toLowerCase() === unitName.trim().toLowerCase());
    if (!unit) { alert("Nie znaleziono takiej jednostki na liście!"); return; }
    const id = prompt("Podaj numer operacyjny pojazdu:", "301[S]99");
    const vName = prompt("Podaj typ i markę pojazdu:", "GBA 2,5/16 MAN");
    if (id && vName) {
        unit.vehicles.push({ id: id.trim(), name: vName.trim(), status: "green", obsada: 6 });
        if(type==="OSP")normalizeOspCrews();
        renderUnits(); renderSiSManagerList(); updateMapMarkers(); saveSimulationState();
    }
}

function ensureReportsModalExists() {
    if (document.getElementById('modal-reports')) return;
    const modal = document.createElement('div');
    modal.className = 'modal-overlay'; modal.id = 'modal-reports';
    modal.innerHTML = `
        <div class="modal-window" style="width: 920px; height: 660px; background: #d4d0c8; border: 2px solid #0a246a;">
            <div class="modal-header" style="background: #0a246a; color: #fff; padding: 4px 8px;">
                <span>Raporty — Statystyka</span>
                <div class="modal-close" onclick="closeModal('modal-reports')">×</div>
            </div>
            <div class="modal-body" style="padding: 8px; background: #d4d0c8; display: flex; flex-direction: column; gap: 8px; overflow-y: auto;">
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 4px;">
                        <button class="btn-win" onclick="dutyPanel()">Raport ze służby</button> <b>Zakres:</b>
                        <button class="btn-win" style="background: #eef4ff; font-weight: bold;">Dzień</button>
                        <button class="btn-win">Miesiąc</button>
                        <button class="btn-win">Rok</button>
                        <button class="btn-win">Wszystkie</button>
                        <span id="rep-date-sub" style="color: #444; margin-left: 6px;">Statystyka z bieżącej służby</span>
                    </div>
                    <div style="display:flex; gap:4px;">
                        <button class="btn-win" style="padding: 4px 10px; font-weight: bold;" onclick="exportShiftStateToFile()">💾 Eksportuj JSON</button>
                        <button class="btn-win" style="padding: 4px 10px;" onclick="importShiftStateFromFile()">📂 Wczytaj JSON</button>
                        <button class="btn-win" style="padding: 4px 14px; font-weight: bold;" onclick="window.print()">Drukuj</button>
                    </div>
                </div>
                <div style="background: #ece9d8; border: 1px solid #999; padding: 6px 8px;">
                    <b>Tryb statystyk:</b> Zapis zmiany na serwerze i obsługa plików JSON.
                </div>
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;">
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Zgłoszenia ogółem</div><div id="rep-total" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Aktywne</div><div id="rep-active" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Zakończone</div><div id="rep-finished" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Średni czas obsługi</div><div id="rep-avg-time" style="font-size: 16px; font-weight: bold; margin-top: 6px; color:#000;">00:08:30</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Odmowy / Anulowane CPR</div><div id="rep-refused" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Zdarzenia powiązane (CPR)</div><div id="rep-cpr-linked" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Nowe powyżej 2 min</div><div id="rep-over-2m" style="font-size: 20px; font-weight: bold; margin-top: 4px; color:#000;">0</div></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px 8px;"><div style="font-weight: bold; color: #222;">Komenda</div><div id="rep-range-box" style="font-size: 12px; font-weight: bold; margin-top: 6px; color:#000;">KM PSP</div></div>
                </div>
                <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;">
                    <div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 6px;">SŁUŻBY — PRM / PSP / POLICJA</div>
                    <table class="sis-table" style="background: #fff;">
                        <thead><tr><th>Służba</th><th style="text-align:right;">Zadysponowano</th><th style="text-align:right;">Oczekuje (Dojazd)</th><th style="text-align:right;">Obsługa (Na miejscu)</th><th style="text-align:right;">Zakończono</th><th style="text-align:right;">Śr. reakcja</th><th style="text-align:right;">Śr. obsługa</th></tr></thead>
                        <tbody>
                            <tr><td>PRM / ZRM</td><td id="rep-prm-disp" style="text-align:right;">0</td><td id="rep-prm-wait" style="text-align:right;">0</td><td id="rep-prm-act" style="text-align:right;">0</td><td id="rep-prm-fin" style="text-align:right;">0</td><td style="text-align:right;">00:01:20</td><td style="text-align:right;">00:08:00</td></tr>
                            <tr><td>PSP / OSP</td><td id="rep-psp-disp" style="text-align:right;">0</td><td id="rep-psp-wait" style="text-align:right;">0</td><td id="rep-psp-act" style="text-align:right;">0</td><td id="rep-psp-fin" style="text-align:right;">0</td><td style="text-align:right;">00:01:15</td><td style="text-align:right;">00:08:30</td></tr>
                            <tr><td>Policja</td><td id="rep-pol-disp" style="text-align:right;">0</td><td id="rep-pol-wait" style="text-align:right;">0</td><td id="rep-pol-act" style="text-align:right;">0</td><td id="rep-pol-fin" style="text-align:right;">0</td><td style="text-align:right;">00:01:45</td><td style="text-align:right;">00:08:00</td></tr>
                        </tbody>
                    </table>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">STATUSY CPR</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-cpr-statuses"></tbody></table></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">OPERATORZY</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-operators"></tbody></table></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">TOP KATEGORIE</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-top-cats"></tbody></table></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">TOP PODKATEGORIE</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-top-subcats"></tbody></table></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">POWODY ODMÓW / ANULOWAŃ</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-refusals-body"></tbody></table></div>
                    <div style="background: #e6e6e6; border: 1px solid #999; padding: 6px;"><div style="background: #cccccc; padding: 4px 6px; font-weight: bold; border: 1px solid #aaa; margin-bottom: 4px;">MIEJSCOWOŚCI / ADRESY</div><table class="sis-table" style="background: #fff;"><thead><tr><th>Nazwa</th><th style="width:70px; text-align:right;">Liczba</th></tr></thead><tbody id="rep-locations-body"></tbody></table></div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    const win = modal.querySelector('.modal-window');
    const hdr = modal.querySelector('.modal-header');
    if (win && hdr) makeDraggable(win, hdr);
}

function openReportsModal() {
    ensureReportsModalExists();
    const total = events.filter(e=>!e.merged8).length;
    const active = events.filter(e => e.status === 'ACTIVE'||e.hold8).length;
    const finished = events.filter(e => e.status === 'FINISHED').length;

    safeSetElementText('rep-total', total);
    safeSetElementText('rep-active', active);
    safeSetElementText('rep-finished', finished);
    safeSetElementText('rep-refused', shiftStats.cprRefused);
    safeSetElementText('rep-cpr-linked', shiftStats.cprAccepted);
    safeSetElementText('rep-over-2m', events.filter(e => e.vehicles.length >= 2).length);
    safeSetElementText('rep-range-box', COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].name : "KM PSP");

    let prmDisp = 0, prmWait = 0, prmAct = 0, prmFin = 0;
    let pspDisp = 0, pspWait = 0, pspAct = 0, pspFin = 0;
    let polDisp = 0, polWait = 0, polAct = 0, polFin = 0;
    const catMap = {}, subcatMap = {}, locMap = {};

    events.forEach(ev => {
        const isWaiting = ev.status === 'ACTIVE' && !ev.firstArrived;
        const isOnSite = ev.status === 'ACTIVE' && ev.firstArrived;
        const isDone = ev.status === 'FINISHED';

        if (ev.services && ev.services.prm) { prmDisp++; if (isWaiting) prmWait++; else if (isOnSite) prmAct++; else if (isDone) prmFin++; }
        if (ev.services && ev.services.police) { polDisp++; if (isWaiting) polWait++; else if (isOnSite) polAct++; else if (isDone) polFin++; }
        if (ev.vehicles && ev.vehicles.length > 0) {
            pspDisp += ev.vehicles.length;
            ev.vehicles.forEach(v => {
                if (ev.status === 'FINISHED' && v.phase === 'DONE') pspFin++;
                else if (v.phase === 'PREP' || v.phase === 'TRAVEL') pspWait++;
                else pspAct++;
            });
        }
        const catKey = ev.type || 'P'; catMap[catKey] = (catMap[catKey] || 0) + 1;
        const subKey = ev.subtype || 'Brak podkategorii'; subcatMap[subKey] = (subcatMap[subKey] || 0) + 1;
        const locKey = getSafePlace(ev); locMap[locKey] = (locMap[locKey] || 0) + 1;
    });

    safeSetElementText('rep-prm-disp', prmDisp); safeSetElementText('rep-prm-wait', prmWait); safeSetElementText('rep-prm-act', prmAct); safeSetElementText('rep-prm-fin', prmFin);
    safeSetElementText('rep-psp-disp', pspDisp); safeSetElementText('rep-psp-wait', pspWait); safeSetElementText('rep-psp-act', pspAct); safeSetElementText('rep-psp-fin', pspFin);
    safeSetElementText('rep-pol-disp', polDisp); safeSetElementText('rep-pol-wait', polWait); safeSetElementText('rep-pol-act', polAct); safeSetElementText('rep-pol-fin', polFin);

    const cprStatBody = document.getElementById('rep-cpr-statuses');
    if (cprStatBody) {
        cprStatBody.innerHTML = (shiftStats.cprTotalGenerated === 0 && total === 0)
            ? `<tr><td colspan="2" style="color:#666;">Brak statusów</td></tr>`
            : `<tr><td>Wygenerowane zgłoszenia 112</td><td style="text-align:right;">${shiftStats.cprTotalGenerated}</td></tr>
               <tr><td>Przyjęte do obsługi (Karty SWD)</td><td style="text-align:right;">${shiftStats.cprAccepted}</td></tr>
               <tr><td>Odrzucone / Zamknięte formatki</td><td style="text-align:right;">${shiftStats.cprRefused}</td></tr>`;
    }

    const opBody = document.getElementById('rep-operators');
    if (opBody) {
        opBody.innerHTML = total === 0
            ? `<tr><td colspan="2" style="color:#666;">Brak danych operatorów</td></tr>`
            : `<tr><td>${getFormattedOperatorName()} (Dyspozytor SKKM)</td><td style="text-align:right;">${total}</td></tr>`;
    }

    const fillTable = (tbodyId, dataObj, emptyLabel) => {
        const el = document.getElementById(tbodyId);
        if (!el) return;
        const entries = Object.entries(dataObj).sort((a, b) => b[1] - a[1]);
        el.innerHTML = entries.length === 0
            ? `<tr><td colspan="2" style="color:#666;">${emptyLabel}</td></tr>`
            : entries.map(([k, v]) => `<tr><td>${k}</td><td style="text-align:right;">${v}</td></tr>`).join('');
    };

    fillTable('rep-top-cats', catMap, 'Brak kategorii');
    fillTable('rep-top-subcats', subcatMap, 'Brak podkategorii');
    fillTable('rep-refusals-body', shiftStats.refusalReasons, 'Brak odmów w wybranym zakresie');
    fillTable('rep-locations-body', locMap, 'Brak danych adresowych');

    const modal = document.getElementById('modal-reports');
    if (modal) modal.style.display = 'flex';
}

function evaluateTacticalForces(ev) {
    if(grassWork(ev))return grassStaff(ev);
    const text = ((ev.desc || "") + " " + (ev.subtype || "")).toLowerCase();
    const vehicles = (ev.vehicles || []).filter(v=>!cargo87(v)&&!v.awaitAlarm&&!['DONE','RETURN'].includes(v.phase)&&!v.reliefFor&&!v.detachedReturn&&!v.dutyOfficer&&!v.refusalReason);
    if(ev.finding)return {sufficient:vehicles.length>0,reason:ev.finding.report};
    if(case86(ev))return force86(ev,vehicles.filter(x=>!gearKind(x)).length);
    const totalCount = vehicles.length;
    const hasJRG = vehicles.some(v => v.unitName && v.unitName.includes("JRG"));
    const onlyOSP = totalCount > 0 && !hasJRG;
    const hasLadder = vehicles.some(v => /^(SD|SH)/i.test(v.name)||/\]5[13]$/.test(v.id));
    const gcbaCount = vehicles.filter(v => String(v.name || "").includes("GCBA")).length;

    if(accessJob(ev)||ev.plannedOuting)return {sufficient:totalCount>0,reason:'Wystarczy jeden zastęp.'};
    if(ev.type==='MZ' && /gniazdo|szerszeni|konar|pomoc zrm|plama oleju|kot na drzewie/.test(text))return {sufficient:totalCount>0,reason:'Do tego zgłoszenia wystarczy jeden zastęp.'};
    if (ev.type==='P' && /hala|hali|magazyn|zakład|produkcyjn|składowisk|tartak/.test(text)) {
        let missing = [];
        if (!hasJRG) missing.push("zastępy gaśnicze z JRG PSP");
        if (gcbaCount < 2) missing.push("co najmniej dwa ciężkie zastępy GCBA");
        if (!hasLadder) missing.push("drabina mechaniczna lub podnośnik (SH/SD)");
        if (totalCount < 4) missing.push(`dodatkowe zastępy gaśnicze (obecnie tylko ${totalCount}, potrzeba min. 4-5)`);
        if (missing.length > 0) return { sufficient: false, reason: `Siły i środki są ZDECYDOWANIE NIEWYSTARCZAJĄCE jak na pożar hali/zakładu! Pilnie potrzebne: ${missing.join(", ")}.` };
    }
    if (ev.type==="P" && /mieszkan|kamienic|balkon|klatce|dach|poddasz|szkoł|urząd|budynk|komin|sadz/.test(text)) {
        let missing = [];
        if (onlyOSP) missing.push("wsparcie z JRG PSP (samo OSP na pożarze budynku mieszkalnego to za mało)");
        if (!hasLadder) missing.push("podnośnik lub drabina mechaniczna (SH/SD)");
        if (totalCount < 3) missing.push(`minimum jeszcze ${3 - totalCount} zastęp(y) GBA/GCBA do pracy w aparatach ODO`);
        if (missing.length > 0) return { sufficient: false, reason: `Siły i środki są NIEWYSTARCZAJĄCE! Na pożar w obiekcie mieszkalnym/budynku konieczne: ${missing.join(", ")}.` };
    }
    if (ev.type==="P" && /las|leśn|traw|stog|stodoł|gospodarcz|rolnicz/.test(text)) {
        let missing = [];
        if (onlyOSP && totalCount < 3) missing.push("wsparcie z JRG PSP oraz sąsiednich OSP");
        if (gcbaCount < 1) missing.push("ciężki samochód gaśniczy GCBA do dowożenia wody");
        if (totalCount < 3) missing.push(`dodatkowe zastępy gaśnicze (obecnie tylko ${totalCount})`);
        if (missing.length > 0) return { sufficient: false, reason: `Siły i środki są NIEWYSTARCZAJĄCE! Prosimy o zadysponowanie: ${missing.join(", ")}.` };
    }
    if (/wypadek|zderzenie|czołow|zakleszcz/.test(text) && (totalCount < 2 || onlyOSP)) {
        return { sufficient: false, reason: `Siły i środki są niewystarczające na wypadek komunikacyjny – potrzebujemy wsparcia zastępu ratownictwa technicznego z JRG PSP oraz ZRM i Policji.` };
    }
    if (/poszukiwan|zaginion/.test(text) && totalCount < 3) {
        return { sufficient: false, reason: `Siły i środki są niewystarczające do przeszukania terenu – prosimy o zadysponowanie dodatkowych zastępów OSP/PSP.` };
    }
    if (totalCount <= 1 && (ev.type === 'P' || onlyOSP) && !/śmietnik|gniazdo os|szerszeni|konar/.test(text)) {
        return { sufficient: false, reason: `Jeden zastęp na miejscu to za mało ze względów bezpieczeństwa taktycznego – prosimy o zadysponowanie jeszcze jednego zastępu GBA/GCBA.` };
    }
    return { sufficient: true, reason: `Siły i środki zadysponowane na miejsce (${totalCount} zast.) są w tej chwili wystarczające do opanowania sytuacji.` };
}

function generateSmartKdrResponse(kdrCallsign, userQuestion, ev, vehicle = null) {
    const q = String(userQuestion || '').toLocaleLowerCase('pl-PL');
    if(vehicle&&vehicle===incidentLead(ev)){
      const answer=proposal861(ev,normalizeRadioText(q));if(answer)return answer;
    }
    const facts=vehicle&&radioFacts(normalizeRadioText(userQuestion),ev,vehicle);if(facts)return facts;
    const desc = String(ev.desc || '').toLocaleLowerCase('pl-PL');
    const tactical = evaluateTacticalForces(ev);
    
    const isOnScene = vehicle?.phase === 'ONSITE';
    const prefix = `${currentCountyCallsign}, tu ${kdrCallsign}. `;
    const statusQuestion = /status|gdzie|dojazd|ile.*(minut|sekund)|kiedy|wyjazd|gotow/.test(q);
    if (!vehicle) return 'Do którego zastępu wywołanie?';
    if(vehicle.awaitAlarm)return 'Nie otrzymaliśmy alarmu.';if (vehicle.phase === 'PREP') return `${prefix}${vehicle.pzrEventId != null ? 'Jesteśmy na zabezpieczeniu rejonu, przygotowujemy wyjazd.' : 'Przygotowujemy wyjazd.'} Dam znać, jak ruszymy. Bez odbioru.`;
    if (vehicle.phase === 'RETURN') return `${prefix}Jesteśmy w drodze powrotnej, pozostało około ${formatMMSS(vehicle.returnTime)}. Bez odbioru.`;
    if (vehicle.phase === 'DONE') return `${prefix}${vehicle.refusalReason ? 'Nie wyjechaliśmy: ' + vehicle.refusalReason : 'Jesteśmy już w bazie.'} Bez odbioru.`;
    if (vehicle.phase === 'TRAVEL' && statusQuestion) return `${prefix}Jesteśmy w drodze do ${getSafePlace(ev)}, przewidywany dojazd za ${driveETA(vehicle)}. Bez odbioru.`;
    if (ev.falseAlarmDetected) {
        if (/zakończ|zakoncz|odwoł|potwierd|alarm|fałsz|falsz/.test(q)) return `${prefix}Potwierdzamy, że po rozpoznaniu nie stwierdziliśmy zagrożenia. Zgłoszenie kwalifikujemy jako alarm fałszywy, prosimy o odwołanie pozostałych sił i zakończenie zdarzenia. Bez odbioru.`;
        if (/rozpoznan|sytuacj|co zastali|co zastal|co się dzieje|co sie dzieje|status/.test(q)) return `${prefix}${ev.reconReport || 'Rozpoznanie nie potwierdziło zagrożenia.'} Bez odbioru.`;
    }
    if (ev.reconReport && /rozpoznan|sytuacj|co się dzieje|co sie dzieje|jak wygląda|jak wyglada|status/.test(q)) return `${prefix}${ev.reconReport.replace(/^.*?tu [^.]+\.\s*/i, '').replace(/\bBez odbioru[.!]?/gi, '').trim()} Bez odbioru.`;
    if (/mark(a|ę)|producent|model|podwozi|samoch[oó]d|pojazd|zabudow/.test(q)) {
        const vehicleDescription = String(vehicle?.name || '').trim();
        if (vehicleDescription) return `${prefix}${vehicleDescription}. Bez odbioru.`;
        return `${prefix}Sprawdzę oznaczenie i podam. Bez odbioru.`;
    }
    if (/obsad(a|ę)|ilu (jest|macie)|ile (os[oó]b|ratownik)/.test(q)) {
        return crewRadioReply(vehicle);
    }
    if (!isOnScene) return `${prefix}Jeszcze w drodze. Po dojeździe podam rozpoznanie. Bez odbioru.`;
    if (ev.falseAlarmDetected && /siły|środki|srodki|dodatkow|zrm|policj/.test(q)) return `${prefix}Zagrożenia nie potwierdzono, dodatkowe siły ani służby nie są potrzebne.`;
    if (ev.recognitionPending && /siły|środki|srodki|dodatkow|zrm|policj/.test(q)) return `${prefix}Trwa rozpoznanie, zapotrzebowanie potwierdzimy po jego zakończeniu.`;
    if (/siły|środki|srodki|dodatkow|zastęp|wystarcz|wsparci/.test(q)) return `${prefix}${tactical.reason} Bez odbioru.`;
    if (/poszkod|rann|osób|osoby|ofi(ar|er)/.test(q)) return ev.reconReport?(peopleReport(ev)||'Nie stwierdziliśmy poszkodowanych.'):'Sprawdzamy, za chwilę podam liczbę osób.';
    if (/zrm|pogotow|karet|medyczn/.test(q)) {
        if (ev.serviceArrivals?.prm) return 'ZRM już na miejscu.';
        if (serviceDone(ev,'prm'))return 'ZRM zakończył działania.';
        if (ev.services?.prm) return 'ZRM w drodze.';
        if(ev.people?.injured)return 'Potrzebujemy ZRM. '+peopleReport(ev);
        return ev.reconReport?'Na razie ZRM nie potrzebujemy.':'Jeszcze sprawdzamy, czy ktoś ucierpiał.';
    }
    if (/policj|patrol/.test(q)) {
        if(ev.serviceArrivals?.police)return 'Patrol na miejscu.';
        if(serviceDone(ev,'police'))return 'Patrol już odjechał.';
        if(ev.services?.police)return 'Czekamy na patrol.';
        return isRoadCall(ev)||neededServices(ev).includes('police')?'Podeślij patrol do zabezpieczenia miejsca.':'Na razie patrolu nie trzeba.';
    }
    if (/woda|zasilan|hydrant/.test(q)) return waterGap(ev)?waterRequest(ev):ev.intake83||'Sprawdzamy zasilanie, za chwilę dam znać.';
    if (/sytuacj|rozpoznan|co się dzieje|co sie dzieje|jak wygląda|jak wyglada|status/.test(q)) return `${prefix}Prowadzimy rozpoznanie zdarzenia: ${ev.desc || 'zgłoszone zagrożenie'}. Potwierdzimy zakres zagrożenia i potrzebne siły po sprawdzeniu miejsca. Bez odbioru.`;
    if (/przyjąłem|przyjalem|zrozumiałem|zrozumialem|odbiór|odbior/.test(q)) return `${prefix}Przyjąłem. Działamy dalej. Bez odbioru.`;
    if (/zakończ|zakoncz|opanowan|ugaszon/.test(q)) return ev.contained||ev.overhaul?'Sytuacja opanowana, jeszcze działamy.':ev.developmentReport||'Jeszcze działamy. Zgłoszę zakończenie.';
    return prefix+(/dojaz|wjazd|bram/.test(q)?'Powtórz, od której strony mamy wjechać?':/zastep|wsparc|woz/.test(q)?'Pytasz o dodatkowy zastęp czy o te, które już jadą?':'Nie przyjąłem końcówki, powtórz.');
}

function createRadioWindow(evId) {
    if(!events.some(e=>e.id===evId))return null;
    if (openRadioWindows[evId]) {
        openRadioWindows[evId].style.display = 'block';
        return openRadioWindows[evId];
    }
    const ev = events.find(e => e.id === evId);
    if (!ev) return null;

    const modal = document.createElement('div');
    modal.id = `radio-modal-${evId}`;
    const offset = (Object.keys(openRadioWindows).length * 25) % 150;
    modal.style.cssText = `position:fixed; z-index:1050; width:440px; left:calc(50% - 220px + ${offset}px); top:calc(50% - 210px + ${offset}px);`;

    modal.innerHTML = `
        <div style="background: #c0c0c0; border: 2px solid #ffffff; border-right-color: #404040; border-bottom-color: #404040; box-shadow: 2px 2px 5px rgba(0,0,0,0.5); font-family: 'Segoe UI', Tahoma, sans-serif;">
            <div class="radio-win-header" style="background: linear-gradient(90deg, #004080, #1060b0); color: #ffffff; padding: 3px 6px; font-weight: bold; font-size: 13px; display: flex; justify-content: space-between; align-items: center; cursor: move; user-select: none;">
                <span id="radio-title-${evId}">🖵 Korespondencja Radiowa - ID: ${ev.id} (${getSafePlace(ev)})</span>
                <div style="display: flex; gap: 2px;">
                    <button style="background: #c0c0c0; border: 1px solid #fff; width: 18px; height: 16px; font-size: 10px; font-weight: bold; cursor: pointer; padding: 0;" onclick="minimizeRadioWindow(${ev.id})">_</button>
                    <button style="background: #c0c0c0; border: 1px solid #fff; width: 18px; height: 16px; font-size: 10px; font-weight: bold; cursor: pointer; padding: 0;" onclick="closeRadioWindow(${ev.id})">✕</button>
                </div>
            </div>
            <div style="padding: 6px; background: #c0c0c0;">







                <div id="radio-chat-${evId}" style="background: #000000; color: #ffcc00; font-family: 'Courier New', monospace; font-weight: bold; font-size: 12px; height: 195px; padding: 6px; overflow-y: auto; border: 2px solid #808080; box-sizing: border-box; line-height: 1.3;"></div>
                <div style="display: flex; gap: 4px; margin-top: 6px; justify-content: space-between;">
                    <button style="flex: 1; padding: 4px 2px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color: #000;" onclick="answerEventPrompt(${ev.id})"><span style="color: green;">✔</span> Przyjąłem</button>
                    <button style="flex: 1; padding: 4px 2px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color: #000;" onclick="sendRadioReplyDynamic(${ev.id}, currentCountyCallsign + ', czy na miejscu wymagany jest zespół ZRM?')"><span style="color: red;">🚑</span> Wymagany ZRM?</button>
                    <button style="flex: 1; padding: 4px 2px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color: #000;" onclick="sendRadioReplyDynamic(${ev.id}, currentCountyCallsign + ', czy potrzebny jest patrol Policji?')"><span style="color: blue;">🚔</span> Potrzebna Policja?</button>
                    <button style="flex: 1; padding: 4px 2px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold; color: #000;" onclick="sendRadioReplyDynamic(${ev.id}, currentCountyCallsign + ', czy potrzebne są dodatkowe siły i środki?')"><span style="color: darkred;">🚒</span> Dodatkowe SiS?</button>
                </div>
                <div style="display: flex; gap: 4px; margin-top: 6px; align-items: center;">
                    <input type="text" id="inp-radio-reply-${ev.id}" placeholder="Wpisz treść wiadomości radiowej..." style="flex: 1; padding: 5px 8px; font-size: 12px; background: #ffffff; border: 2px solid #808080; outline: none;" onkeypress="if(event.key==='Enter') sendCustomInputRadio(${ev.id})">
                    <button style="padding: 5px 12px; font-size: 11px; background: #e1e1e1; border: 2px solid #fff; border-right-color: #404040; border-bottom-color: #404040; cursor: pointer; font-weight: bold;" onclick="sendCustomInputRadio(${ev.id})">Nadaj</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    makeDraggable(modal, modal.querySelector('.radio-win-header'));



    openRadioWindows[evId] = modal;
    updateRadioChatDynamic(evId);
    return modal;
}

function updateRadioChatDynamic(evId) {
    if (window.swdEngine) return;
    const ev = events.find(e => e.id === evId);
    if (!ev) return;

    const chat = document.getElementById(`radio-chat-${evId}`);
    if (chat) refreshLog(chat,(ev.radioLogs || []).join(''),true);
}

// Każdy nowy meldunek przychodzący przywraca radio właściwego zdarzenia.
function showIncomingEventRadio(evId) {
    if (window.swdEngine) return;
    if (!events.some(e => e.id === evId)) return;
    const modal = createRadioWindow(evId);
    if (!modal) return;
    document.getElementById(`min-radio-${evId}`)?.remove();
    modal.style.display = 'block';
    // Przenieś na wierzch innych okien radia bez zmiany ich położenia.
    // Przepięcie okna w DOM resetowało pozycję przewijania i zaznaczenie.
    const windows=Object.values(openRadioWindows).filter(x=>x!==modal);
    windows.sort((a,b)=>Number(a.style.zIndex)-Number(b.style.zIndex));
    windows.forEach((x,i)=>x.style.zIndex=1050+i);
    modal.style.zIndex=1050+windows.length;
    updateRadioChatDynamic(evId);
}

function closeRadioWindow(evId) {
    document.getElementById(`min-radio-${evId}`)?.remove();
    if (openRadioWindows[evId]) { openRadioWindows[evId].remove(); delete openRadioWindows[evId]; }
}

function minimizeRadioWindow(evId) {
    if (openRadioWindows[evId]) {
        openRadioWindows[evId].style.display = 'none';
        const bar = document.getElementById('minimized-bar');
        if (bar && !document.getElementById(`min-radio-${evId}`)) {
            const item = document.createElement('div');
            item.className = 'minimized-item'; item.id = `min-radio-${evId}`;
            item.innerHTML = `📻 Radio (ID: ${evId})`;
            item.onclick = () => { if (openRadioWindows[evId]) openRadioWindows[evId].style.display = 'block'; item.remove(); };
            bar.appendChild(item);
        }
    }
}

function openRadioForEvent(evId) {
    if(!events.some(e=>e.id===evId))return;
    selectedEvIdForRadio = evId;
    const modal=createRadioWindow(evId);
    if(modal){document.getElementById(`min-radio-${evId}`)?.remove();modal.style.zIndex=1050+Math.max(0,...Object.values(openRadioWindows).map(w=>Number(w.style.zIndex||1050)-1050))+1;}
    const btnOpen = document.getElementById('btn-open-radio');
    if (btnOpen) btnOpen.style.display = 'block';
}

function openRadioForSelectedEvent() {
    const ev=events.find(e=>e.id===selectedEvIdForRadio)||events.find(e=>e.status==='ACTIVE');
    if(ev){const modal=openRadioWindows[ev.id];if(modal&&modal.style.display!=='none')closeRadioWindow(ev.id);else openRadioForEvent(ev.id);}
    else alert('Brak aktywnych zdarzeń.');
}

function sendCustomInputRadio(evId) {
    const input = document.getElementById(`inp-radio-reply-${evId}`);
    if (!input || !input.value.trim()) return;
    const val = input.value.trim();
    input.value = '';
    sendRadioReplyDynamic(evId, val);
}

function incidentMatchesWeather(item, season) {
 if(activeWeatherEpisode?.local87&&/wiatr|wichur|nawałnic|powalon|burz|piorun|zerwan.*dach/i.test(item?.desc))return false;
    if (!item) return false;
    const d = String(item.desc || '').toLowerCase();
    if(!seasonFits(item,season,currentWeather?.condition))return false;
    const w = String(currentWeather?.condition || '').toLowerCase();
    if(isStormWeather()&&/^P/.test(item.subtype||'')&&/traw|torfow|ściernisk|nieużyt|las[uy]|lesie|leśn|ściół|poszyci|zboż|na polu/i.test(d+' '+item.subtype))return false;
    const checks = [ [/burz|piorun|wyładowan|gradobic/, /burz/], [/siln\w* wiatr|wichur|nawałnic|powalon|powalił|zerw[a-ząćęłńóśźż]* przewod/, /wiatr|burz|wichur/], [/ulew|zalani|zalewa|podtop|intensywn\w* opad|woda opadowa|mokrej nawierzchni/, /deszcz|burz|ulew/], [/gołoledź|oblodz|marzną|śliskiej jezdni/, /gołoledź|marzną|przymrozk|śnieg/], [/śnieg|śnieży|zamieć|sople|odśnież/, /śnieg|śnieży|zamieć|marzną/], [/mgła|mgle/, /mgł/] ];
    if (season === 'Lato' && /sadz|pożar.*komin|iskry.*komin|z komina.*iskr/.test(d)) return false;
    if (/pęknięcie .*rury/.test(d)) return true;
    if (checks.some(([a,b]) => a.test(d) && !b.test(w))) return false;
    if (/^P/.test(item.subtype || '') && /traw|torfow|ściernisk|poszyci|nieużyt|zboż/.test(d) && (season === 'Zima' || /burz|ulew|deszcz/.test(w))) return false;
    return true;
}

function getCommandRank(vehicle, ev) {
    if(vehicle.dutyOfficer)return 110;
    const uName = String(vehicle.unitName || '').toUpperCase();
    if (/^KM PSP\b/.test(uName) || /^300(?:\[L\]|[- ])/.test(vehicle.id)) return 100;
    if (uName.includes('JRG') || uName.includes('PSP')) {
        const role=commanderForVehicle(vehicle.id)?.split('-')[1];
        const local=ev && vehicle.unitName===ev.jrg;
        return (local?20:0)+(({11:6,13:5,14:4,15:3,16:3})[role]||3);
    }
    return uName.includes('KSRG') ? 2 : 1;
}
function updateIncidentCommand(ev, vehicle,rotation87=false) {
    if(cargo87(vehicle))return;
    if (ev.type === 'PZR' || ev.plannedOuting) return;
    const rank = getCommandRank(vehicle, ev);
    if (vehicle.phase !== 'ONSITE' || ev.kdrVehicleId === vehicle.id) return;
    const incumbent=ev.vehicles.find(v=>v.id===ev.kdrVehicleId&&v.phase==='ONSITE');
    if (!rotation87&&incumbent && getCommandRank(incumbent, ev) >= rank) return; // Zmiana KDR tylko na zastęp o wyższym priorytecie.
    const previous = ev.kdrVehicleId;
    ev.kdrVehicleId = vehicle.id; ev.kdrUnitName = vehicle.unitName; ev.kdrRank = rank;
    ev.commandHistory = ev.commandHistory || [];
    const alias=commanderForVehicle(vehicle.id)||(pspParts(vehicle.id)?`${pspParts(vehicle.id)[1]}-${pspParts(vehicle.id)[2]}`:radioSpokenCallsign(vehicle.id));
    ev.kdrCallsign=alias;
    ev.kdrPerson=vehicle.staffCommander||(vehicle.id==='300[L]95'?dutyOfficer().name:staffCommander(alias));
    const variants=previous?[`${alias}, przejmuję kierowanie działaniami.`,`${alias}, od tej chwili dowodzę na miejscu.`]:[`${alias}, obejmuję dowodzenie.`,`${alias}, kieruję działaniami na miejscu.`];
    ev.commandStart87=simClockSeconds;ev.reliefNotice87=false;
    if(previous)delete ev.kdrQuestion;
    const takeover=rotation87||vehicle.dutyOfficer||vehicle.id==='300[L]95';
    const message=takeover?'Lublin 998, '+alias.replace('[L]','-')+', '+(rotation87?'przejmuję dowodzenie. ':'oficer operacyjny, przejmuję kierowanie działaniami. ')+commandStatus87(ev):variants[Math.floor(Math.random()*variants.length)];
    ev.commandHistory.push({time:getSimulationTimeOnly(), vehicleId:vehicle.id, unitName:vehicle.unitName, reason:message});
    ev.radioLogs = ev.radioLogs || [];
    rememberRadioSender(`event:${ev.id}`,vehicle.id);
    if(takeover)actionReport(ev,message,vehicle);else queueEventMeld(ev,vehicle.id,intro=>`<div>[${getSimulationTimeOnly()}] ${radioVehicleLabel(vehicle.id)}: ${intro}${radioTransmission(message)}</div>`);
    showIncomingEventRadio(ev.id);

}

// Jedna ocena na zdarzenie, wspólna dla wszystkich zastępów.
function assessPeople(ev){
    if(ev.people)return ev.people;
    const d=normalizeRadioText(ev.desc);
    const empty=/bez (?:osob )?(?:poszkod|rann|ofiar)|brak (?:osob )?(?:poszkod|rann|ofiar)|nikt nie ucierpial|nie ma (?:osob )?(?:poszkod|rann)/.test(d);
    const numbers={jedna:1,jeden:1,dwie:2,dwoch:2,trzy:3,trzech:3,cztery:4,piec:5,szesc:6};
    const value=x=>numbers[x]??Number(x||0);
    const reported=d.match(/liczba (?:lekko )?(?:poszkodowanych|rannych) (\d+)/)?.[1] ||
        d.match(/\b(\d+|jedna|jeden|dwie|dwoch|trzy|trzech|cztery|piec|szesc) (?:osob\w* )?(?:lekko |ciezko )?(?:poszkodowan|rann|ucierpial)/)?.[1];
    const deaths=d.match(/\b(\d+|jedna|jeden|dwie|trzy) (?:osob\w* )?(?:zgon|zginel|nie zyl|ofiary smiertelne)/)?.[1];
    const severe=/resuscyt|nieprzytom|zatrzymanie krazenia|\brko\b/.test(d);
    let injured=value(reported);
    let dead=value(deaths)||(/stwierdzono zgon|potwierdzono zgon|nie zyje|poniosl\w* smierc|ze skutkiem smiertelnym/.test(d)?1:0);
    if(ev.falseAlarmCandidate||(empty&&!dead))return ev.people={injured:0,dead:0};
    if(!reported&&!dead){
        if(!severe&&/brak kontaktu|nie otwiera|nie odpowiada/.test(d)&&/mieszkan|lokator|drzwi/.test(d)&&Math.random()<.08)return ev.people={injured:0,dead:1,critical:false};

        if(/kaszlu u uczni|lokatorzy.*zawrot|wielu osob wymagajac/.test(d))injured=2+Math.floor(Math.random()*3);
        else if(severe||/potracenie|zakleszcz|uwiezion\w* w pojezdzie|motocyklista przytomny|przysypal\w* pracownika|reka rolnika|wymagajac\w* pomocy medycznej|osoba poszkodowana|osoba ranna/.test(d))injured=1;
        else if(/dachowal|zderzenie|wypadek drogowy/.test(d)&&Math.random()<0.35)injured=1;
    }
    return ev.people={injured,dead,critical:severe&&injured>0&&!dead&&!/lekko poszkod/.test(d)};
}
function peopleReport(ev){
    const {injured:n,dead:m}=ev.people||{};
    const few=x=>x%10>=2&&x%10<=4&&!(x%100>=12&&x%100<=14);
    return [n===1?'Mamy jedną osobę poszkodowaną.':n?'Mamy '+n+(few(n)?' osoby poszkodowane.':' osób poszkodowanych.'):'',
        m===1?'Potwierdzono jeden zgon.':m?'Potwierdzono '+m+(few(m)?' zgony.':' zgonów.'):''].filter(Boolean).join(' ');
}
function medicalUpdate(ev){
    const p=ev.people;
    if(!p?.critical)return '';
    p.critical=false;
    // Parametr fikcyjnej symulacji. Aktualizacja dopiero po przybyciu ZRM.
    const risk=ev.rko ? .15 : isRoadCall(ev) ? .08 : .05;
    if(!p.injured||Math.random()>=risk)return ev.rko?'ZRM przejął pacjenta po resuscytacji. '+peopleReport(ev):'';
    p.injured--;p.dead++;
    updateBalance(ev);
    return (ev.rko?'ZRM zakończył resuscytację. ':'Aktualizacja od ZRM. ')+peopleReport(ev);
}

function queueEventRadioFollowups(ev) {
    if (!ev || ev.plannedOuting || ev.aiFollowupsInitialized) return;
    ev.aiFollowupsInitialized = true;
    ev.aiFollowups = Array.isArray(ev.aiFollowups) ? ev.aiFollowups : [];









}
function processEventRadioFollowups(ev) {
    if(!ev||ev.plannedOuting||ev.status!=='ACTIVE')return;
    updateServices(ev);
    if(!ev.firstArrived)return;
    ev.aiFollowups ||= [];




    if (!ev.aiFollowups.length) return;
    const now = Date.now();
    const due = ev.aiFollowups.filter(x => !x.done && Number(x.dueAt) <= now && (x.type!=="service" || ev.services?.[x.service]));
    due.forEach(item => {
        item.done = true;
        let text = '';
        if(item.type==='service')return;

















        if (item.type === 'handover') {
            if(ev.patientSent||!ev.serviceArrivals?.prm||patientWaiting(ev))return;
            ev.patientSent=true;
            text = medicalUpdate(ev) || (ev.people?.injured ? 'ZRM przejął opiekę nad '+(ev.people.injured===1?'poszkodowanym.':'poszkodowanymi.') : '');
        }
        if (text) {
            const kdr = ev.kdrVehicleId || (ev.vehicles || []).find(v => v.phase === 'ONSITE')?.id || 'Dowódca zastępu';
            const safe = radioTransmission(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
            rememberRadioSender(`event:${ev.id}`,kdr);
            queueEventMeld(ev,kdr,intro=>`<div style="margin-bottom:6px;color:#ffcc00;">[${getSimulationTimeOnly()}] ${radioVehicleLabel(kdr)} ➔ ${currentCountyCallsign}:<br>"${intro}${safe}"</div>`);
            showIncomingEventRadio(ev.id);
            audioMotorola.currentTime = 0; audioMotorola.play().catch(() => {});
        }
    });
    ev.aiFollowups = ev.aiFollowups.filter(x => !x.done && (x.type!=="service" || ev.services?.[x.service]));
}

async function triggerArrivalRadioReport(ev, vehicle) {
    if(ev?.regionalTrip)return;
    if (!ev || ev.type === 'PZR' || ev.plannedOuting || !vehicle) return;

    // Pierwszy zastęp po dojeździe prowadzi rozpoznanie. Meldunek szczegółowy
    // jest opóźniony o 10–15 s; termin zapisujemy w stanie zdarzenia, aby
    // nie zerował się po odświeżeniu strony.
    if (!ev.recognitionDueAt && !ev.recognitionReported) {
        if(!ev.quickRecon&&ev.type==='P'&&!ev.plannedOuting&&!ev.regionalTrip){
          ev.initialObservation=monitoringCall(ev)?'Sprawdzamy alarm z monitoringu, pełny meldunek po rozpoznaniu.':
             buildingFire(ev)?'Jesteśmy pod budynkiem, sprawdzamy sytuację. Za chwilę podam więcej.':'Jesteśmy na miejscu, przystępujemy do rozpoznania.';
          incidentUpdate(ev,vehicle,ev.initialObservation,currentCountyCallsign,true);
        }
        ev.recognitionDueAt = Date.now() + (10 + Math.floor(Math.random() * 6)) * 1000;
        ev.recognitionPending = true;
        ev.recognitionVehicleId = vehicle.id;
        saveSimulationState();
        return;
    }
    if (ev.recognitionReported || !ev.recognitionPending || Date.now() < Number(ev.recognitionDueAt || 0)) return;
    if (vehicle.phase !== 'ONSITE') {
        const replacement = (ev.vehicles || []).find(v => v.phase === 'ONSITE');
        if (!replacement) return;
        vehicle = replacement;
        ev.recognitionVehicleId = vehicle.id;
    }

    ev.recognitionPending = false;
    ev.recognitionReported = true;
    ev.recognitionAt = Date.now();
    const takeoverText = '';

    const vehiclesListStr = (ev.vehicles || []).map(v => `${v.id} (${v.unitName || 'jednostka'}, status: ${v.phase || 'nieustalony'})`).join(', ');
    const weatherAtScene = getWeatherIncidentContext();
    classify6(ev);
    const isFalseAlarm = ev.falseAlarmCandidate === true;
    let reportText = '';

    assessPeople(ev);
    if (isFalseAlarm) {
        const falseAlarmIsFire = ev.type === 'P' || /^p\s*-/.test(String(ev.subtype || '').toLowerCase());
        const falseAlarmIsRoad = /koliz|wypad|samoch|pojazd|jezdni|olej|wyciek|ekspres/i.test(String(ev.desc || '').toLowerCase());
        const falseAlarmReports = falseAlarmIsFire ? [
            'Po sprawdzeniu wskazanego miejsca nie potwierdzamy pożaru. Widoczny wcześniej dym okazał się parą wodną z instalacji, nie stwierdzamy oznak spalania ani zagrożenia dla osób. Sprawdziliśmy bezpośrednie otoczenie i nie ma potrzeby prowadzenia działań gaśniczych. Zgłoszenie kwalifikujemy jako alarm fałszywy w dobrej wierze.',
            'Rozpoznanie nie potwierdziło pożaru ani zadymienia. Alarm zadziałał najprawdopodobniej wskutek usterki czujki lub zapylenia pomieszczenia; obiekt sprawdziliśmy w dostępnym zakresie i nie ujawniliśmy oznak zagrożenia. Prosimy o odnotowanie alarmu fałszywego.'
        ] : falseAlarmIsRoad ? [
            'Po sprawdzeniu wskazanego odcinka nie potwierdzamy zgłoszonej kolizji ani zagrożenia w ruchu. Nie odnaleźliśmy pojazdów uczestniczących w zdarzeniu, odłamków ani wycieku; możliwe, że zgłoszenie dotyczyło innego miejsca. Nie ma potrzeby prowadzenia działań ratowniczych, kwalifikujemy zgłoszenie jako alarm fałszywy.',
            'Rozpoznanie nie potwierdziło zgłaszanego zagrożenia drogowego. Wskazany odcinek został sprawdzony, nawierzchnia jest przejezdna i nie stwierdziliśmy rozlewiska ani przeszkody. Prosimy o odnotowanie alarmu fałszywego.'
        ] : [
            'Po sprawdzeniu adresu i wskazanego rejonu nie odnaleźliśmy zgłaszanego zagrożenia. Nie stwierdzamy niebezpiecznej sytuacji; możliwe, że zgłoszenie dotyczyło błędnej lokalizacji. Prosimy o odnotowanie alarmu fałszywego, działania na miejscu nie są konieczne.',
            'Wykonaliśmy rozpoznanie miejsca wskazanego przez zgłaszającego. Nie potwierdzamy zagrożenia opisanego w zgłoszeniu, a sprawdzenie dostępnego obszaru nie wykazało potrzeby prowadzenia działań ratowniczych. Zgłoszenie kwalifikujemy jako alarm fałszywy w dobrej wierze.'
        ];
        reportText = `${currentCountyCallsign}, tu ${vehicle.id}. ${falseAlarmReports[Math.floor(Math.random() * falseAlarmReports.length)]}${takeoverText} Bez odbioru.`;
        if(ev.ecall6)reportText=outingPick(['Sprawdziliśmy współrzędne eCall. Kierowca potwierdza przypadkowe uruchomienie przycisku SOS. Bez zagrożenia, alarm fałszywy.','Pojazd odnaleziony, nie uczestniczył w wypadku. Sygnał eCall bez potwierdzenia zagrożenia. Alarm fałszywy.']);
        ev.falseAlarmDetected = true;
        ev.resolution = 'Alarm fałszywy';
        ev.remainingSeconds = Math.min(Math.max(15, Number(ev.remainingSeconds) || 30), 30);
    } else if(grassWork(ev)){
        ev.fireArea=grassArea(ev);
        reportText='Pali się sucha trawa, szacuję około '+ev.fireArea.value+' arów. '+peopleReport(ev)+' '+grassStaff(ev).reason;
    } else if(ev.recon814){
        reportText=[ev.recon814,peopleReport(ev),radioNeeds(ev)].filter(Boolean).join(' ');
    } else if(alternateFinding(ev)){
        reportText=findingReport(ev);
        if(/przypalona potrawa/i.test(ev.finding.report)){
           ev.finding.review=simClockSeconds+120;
           reportText='Zadymienie w mieszkaniu. Sprawdzamy źródło w kuchni.';
        }
    } else if(landing(ev.desc)){
        reportText=(ev.quickRecon?'':'Zabezpieczamy lądowisko. ')+landingReason(ev.desc)+' ZRM zajmuje się pacjentem. '+(ev.serviceArrivals?.lpr?'Ratownik 7 już na miejscu.':'Teren sprawdzony, oczekujemy na Ratownika 7.')+' Siły wystarczające.';
    } else if(object813(ev)||['ecall','lake','train','river','generator','blackout','mains'].includes(ev.dispatchKind)){
        reportText=variantReport813(ev,vehicle);
    } else if(sceneFor(ev)||suggestedGroup(ev)==='chem'){
        reportText = [ev.quickRecon?"":sceneBrief(ev),sceneDetail(ev),peopleReport(ev),radioNeeds(ev)].filter(Boolean).join(' ')+takeoverText;
    } else {
        reportText=firstObservation(ev);
        reportText=[ev.quickRecon?"":reportText,sceneDetail(ev),peopleReport(ev),radioNeeds(ev)].filter(Boolean).join(' ');
        if (takeoverText) reportText = reportText.replace(/Bez odbioru\.?$/i, `${takeoverText} Bez odbioru.`);
    }


    if(ev.job90)reportText=cases90[ev.job90][1];
    if(!ev.job90&&!isFalseAlarm&&!ev.finding&&!ev.regionalTrip&&!landing(ev.desc)){
        const needs=neededServices(ev);
        if(needs.length){ev.requestedServices=needs;ev.remindAt=Date.now()+45000;reportText+=' '+serviceCall(needs)}
        if(ev.quickRecon)reportText=reportText.replace(ev.quickRecon,'').trim();
        if(ev.quickRecon&&/dachu|konstrukcj|strop/i.test(ev.desc)&&!isRoadCall(ev))reportText='Ograniczyliśmy dostęp do zagrożonej części obiektu. '+reportText;
        if(!grassWork(ev)&&reportText.length<105&&style813(vehicle)!==0)reportText+=' '+(ev.type==='P'&&/budyn|mieszk|klatce|hal[ię]/i.test(ev.desc)?'Kontrolujemy sąsiednie pomieszczenia i sprawdzamy, czy ogień nie przeniósł się dalej.':'Wyznaczyliśmy obszar działań. Sprawdzamy, czy zagrożenie obejmuje też sąsiedni teren.');
    }
    if(!isFalseAlarm&&!ev.finding&&!ev.regionalTrip&&!landing(ev.desc)&&!ev.dispatchKind&&!object813(ev)){
       if(style813(vehicle)===1)reportText='Po rozpoznaniu. '+reportText;
    }
    if (!normalizeRadioText(reportText).includes(normalizeRadioText(`${currentCountyCallsign} tu ${vehicle.id}`))) {
        reportText = `${currentCountyCallsign}, tu ${vehicle.id}. ${reportText}`;
    }
    if (!/bez odbioru\.?$/i.test(reportText)) reportText += ' Bez odbioru.';
    if (reportText.length > 1100) reportText = reportText.slice(0, 1097).trim() + '...';
    reportText = cleanRadioReply(reportText, vehicle.id, commanderForVehicle(vehicle.id)||radioSpokenCallsign(vehicle.id));
    ev.reconReport = reportText;
    if(!ev.finding)queueEventRadioFollowups(ev);
    const safeReportText = radioTransmission(reportText).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    audioMotorola.currentTime = 0; audioMotorola.play().catch(() => {});
    const timeStr = getSimulationTimeOnly();
    rememberRadioSender(`event:${ev.id}`,vehicle.id);
    (ev.radioLogs ||= []).push(`<div style="margin-bottom: 6px; color: #ffcc00;">[${timeStr}] ${radioVehicleLabel(vehicle.id)} ➔ ${currentCountyCallsign}:<br>"${safeReportText}"</div>`);
    showIncomingEventRadio(ev.id);
    renderEvents();
    saveSimulationState();

}

async function sendRadioReplyDynamic(evId, text, forced=null) {
    if (!text || !String(text).trim()) return;
    const ev = events.find(e => e.id === evId);
    if (!ev) return;
    if(!forced&&swdPhoneRequest(text,evId)){updateRadioChatDynamic(evId);return;}

    if(!forced){
        const group=explicitGroupTargets(text);
        if(group.length>1){
            for(const t of group)if(ev.vehicles.some(v=>v.id===t.vehicle.id&&v.phase!=='DONE'))await sendRadioReplyDynamic(evId,text,t);
            return;
        }
        if(acceptPendingRadio(`event:${evId}`,text))return;
    }
    const question = String(text).trim().replace(/^(?:Lublin\s+)?(?:998|98)[,.:]\s*/i, '');
    const vehicles = Array.isArray(ev.vehicles) ? ev.vehicles.filter(v=>!v.detachedReturn) : [];
    let target=forced||resolveRadioTarget(question,vehicles,`event:${evId}`);
    const q = normalizeRadioText(question);
    const generic = ewidTopic(q)|| /bojem|rozpozn/.test(q)|| !!supportIntent(q) || /^(za ile|kto |co robicie|jak idzie|kiedy|grupa|potrzebna|co sie dzieje|postep|ile jeszcze)/.test(q) || /^(?:(?:lublin )?(?:998|98) )?(?:co zastal|co macie|meldunek|powtorz|sytuacja|czy|jak|ile|gdzie|kiedy|podaj|przyjalem|potrzeb|wymag|dodatkow|rozpoznanie)/.test(q);
    if ((generic||(!target&&!/^(?:osp |jrg |pa |\d+ )/.test(q))) && (!target || (supportIntent(q)&&!vehicles.some(x=>x.id===target.vehicle.id&&x.phase==="ONSITE"))) && !explicitGroupTargets(question).length) {
        const fallback = vehicles.find(v=>v.id===ev.kdrVehicleId && v.phase==='ONSITE') || vehicles.find(v=>v.phase==='ONSITE') || vehicles.find(v=>['TRAVEL','PREP'].includes(v.phase));
        if (fallback && (generic || !target) && !/^(?:do )?wszystkich/.test(q)) target = {vehicle:fallback, alias:commanderForVehicle(fallback.id)};
    }
    const respondingVehicle=target && vehicles.find(v=>v.id===target.vehicle.id && v.phase!=='DONE');
    if(!respondingVehicle) { ev.radioLogs=ev.radioLogs||[]; ev.radioLogs.push(`<div>[${getSimulationTimeOnly()}] ${currentCountyCallsign}: ${String(question).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>`); updateRadioChatDynamic(evId); return; }
    const kdrName = respondingVehicle?.id || ev.kdrVehicleId || 'KDR';
    const unitName = respondingVehicle?.unitName || ev.kdrUnitName || 'zastęp';
    const isOSP = !/JRG|KP PSP|KM PSP/i.test(unitName);
    const timeStr = getSimulationTimeOnly();
    if (!ev.radioLogs) ev.radioLogs = [];

    audioMotorola.currentTime = 0;
    audioMotorola.play().catch(() => {});
    ev.radioLogs.push(`<div style="margin-bottom: 6px; color: #00ff00;">[${timeStr}] ${currentCountyCallsign} ➔ ${radioVehicleLabel(kdrName)}:<br>"${question.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}"</div>`);

    if (radioAck(question)) { updateRadioChatDynamic(evId); saveSimulationState(); return; }
    if(ev.plannedOuting && !isSimpleRadioCall(question)) { updateRadioChatDynamic(evId); if(await radioAnswerDelay(question,kdrName)) { incidentUpdate(ev,respondingVehicle,respondingVehicle.phase==='ONSITE'?(ev.plannedOuting==='zabezpieczenie imprezy'?'Zabezpieczenie przebiega spokojnie, bez interwencji':'Prowadzimy '+ev.plannedOuting)+', przewidywane zakończenie za około '+Math.ceil(ev.remainingSeconds*12/60)+' minut.':'Jesteśmy w drodze na planowany wyjazd.',currentCountyCallsign,true); saveSimulationState(); } return; }
    const chatBox = document.getElementById(`radio-chat-${evId}`);
    if (chatBox) {
        refreshLog(chatBox,ev.radioLogs.join('') + `<div id="ai-typing-${evId}" style="color:#aaa; font-style:italic; padding:2px;">⏳ ${kdrName} nadaje...</div>`,true);

    }

    if (!(await radioAnswerDelay(question, kdrName))) { updateRadioChatDynamic(evId); return; }
    if (!events.includes(ev) || respondingVehicle.phase === "DONE") { updateRadioChatDynamic(evId); return; }
    const vehicleState = respondingVehicle
        ? (respondingVehicle.phase === 'ONSITE' ? 'na miejscu' : respondingVehicle.phase === 'TRAVEL' ? 'w drodze' : respondingVehicle.phase === 'PREP' ? 'alarmowanie / przygotowanie do wyjazdu' : respondingVehicle.phase === 'RETURN' ? 'w drodze powrotnej' : 'status nieustalony')
        : 'brak zadysponowanego zastępu';
    const vehiclesContext = vehicles.map(v => `${v.id} – ${v.unitName || 'jednostka'} – pojazd: ${v.name || 'brak danych'} – nominalna obsada: ${v.obsada ?? 'brak danych'} – status: ${v.phase || 'status nieustalony'}${v.refusalReason ? ` – odmowa wyjazdu: ${v.refusalReason}` : ''}`).join('\n') || 'Brak zadysponowanych zastępów.';
    const history = (ev.radioLogs || []).slice(-20).map(line => String(line).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('\n').slice(-5000);
    const tactical = evaluateTacticalForces(ev);
    const systemPrompt = `Jesteś realistycznym dowódcą zastępu ${isOSP ? 'OSP' : 'PSP'} prowadzącym korespondencję radiową ze stanowiskiem kierowania. Mów wyłącznie w imieniu wskazanego zastępu.
Zastęp: ${kdrName}, jednostka: ${unitName}. Aktualny status w symulatorze: ${vehicleState}.
Czas symulacji: ${getSimulationClockLabel()}. Miejsce: ${getSafePlace(ev)}. Treść zgłoszenia CPR: ${ev.desc || 'brak opisu'}. Kategoria: ${ev.type || ''}; podtyp: ${ev.subtype || ''}.
Meldunek rozpoznania po przyjeździe: ${ev.reconReport || (ev.recognitionPending ? 'Rozpoznanie jest w toku; nie wolno podawać jego wyników przed meldunkiem.' : 'Brak meldunku rozpoznania.')}.
Wynik rozpoznania: ${ev.falseAlarmDetected ? 'ALARM FAŁSZYWY — zagrożenie nie zostało potwierdzone.' : 'brak potwierdzonej kwalifikacji alarmu fałszywego'}.
Zadysponowane siły i środki (statusy są wiążące):
${vehiclesContext}
ZRM: ${ev.services?.prm ? 'zadysponowany' : 'nie jest oznaczony jako zadysponowany'}. Policja: ${ev.services?.police ? 'zadysponowana' : 'nie jest oznaczona jako zadysponowana'}.
Ocena obsady sił i środków: ${tactical.reason}
Ostatnia korespondencja:
${history}
Nie wprowadzaj informacji o pogodzie do treści zgłoszenia ani meldunków, chyba że dyspozytor wyraźnie o nią zapyta. W odpowiedzi wykorzystuj podrodzaj zdarzenia (${ev.subtype || 'nieustalony'}) jako istotną wskazówkę taktyczną: meldunek o kolizji ma dotyczyć zabezpieczenia i wycieków, o wypadku także dostępu do poszkodowanych, o pożarze traw powierzchni i kierunku rozwoju ognia, o pożarze budynku zadymienia i zagrożonych pomieszczeń, o zdarzeniu atmosferycznym uszkodzonego elementu i strefy niebezpiecznej, a o zdarzeniu chemicznym izolacji miejsca i nieznanej substancji. Nie mieszaj tych scenariuszy.
ROZPOZNANIE: Treść CPR jest relacją zgłaszającego, a nie potwierdzonym rozpoznaniem. Jeśli istnieje meldunek rozpoznania, traktuj go jako podstawę odpowiedzi i nawiązuj do niego konkretnie; nie powtarzaj bez końca pierwotnego zgłoszenia. Przed meldunkiem rozpoznania nie ujawniaj wyników sprawdzenia miejsca. Przy alarmie fałszywym jasno powiedz, że zagrożenia nie potwierdzono, podaj przyczynę wyłącznie zgodną z meldunkiem i zaproponuj zakończenie działań. Nie zmieniaj alarmu fałszywego w rzeczywiste zdarzenie.
ZASADY KORESPONDENCJI: 1) Odpowiadaj po polsku naturalnym językiem radiowym, zwykle jednym krótkim zdaniem, najwyżej dwoma. Na pytanie o liczbę odpowiedz liczbą z aktualnego stanu, nie opisem działań. 2) Odpowiadaj dokładnie na pytanie dyspozytora, pamiętaj wcześniejsze meldunki i nie zaczynaj każdej odpowiedzi od identycznego szablonu poza wymaganym wywołaniem. 3) Używaj krótkich, fachowych sformułowań PSP/OSP; rozróżniaj potwierdzenie odbioru, meldunek sytuacyjny, prośbę o wsparcie i zakończenie działań. 4) Nie dopowiadaj poszkodowanych, przyjazdu Policji/ZRM, wyposażenia ani czynności, których nie ma w stanie zdarzenia lub meldunku. 5) Status jest nadrzędny: PREP = alarmowanie, TRAVEL = w drodze, ONSITE = na miejscu, RETURN = powrót, DONE = zakończono. 6) Jeżeli dowódca nie zna odpowiedzi, powiedz, że sprawdza i zamelduje. 7) Pogodę uwzględniaj tylko, jeśli ma wpływ na działania. 8) Nie używaj narracji, nagłówków ani didaskaliów. Zacznij dokładnie od "${currentCountyCallsign}, tu ${kdrName}." Nie używaj zwrotu „Bez odbioru”.`;

    const relatedQuestion = /to samo|tym samym|powiazan|zwiazan|dotyczy.*(?:zdarzen|dzialan)|kolejn.*zgloszen|drug.*zgloszen/.test(q);
    const relatedReply = () => respondingVehicle.phase === 'ONSITE' ? 'Możliwe, że zgłoszenie jest związane z działaniami, które obecnie prowadzimy. Proszę o dokładniejszą lokalizację, sprawdzimy.' : 'Nie możemy jeszcze potwierdzić powiązania. Zweryfikujemy po dotarciu na miejsce.';
    let aiReply = '';
    const shortReply=situationReply(q,ev,respondingVehicle);
    const phaseAtQuestion = respondingVehicle?.phase;
    try {
        if (relatedQuestion) aiReply = relatedReply();
        else if (shortReply) aiReply=shortReply;
        else if (isCrewRadioQuestion(question)) aiReply = crewRadioReply(respondingVehicle);
        else if (isSimpleRadioCall(question)) aiReply = `${currentCountyCallsign}, tu ${kdrName}. Zgłaszam się.`;
        else if (!respondingVehicle || phaseAtQuestion !== 'ONSITE') aiReply = generateSmartKdrResponse(kdrName, question, ev, respondingVehicle);
        else if (/siły|środki|srodki|dodatkow|zrm|policj/i.test(question)) aiReply = generateSmartKdrResponse(kdrName, question, ev, respondingVehicle);
        else aiReply = await Promise.race([callUniversalAI(systemPrompt, question, false), new Promise(resolve=>setTimeout(()=>resolve(''), 5000))]);
        aiReply = String(aiReply || '').replace(/^```(?:text)?\s*/i, '').replace(/```$/i, '').replace(/^['"“”]+|['"“”]+$/g, '').trim();
        aiReply = aiReply.replace(/^(odpowiedź|meldunek)\s*:\s*/i, '').replace(/\s+/g, ' ');
        if (aiReply.length > 650) aiReply = aiReply.slice(0, 647).trim() + '...';
        if (aiReply && !normalizeRadioText(aiReply).includes(normalizeRadioText(`${currentCountyCallsign} tu ${kdrName}`))) {
            aiReply = `${currentCountyCallsign}, tu ${kdrName}. ${aiReply}`;
        }
        
    } catch (err) {}

    if (relatedQuestion) aiReply = relatedReply();
    else if (shortReply) aiReply=shortReply;
    else if (isCrewRadioQuestion(question)) aiReply = crewRadioReply(respondingVehicle);
    else if (isSimpleRadioCall(question)) aiReply = 'Zgłaszam się.';
    else if (!aiReply || respondingVehicle?.phase !== phaseAtQuestion) aiReply = generateSmartKdrResponse(kdrName, question, ev, respondingVehicle);
    aiReply = cleanRadioReply(aiReply, kdrName, target.alias || radioSpokenCallsign(kdrName));
    rememberRadioSender(`event:${evId}`,kdrName);
    const safeReply = radioTransmission(aiReply).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    audioMotorola.currentTime = 0;
    audioMotorola.play().catch(() => {});
    ev.radioLogs.push(`<div style="margin-bottom: 6px; color: #ffcc00;">[${getSimulationTimeOnly()}] ${target.alias ? target.alias+" ("+kdrName+")" : radioVehicleLabel(kdrName)} ➔ ${currentCountyCallsign}:<br>"${safeReply}"</div>`);
    showIncomingEventRadio(evId);
    saveSimulationState();
}

function safeSetElementText(id, text) {
    if(id==='cpr-desc'&&!window.swdEngine)warning8(currentCPRData);
    const el = document.getElementById(id);
    if (el) el.innerText = text;
}

const callersMaleFirst = ["Jan", "Piotr", "Tomasz", "Michał", "Krzysztof", "Andrzej", "Paweł", "Marek", "Adam", "Łukasz", "Marcin", "Jakub", "Mateusz", "Wojciech", "Henryk", "Dawid", "Szymon", "Kamil", "Robert", "Rafał", "Jacek", "Grzegorz", "Dariusz", "Mariusz", "Zbigniew", "Sławomir", "Jarosław", "Mirosław", "Ryszard", "Tadeusz", "Artur", "Sebastian", "Patryk", "Damian", "Przemysław", "Maciej", "Bartosz", "Dominik", "Karol", "Filip", "Hubert", "Kacper", "Mikołaj", "Błażej", "Cezary", "Leszek", "Waldemar", "Roman", "Kazimierz", "Wiesław"];
const callersMaleLast = ["Kowalski", "Nowak", "Wiśniewski", "Wójcik", "Kowalczyk", "Kamiński", "Lewandowski", "Zieliński", "Szymański", "Woźniak", "Dąbrowski", "Kozłowski", "Jankowski", "Mazur", "Kwiatkowski", "Wojciechowski", "Krawczyk", "Kaczmarek", "Piotrowski", "Grabowski", "Zając", "Pawłowski", "Michalski", "Król", "Wieczorek", "Jabłoński", "Wróbel", "Nowakowski", "Majewski", "Olszewski", "Stępień", "Malinowski", "Jaworski", "Adamczyk", "Dudek", "Nowicki", "Pawlak", "Górski", "Witkowski", "Walczak", "Sikora", "Baran", "Rutkowski", "Michalak", "Szewczyk", "Ostrowski", "Tomaszewski", "Pietrzak", "Zalewski", "Wróblewski"];
const callersFemaleFirst = ["Anna", "Katarzyna", "Magdalena", "Agnieszka", "Małgorzata", "Krystyna", "Barbara", "Ewa", "Elżbieta", "Zofia", "Teresa", "Joanna", "Monika", "Danuta", "Natalia", "Karolina", "Marta", "Beata", "Dorota", "Halina", "Jadwiga", "Aleksandra", "Irena", "Alicja", "Paulina", "Justyna", "Renata", "Bożena", "Urszula", "Weronika", "Sylwia", "Agata", "Patrycja", "Izabela", "Aneta", "Emilia", "Ewelina", "Kinga", "Martyna", "Klaudia", "Dominika", "Julia", "Zuzanna", "Maja", "Hanna", "Oliwia", "Wiktoria", "Kamila", "Edyta", "Marzena"];
const callersFemaleLast = ["Kowalska", "Nowak", "Wiśniewska", "Wójcik", "Kowalczyk", "Kamińska", "Lewandowska", "Zielińska", "Szymańska", "Woźniak", "Dąbrowska", "Kozłowska", "Jankowska", "Mazur", "Kwiatkowska", "Wojciechowska", "Krawczyk", "Kaczmarek", "Piotrowska", "Grabowska", "Zając", "Pawłowska", "Michalska", "Król", "Wieczorek", "Jabłońska", "Wróbel", "Nowakowska", "Majewska", "Olszewska", "Stępień", "Malinowska", "Jaworska", "Adamczyk", "Dudek", "Nowicka", "Pawlak", "Górska", "Witkowska", "Walczak", "Sikora", "Baran", "Rutkowska", "Michalak", "Szewczyk", "Ostrowska", "Tomaszewska", "Pietrzak", "Zalewska", "Wróblewska"];

function generateRandomPolishCaller() {
    const isFemale = Math.random() < 0.48;
    const first = isFemale ? callersFemaleFirst[Math.floor(Math.random() * callersFemaleFirst.length)] : callersMaleFirst[Math.floor(Math.random() * callersMaleFirst.length)];
    const last = isFemale ? callersFemaleLast[Math.floor(Math.random() * callersFemaleLast.length)] : callersMaleLast[Math.floor(Math.random() * callersMaleLast.length)];
    const prefixes = ["50", "51", "53", "57", "60", "66", "69", "72", "78", "79", "88"];
    const numStr = `${prefixes[Math.floor(Math.random() * prefixes.length)]}${Math.floor(Math.random() * 9000000 + 1000000)}`;
    return `${first} ${last} (tel. ${numStr.slice(0, 3)}-${numStr.slice(3, 6)}-${numStr.slice(6, 9)})`;
}

// Geometria dróg ekspresowych pobierana jest z OSM WYŁĄCZNIE wewnątrz granicy
// administracyjnej powiatu lubelskiego. Nie losujemy punktów w promieniu kilku km od S-ki.
const expresswayRoadGeometryCache = new Map();

function getSegmentLengthMeters(a, b) {
    const lat = (Number(a[1]) + Number(b[1])) / 2;
    const dx = (Number(b[0]) - Number(a[0])) * 111320 * Math.cos(lat * Math.PI / 180);
    const dy = (Number(b[1]) - Number(a[1])) * 111320;
    return Math.hypot(dx, dy);
}

async function loadLubelskiExpresswaySegments() {
    const cacheKey = 'powiat-lubelski-expressways-v2';
    if (expresswayRoadGeometryCache.has(cacheKey)) return expresswayRoadGeometryCache.get(cacheKey);
    const geometryPromise = (async () => {
        // admin_level=6 oznacza granicę powiatu w polskim OSM.
        const query = '[out:json][timeout:14];(rel["boundary"="administrative"]["admin_level"="6"]["name"~"(?i)powiat lubelski"];rel["boundary"="administrative"]["admin_level"="6"]["name"="Lublin"];);map_to_area->.county;way(area.county)["highway"~"^(motorway|trunk)$"]["ref"~"S(12|17|19)"]->.roads;(.roads;way(around.roads:90)["highway"~"^(motorway_link|trunk_link|service)$"];way(around.roads:65)["barrier"="noise_barrier"];way(around.roads:30)["bridge"];node(around.roads:120)["man_made"="surveillance"];node(around.roads:100)["barrier"~"^(gate|lift_gate|swing_gate)$"];);out tags geom;nwr["amenity"="fuel"](51.183,22.427,51.197,22.444);out center;';
        for (const endpoint of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8500);
            try {
                const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
                    signal: controller.signal, cache: 'force-cache'
                });
                if (!response.ok) continue;
                const data = await response.json();
                const segments=graph822(data);
                if(segments.length)return segments;
            } catch (e) {
            } finally {
                clearTimeout(timeoutId);
            }
        }
        return [];
    })();
    expresswayRoadGeometryCache.set(cacheKey, geometryPromise);
    geometryPromise.then(x=>{if(!x.length)expresswayRoadGeometryCache.delete(cacheKey);});
    return geometryPromise;
}

function getNearestCountyLocality(lat, lng) {
    let nearest = null;
    for (const [town, coords] of Object.entries(gpsCoords || {})) {
        if (!Array.isArray(coords) || coords.length < 2) continue;
        const administrativeInfo = String(locationsDatabase[town] || '').toLocaleLowerCase('pl-PL');
        if (administrativeInfo.includes('miasto na prawach powiatu lublin')) continue;
        const dLat = (Number(coords[0]) - lat) * 111320;
        const dLng = (Number(coords[1]) - lng) * 111320 * Math.cos(lat * Math.PI / 180);
        const distance = Math.hypot(dLat, dLng);
        if (!nearest || distance < nearest.distance) nearest = { town, distance };
    }
    return nearest?.town || (COUNTY_PROFILES[currentCountyId]?.defaultTown || 'Lublin');
}

// Pamięć lokalizacji pozostaje częścią zapisu służby.
function freshExpressPoint(lat,lng,radius=1.2){
 const near=e=>Number.isFinite(e.lat)&&haversineKm(lat,lng,e.lat,e.lng)<radius;
 return !events.some(e=>e.status==='ACTIVE'&&near(e))&&!(regional.roads822||[]).slice(-15).some(near);
}
function bear822(a,b){return (360+Math.atan2((b[1]-a[1])*Math.cos(a[0]*Math.PI/180),b[0]-a[0])*180/Math.PI)%360}
function angle822(a,b){return Math.abs((a-b+540)%360-180)}
const mop822=[
 ['Radawiec','11+700',51.1914,22.4350,'Rzeszów'],
 ['Zemborzyce','11+950',51.1889,22.4354,'Lublin']
];
function km822(m){return Math.floor(m/1000)+'+'+String(Math.round(m)%1000).padStart(3,'0')}
function graph822(data){
 const ways=data.elements.filter(w=>w.geometry?.length>1&&w.tags),links=[],all=[],back=new Map(),next=new Map();
 const features=ways.filter(w=>w.tags.barrier==='noise_barrier'||w.tags.bridge&&w.tags.bridge!=='no'||w.tags.highway==='service');
 for(const w of ways){
  const t=w.tags;
  if(!/^(motorway|trunk)(_link)?$/.test(t.highway))continue;
  const pts=w.geometry.map(p=>[p.lat,p.lon]);if(t.oneway==='-1')pts.reverse();
  const link=t.highway.endsWith('_link'),roads=[...new Set((t.ref||'').replace(/ /g,'').match(/S(?:12|17|19)\b/g)||[])].sort();
  if(!roads.length&&!link)continue;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],len=1000*haversineKm(...a,...b);
   if(!(len>0&&len<3000))continue;
   const seg={a,b,len,roads,bridge22:t.bridge&&t.bridge!=='no'||Number(t.layer)>0,bearing:bear822(a,b),dest:t.destination?.split(';')[0]?.trim(),id:w.id+'-'+i};
   if(link){links.push(seg);continue}
   all.push(seg);back.set(String(b),seg);next.set(String(a),seg);
  }
 }
 for(const s of all){
  s.prev=back.get(String(s.a));s.next=next.get(String(s.b));
  if(!s.prev?.roads.some(x=>s.roads.includes(x)))s.prev=null;
  if(!s.next?.roads.some(x=>s.roads.includes(x)))s.next=null;
 }
 for(const link of links){
  const exit=back.get(String(link.a)),merge=next.get(String(link.b)),road=exit||merge;
  if(!road)continue;
  link.roads=road.roads;link.kind=exit?'exit':'merge';link.main=road;all.push(link);
 }
 // Pikietaż tylko wzdłuż tej samej jezdni, bez ekstrapolacji w linii prostej.
 for(const [road,,town,km,lat,lng,direction] of patrolPoints89){
  const sign=/Warszawa|Sławinek/.test(direction)?-1:1;
  let best=null,dist=.035;
  for(const s of all){
   if(s.kind||!s.roads.includes(road)||angle822(s.bearing,road==='S19'?(sign>0?180:0):(sign>0?90:270))>78)continue;
   const f=project822(s,[lat,lng]),d=haversineKm(...at822(s,f),lat,lng);
   if(d<dist){best=s;dist=d}
  }
  if(!best)continue;
  const base=Number(km.replace('+',''))-sign*best.len*project822(best,[lat,lng]);
  for(const dir of ['next','prev']){
   let s=best,m=base,d=0;
   while(s&&d<12500&&s.roads.includes(road)){
    if(!s.anchor||d<s.anchor.d)s.anchor={m,d,sign,road};
    const n=s[dir];if(!n||n===best)break;
    const dx=dir==='prev'?-n.len:s.len;m+=dx*sign;d+=Math.abs(dx);s=n;
   }
  }
 }
 all.features=features;index22(all,data);
 all.fuel=(data.elements||[]).filter(o=>o.tags?.amenity==='fuel').map(o=>o.center||o).filter(p=>p.lat&&p.lon);
 return all;
}
function project822(s,p){
 const dx=(s.b[1]-s.a[1])*.63,dy=s.b[0]-s.a[0];
 return Math.max(0,Math.min(1,((p[1]-s.a[1])*.63*dx+(p[0]-s.a[0])*dy)/(dx*dx+dy*dy||1)));
}
function at822(s,t){return s.a.map((v,i)=>v+(s.b[i]-v)*t)}
function town822(lat,lng){
 const first=getNearestCountyLocality(lat,lng);
 let min=.7,match=first;
 for(const [city,center] of Object.entries(gpsCoords)){
  if(city!=='Lublin'&&(!Array.isArray(center)||haversineKm(...center,lat,lng)>5))continue;
  for(const a of PRG_ADDRESS_DATA[city]||[]){
   if(Math.abs(a[2]-lat)>.007||Math.abs(a[3]-lng)>.011)continue;
   const d=haversineKm(lat,lng,a[2],a[3]);if(d<min){match=city;min=d}
  }
 }
 return match;
}
function local822(s,t,net,extras=true){
 const [lat,lng]=at822(s,t),main=s.main||s,road=main.anchor?.road||s.roads[0];
 const sign=main.anchor?.sign||(road==='S19'&&!main.roads.includes('S12')&&!main.roads.includes('S17')?(main.b[0]<main.a[0]?1:-1):(main.b[1]>main.a[1]?1:-1));
 const target=(road==='S19'&&!main.roads.includes('S12')&&!main.roads.includes('S17'))?(sign>0?'Kraśnik':'Lublin Sławinek'):(sign>0?(lng<22.44?'Lublin':'Piaski'):'Warszawa');
 const direction=(s.dest||target).replace(/[<>&]/g,'').slice(0,65);
 const m=!s.kind&&s.anchor&&Math.round(s.anchor.m+s.len*t*sign);
 const value=m>0?km822(m):'';
 const near=patrolPoints89.find(a=>s.roads.includes(a[0])&&haversineKm(lat,lng,a[4],a[5])<.3);
 const p={lat,lng,town:near?.[2]||town822(lat,lng),road,area:s.roads.join('/'),kmMark:value,direction,bearing:s.bearing,kind:s.kind||'road',estimate:!!value,seg:s.id,frac:t};
 if(extras&&!s.kind){
  for(const w of net.features||[]){
   if(w.id===Number(s.id.split('-')[0]))continue;
   const limit=w.tags.barrier?55:w.tags.highway==='service'?85:14;
   const g=w.geometry;
   if(!g.some(pt=>Math.abs(pt.lat-lat)<.004&&Math.abs(pt.lon-lng)<.006))continue;
   for(let i=1;i<g.length;i++){
    const seg={a:[g[i-1].lat,g[i-1].lon],b:[g[i].lat,g[i].lon]};
    const d=haversineKm(lat,lng,...at822(seg,project822(seg,[lat,lng])))*1000;
    if(d>limit)continue;
    if(w.tags.barrier==='noise_barrier')p.screen=true;
    
    else if(w.tags.highway==='service'&&d>8&&Math.abs(angle822(s.bearing,bear822(seg.a,seg.b))-90)>55)p.service=true;
    break;
   }
  }
 }
 return extras?equip22(p,net):p;
}
let net822=[],retry822=0;
async function pickRandomExpresswayLocationInCounty(mainOnly=false){
 if(!net822.length&&Date.now()>retry822){
  retry822=Date.now()+180000;
  const loading=loadLubelskiExpresswaySegments().then(data=>{net822=data});
  let timer;try{await Promise.race([loading,new Promise(resolve=>{timer=setTimeout(resolve,2200)})])}finally{clearTimeout(timer)}
 }
 const ok=p=>getJRGForCoordinates(p.lat,p.lng)&&resolveTownKey(p.town)&&freshExpressPoint(p.lat,p.lng);
 if(!mainOnly&&Math.random()<.16){
  const options=mop822.map(([name,kmMark,lat,lng,direction])=>({name,kmMark,lat,lng,direction,road:'S19',area:'S19',town:getNearestCountyLocality(lat,lng),kind:'mop',fuel:net822.fuel?.some(pt=>haversineKm(lat,lng,pt.lat,pt.lon)<.35&&(name==='Radawiec'?pt.lon<22.4352:pt.lon>22.4352))})).filter(ok);
  if(options.length)return outingPick(options);
 }
 if(!mainOnly&&net822.crossings?.length&&Math.random()<.17){
  const pool=net822.crossings.filter(x=>freshExpressPoint(...at822(x.s,x.f)));
  if(pool.length){const {s,f}=outingPick(pool),p=local822(s,f,net822);if(ok(p))return p}
 }
 const link=!mainOnly&&Math.random()<.21;
 for(const useLink of link?[true,false]:[false]){
  const pool=net822.filter(s=>!!s.kind===useLink),total=pool.reduce((a,x)=>a+x.len,0);
  if(!total)continue;
  for(let i=0;i<80;i++){
   let n=Math.random()*total;
   const s=pool.find(x=>(n-=x.len)<=0)||pool.at(-1),t=Math.random(),[lat,lng]=at822(s,t);
   if(!freshExpressPoint(lat,lng)||!getJRGForCoordinates(lat,lng))continue;
   const p=local822(s,t,net822);if(ok(p))return p;
  }
 }
 const list=patrolPoints89.map(fixed822).filter(ok);return list.length?outingPick(list):null;
}
function fixed822([road,area,town,kmMark,lat,lng,direction]){
 const bearing=road==='S19'?(direction==='Kraśnik'?190:10):direction==='Warszawa'?280:100;
 return {road,area,town,kmMark,lat,lng,direction,bearing,kind:'road'};
}
let cprBusy=false;
// Adres jest punktem dojazdu do pożaru obok posesji. Nigdy nie zmieniamy miasta na powiat.
const grassStreets=['Zadębie','Tadeusza Grodzickiego','Łysakowska','Pliszczyńska'];
const grassAddressPools=new WeakMap();
function grassAddress(city,street){
 const rows=PRG_ADDRESS_DATA[city];
 if(!rows?.length)return null;
 let index=grassAddressPools.get(rows);
 if(!index){
   index=new Map();
   for(const row of rows){
     const key=city==='Lublin'&&grassStreets.includes(row[0])?row[0]:'';
     if(!index.has(key))index.set(key,[]);
     index.get(key).push(row);
   }
   grassAddressPools.set(rows,index);
 }
 const pool=index.get(street);
 if(!pool?.length)return null;
 const start=Math.floor(Math.random()*pool.length);
 const recent=prgRecent.get(city)||[];
 for(let n=0;n<pool.length;n++){
   const row=pool[(start+n)%pool.length];
   if(n<Math.min(10,pool.length-1)&&recent.includes(row))continue;
   if(!getJRGForCoordinates(row[2],row[3]))continue;
   prgRecent.set(city,[...recent,row].slice(-30));
   return {city,base:row[0],street:prgAddress(row),lat:row[2],lng:row[3]};
 }
 return null;
}
function grassLocation(city,county){
 const roll=Math.random();
 if(city==='Lublin')return grassAddress(city,roll<.9?outingPick(grassStreets):'');
 const district=t=>/^gm\. (Wólka|Niemce|Garbów),/.exec(locationsDatabase[t])?.[1];
 const area=roll<.4?'Wólka':roll<.8?'Niemce':roll<.92?'Garbów':undefined;
 const towns=county.filter(t=>district(t)===area);
 if(!towns.length)return null;
 const start=Math.floor(Math.random()*towns.length);
 for(let i=0;i<towns.length;i++){
    const point=grassAddress(towns[(start+i)%towns.length],'');
    if(point)return point;
 }
 return null;
}
function grassFire(item){
 return /\btraw(?:a|y|ę|ie|ami|ach)?\b|nieużytk/iu.test(item.desc)&&!['field','forest','water','river','pond','bridge'].includes(terrainKind(item));
}

async function simulateIncomingCPR(){
    if(cprBusy||currentCPRData)return;
    cprBusy=true;
    try{await createIncomingCPR()}finally{cprBusy=false}
}
async function createIncomingCPR(retries=2) {
    // Okno pokazujemy od razu, równolegle z generowaniem treści CPR.
    // Dzięki temu dłuższe zapytanie AI/geokodowanie nie pozostawia samego dźwięku bez formatki.
    const incomingModal = document.getElementById('cpr-modal');
    if (incomingModal) {
        incomingModal.style.display = 'flex';
        incomingModal.style.visibility = 'visible';
        incomingModal.style.opacity = '1';
        incomingModal.style.position = 'fixed';
        incomingModal.style.top = '54px';
        incomingModal.style.right = '18px';
        incomingModal.style.left = 'auto';
        incomingModal.style.zIndex = '99999';
        safeSetElementText('cpr-id', 'Przyjmowanie zgłoszenia...');
        safeSetElementText('cpr-city', 'Ustalanie lokalizacji');
        safeSetElementText('cpr-street', '');
        safeSetElementText('cpr-caller', 'Łączenie z operatorem 112...');
        safeSetElementText('cpr-desc', 'Trwa pobieranie treści zgłoszenia z CPR.');
    }
    const newCprId = `WCPR-2026-${cprCounter++}`;
    if(currentCountyId==='opolski')return incomingOpole(newCprId);
    if(currentCountyId==='lubelski'&&retries===2&&!isStormWeather()&&Math.random()<.055&&venue822(newCprId))return;
    if(currentCountyId==='lubelski'&&retries===2&&!isStormWeather()&&Math.random()<.13&&await generate90(newCprId))return;
    if(currentCountyId==='lubelski'&&retries===2&&Math.random()<.09&&await patrol89(newCprId))return;
    if(generateRelatedCPR(newCprId)){shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();saveSimulationState();return}
    
    // --- 1. POBRANIE MIEJSCOWOŚCI WYŁĄCZNIE DLA AKTUALNEGO POWIATU ---
    const currentProfile = COUNTY_PROFILES[currentCountyId] || {};
    const validTowns = (typeof townsList !== 'undefined' && Array.isArray(townsList))
        ? townsList.filter(t => locationsDatabase[t] && PRG_ADDRESS_DATA[t]?.length)
        : [];

    // Rozkład CPR: Lublin 70%, cały powiat lubelski 30%.
    const normalizeTownName = name => String(name || '')
        .normalize('NFD')
        .replace(/[łŁ]/g, 'l')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/gi, ' ')
        .trim()
        .toLowerCase();

    const lublinCityTowns = validTowns.filter(t =>
        normalizeTownName(t) === 'lublin' ||
        String(locationsDatabase[t] || '').toLocaleLowerCase('pl-PL').includes('miasto na prawach powiatu lublin')
    );
    const belzyceTowns = validTowns.filter(t => normalizeTownName(t) === 'belzyce');
    // Bychawa ma być osobną pulą wyłącznie dla miasta, a nie dla wsi gminy Bychawa.
    // Klucz miasta jest dokładny; pozostałe miejscowości powiatu trafiają do puli ogólnej.
    const bychawaCityKey = validTowns.find(t =>
        normalizeTownName(t) === 'bychawa' && normalizeTownName(getTownBaseName(t)) === 'bychawa'
    );
    const bychawaTowns = bychawaCityKey ? [bychawaCityKey] : [];
    const countyTowns = validTowns.filter(t => !lublinCityTowns.includes(t));
    const weightedTownPools = [
        { towns: lublinCityTowns, weight: 70 },
        { towns: countyTowns, weight: 30 }
    ].filter(pool => pool.towns.length > 0);

    let randomTown;
    if (weightedTownPools.length > 0) {
        const totalAvailableWeight = weightedTownPools.reduce((sum, pool) => sum + pool.weight, 0);
        let roll = Math.random() * totalAvailableWeight;
        let selectedPool = weightedTownPools[weightedTownPools.length - 1];
        for (const pool of weightedTownPools) {
            roll -= pool.weight;
            if (roll < 0) {
                selectedPool = pool;
                break;
            }
        }
        randomTown = selectedPool.towns[Math.floor(Math.random() * selectedPool.towns.length)];
    } else {
        randomTown = currentProfile.defaultTown || 'Lublin';
    }
    if (isStormWeather() && activeWeatherEpisode?.startGame) {
        const zone = stormZone();
        const local = validTowns.filter(t=>normalizeRadioText(locationsDatabase[t]+' '+t).includes(zone));
        if(local.length && Math.random()<0.8) randomTown=local[Math.floor(Math.random()*local.length)];
    }
    // Zdarzenia ekspresowe trafiają do tej samej kolejki CPR co zwykłe,
    // ale korzystają z osobnej puli opisów. Lokalizacja jest losowana
    // z rzeczywistej geometrii S12/S17/S19 wewnątrz granicy powiatu lubelskiego.
    // Jeśli mapa nie zwróci geometrii, nie tworzymy fałszywego zdarzenia obok drogi.
    let expresswayLocation = null;
    if (currentCountyId === 'lubelski' && Math.random() < 0.12) {
        const mappedRoad=await pickRandomExpresswayLocationInCounty();
        if(mappedRoad){
          if(mappedRoad.kind==='road'&&!mappedRoad.screen&&!mappedRoad.bridge&&!mappedRoad.service&&Math.random()<.30)expresswayLocation=mappedRoad;
          else if(await patrol89(newCprId,mappedRoad))return;
        }
    }
    const isExpresswayEvent = !!expresswayLocation;
    if (expresswayLocation) randomTown = resolveTownKey(expresswayLocation.town) || expresswayLocation.town;

    const winterConditions = currentWeather && currentWeather.season === 'Zima';
    // Zimą częściej pojawiają się miejscowe zagrożenia drogowe i atmosferyczne.
    const activeSeason = currentWeather?.season || getSeasonInfo(getSimulationClockParts().date).name;
    const fireChance = activeSeason === 'Wiosna' ? 0.55 : (activeSeason === 'Lato' ? 0.50 : 0.45);
    const chosenType = Math.random() < fireChance ? 'P' : 'MZ';

    // --- 2. POBRANIE ULIC DLA WYLOSOWANEJ MIEJSCOWOŚCI ---
    const streetsObj = (typeof realStreetsByTown !== 'undefined') ? realStreetsByTown : {};
    const townStreets = streetsObj[randomTown] || [];
    let baseStreet = "";
    if (Array.isArray(townStreets) && townStreets.length > 0) {
        const rawS = townStreets[Math.floor(Math.random() * townStreets.length)];
        if (rawS && typeof rawS === 'string' && !rawS.includes('undefined')) {
            baseStreet = rawS.trim();
        }
    }
    const houseNum = 1; // placeholder only; final address always comes from PRG
    let verifiedStreetAddress = baseStreet ? `${baseStreet} ${houseNum}` : `${houseNum}`;

    // Rejon zostanie wyznaczony po ustaleniu współrzędnych zdarzenia.

    safeSetElementText('cpr-id', newCprId);
    safeSetElementText('cpr-city', randomTown);
    safeSetElementText('cpr-street', 'Ustalanie adresu…');
    safeSetElementText('cpr-caller', "Łączenie z operatorem 112...");
    safeSetElementText('cpr-desc', "");

    let chosenTemplate;
    let incidentClassification;
    let isMonitoringEvent = retries>0 && chosenType === 'P' && !isExpresswayEvent && !isStormWeather() && Math.random() < 0.08;
    const weatherCall87=isStormWeather() && !isExpresswayEvent && Math.random()<.80; if(weatherCall87){
        // Podczas burzy nie generujemy pożarów traw, pól ani lasów.
        // Większość zgłoszeń to MZ; rzadziej pożar budynku po możliwym uderzeniu pioruna.
        const stormFire = chosenType === 'P'&&activeWeatherEpisode?.kind==='burza';
        const stormType = stormFire ? 'P' : 'MZ';
        const stormTemplates = stormFire ? [
            { desc: 'Zgłoszenie pożaru poddasza budynku mieszkalnego. Zgłaszający podejrzewa, że wcześniej w dach uderzył piorun; widoczny jest dym.', subtype: 'P - Obiekty mieszkalne' },
            { desc: 'Po silnym wyładowaniu atmosferycznym pojawił się dym z dachu budynku gospodarczego. Nie ma potwierdzenia, czy doszło do bezpośredniego uderzenia pioruna.', subtype: 'P - Obiekty gospodarcze i inne rolnicze' },
            { desc: 'Po uderzeniu pioruna zgłoszono pożar instalacji na poddaszu budynku. Osoby zgłaszające opuściły obiekt.', subtype: 'P - Obiekty mieszkalne' }
        ] : [
            { desc: 'Silny wiatr powalił drzewo na jezdnię. Przejazd jest zablokowany, nie ma informacji o osobach poszkodowanych.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Zgłoszono zerwanie przewodów energetycznych, które leżą na ziemi w pobliżu drogi. Nie wiadomo, czy przewody są pod napięciem.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Po gwałtownej burzy uszkodzona została część pokrycia dachowego. Elementy dachu mogą spaść na chodnik.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Woda opadowa zalewa posesję i wdziera się do pomieszczeń piwnicznych budynku mieszkalnego.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Na skutek intensywnych opadów zalana została ulica, woda utrudnia przejazd samochodów.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Zgłoszono zalanie kilku posesji po gwałtownych opadach. Poziom wody nadal się podnosi.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Duży konar spadł na zaparkowany samochód podczas silnego wiatru. Nie ma potwierdzenia, czy ktoś znajduje się w pojeździe.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Po wyładowaniu atmosferycznym doszło do uszkodzenia urządzeń elektrycznych w budynku. Zgłaszający obawia się zwarcia.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Silny wiatr zerwał fragment elewacji i obluzował elementy mocowania na wysokości. Istnieje ryzyko ich spadnięcia.', subtype: 'MZ - Budowlane' },
            { desc: 'Woda opadowa zebrała się pod wiaduktem i unieruchomiła samochód. Kierowca oczekuje na pomoc.', subtype: 'MZ - Atmosferyczne' },
            { desc: 'Po burzy na jezdni leżą połamane gałęzie i konary, ruch odbywa się z utrudnieniami.', subtype: 'MZ - Atmosferyczne' }
        ];
        let stormAiTemplate = null;
        if(activeWeatherEpisode?.kind==='deszcz')stormTemplates.splice(0,stormTemplates.length,...stormTemplates.filter(o=>/zalan|woda/i.test(o.desc)));
        if (activeWeatherEpisode?.kind==='burza'&&Math.random() < 0.25) stormAiTemplate = await generateAIEventTemplate(stormType, randomTown);
        const stormAiDesc = String(stormAiTemplate?.desc || '');
        const forbiddenStormFire = stormType === 'P' && (
            /traw|pól|pole|las|nieużyt|upraw|zboż/i.test(stormAiDesc) ||
            /Trawy, torfowiska, lasy, pola, stogi/i.test(String(stormAiTemplate?.subtype || ''))
        );
        const stormRelatedAI = /burz|wiatr|wichur|ulew|deszcz|opad|zalew|zalani|podtop|powalon|drzew|konar|przewod|energetycz|dach|piorun|wyładow|woda|gałęz|elewacj|wiadukt/i.test(stormAiDesc);
        if (stormAiTemplate && stormRelatedAI && !forbiddenStormFire) {
            chosenTemplate = stormAiTemplate;
        } else {
            chosenTemplate = stormTemplates[Math.floor(Math.random() * stormTemplates.length)];
        }
        incidentClassification = { type: stormType, subtype: chosenTemplate.subtype };
    } else if (isExpresswayEvent) {
        // Na ekspresówkach większość zgłoszeń pochodzi z przygotowanej puli zdarzeń drogowych.
        // Mniejsza część jest tworzona przez AI, z uwzględnieniem aktualnej pogody i realiów S12/S17/S19.
        const highwayAIChance = 0.25;
        let highwayAI = null;
        let highwayType = 'MZ';
        if (Math.random() < highwayAIChance) {
            highwayType = chosenType;
            highwayAI = await generateAIEventTemplate(
                highwayType,
                randomTown,
                `LOKALIZACJA: zdarzenie ma miejsce BEZPOŚREDNIO na drodze ekspresowej S12/S17/S19 w powiecie lubelskim. Opis musi dotyczyć jezdni, pasa awaryjnego, węzła, pojazdu lub infrastruktury ekspresówki. Nie generuj zdarzeń z pól, posesji ani dróg lokalnych. Preferuj kolizje i wypadki adekwatne do aktualnej pogody: zimą gołoledź/śnieg, podczas deszczu mokra nawierzchnia i aquaplaning, we mgle ograniczona widoczność, podczas silnego wiatru przeszkody na jezdni. Nie przesadzaj z liczbą poszkodowanych i nie zakładaj ich bez informacji.`
            );
        }
        const highwayAIValid = highwayAI && /samoch|pojazd|ciężar|ciągnik|naczep|jezdni|pasie|barier|węź|ekspres|koliz|wypad|zderz|mgł|śnieg|oblodz|deszcz|wiatr|gałęz|przyczep/i.test(highwayAI.desc);
        const highwayCondition = String(currentWeather?.condition || '').toLocaleLowerCase('pl-PL');
        let weatherHighwayPattern = null;
        if (/śnieg|śnieży|zamieć|oblodz|gołoledź|mróz/i.test(highwayCondition) || activeSeason === 'Zima') {
            weatherHighwayPattern = /śnieg|oblodz|ślisk|poślizg|zimow/i;
        } else if (/mgł/i.test(highwayCondition)) {
            weatherHighwayPattern = /mgł|ograniczon.*widocznoś/i;
        } else if (/deszcz|ulew|opad/i.test(highwayCondition)) {
            weatherHighwayPattern = /deszcz|ulew|mokrej nawierzchni|woda zalega|poślizg/i;
        } else if (/burz|wiatr|wichur/i.test(highwayCondition)) {
            weatherHighwayPattern = /wiatr|gałęz|przeszkod|przyczep/i;
        }
        const typeHighwayTemplates = expresswayEventTemplates.filter(item => item.type === chosenType && !/MOP|łącznic|zjeździe|ekran|nasyp|rowie|pasie rozdzielającym|prac drogowych|zabezpieczanego zdarzenia/i.test(item.desc));
        const weatherHighwayPool = weatherHighwayPattern
            ? typeHighwayTemplates.filter(item => weatherHighwayPattern.test(item.desc))
            : [];
        const collisionHighwayPool = typeHighwayTemplates.filter(item => /koliz|zderz|wypad|poślizg|uderzył/i.test(item.desc));
        let localHighwayTemplate;
        if (weatherHighwayPool.length && Math.random() < 0.72) {
            localHighwayTemplate = weatherHighwayPool[Math.floor(Math.random() * weatherHighwayPool.length)];
        } else if (collisionHighwayPool.length && Math.random() < 0.68) {
            localHighwayTemplate = collisionHighwayPool[Math.floor(Math.random() * collisionHighwayPool.length)];
        } else {
            localHighwayTemplate = typeHighwayTemplates[Math.floor(Math.random() * typeHighwayTemplates.length)] || expresswayEventTemplates[Math.floor(Math.random() * expresswayEventTemplates.length)];
        }
        chosenTemplate = highwayAIValid
            ? { ...highwayAI, type: highwayType }
            : localHighwayTemplate;
        incidentClassification = { type: chosenTemplate.type, subtype: chosenTemplate.subtype };
    } else if (isMonitoringEvent) {
        const monitoringNumber = Math.floor(Math.random() * 301) + 100;
        // Tylko rzeczywiste typy obiektów używane w monitoringu — bez bloków i stodół.
        const monitoringObjects = [
            { name: 'Centrum logistyczne', subtype: 'P - Obiekty magazynowe, place składowe' },
            { name: 'magazyn wysokiego składowania', subtype: 'P - Obiekty magazynowe, place składowe' },
            { name: 'obiekt handlowy', subtype: 'P - Instytucje, obiekty użyteczności publicznej' },
            { name: 'zakład produkcyjny', subtype: 'P - Obiekty produkcyjne, instalacje technologiczne' },
            { name: 'parking wielopoziomowy', subtype: 'P - Inne pożary' },
            { name: 'budynek użyteczności publicznej', subtype: 'P - Instytucje, obiekty użyteczności publicznej' }
        ];
        const selectedMonitoringObject = monitoringObjects[Math.floor(Math.random() * monitoringObjects.length)];
        const monitoringObject = selectedMonitoringObject.name;
        const monitoringCode = `P-${monitoringNumber}`;
        chosenTemplate = {
            desc: `Alarm z monitoringu pożarowego dla obiektu: ${monitoringNumber} [${monitoringCode}]\nObiekt: ${monitoringObject}\nOpis obiektu: ${monitoringCode}\nStrefa pożarowa: ${1+Math.floor(Math.random()*8)}`,
            subtype: selectedMonitoringObject.subtype
        };
        incidentClassification = { type: 'P', subtype: chosenTemplate.subtype };
    } else {
        const urban = lublinCityTowns.includes(randomTown) || belzyceTowns.includes(randomTown) || bychawaTowns.includes(randomTown);
        const ruralOnly = /gospodarstw|stodoł|obora|pastwisk|kombajn|prasa rolnicz|ciągnik rolnicz|suszarnia zbóż|za wsią|skraju lasu|ściernisk|torfowisk|droga gminna|krowa|ambona myśliwska/i;
        const cityOnly = /trolejbus|komunikacji miejskiej|przejścia podziemnego|parkingu podziemnym|bloku|kamienic|rondzie|dworcu autobusowym|szpitala|lotnisk|lokomotyw|bocznic/i;
        const suitable = item => incidentMatchesWeather(item, activeSeason) &&
            !(urban && ruralOnly.test(item.desc)) && !(!urban && cityOnly.test(item.desc)) &&
            !(activeSeason === 'Zima' && /traw|ściernisk|nieużyt|trzcin|torfow|żniw/i.test(item.desc)) &&
            !(activeSeason !== 'Lato' && /żniw|kombajn|prasa rolnicz/i.test(item.desc));
        const own = (cprEventTemplates[chosenType] || []).filter(suitable);
        const extra = [...(regionalExtraTemplates[urban?'city':'rural'][chosenType] || []), ...(assistantEventTemplates[chosenType] || [])].filter(suitable);
        const useExtra = nextCprExtra();
        const group = chosenType==='P'?'P':Math.random()<0.55?'D':'L';
        const inGroup = item=>group==='P'||isRoadCall(item)===(group==='D');
        const custom=dispatchScenarios.filter(x=>x.group===group&&suitable(x)
            && !(urban && /na polu|prac polowych|rolnika|rolnicz|młodnik|suszarn|stogu/i.test(x.desc))
            && !(activeSeason==='Zima' && /szerszeni|stogu|młodnik/i.test(x.desc)));
        const regular=own.filter(inGroup), other=extra.filter(inGroup);
        const preferred = useExtra && other.length ? other :
            custom.length && (!regular.length||Math.random()<0.72) ? custom : regular.length?regular:other;
        chosenTemplate = pickCprWithoutRepeat(preferred.length ? preferred : (useExtra ? own : extra), activeSeason, chosenType);
        if (!chosenTemplate) chosenTemplate = chosenType === 'P' ? {desc:'Dym wydobywa się z budynku mieszkalnego.',subtype:'P - Obiekty mieszkalne'} : {desc:'Zderzenie dwóch samochodów, utrudnienia w ruchu.',subtype:'MZ - Kolizja'};

        incidentClassification = { type: chosenType, subtype: chosenTemplate.subtype };
    }

    // Weryfikacja końcowa niezależna od źródła scenariusza.
    if (!incidentMatchesWeather(chosenTemplate, activeSeason)) {
        const urban = lublinCityTowns.includes(randomTown);
        const fallback = incidentClassification.type === 'P'
            ? (isExpresswayEvent ? {desc:'Pożar samochodu na pasie awaryjnym.', subtype:'P - Środki transportu'} : {desc:urban ? 'Dym wydobywa się z mieszkania w budynku wielorodzinnym.' : 'Zgłoszono pożar w domu jednorodzinnym.', subtype:'P - Obiekty mieszkalne'})
            : (isExpresswayEvent ? {desc:'Zderzenie dwóch samochodów, jeden blokuje pas ruchu.', subtype:'MZ - Kolizja'} : {desc:urban ? 'Prośba o pomoc w otwarciu mieszkania, brak kontaktu z lokatorem.' : 'Kolizja dwóch pojazdów na drodze lokalnej.', subtype:urban ? 'MZ - Medyczne' : 'MZ - Kolizja'});
        chosenTemplate = fallback;
        incidentClassification.subtype = fallback.subtype;
    }
    if (!isExpresswayEvent && !isMonitoringEvent && !isStormWeather() && Math.random()<0.02) {
        const special = [{type:'P',subtype:'P - Obiekty magazynowe',desc:'Widoczny rozwinięty pożar hali magazynowej, pracownicy opuszczają obiekt.'},{type:'MZ',subtype:'MZ - Poszukiwanie osób zaginionych',desc:'Policja prosi o wsparcie w poszukiwaniu osoby zaginionej w okolicy.'},{type:'MZ',subtype:'MZ - Wypadek',desc:'Zderzenie kilku pojazdów, zgłaszający informuje o wielu osobach wymagających pomocy.'}];
        chosenTemplate=special[Math.floor(Math.random()*special.length)]; incidentClassification={type:chosenTemplate.type,subtype:chosenTemplate.subtype};
    }
    if(!isExpresswayEvent&&!isMonitoringEvent&&!isStormWeather()&&Math.random()<.018){const options=[{desc:'Policja prosi o przeszukanie akwenu w związku z zaginięciem osoby.',subtype:'MZ - Wodne'},{desc:'Zgłoszenie osoby w rzece, nie może wydostać się na brzeg.',subtype:'MZ - Wodne'},{desc:'Policja prosi o sprawdzenie stawu w związku z poszukiwaniami osoby zaginionej.',subtype:'MZ - Wodne'}];chosenTemplate=options[Math.floor(Math.random()*options.length)];incidentClassification={type:'MZ',subtype:chosenTemplate.subtype};}
    if(!isExpresswayEvent&&!isMonitoringEvent&&!isStormWeather()&&incidentClassification.type==='MZ'&&getSimulationClockParts().phase==='Noc'&&Math.random()<.06){
      chosenTemplate={desc:landingDescription(),subtype:'MZ - Pomoc PRM'};
      incidentClassification.subtype=chosenTemplate.subtype;
    }
    if(!isExpresswayEvent&&!isMonitoringEvent&&!isStormWeather()&&!landing(chosenTemplate.desc)){
       const appropriate=seasonalScenario(activeSeason,currentWeather?.condition,incidentClassification.type);
       if(appropriate){chosenTemplate=appropriate;incidentClassification.subtype=appropriate.subtype;}
    }
    if(!isMonitoringEvent&&incidentClassification.type==='MZ'&&isRoadCall(chosenTemplate)&&!landing(chosenTemplate.desc)&&Math.random()<.07){
       const types=['radiowozu','ambulansu'];
       if(randomTown==='Lublin'&&!isExpresswayEvent)types.push('autobusu komunikacji miejskiej');
       chosenTemplate={type:'MZ',group:'D',subtype:'MZ - Wypadek',desc:'Zderzenie '+outingPick(types)+' z samochodem osobowym. Zablokowany pas ruchu, zgłaszający nie zna liczby rannych.'};
       incidentClassification.subtype=chosenTemplate.subtype;
    }
    const grassPoint=currentCountyId==='lubelski'&&!isExpresswayEvent&&!isMonitoringEvent&&incidentClassification.type==='P'&&
        activeSeason!=='Zima'&&!isStormWeather()&&grassFire(chosenTemplate)?grassLocation(randomTown,countyTowns):null;
    if(grassPoint){
        randomTown=grassPoint.city;
        baseStreet=grassPoint.base;
        verifiedStreetAddress=grassPoint.street;
    }
    const kind=expresswayLocation?'':(grassPoint?'grass':terrainKind(chosenTemplate));
    let terrain=kind?await terrainLocation(randomTown,kind):null;
    if(!terrain&&['water','river','pond'].includes(kind)){const towns=lublinCityTowns.includes(randomTown)?lublinCityTowns:validTowns.filter(t=>!lublinCityTowns.includes(t)&&/Bychawa|Garbów|Jastków|Strzyżewice|Wólka|Niemce|Prawiedniki/i.test(t));for(const town of towns.sort(()=>Math.random()-.5).slice(0,3)){terrain=await terrainLocation(town,kind);if(terrain){randomTown=town;break;}}}
    if(kind&&!terrain){
        // Brak potwierdzonego terenu — wybierz zgłoszenie pasujące do adresu.
        const group=incidentClassification.type==='P'?'P':'L';
        const pool=dispatchScenarios.filter(x=>x.group===group&&incidentMatchesWeather(x, activeSeason)&&/budynek mieszkalny|mieszkanie/i.test(x.site)&&!terrainKind(x)&&!isRoadCall(x)&&!landing(x.desc));
        chosenTemplate=pool[Math.floor(Math.random()*pool.length)]||{desc:'Pomoc ZRM w zniesieniu pacjenta do karetki.',type:'MZ'};
        incidentClassification=inferIncidentClassification(chosenTemplate.desc,chosenTemplate.type||incidentClassification.type);
    }
    const onRoad = !!expresswayLocation || isRoadCall(chosenTemplate) || trafficScene(chosenTemplate);
    let roadNo=expresswayLocation?.road||'', kmMark=expresswayLocation?.kmMark||'';
    let mapped=terrain;
    if(!expresswayLocation&&!terrain){
        let result=null;
        if(onRoad){
            // Nie ograniczaj ruchu do głównych ulic. Pula całej sieci lokalnej.
            const roadPoint=await mappedLocation(randomTown,'',true,'');
            if(roadPoint)result={street:roadPoint.street,house:roadPoint};
        }else result=await verifiedLocation(randomTown,baseStreet,false,verifiedStreetAddress);
        if(!result){
            // Awaria mapy: użyj prawdziwego adresu PRG i zgodnego zgłoszenia,
            // zamiast umieszczać wypadek drogowy na posesji.
            const sameArea=lublinCityTowns.includes(randomTown)?lublinCityTowns:countyTowns;
            const alternatives=[randomTown,...sameArea.filter(t=>t!==randomTown).sort(()=>Math.random()-.5)];
            for(const town of alternatives){
                result=await verifiedLocation(town,'',false,'');
                if(result){randomTown=town;break;}
            }
            if(result){
                isMonitoringEvent=false;
                chosenTemplate=incidentClassification.type==='P'?{desc:'Zgłoszono dym wydobywający się z budynku mieszkalnego.',subtype:'P - Obiekty mieszkalne'}:{desc:'ZRM prosi o pomoc w zniesieniu pacjenta do karetki.',subtype:'MZ - Pomoc PRM'};
                incidentClassification.subtype=chosenTemplate.subtype;
            }
        }
        if(!result){
            if(retries>0&&!currentCPRData)return createIncomingCPR(retries-1);
            stopCprFormatkaAlarm();
            if(incomingModal)incomingModal.style.display='none';
            console.warn('CPR: brak wolnego zweryfikowanego adresu');
            return;
        }
        baseStreet=result.street;
        mapped=result.house;
    }
    if(mapped){
        verifiedStreetAddress=mapped.street;
        roadNo=mapped.ref||'';
        if(!terrain)rememberPoint(randomTown,verifiedStreetAddress,mapped);
    }
    // Nie przyjmuj błędnego punktu spoza obszaru mapy jako zdarzenia powiatowego.
    const finalLocation=mapped||expresswayLocation;
    const regionJrg=finalLocation?getJRGForCoordinates(finalLocation.lat,finalLocation.lng):'';
    if(!regionJrg){
        if(retries>0&&!currentCPRData)return createIncomingCPR(retries-1);
        stopCprFormatkaAlarm();
        if(incomingModal)incomingModal.style.display='none';
        console.warn('CPR: brak potwierdzonego rejonu JRG');
        return;
    }
    const roadName=roadNo?'drodze nr '+roadNo:!baseStreet?'drodze publicznej':/^(ul[.]|al[.]|alej)/i.test(baseStreet)?baseStreet:'ul. '+baseStreet;
    const streetForm=roadName.replace(/^(?:ul[.] )?Alej[ae] /i,'al. ').replace(/(sk|ck|zk)a$/i,'$1iej').replace(/(ow|n)a$/i,'$1ej');
    const generatedDesc = expandScenario(chosenTemplate,streetForm)+(grassPoint?' Wskazany adres to punkt dojazdu do terenu obok posesji.':'');
    const expresswayStreet = expresswayLocation
        ? `${expresswayLocation.road}, ${expresswayLocation.area}, kierunek ${expresswayLocation.direction}`
        : verifiedStreetAddress;

    const finalCaller = landing(generatedDesc)?'Dyspozytor medyczny':/Policja prosi/.test(generatedDesc)?'Dyżurny Policji':Math.random()<0.05 ? (Math.random()<0.5 ? "Dyżurny Policji" : "Dyspozytor medyczny") : generateRandomPolishCaller();

    // Zapisujemy JRG rejonu zawierającego punkt zdarzenia.
    currentCPRData = { 
        id: newCprId,
        scenario: !!chosenTemplate.group||isMonitoringEvent,
        monitoringAlarm:isMonitoringEvent,
        ...dispatchLocation(chosenTemplate,generatedDesc,roadNo,kmMark), 
        city: randomTown, 
        street: expresswayStreet, 
        type: incidentClassification.type, 
        subtype: incidentClassification.subtype, 
        desc: generatedDesc, 
        caller: finalCaller,
        jrg: regionJrg,
        isExpressway: !!expresswayLocation,
        road: expresswayLocation ? expresswayLocation.road : null,
        area: expresswayLocation ? expresswayLocation.area : null,
        direction: expresswayLocation ? expresswayLocation.direction : null,
        approximate:false,
        lat:(mapped||expresswayLocation).lat,
        lng:(mapped||expresswayLocation).lng
    };
    if(expresswayLocation){
      const p=expresswayLocation;
      if(/korku|zator|MOP|łącznic|zjeździe|ekran|nasyp|rowie|pasie rozdzielającym|prac drogowych|zabezpieczanego zdarzenia|zjeźd|węźle|kilometr|km |eCall/i.test(generatedDesc)||(regional.text822||[]).includes(generatedDesc)){
        await patrol89(newCprId,p);return;
      }
      const c=currentCPRData;
      c.street=[p.area,p.kmMark?'ok. km '+p.kmMark:'GPS '+p.lat.toFixed(5)+', '+p.lng.toFixed(5),'kierunek '+p.direction].join(', ');
      c.roadNo=p.area;c.kmMark=p.kmMark;c.raw822=generatedDesc;c.road822={...p,block:/nieprzejezd|zablokowan|oba pasy/.test(generatedDesc)};
      rememberRoad822(c);
    }
    if(isMonitoringEvent){prepMonitor8(currentCPRData);if(off90(currentCPRData)){currentCPRData=null;return createIncomingCPR(0)}}
    const original822={...currentCPRData};
    if(weatherCall87&&activeWeatherEpisode?.id)currentCPRData.wx87=activeWeatherEpisode.id;else if(currentCountyId==='lubelski')enrich813(currentCPRData);
    if(!cprPointFresh(currentCPRData.city,currentCPRData.street,currentCPRData.lat,currentCPRData.lng)){
       currentCPRData=original822;
    }
    rememberCprPoint(currentCPRData);
    if(!currentCPRData.dispatchKind&&!currentCPRData.monitoringAlarm)prepareLocation(currentCPRData,expresswayLocation?.approach);
    if(!currentCPRData.dispatchKind&&!currentCPRData.search&&!currentCPRData.isExpressway&&!monitoringCall(currentCPRData)&&!landing(currentCPRData.desc)&&
       !/Policj|Dyspozytor|monitoring/i.test(currentCPRData.caller)&&Math.random()<.22)open112(currentCPRData);
    updateMapMarkers();
    shiftStats.cprTotalGenerated++;
    startCprFormatkaAlarm();
    saveSimulationState();
    safeSetElementText('cpr-id', currentCPRData.id);
    safeSetElementText('cpr-city', currentCPRData.city);
    safeSetElementText('cpr-street', formatCprAddress(currentCPRData));
    safeSetElementText('cpr-caller', currentCPRData.caller);
    safeSetElementText('cpr-desc', currentCPRData.desc);

    // Wyświetl gotową formatkę CPR po wygenerowaniu zgłoszenia.
    const cprModal = document.getElementById('cpr-modal');
    if (cprModal) { cprModal.style.display = 'flex'; cprModal.style.visibility = 'visible'; cprModal.style.opacity = '1'; cprModal.style.position = 'fixed'; cprModal.style.top = '54px'; cprModal.style.right = '18px'; cprModal.style.left = 'auto'; cprModal.style.zIndex = '99999'; }
}

function minimizeCPR() {
    if (!currentCPRData) return;
    const modal = document.getElementById('cpr-modal');
    if(modal) modal.style.display = 'none';
    const bar = document.getElementById('minimized-bar');
    if(bar) {
        const item = document.createElement('div');
        item.className = 'minimized-item';
        item.innerHTML = `🚨 Zgłoszenie CPR (${currentCPRData.city}, ${currentCPRData.street})`;
        item.onclick = () => { const m = document.getElementById('cpr-modal'); if(m) m.style.display = 'flex'; item.remove(); };
        bar.appendChild(item);
    }
}

function acceptCPRToEvent() {
    if (!currentCPRData) return;
    shiftStats.cprAccepted++;
    // Po otwarciu karty zdarzenia alarm formatki CPR przestaje grać.
    stopCprFormatkaAlarm();
    if(currentCPRData.relatedId!=null&&(currentCPRData.attached||attachRelated(currentCPRData))){
      const id=currentCPRData.relatedId;closeCPR(true);currentCPRData=null;selectEvent(id);openRadioForEvent(id);saveSimulationState();return;
    }
    openNewEventModal();
    pendingExpresswayEventLocation = currentCPRData.isExpressway &&
        Number.isFinite(Number(currentCPRData.lat)) && Number.isFinite(Number(currentCPRData.lng))
        ? { lat: Number(currentCPRData.lat), lng: Number(currentCPRData.lng), road: currentCPRData.road, area: currentCPRData.area || '', direction: currentCPRData.direction || '' }
        : null;

    const inpRec = document.getElementById('inp-ev-received');
    const inpCity = document.getElementById('inp-ev-city');
    const inpReg = document.getElementById('inp-ev-region');
    const inpStreet = document.getElementById('inp-ev-street');
    const inpDesc = document.getElementById('inp-ev-desc');
    const inpJrg = document.getElementById('inp-ev-jrg');

    if (inpRec) inpRec.value = 'CPR';
    if (inpCity) inpCity.value = currentCPRData.city;
    if (inpReg) inpReg.value = locationsDatabase[currentCPRData.city] || '';
    
    let cleanStreet = (currentCPRData.street || "").replace(/undefined/gi, "").trim();
    if (inpStreet) inpStreet.value = cleanStreet;
    pendingCprPoint={...currentCPRData,street:cleanStreet};cardWarning8();

    
    let cleanDesc = (currentCPRData.desc || "").replace(/^(P|MZ|AF|CW|WG|BL|ZPR)\s*-\s*/i, "").trim();
    if (inpDesc) inpDesc.value = cleanDesc;
    fillLocationFields(currentCPRData);

    const acceptedJrg = autoSelectJRGByCity(
        currentCPRData.city, cleanStreet,
        currentCPRData.lat,
        currentCPRData.lng
    );
    for(const k of cprServices83(currentCPRData))servicesState[k]=true;serviceCount();
    if (inpJrg) updateEventJrgRegionDisplay(acceptedJrg);

    const incidentClassification = currentCPRData.isExpressway || currentCPRData.scenario
        ? { type: currentCPRData.type, subtype: currentCPRData.subtype }
        : inferIncidentClassification(currentCPRData.desc, currentCPRData.type);
    currentCPRData.type = incidentClassification.type;
    currentCPRData.subtype = incidentClassification.subtype;
    const selectedTypeRadio = document.querySelector(`input[name="ev-type"][value="${incidentClassification.type}"]`);
    if (selectedTypeRadio) selectedTypeRadio.checked = true;
    updateSubtypes(incidentClassification.type);
    const subtypeSelect = document.getElementById('inp-ev-subtype');
    if (subtypeSelect) subtypeSelect.value = existingSubtype(incidentClassification.subtype,currentCPRData.desc);

    const rawCaller = currentCPRData.caller || "";
    const namePart = rawCaller.split(' (tel.')[0] || "";
    const phoneMatch = rawCaller.match(/tel\.\s*([0-9\-]+)/);
    const callerParts = namePart.trim().split(' ');
    const lastNameVal = callerParts.length > 1 ? callerParts.pop() : '';
    const firstNameVal = callerParts.join(' ');

    const nameInp = document.getElementById('inp-caller-name');
    const surInp = document.getElementById('inp-caller-surname');
    const phoneInp = document.getElementById('inp-caller-phone');
    if (nameInp) nameInp.value = firstNameVal;
    if (surInp) surInp.value = lastNameVal;
    if (phoneInp && phoneMatch) phoneInp.value = phoneMatch[1];

    closeCPR(true);
    currentCPRData = null;
    saveSimulationState();
}

function closeCPR(accepted = false) {
    if (!accepted) stopCprFormatkaAlarm();
    if (!accepted && currentCPRData) {
        cancel112(currentCPRData.id);
        shiftStats.cprRefused++;
        const reason = prompt("Podaj powód odrzucenia/zamknięcia formatki CPR:", "Zgłoszenie niepotwierdzone / fałszywe") || "Inne";
        shiftStats.refusalReasons[reason] = (shiftStats.refusalReasons[reason] || 0) + 1;
        saveSimulationState();
    }
    const modal = document.getElementById('cpr-modal');
    if (modal) modal.style.display = 'none';
    if (!accepted) currentCPRData=null;
}

function formatMMSS(sec) {
    if (isNaN(sec) || sec < 0) return "Zabezpieczenie rejonu (PZR)";
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s} min`;
}

function toggleService(service) {
    if (!Object.prototype.hasOwnProperty.call(servicesState, service)) return;
    servicesState[service] = !servicesState[service];
    serviceCount();

}


function staffLimit(u){const n=typeof u==='string'?u:u?.name;return /^JRG\s*1\b/i.test(n)?17:/^JRG\s*(?:[2-6]\b|Bełżyce|Bychawa)/i.test(n)?8:0;}
function serviceDay(){
 return Date.parse(simClockBaseDate+'T00:00:00Z')/86400000+Math.floor((simClockSeconds-28800)/86400);
}
function staffShift(){return ((serviceDay()%3)+3)%3;}
// Kierownictwo JRG wg KM PSP Lublin. Grafik służby jest symulowany.
const jrgLeaders=[null,
 ['kpt. Sławomir Różycki','mł. bryg. Łukasz Mucha'],
 ['st. kpt. Grzegorz Kloc','mł. bryg. Dariusz Lis'],
 ['st. kpt. Grzegorz Ochniak','kpt. Paweł Dębowski'],
 ['st. kpt. Krzysztof Kobylarz','kpt. Kamil Wybrański'],
 ['mł. kpt. Piotr Lipiec','st. kpt. Damian Bednarczyk'],
 ['st. bryg. Ryszard Krzyszczak','bryg. Dariusz Pietras']
];
function leaderRole(j,deputy){
 return !deputy?'Dowódca':Number(j)===2?'p.o. zastępcy dowódcy':'Zastępca dowódcy';
}
function unitLeadership(j){
 return jrgLeaders[j].map((name,k)=>leaderRole(j,k)+' JRG '+j+' – '+name).join(' • ');
}
function dutyOfficer(){
 const day=serviceDay();
 const n=(Math.imul(day^(day>>>7),2654435761)>>>0)%10;
 const j=2+Math.floor(n/2);
 const name=jrgLeaders[j][n%2];
 return {name,j,label:name+' • '+leaderRole(j,n%2)+' JRG '+j};
}
function staffList(j,n){
 const rows=[];
 for(let k=2;k<n;k++){
  const i=180+staffShift()*61+(j===1?0:17+(j-2)*8)+k;
  rows.push((k<(j===1?7:5)?'Kierowca':'Ratownik')+' – '+staffFirst[i%24]+' '+staffLast[(Math.floor(i/24)+i*5)%23]);
 }
 return rows.join('<br>');
}
function staffCrew(v){return gearKind(v)?0:Math.max(1,Number(v.obsada)||6);}
function staffBusy(unit){const m=new Map();for(const e of events)for(const v of e.vehicles||[])if(v.unitName===unit&&['PREP','TRAVEL','ONSITE','RETURN'].includes(v.phase))m.set(v.id,Math.max(m.get(v.id)||0,staffCrew(v)));for(const p of plannedOutings)if(p.unit===unit&&['departed','returning'].includes(p.state)){const v=unitsPSP.find(u=>u.name===unit)?.vehicles.find(v=>v.id===p.vehicleId);if(v)m.set(v.id,Math.max(m.get(v.id)||0,staffCrew(v)));}return m;}
function staffFree(unit){return staffLimit(unit)-[...staffBusy(unit).values()].reduce((a,b)=>a+b,0);}
function staffValidate(list){
 const groups=new Map();
 for(const v of list){
   if(!staffLimit(v.unitName)||gearKind(v)||staffBusy(v.unitName).has(v.id))continue;
   if(!groups.has(v.unitName))groups.set(v.unitName,[]);
   groups.get(v.unitName).push(v);
 }
 for(const [unit,cars] of groups){
   const free=staffFree(unit),sum=cars.reduce((n,v)=>n+staffCrew(v),0);
   if(sum<=free)continue;
   if(staffLimit(unit)===8&&cars.length===3){
     const first=cars.find(v=>v.id.endsWith(']21')),heavy=cars.find(v=>v.id.endsWith(']25'));
     const donor=[first,heavy].find(v=>v&&staffCrew(v)>3);
     const third=cars.filter(v=>v!==first&&v!==heavy).at(-1);
     if(donor&&third&&sum-free===staffCrew(third)){
       donor.obsada=staffCrew(donor)-1;
       third.obsada=1;
       third.crewFrom=donor.id;
       continue;
     }
     if(donor&&third&&sum-free===1){
       donor.obsada=staffCrew(donor)-1;
       third.crewFrom=donor.id;
       continue;
     }
   }
   throw Error(unit+': brak dostępnej obsady (wolni: '+free+').');
 }
}
const staffFirst=['Michał','Paweł','Tomasz','Mateusz','Marcin','Łukasz','Piotr','Adam','Krzysztof','Rafał','Grzegorz','Daniel','Kamil','Bartosz','Robert','Artur','Damian','Marek','Adrian','Jakub','Karol','Wojciech','Jan','Maciej'];
const staffLast=['Wójcik','Mazurek','Król','Baran','Dąbrowski','Wrona','Nowicki','Krawczyk','Zając','Dudek','Lis','Kowalczyk','Wróbel','Szymański','Wilk','Maj','Nowak','Bąk','Sikora','Kaczmarek','Pawlak','Michalski','Olszewski'];
function staffCommander(code,shift=staffShift()){const m=String(code||'').match(/^(?:30)?([1-6])-(1[1-6])$/);if(!m)return '';if(+m[2]<=12)return jrgLeaders[m[1]][+m[2]-11];const i=(+m[1]-1)*6+(+m[2]-13)+shift*36+72;return (+m[2]===13?'mł. kpt.':+m[2]===14?'asp. sztab.':'st. asp.')+' '+staffFirst[i%staffFirst.length]+' '+staffLast[(i+Math.floor(i/24)*7)%staffLast.length];}
async function staffEdit(unit,index){const u=unitsPSP.find(x=>x.name===unit),v=u?.vehicles[index];if(!v)return;const max=v.staffCapacity||staffCrew(v);const val=prompt('Obsada '+v.id+' (1–'+max+')',staffCrew(v));if(val===null)return;try{await swdRequest({op:'staffCrew',unit,index,crew:Number(val)});}catch(e){alert(e.message);}}
function staffEditClick(el){staffEdit(el.dataset.unit,Number(el.dataset.index));}
const openRosters=new Set();
function staffHeader(u){const n=staffLimit(u);if(!n)return /^KM PSP/.test(u.name)?'<div style="font-size:10px;padding:3px"><b>Oficer operacyjny</b><br>'+dutyOfficer().label+'<br>'+officerStatus()+'</div>':'';const free=staffFree(u.name),j=u.name.match(/JRG\s*([1-6])/i)?.[1]||(/Bełżyce/i.test(u.name)?5:6);return `<div style="font-size:10px;padding:3px;background:#eee"><b>${unitLeadership(j).replace(' • ','<br>')}</b><br>Zmiana ${['I','II','III'][staffShift()]} | Stan: ${n} | Wolni: ${free} | Zajęci: ${n-free}<br>30${j}-13: ${staffCommander('30'+j+'-13')}<br>30${j}-14: ${staffCommander('30'+j+'-14')}<details ontoggle="this.open?openRosters.add(${j}):openRosters.delete(${j})" ${openRosters.has(+j)?'open':''}><summary>Skład zmiany</summary>${staffList(+j,n)}</details></div>`;}

// Grupowanie tylko w gotowości bojowej OSP; kolejność dysponowania wg odległości pozostaje bez zmian.
const ospNameCollator = new Intl.Collator('pl-PL', { sensitivity: 'base', numeric: true });
function sortedOspUnits(list) {
    const isKSRG = u => /^\s*\.?\s*OSP\s+KSRG(?:\s|$)/i.test(u.name);
    const name = u => String(u.name).replace(/^\s*\.?\s*OSP\s+(?:KSRG\s+)?/i, '').trim();
    return [...list].sort((a,b) => Number(isKSRG(b))-Number(isKSRG(a)) || ospNameCollator.compare(name(a),name(b)));
}
function renderUnits() {
    document.getElementById('regional-order')?.refreshVehicles?.();
    if (window.swdEngine) return;
    const pspGrid = document.getElementById('grid-psp');
    const ospGrid = document.getElementById('grid-osp');
    const pzr=new Map(), carriers=new Map();
    for(const e of events)for(const v of e.vehicles||[]){if(e.status==='ACTIVE'&&e.type==='PZR')pzr.set(v.id,e);if(v.gear&&v.phase!=='DONE'&&!carriers.has(v.gear.id))carriers.set(v.gear.id,v);}
    for(const [grid,units] of [[pspGrid,unitsPSP],[ospGrid,sortedOspUnits(unitsOSP)]])if(grid){const html=units.map(u=>createUnitHTML(u,pzr,carriers)).join('');if(grid._swdHtml!==html){grid.innerHTML=html;grid._swdHtml=html;}}

}

function createUnitHTML(unit,pzr,carriers) {
    const exactAddr = unitExactLocations[unit.name]?.address || "";
    const limit=staffLimit(unit), busy=limit?staffBusy(unit.name):null;
    const free=limit?limit-[...busy.values()].reduce((a,b)=>a+b,0):0;
    const lookup=id=>pzr?pzr.get(id)||null:getActivePzrForVehicle(id);
    const unitHasPzr = unit.vehicles.some(v => v.status === 'yellow' || lookup(v.id) !== null);

    let vehiclesHTML = unit.vehicles.length === 0 ? `<div style="padding: 4px; color: #888; font-style: italic;">${currentCountyId==='opolski'?'Brak potwierdzonych danych pojazdów':'Brak pojazdów'}</div>` :
        unit.vehicles.map((v,idx) => {
            const pzrEv = lookup(v.id);
            const carrier=gearKind(v)?(carriers?carriers.get(v.id):events.flatMap(e=>e.vehicles||[]).find(x=>x.gear?.id===v.id&&x.phase!=='DONE')):null;
            const gearStatus=withdrawn(v)?'red':carrier?(carrier.phase==='ONSITE'?'red':'orange'):v.status;
            const noCrew=limit&&!busy.has(v.id)&&staffCrew(v)>free&&!withdrawn(v);
            const isYellowRow = v.status === 'yellow' || pzrEv !== null;
            const pzrBadge = pzrEv ? ` <span style="background:#f1c40f; color:#000; padding:0 4px; border-radius:2px; font-weight:bold; font-size:9px;">PZR (${pzrEv.city})</span>` : '';
            return `
                <div title="Prawy przycisk – historia służby" oncontextmenu="event.preventDefault();vehicleHistory6(this.dataset.car)" data-car="${v.id}" class="vehicle-row ${isYellowRow ? 'pzr-active' : ''}">
                    <span class="status-dot ${gearStatus}" style="${noCrew?'background:#999':''}"></span>
                    <span style="color:${withdrawn(v)?'#c00000':'#000000'};"><b>${v.id}</b> - ${v.name}${v.failureUntil>Date.now()?" [AWARIA]":""}${pzrBadge}${v.inspectionLabel?' ['+v.inspectionLabel+']':''}${noCrew?' [Brak obsady]':''}</span>${staffLimit(unit)&&!gearKind(v)&&!withdrawn(v)?` <button class="btn-win" style="font-size:10px" data-unit="${unit.name}" data-index="${idx}" onclick="staffEditClick(this)">${busy.get(v.id)??staffCrew(v)} os.</button>`:''}
                </div>
            `;
        }).join('');

    return `
        <div class="unit-box ${unitHasPzr ? 'unit-on-pzr' : ''}">
            <div class="unit-header ${unitHasPzr ? 'header-on-pzr' : ''}" style="color:#000000; font-weight:bold;">
                ${unit.name} ${unitHasPzr ? '🛡️ [PZR]' : ''}
            </div>
            ${staffHeader(unit)}<div>${vehiclesHTML}</div>
        </div>
    `;
}

function renderSelectedEventDetails() {
    const radioBtn=document.getElementById('btn-open-radio');
    if(radioBtn)radioBtn.style.display='block';
    if (window.swdEngine) return;
    if (selectedEvIdForRadio === null) return;
    const ev = events.find(e => e.id === selectedEvIdForRadio);
    if (!ev) return;
    const sisBody = document.getElementById('details-sis-body');
    if (!sisBody) return;

    if (ev.vehicles.length === 0) {
        sisBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #888;">Brak zadysponowanych SiS</td></tr>';
        return;
    }

    sisBody.innerHTML = ev.vehicles.map(v => {
        let statusText = "";
        if(v.wait88&&v.phase==='PREP')statusText='Syrena • czeka na dyspozycję SK';else if(v.pending83)statusText='Oczekiwanie na potwierdzenie dojazdu';else if(v.alert83?.confirmed&&v.phase==='PREP')statusText='Alarm potwierdzony • '+v.alert83.confirmed;else if(v.phase==='ONSITE'&&v.shown8==='TRAVEL')statusText='W drodze • brak potwierdzenia dojazdu';else if(v.awaitAlarm)statusText='Przypisany • czeka na alarm OSP';else if (v.phase === 'PREP') statusText = `<span style="color: #d35400; font-weight: bold;">${v.pzrEventId != null ? 'Wyjazd z PZNR' : 'Alarmowanie / Wyjazd'} za ${v.prepTime}s</span>`;
        else if(v.staged)statusText='W punkcie koncentracji';
        else if(v.toPoint&&v.phase==='TRAVEL')statusText='Do PKSiŚ ('+driveETA(v)+')';
        else if (v.phase === 'TRAVEL') statusText = `<span style="color: #b36b00; font-weight: bold;">Wyjazd • w drodze (${driveETA(v)})</span>`;
        else if (v.phase === 'ONSITE') {
            statusText = ev.type === 'PZR'
                ? `<span style="color: #b38600; background:#fff8c4; padding:1px 4px; font-weight: bold;">Na zabezpieczeniu rejonu (PZR)</span>`
                : `<span style="color: #b30000; font-weight: bold;">Na miejscu działań${ev.contained&&incidentLead(ev)===v?' • Sytuacja opanowana':''}</span>`;
        } else if (v.phase === 'RETURN') {
            const pzrEv = getActivePzrForVehicle(v.id);
            const destLabel = (pzrEv && ev.type !== 'PZR') ? `Powrót na PZR ${pzrEv.city}` : `Powrót do bazy`;
            statusText = v.roadStop?'Postój – '+v.roadStop.place:`<span style="color: #004080; font-weight: bold;">${ev.finishedBy84===v.id?"Zakończenie działań • ":""}${destLabel} (${formatMMSS(v.returnTime)})</span>`;
        } else {
            const pzrEv = getActivePzrForVehicle(v.id);
            statusText = pzrEv
                ? `<span style="color: #b38600; background:#fff8c4; padding:1px 4px; font-weight: bold;">Na PZR (${pzrEv.city})</span>`
                : `<span style="color: #155724; font-weight: bold;">W bazie (Wolny)</span>`;
        }
        return `
            <tr style="color:#000000; ${ev.type === 'PZR' ? 'background:#fffdf0;' : ''}">
                <td><b>${v.id}</b> - ${v.name}${v.gear?`<br>+ ${v.gear.id} – ${v.gear.name}`:""}</td>
                <td>${isOspVehicleEntry(v) && v.phase === 'PREP' ? '—' : (Number.isFinite(Number(v.obsada)) ? `${v.obsada} os.` : '—')}${v.reliefCount?'<br>Obsada nr '+(v.reliefCount+1)+' od '+v.reliefTime:''}${v.reliefFor?'<br>Podmiana '+v.reliefFor:''}</td>
                <td>${v.unitName}</td>
                <td>${v.cancelledDispatch?'Odwołano wyjazd':v.nextCard88?'Przedysponowany do karty '+v.nextCard88:statusText+(v.watch88>simClockSeconds?' • Nasłuch do '+formatGameTime(v.watch88):'')}</td>
            </tr>
        `;
    }).join('');
}

function selectEvent(id) {
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    selectedEvIdForRadio = ev.id;
    const btnOpen = document.getElementById('btn-open-radio');
    const detailsTitle = document.getElementById('details-title');
    if(btnOpen) btnOpen.style.display='block';
    if(detailsTitle) detailsTitle.innerText = `ID: ${ev.id} - ${getSafePlace(ev)}`;
    renderEvents();
    renderSelectedEventDetails();
}

function switchTab(tab) {
    const pspGrid = document.getElementById('grid-psp');
    const ospGrid = document.getElementById('grid-osp');
    const mapContainer = document.getElementById('view-map-container');
    const btnPsp = document.getElementById('btn-tab-psp');
    const btnOsp = document.getElementById('btn-tab-osp');
    const btnMap = document.getElementById('btn-tab-map');

    if(mapContainer) mapContainer.style.display = 'none';
    if(btnMap) btnMap.classList.remove('active');
    if(pspGrid) pspGrid.style.display = tab === 'PSP' ? 'grid' : 'none';
    if(ospGrid) ospGrid.style.display = tab === 'OSP' ? 'grid' : 'none';
    if(btnPsp) btnPsp.className = 'tab-btn ' + (tab === 'PSP' ? 'active' : '');
    if(btnOsp) btnOsp.className = 'tab-btn ' + (tab === 'OSP' ? 'active' : '');
}

function handleCityInput(input) {
    if(!input) return;
    const val = input.value.trim().toLowerCase();
    const suggestionsBox = document.getElementById('city-suggestions');
    if(!suggestionsBox) return;
    suggestionsBox.innerHTML = '';
    if (!val) { suggestionsBox.style.display = 'none'; return; }

    const matches = Object.keys(locationsDatabase).filter(c => c.toLowerCase().includes(val));
    if (matches.length > 0) {
        matches.forEach(c => {
            const div = document.createElement('div');
            div.className = 'suggestion-item'; div.innerText = c;
            div.onclick = () => {
                const cityInp = document.getElementById('inp-ev-city');
                const regInp = document.getElementById('inp-ev-region');
                if(cityInp) cityInp.value = c;
                if(regInp) regInp.value = locationsDatabase[c];
                if(activeEditingId===null)eventJrgManualOverride = false;
                eventJrgLocationKey = '';
                syncTownFields(c);
                suggestionsBox.style.display = 'none';
            };
            suggestionsBox.appendChild(div);
        });
        suggestionsBox.style.display = 'block';
    } else {
        suggestionsBox.style.display = 'none';
    }
}

function openNewEventModal() {
    document.getElementById('dupCard8').hidden=true;
    reportsPanel6(null);
    setEventFlags([]);
    document.getElementById('event-notes').value='';
    pendingCprPoint=null;
    fillLocationFields();
    pendingExpresswayEventLocation = null;
    activeEditingId = null;
    eventJrgManualOverride = false;
    eventJrgLocationKey = '';
    selectedVehicles = [];
    servicesState = emptyServices();
    updateJrgSelectOptions();
    const eventJrgSelect = document.getElementById('inp-ev-jrg');
    if (eventJrgSelect) eventJrgSelect.value = '';
    
    serviceCount();

    const titleEl = document.getElementById('modal-event-title');
    const timeEl = document.getElementById('inp-ev-time');
    const cityEl = document.getElementById('inp-ev-city');
    const regEl = document.getElementById('inp-ev-region');
    const streetEl = document.getElementById('inp-ev-street');
    const descEl = document.getElementById('inp-ev-desc');
    const nameEl = document.getElementById('inp-caller-name');
    const surEl = document.getElementById('inp-caller-surname');
    const phoneEl = document.getElementById('inp-caller-phone');
    const countEl = document.getElementById('lbl-selected-count');
    const modalEl = document.getElementById('modal-event');

    const defTown = COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].defaultTown : "Lublin";

    if(titleEl) titleEl.innerText = "Nowa Karta Zdarzenia";
    if(timeEl) timeEl.value = getSimulationTimeOnly();
    if(cityEl) { cityEl.value = ''; cityEl.placeholder = `Wpisz np. ${defTown}...`; }
    if(regEl) regEl.value = '';
    if(streetEl) streetEl.value = '';
    updateEventJrgRegionDisplay('');
    if(descEl) descEl.value = '';
    if(nameEl) nameEl.value = '';
    if(surEl) surEl.value = '';
    if(phoneEl) phoneEl.value = '';
    if(countEl) countEl.innerText = "Wybrano pojazdów: 0";

    const radioP = document.querySelector('input[name="ev-type"][value="P"]');
    if (radioP) radioP.checked = true;
    updateSubtypes('P');

    switchModalTab('dane');
    if(modalEl) modalEl.style.display = 'flex';
}

let swdRevision=0,editBaseline=null;
function cardVehicles(list){
 return [...new Map(list.flatMap(gearBoxes).map(c=>[c.value,[c.value,c.dataset.unit]])).values()];
}
function cardBaseline(ev){
 const fields=['id','city','street','time','desc','type','subtype','jrg','lead','area','notes',...locationFields];
 return {
  fields:JSON.stringify([...fields.map(k=>ev[k]??''),ev.flags||[],Object.keys(ev.services||{}).filter(k=>ev.services[k]).sort()]),
  vehicles:cardVehicles(ev.vehicles.filter(v=>!v.detachedReturn&&v.phase!=='DONE'))
 };
}
function openEditEventModal(id) {
    pendingCprPoint=null;
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    if(ev.regionalTrip)return openRadioForEvent(id);

    reportsPanel6(ev);
    swdRevision=ev.revision||0;
    editBaseline=cardBaseline(ev);
    setEventFlags(ev.flags);
    document.getElementById('event-notes').value=ev.notes||'';
    fillLocationFields(ev);
    activeEditingId = id;
    selectedVehicles = ev.vehicles.filter(v=>!v.detachedReturn && v.phase!=='DONE');
    updateJrgSelectOptions();

    // Przy edycji odtwórz zapisany rejon zdarzenia w każdym polu JRG.
    // Bez tego select pozostawał na pierwszej pozycji listy (JRG 1),
    // mimo że samo zdarzenie miało już przypisane np. JRG 3 lub JRG Bełżyce.
    const savedJrg = ev.jrg || '';
    ['inp-ev-jrg', 'inp-ev-lead', 'inp-ev-area'].forEach(selId => {
        const select = document.getElementById(selId);
        if (select && savedJrg && [...select.options].some(option => option.value === savedJrg)) {
            select.value = savedJrg;
        }
    });
    updateEventJrgRegionDisplay(savedJrg);

    const titleEl = document.getElementById('modal-event-title');
    const timeEl = document.getElementById('inp-ev-time');
    const cityEl = document.getElementById('inp-ev-city');
    const regEl = document.getElementById('inp-ev-region');
    const streetEl = document.getElementById('inp-ev-street');
    const descEl = document.getElementById('inp-ev-desc');
    const countEl = document.getElementById('lbl-selected-count');
    const modalEl = document.getElementById('modal-event');

    if(titleEl) titleEl.innerText = `Edycja zdarzenia ID: ${ev.id}`+(ev.finding&&ev.finding.subtype!==ev.subtype?' • KDR proponuje '+ev.finding.subtype:'');
    if(timeEl) timeEl.value = ev.time;
    if(cityEl) cityEl.value = ev.city;
    if(regEl) regEl.value = ev.region;
    if(streetEl) streetEl.value = ev.street && !ev.street.includes('undefined') ? ev.street : '';
    cardWarning8();eventJrgManualOverride=!!savedJrg;
    eventJrgLocationKey=getEventJrgLocationKey(ev.city,ev.street||"");
    for(const key of ["lead","area"]){
        const field=document.getElementById("inp-ev-"+key);
        field.value=ev[key]||savedJrg;field.dataset.pinned="1";
    }
    if(descEl) descEl.value = ev.desc;
    if(countEl) countEl.innerText = "Wybrano pojazdów: " + selectedVehicles.length;

    const radio = document.querySelector(`input[name="ev-type"][value="${ev.type}"]`);
    if (radio) radio.checked = true;
    updateSubtypes(ev.type);
    const subSel = document.getElementById('inp-ev-subtype');
    if (ev.type !== 'PZR' && subSel) subSel.value = existingSubtype(ev.subtype,ev.desc) || "";

    servicesState={...emptyServices(),...ev.services};serviceCount();





    switchModalTab('dane');
    if(modalEl) modalEl.style.display = 'flex';
}

// Zwraca dokładne współrzędne aktualnie edytowanego zdarzenia.
// Dla ekspresówek nie geokodujemy opisu typu "S17, rejon..., kierunek..."
// jako zwykłego adresu, bo geokoder potrafi wskazać miejscowość lub złą jezdnię.
function getCurrentIncidentCoordinates(city = '', street = '') {
    if(currentCountyId==='opolski'&&Object.hasOwn(gpsCoords,city)&&!/[0-9]+[a-z]?$/i.test(street))return {lat:gpsCoords[city][0],lng:gpsCoords[city][1],approximate:true};
    if(pendingCprPoint&&!pendingCprPoint.isExpressway&&pendingCprPoint.city===city&&pendingCprPoint.street===street&&Number.isFinite(pendingCprPoint.lat)&&Number.isFinite(pendingCprPoint.lng)&&!pendingCprPoint.approximate){
        return {lat:pendingCprPoint.lat,lng:pendingCprPoint.lng};
    }
    if (pendingExpresswayEventLocation &&
        Number.isFinite(Number(pendingExpresswayEventLocation.lat)) &&
        Number.isFinite(Number(pendingExpresswayEventLocation.lng))) {
        return { lat: Number(pendingExpresswayEventLocation.lat), lng: Number(pendingExpresswayEventLocation.lng), highway: pendingExpresswayEventLocation.road || true };
    }
    if (activeEditingId !== null) {
        const editingEvent = events.find(ev => ev.id === activeEditingId);
        if (editingEvent && (editingEvent.highway||(!editingEvent.approximate&&editingEvent.city===city&&editingEvent.street===street)) &&
            Number.isFinite(Number(editingEvent.lat)) && Number.isFinite(Number(editingEvent.lng))) {
            return { lat: Number(editingEvent.lat), lng: Number(editingEvent.lng), highway: editingEvent.highway };
        }
    }
    return null;
}

function getOspTurnoutRefusal(unit, vehicle) {
    if (!unit || !vehicle || /JRG|KP PSP|KM PSP/i.test(String(unit.name || ''))) return null;
    // Losowanie wykonywane jest dopiero po zakończeniu czasu alarmowania w runSimulationTick.
    // Progi zależą od ZEGARA SYMULACJI (a więc także od przyspieszenia gry):
    // 08:00–12:00: KSRG 5%, poza KSRG 15%; poza tym przedziałem: 3% / 13%.
    const isKSRG = /KSRG/i.test(String(unit.name || ''));
    const simulationHour = getSimulationClockParts().hour;
    const daytimePeak = simulationHour >= 8 && simulationHour < 12;
    const refusalChance = daytimePeak
        ? (isKSRG ? 0.05 : 0.15)
        : (isKSRG ? 0.03 : 0.13);
    if (Math.random() >= refusalChance) return null;
    const reasons = [
        'brak kierowcy z uprawnieniami do prowadzenia tego pojazdu',
        'brak osoby mogącej pełnić funkcję dowódcy zastępu',
        'zbyt mała liczba ratowników, aby skompletować zastęp',
        'nie udało się zebrać wymaganej obsady do wyjazdu'
    ];
    return reasons[Math.floor(Math.random() * reasons.length)];
}

function isOspVehicleEntry(vehicle) {
    if (!vehicle) return false;
    const unitName = String(vehicle.unitName || '');
    if (/JRG|KP PSP|KM PSP/i.test(unitName)) return false;
    if (unitsOSP.some(unit => unit.name === unitName || unit.vehicles.some(v => v.id === vehicle.id))) return true;
    return false;
}

function isPspVehicleEntry(vehicle) {
    if (!vehicle) return false;
    const unitName = String(vehicle.unitName || '');
    return /JRG|KP PSP|KM PSP/i.test(unitName) ||
        unitsPSP.some(unit => unit.name === unitName || (Array.isArray(unit.vehicles) && unit.vehicles.some(v => String(v.id) === String(vehicle.id))));
}

function getJrgRadioCallsign(unitName) {
    if(currentCountyId==='opolski')return '';
    const name = String(unitName || '').toLocaleLowerCase('pl-PL');
    if (/jrg.*bełżyce|jrg.*belzyce|jrg\s*5\b/.test(name)) return '305-10';
    if (/jrg.*bychawa|jrg\s*6\b/.test(name)) return '306-10';
    const numbered = name.match(/jrg\s*(\d+)/i);
    if (numbered) {
        const number = Number(numbered[1]);
        return number >= 2 && number <= 4 ? `30${number}-10` : '';
    }
    return '';
}

function logPspDispatchAcknowledgements(newlyDispatchedVehicles) {
    if (!Array.isArray(newlyDispatchedVehicles) || !newlyDispatchedVehicles.length) return;

    const groups = new Map();
    newlyDispatchedVehicles.forEach(vehicle => {
        if (!isPspVehicleEntry(vehicle) || vehicle.reassignedFromRoute) return;
        const unitName = String(vehicle.unitName || '');
        const callsign = getJrgRadioCallsign(unitName);
        // JRG 1 celowo pomijamy — nie używamy wywołania 1-10.
        if (!callsign) return;
        if (!groups.has(unitName)) groups.set(unitName, { callsign, unitName, vehicles: [] });
        groups.get(unitName).vehicles.push(vehicle);
    });

    groups.forEach(group => {
        // Każda zadysponowana JRG ma niezależne 50% szans na meldunek.
        if (Math.random() >= 0.5) return;
        const pa=group.callsign.replace(/^30/,'');
        const response=outingPick([pa+', doszło, alarmujemy.',pa+', karta wpłynęła, ogłaszam alarm.',pa+', przyjąłem dyspozycję.']);
        logToMainRadio(group.callsign+' ('+group.unitName+') ➔ '+currentCountyCallsign,response,'#7CFC00',true,true);
    });
}

async function openDispatchModal() {
    const container = document.getElementById('dispatch-list');
    const infoBar = document.getElementById('dispatch-info-bar');
    const cityInput = document.getElementById('inp-ev-city');
    const modalDisp = document.getElementById('modal-dispatch');
    
    if(!container) return;
    const targetCity = cityInput ? cityInput.value.trim() : '';
    const streetInput = document.getElementById('inp-ev-street');
    const targetStreet = streetInput ? streetInput.value.trim() : '';
    const incidentCoords = getCurrentIncidentCoordinates(targetCity, targetStreet);
    if(infoBar)infoBar.textContent='Ustalanie odległości…';
    const exactCoords = incidentCoords ? null : (targetCity ? await resolveExactCoordinates(targetStreet, targetCity) : null);
    const townKey = resolveTownKey(targetCity);
    const townCoords = townKey ? gpsCoords[townKey] : null;
    const targetLat = incidentCoords ? incidentCoords.lat : (exactCoords ? exactCoords.lat : (townCoords ? townCoords[0] : null));
    const targetLng = incidentCoords ? incidentCoords.lng : (exactCoords ? exactCoords.lng : (townCoords ? townCoords[1] : null));
    const assignedJrg = (activeEditingId !== null && !eventJrgManualOverride && events.find(e=>e.id===activeEditingId)?.jrg) || (targetCity
        ? (eventJrgManualOverride && document.getElementById('inp-ev-jrg')?.value
            ? document.getElementById('inp-ev-jrg').value
            : ((incidentCoords||exactCoords)&&!(incidentCoords||exactCoords).approximate?autoSelectJRGByCity(targetCity,targetStreet,targetLat,targetLng):autoSelectJRGByCity(targetCity,targetStreet)))
        : '');
    updateEventJrgRegionDisplay(assignedJrg);

    if(infoBar) {
        infoBar.innerHTML = targetCity
            ? `📍 Najbliższe zastępy PSP i OSP dla: <span style="color:#b30000;">${targetCity}${targetStreet ? ', ' + targetStreet : ''}</span>${assignedJrg ? `<br>🏢 Rejon zdarzenia: <b>${assignedJrg}</b>` : '<br>⚠️ Nie ustalono rejonu z granic mapy — sprawdź adres.'}`
            : `⚠️ Wpisz miejscowość zdarzenia, aby ustalić najbliższe zastępy PSP i OSP.`;
    }

    if(modalDisp) modalDisp.style.display = 'flex';

    const allUnits = [...unitsPSP, ...unitsOSP].filter(u => u.vehicles.length > 0);
    const unitsWithProximity = allUnits.map(u => ({ ...u, ...getUnitProximity(u.name, targetCity, targetLat, targetLng) }));
    unitsWithProximity.sort((a, b) => a.sec - b.sec);
    const closestAvailableByType = { PSP: null, OSP: null };
    for (const unit of unitsWithProximity) {
        const isPSPUnit = /JRG|KP PSP|KM PSP/i.test(unit.name);
        const type = isPSPUnit ? 'PSP' : 'OSP';
        const hasFreeVehicle = unit.vehicles.some(v => !withdrawn(v)&&!gearKind(v)&&(!isVehicleInCombatAction(v.id) || selectedVehicles.some(sv => sv.id === v.id)));
        if(isPSPUnit&&!/^JRG\b/i.test(unit.name))continue;
        if (!closestAvailableByType[type] && hasFreeVehicle && unit.hasLocation) closestAvailableByType[type] = unit.name;
    }

    container.innerHTML = '';

    unitsWithProximity.forEach((u, index) => {
        const exactAddr = unitExactLocations[u.name]?.address || '';
        const cleanUnitName = u.name.replace(/^\.+/, '').trim();
        const isPSP = /JRG|KP PSP|KM PSP/i.test(cleanUnitName);
        const isClosest = targetCity !== '' && closestAvailableByType[isPSP ? 'PSP' : 'OSP'] === u.name;
        const closestLabel = isClosest ? (isPSP ? '⭐ NAJBLIŻSZA JRG' : '⭐ NAJBLIŻSZA OSP') : '';
        const isKSRG = cleanUnitName.toUpperCase().includes("KSRG");
        const prepRange = isPSP ? "Wyjazd: 5-10s" : (isKSRG ? "Wyjazd: 50-85s" : "Wyjazd: 70-100s");
        const groupDiv = document.createElement('div');
        groupDiv.className = 'dispatch-unit-group';

        groupDiv.innerHTML = `
            <div class="dispatch-unit-header ${isClosest ? 'closest' : ''}">
                <span>${index + 1}. ${u.name} <small style="font-weight:normal; color:#333;">${exactAddr ? '(' + exactAddr + ')' : ''}</small> ${closestLabel}</span>
                <span>${u.km}${u.hasLocation ? ' | odległość geograficzna' : ''} (${prepRange})</span>
            </div>
            ${u.vehicles.map(v => {
                const pzrEv = getActivePzrForVehicle(v.id);
                const outing = plannedOutings.find(p=>p.vehicleId===v.id&&['departed','returning','linked'].includes(p.state));
                const linkedEvent = events.find(e=>e.plannedOuting&&e.status==='ACTIVE'&&e.vehicles.some(x=>x.id===v.id&&['TRAVEL','ONSITE'].includes(x.phase)));
                const inCombat = (isVehicleInCombatAction(v.id)||gearBusy(v.id)) && !linkedEvent;
                const retState = getReturningVehicleState(v.id);
                // Active and withdrawn vehicles can share a callsign (e.g. 306[L]21).
                const isAssignedToThisEvent = !withdrawn(v) && selectedVehicles.some(sv =>
                    sv.unitName === u.name && (sv.id === v.id || sv.gear?.id === v.id));

                let isBlocked = false;
                let statusBadge = '';
                
                if(withdrawn(v)){isBlocked=true;statusBadge='<b style="color:#c00000">WYCOFANY</b>';} else if (inCombat && !isAssignedToThisEvent) {
                    isBlocked = true;
                    statusBadge = `<span style="margin-left:auto; background:#c0392b; color:#fff; padding:1px 5px; border-radius:2px; font-weight:bold; font-size:10px;">🚨 W AKCJI</span>`;
                } else if (outing || linkedEvent) {
                    statusBadge = `<span style="margin-left:auto;background:#7656a0;color:white;padding:2px 5px">${outing?.kind || linkedEvent.plannedOuting} – dostępny do podpięcia / przedysponowania</span>`;
                } else if (retState) {
                    statusBadge = `<span style="margin-left:auto; background:#2980b9; color:#fff; padding:1px 5px; border-radius:2px; font-weight:bold; font-size:10px;">${retState.vehicleEntry.roadStop?'POSTÓJ – zgłoszenie':'🔄 W POWROCIE (Dostępny z trasy)'}</span>`;
                } else if (pzrEv) {
                    statusBadge = `<span style="margin-left:auto; background:#f1c40f; color:#000; padding:1px 5px; border-radius:2px; font-weight:bold; font-size:10px;">🛡️ PZNR (${pzrEv.city}) · Wyjazd: 4–10s</span>`;
                }

                return `
                    <label class="dispatch-vehicle-item" style="cursor:${isBlocked ? 'not-allowed' : 'pointer'}; color:${withdrawn(v)?'#c00000':isBlocked ? '#888888' : '#000000'}; ${isBlocked ? 'background:#f2f2f2; opacity:0.75;' : (retState ? 'background:#ebf5fb;' : (pzrEv ? 'background:#fff8c4;' : ''))}">
                        <input type="checkbox" value="${v.id}" data-unit="${u.name}" ${isAssignedToThisEvent ? 'checked' : ''} ${isBlocked ? 'disabled' : ''}>
                        <span class="status-dot ${withdrawn(v) ? 'red' : v.status}"></span>
                        <span><b>${v.id}</b> - ${v.name}${gearKind(v)?" (sprzęt – wymaga pojazdu)":""}</span>
                        ${statusBadge}
                    </label>
                `;
            }).join('')}
        `;
        container.appendChild(groupDiv);
    });
}


function gearKind(v){const n=String(v?.name||'');return /^kontener\b/i.test(n)?'container':/^przyczep/i.test(n)?'trailer':/^(łód|lod|ponton)/i.test(n)||/\]Ł/i.test(v?.id||'')?'boat':'';}
function withdrawn(v){return /wycofan/i.test(v?.name||'');}
function gearProfile(id,unit){return [...unitsPSP,...unitsOSP].find(u=>u.name===unit)?.vehicles.find(v=>v.id===id&&!withdrawn(v));}
function gearCarrier(v,g){return !gearKind(v)&&(g==='container'?/^SCK/i.test(v.name):/^(G(?:C|L)?BA|S(?:LR|R|LKw|LBus|CK|CR))/i.test(v.name));}
function gearBusy(id){return events.some(e=>e.vehicles?.some(v=>v.phase!=='DONE'&&v.gear?.id===id));}
function gearChoices(boxes){
 const all=Array.from(boxes);
 for(const c of all){
   const unit=c.dataset.unit, id=c.value;
   if(!gearProfile(id,unit)){
     const found=[...unitsPSP,...unitsOSP].find(u=>u.name===unit)?.vehicles.find(v=>v.id===id);
     throw Error(found ? 'Pojazd '+id+' jest wycofany.' : 'Brak '+id+' w jednostce '+unit+'. Odśwież listę SiŚ.');
   }
   if(c.disabled)throw Error('Pozycja '+id+' jest niedostępna. Odśwież listę SiŚ.');
 }
 const cars=all.filter(c=>!gearKind(gearProfile(c.value,c.dataset.unit))), gear=all.filter(c=>gearKind(gearProfile(c.value,c.dataset.unit))), links=new Map();
 for(const c of cars){const old=selectedVehicles.find(v=>v.id===c.value&&v.unitName===c.dataset.unit)||getReturningVehicleState(c.value)?.vehicleEntry;if(old?.gear)links.set(c.value,old.gear);}
 for(const c of gear){const g=gearProfile(c.value,c.dataset.unit);if([...links.values()].some(x=>x.id===g.id))continue;
 const carrier=cars.find(x=>x.dataset.unit===c.dataset.unit&&!links.has(x.value)&&gearCarrier(gearProfile(x.value,x.dataset.unit),gearKind(g))&&!isVehicleInCombatAction(x.value)&&!getReturningVehicleState(x.value)&&!getActivePzrForVehicle(x.value));
 if(!carrier||gearBusy(g.id))throw Error('Sprzęt '+g.id+' wymaga wolnego, odpowiedniego pojazdu z tej samej jednostki.');
 links.set(carrier.value,{id:g.id,name:g.name,kind:gearKind(g)});
 }return {cars,links};
}
function gearBoxes(v){return [{value:v.id,dataset:{unit:v.unitName}},...(v.gear?[{value:v.gear.id,dataset:{unit:v.unitName}}]:[])];}
function gearNeed(ev){const d=normalizeRadioText(ev.desc), k=terrainKind(ev);const rules=[];
 if(['water','river','pond','bridge'].includes(k))rules.push(['boat',/łód|lod|ponton/i,'Dostęp od brzegu jest ograniczony. Proszę o zastęp z łodzią do przeszukania akwenu.']);
 if(ev.type==='P'&&/hala|hali|magazyn|zaklad/.test(d))rules.push(['container',/AODO/i,'Działania w aparatach będą długotrwałe. Proszę o kontener AODO.']);
 if(ev.type==='P'&&/las|stog|pole|polu|hala|hali/.test(d))rules.push(['container',/węż|wez/i,'Potrzebujemy zorganizować zaopatrzenie wodne. Proszę o kontener wężowy.'],['container',/cyster/i,'Brak odpowiedniego zaopatrzenia wodnego. Proszę o kontener cysternę.']);
 if(/zalani|podtop|zalewa/.test(d))rules.push(['trailer',/pomp/i,'Potrzebujemy zwiększyć wydajność odpompowywania. Proszę o przyczepę pompową.']);
 if(/amoniak|chemiczn|kwasu/.test(d))rules.push(['trailer',/dekont/i,'Proszę o przyczepę dekontaminacyjną do zabezpieczenia działań.']);
 return rules.filter(([kind,re])=>[...unitsPSP,...unitsOSP].some(u=>u.vehicles.some(g=>gearKind(g)===kind&&re.test(g.name)&&!gearBusy(g.id))&&u.vehicles.some(v=>gearCarrier(v,kind)&&!isVehicleInCombatAction(v.id)))&&!ev.vehicles.some(v=>v.phase!=='DONE'&&!v.detachedReturn&&v.gear&&re.test(v.gear.name)));
}
function gearKdrTick(ev){if(ev.type==='PZR'||ev.plannedOuting||ev.gearRequested||!ev.reconReport||ev.falseAlarmDetected||ev.status!=='ACTIVE')return;const v=ev.vehicles.find(x=>x.id===ev.kdrVehicleId&&x.phase==='ONSITE');if(!v)return;const elapsed=simClockSeconds-(ev.gearStart??=simClockSeconds);
 if(ev.closure||ev.overhaul||ev.contained||elapsed<360||elapsed<(ev.nextGearCheck||0))return;
 ev.nextGearCheck=elapsed+180;
 const on=atScene(ev).length;
 const options=gearNeed(ev).filter(([kind,re])=>kind!=='container'||(elapsed>=5400&&on>=6&&
 (re.test('AODO')?ev.bottleRequest&&!bottlesComing(ev):waterGap(ev))));
 if(!options.length)return;
 ev.gearRequested=true;if(options.length&&Math.random()<(options[0][0]==='boat'?.85:.40)){const r=options[Math.floor(Math.random()*options.length)];ev.requestedGear=supportGearKey(r[2]);incidentUpdate(ev,v,r[2],currentCountyCallsign,true);}}

async function confirmDispatch(selection = null) {
    const {cars:checkboxes,links}=gearChoices(selection || document.querySelectorAll('#dispatch-list input:checked'));
    const cityInput = document.getElementById('inp-ev-city');
    const defTown = COUNTY_PROFILES[currentCountyId] ? COUNTY_PROFILES[currentCountyId].defaultTown : "Lublin";
    const targetCity = (cityInput && cityInput.value.trim()) ? cityInput.value.trim() : defTown;

    const streetInput = document.getElementById('inp-ev-street');
    const targetStreet = streetInput ? streetInput.value.trim() : '';
    const incidentCoords = getCurrentIncidentCoordinates(targetCity, targetStreet);
    const targetCoords = incidentCoords ? null : await resolveExactCoordinates(targetStreet, targetCity);
    const defaultTarget = gpsCoords[resolveTownKey(targetCity) || targetCity] || COUNTY_PROFILES[currentCountyId].mapCenter;
    const destLat = incidentCoords ? incidentCoords.lat : (targetCoords ? targetCoords.lat : defaultTarget[0]);
    const destLng = incidentCoords ? incidentCoords.lng : (targetCoords ? targetCoords.lng : defaultTarget[1]);

    const newSelection = [];
    // Zwykłe wyjazdy z kilku remiz liczymy równolegle, maksymalnie trzy naraz.
    const detours=new Map();
    const origins=new Set();
    for(const cb of checkboxes){
        const id=cb.value, unit=cb.dataset.unit;
        if(selectedVehicles.some(v=>v.id===id)||isVehicleInCombatAction(id)||getReturningVehicleState(id)||getActivePzrForVehicle(id))continue;
        if(plannedOutings.some(p=>p.vehicleId===id && ['departed','returning','linked'].includes(p.state)))continue;
        if([...unitsPSP,...unitsOSP].some(u=>u.name===unit&&u.vehicles.some(v=>v.id===id)))origins.add(unit);
    }
    const queue=[...origins];
    if(queue.length>1)await Promise.all(Array.from({length:Math.min(3,queue.length)},async()=>{
        while(queue.length)await getUnitProximityAsync(queue.shift(),targetCity,destLat,destLng);
    }));

    for (const cb of checkboxes) {
        const vehId = cb.value;
        if(newSelection.some(sv=>sv.id===vehId)) continue;
        const existing = selectedVehicles.find(sv => sv.id === vehId && sv.unitName===cb.dataset.unit);
        if (existing) {
            newSelection.push(existing);
        } else {
            for (const u of [...unitsPSP, ...unitsOSP]) {
                if(u.name!==cb.dataset.unit) continue;
                const v = u.vehicles.find(veh => veh.id === vehId&&!withdrawn(veh));
                const linkedEvent = events.find(e=>e.plannedOuting&&e.status==='ACTIVE'&&e.vehicles.some(x=>x.id===vehId&&['TRAVEL','ONSITE'].includes(x.phase)));
                if (v && !withdrawn(v) && (!isVehicleInCombatAction(v.id)||linkedEvent)) {
                    const plan = plannedOutings.find(p=>p.vehicleId===v.id && ['departed','returning','linked'].includes(p.state));
                    const samePlace=plan && plan.kind!=='zajęcia sportowe' && plan.state==='departed' && normalizeRadioText(plan.city)===normalizeRadioText(targetCity) && streetNorm(plan.street)===streetNorm(targetStreet) && (plan.kind!=='zabezpieczenie imprezy'||!/(pozar |zadym|wypadek|zaslab|interwencja|poszkodowan|resuscyt|wyciek)/.test(normalizeRadioText(document.getElementById('inp-ev-desc')?.value||'')));
                    if(samePlace && !linkedEvent) { newSelection.push({...v,unitName:u.name,phase:plan.arrived?'ONSITE':'TRAVEL',prepTime:0,travelTime:Math.max(1,Math.ceil((plan.arriveGame-simClockSeconds)/12)),baseRouteSeconds:plan.routeTicks,returnTime:plan.routeTicks,returnRouteSeconds:plan.routeTicks,travelGeometry:plan.geometry,returnGeometry:[...plan.geometry].reverse(),plannedId:plan.id}); break; }
                    if(plan || linkedEvent) {
                        const old=linkedEvent?.vehicles.find(x=>x.id===v.id);
                        const geom=old?.travelGeometry || (plan?.state==='returning'?[...plan.geometry].reverse():plan?.geometry) || [];
                        const progress=old ? (old.phase==='ONSITE'?1:1-old.travelTime/Math.max(1,old.baseRouteSeconds)) : plan.state==='returning'?(simClockSeconds-plan.endGame)/Math.max(1,plan.routeTicks*12):(simClockSeconds-plan.departGame)/Math.max(1,plan.arriveGame-plan.departGame);
                        const pos=geom[Math.round(Math.max(0,Math.min(1,progress))*(geom.length-1))] || [linkedEvent?.lat||plan?.lat,linkedEvent?.lng||plan?.lng];
                        const route=await getRoadRouting(pos[0],pos[1],destLat,destLng,true);
                        const base=unitExactLocations[u.name]; const back=base?await getRoadRouting(destLat,destLng,base.lat,base.lng,true):null;
                        const sec=Math.max(1,Math.round(route.durationSec||1)), ret=Math.max(1,Math.round(back?.durationSec||sec));
                        newSelection.push({...v,unitName:u.name,phase:'TRAVEL',prepTime:0,travelOrigin:pos,travelTime:sec,baseRouteSeconds:sec,returnTime:ret,returnRouteSeconds:ret,travelGeometry:route.coordinates||[],returnGeometry:back?.coordinates||[...(route.coordinates||[])].reverse(),reassignedFromRoute:true,redirectedPlanId:plan?.id,redirectedPlannedEventId:linkedEvent?.id}); break;
                    }
                    // Najpierw zawsze alarmujemy jednostkę i odliczamy czas przygotowania.
                    // Dopiero po jego zakończeniu AI losuje wyjazd albo odmowę.
                    const prepSec = generateDeparturePrepSeconds(u.name);
                    const retState = getReturningVehicleState(v.id);
                    const pzrEv = getActivePzrForVehicle(v.id);

                    if (retState) {
                        // Przedysponowanie z aktualnej pozycji. Jeśli zastęp ma aktywne PZR,
                        // po zdarzeniu wróci do punktu zabezpieczenia, a nie do remizy.
                        const curCoords = getVehicleCurrentCoords(v.id, u.name) || [destLat, destLng];
                        const roadRoute = recalledRoute(retState,curCoords,destLat,destLng) || await getRoadRouting(curCoords[0], curCoords[1], destLat, destLng, true);
                        const routeSec = Math.max(5, Math.round(roadRoute.durationSec));
                        const baseLoc = unitExactLocations[u.name];
                        const returnTarget = pzrEv && Number.isFinite(Number(pzrEv.lat)) && Number.isFinite(Number(pzrEv.lng))
                            ? { lat: Number(pzrEv.lat), lng: Number(pzrEv.lng) } : baseLoc;
                        const returnRoute = roadRoute.homeGeometry?.length>1 ? {coordinates:roadRoute.homeGeometry,durationSec:retState.vehicleEntry.recallOriginalSeconds||routeSec} : returnTarget
                            ? await getRoadRouting(destLat, destLng, returnTarget.lat, returnTarget.lng, true) : null;

                        newSelection.push({
                            ...v, obsada:retState.vehicleEntry.obsada??v.obsada, unitName: u.name, phase: 'TRAVEL', prepTime: 0,
                            travelOrigin: curCoords, reassignedFromRoute: true, reassignedFromEventId: retState.event.id,
                            pzrEventId: pzrEv ? pzrEv.id : null,
                            recalledReturnTarget: (() => {
                                const oldTarget=retState.vehicleEntry.recalledReturnTarget;
                                if(oldTarget&&Number.isFinite(oldTarget.lat)&&Number.isFinite(oldTarget.lng))return oldTarget;
                                if (pzrEv && Number.isFinite(Number(pzrEv.lat)) && Number.isFinite(Number(pzrEv.lng))) return { lat: Number(pzrEv.lat), lng: Number(pzrEv.lng), label: `PZR ${pzrEv.city}` };
                                const base = unitExactLocations[u.name];
                                return base ? { lat: Number(base.lat), lng: Number(base.lng), label: `jednostka ${u.name}` } : null;
                            })(),
                            travelTime: routeSec, baseRouteSeconds: routeSec,
                            returnTime: returnRoute ? Math.max(5, Math.round(returnRoute.durationSec)) : routeSec,
                            returnRouteSeconds: returnRoute ? Math.max(5, Math.round(returnRoute.durationSec)) : routeSec,
                            travelGeometry: roadRoute.coordinates || [],
                            returnGeometry: returnRoute?.coordinates?.length>1 ? returnRoute.coordinates : (roadRoute.homeGeometry||[])
                        });
                        logToMainRadio(`${currentCountyCallsign} ➔ ${v.id}`,
                            `${v.id}, przerywacie powrót, przedysponowuję was bezpośrednio do zdarzenia w ${targetCity}${targetStreet ? ', ' + targetStreet : ''}.`,
                            '#00ffff', true);
                    } else {
                        if (pzrEv && Number.isFinite(Number(pzrEv.lat)) && Number.isFinite(Number(pzrEv.lng))) {
                            // Zastęp startuje z faktycznego punktu PZR, nie ze swojej remizy.
                            const outbound = await getRoadRouting(Number(pzrEv.lat), Number(pzrEv.lng), destLat, destLng, true);
                            const inbound = await getRoadRouting(destLat, destLng, Number(pzrEv.lat), Number(pzrEv.lng), true);
                            const routeSec = Math.max(5, Math.round(outbound.durationSec));
                            const returnSec = Math.max(5, Math.round(inbound.durationSec));
                            newSelection.push({
                                ...v, staffCommander:staffCommander(commanderForVehicle(v.id)), unitName: u.name, phase: 'PREP', prepTime: 4 + Math.floor(Math.random() * 7), pzrEventId: pzrEv.id,
                                recalledReturnTarget: { lat: Number(pzrEv.lat), lng: Number(pzrEv.lng), label: `PZR ${pzrEv.city}` },
                                travelTime: routeSec, baseRouteSeconds: routeSec, returnTime: returnSec, returnRouteSeconds: returnSec,
                                travelGeometry: outbound.coordinates || [],
                                returnGeometry: inbound.coordinates || [...(outbound.coordinates || [])].reverse()
                            });
                        } else {
                            const prox = await getUnitProximityAsync(u.name, targetCity, destLat, destLng);
                            detours.set(u.name,null);
                            const alt=detours.get(u.name);
                            const routeSec = alt?.sec||prox.sec;
                            const travelCoords = alt?.points||prox.coordinates||[];
                            newSelection.push({
                                ...v, staffCommander:staffCommander(commanderForVehicle(v.id)), unitName: u.name, phase: 'PREP', prepTime: prepSec,
                                recalledReturnTarget: unitExactLocations[u.name] ? { lat: Number(unitExactLocations[u.name].lat), lng: Number(unitExactLocations[u.name].lng), label: `jednostka ${u.name}` } : null,
                                travelTime: routeSec, baseRouteSeconds: routeSec, returnTime: routeSec, returnRouteSeconds: routeSec,
                                travelGeometry: travelCoords, diverted:prox.diverted, detourExtra:alt?routeSec-prox.sec:0, returnGeometry: [...travelCoords].reverse()
                            });
                        }
                    }
                    break;
                }
            }
        }
    }

    if(window.swdEngine)staffValidate(newSelection);
    selectedVehicles = newSelection;
    for(const v of selectedVehicles)if(links.has(v.id))v.gear=links.get(v.id);
    const countLbl = document.getElementById('lbl-selected-count');
    if(countLbl) countLbl.innerText = "Wybrano pojazdów: " + selectedVehicles.length;
    closeModal('modal-dispatch');
}

function spokenVehicleNumber(n) {
    const words=['','pierwszy','drugi','trzeci','czwarty','piąty','szósty','siódmy','ósmy','dziewiąty','dziesiąty','jedenasty','dwunasty','trzynasty','czternasty','piętnasty','szesnasty','siedemnasty','osiemnasty','dziewiętnasty'];
    const tens=['','','dwudziesty','trzydziesty','czterdziesty','pięćdziesiąty','sześćdziesiąty','siedemdziesiąty','osiemdziesiąty','dziewięćdziesiąty'];
    n=Number(n); return n<20?words[n]||String(n):[tens[Math.floor(n/10)],words[n%10]].filter(Boolean).join(' ');
}
function ospMovementWord(v, preferBrand=false) {
    const k=ospVehicleKind(v), b=ospVehicleBrand(v);
    const kind={'quad':'quadem','średni':'średnim','ciężki':'ciężkim','lekki':'lekkim','lekki techniczny':'lekkim technicznym','drabina':'drabiną','podnośnik':'podnośnikiem','operacyjny':'operacyjnym','kwatermistrzowski':'kwatermistrzowskim','techniczny':'technicznym'}[k];
    const brand={'Mercedes':'Mercedesem','Mercedes-Benz':'Mercedesem','Renault':'Renault','MAN':'MAN-em','Scania':'Scanią','Iveco':'Iveco','Volvo':'Volvo','Ford':'Fordem','Star':'Starem','Jelcz':'Jelczem','Volkswagen':'Volkswagenem','Toyota':'Toyotą','Fiat':'Fiatem','Daf':'DAF-em'}[b];
    return (preferBrand?brand||kind:kind||brand)||'zastępem';
}
function movementRadioLabel(vehicle) {
    if(currentCountyId==='opolski'&&/^48[01]/.test(vehicle.id))return vehicle.id.replace('[L]','-');
    const unit=unitsOSP.find(u=>u.vehicles.some(v=>v.id===vehicle.id));
    if(!unit){const m=pspParts(vehicle.id);return m?`${m[1]}-${m[2]}`:vehicle.id;}
    const companions=events.flatMap(e=>e.vehicles||[]).filter(v=>v.unitName===unit.name&&v.phase!=='DONE'&&v.id!==vehicle.id);
    if(!companions.length)return ospRadioName(unit).replace(/^OSP /,'');
    const profile=unit.vehicles.find(v=>v.id===vehicle.id);
    return `${ospRadioName(unit).replace(/^OSP /,'')}, ${ospMovementWord(profile,unit.vehicles.filter(v=>ospVehicleKind(v)===ospVehicleKind(profile)).length>1)}`;
}
function baseReport(v,callSign=''){
 const who=callSign||label88(v),osp=who.startsWith('OSP ');
 const options=osp?['w remizie.','w bazie.','powrót do remizy.']:['w koszarach.','w bazie.','w jednostce.'];
 if(!busy88())options.push(osp?'wróciliśmy do remizy.':'powrót do koszar, jesteśmy na miejscu.',osp?'zastęp w remizie.':'powróciliśmy do koszar.');
 return sk88(who)+vary88('base'+who,options);
}
function movementRadioMessage(vehicle, variants) {
    return `${movementRadioLabel(vehicle)}, ${variants[Math.floor(Math.random()*variants.length)]}`;
}
const pendingDepartureGroups = new Map();
function reportDepartures(ev, departed) {
    for (const v of departed) {
        const key = `${ev.id}:${v.unitName || v.id}`;
        let pending = pendingDepartureGroups.get(key);
        if (!pending) {
            pending = {ev, group: [], timer: null};
            pendingDepartureGroups.set(key, pending);
            pending.timer = setTimeout(() => {
                pendingDepartureGroups.delete(key);
                if (events.includes(ev)) emitDepartureGroup(ev, pending.group);
            }, 5050);
        }
        if (!pending.group.some(x => x.id === v.id)) pending.group.push(v);
    }
}
function emitDepartureGroup(ev, group) {
    group=group.filter(v=>ev.vehicles.includes(v)&&!v.detachedReturn&&['TRAVEL','ONSITE'].includes(v.phase));
    if (!group.length) return;
    const first=group[0], m=pspParts(first.id), osp=unitsOSP.find(u=>u.vehicles.some(v=>v.id===first.id));
    const dest=ev.type==='PZR'?'na zabezpieczenie rejonu w '+getSafePlace(ev):'do zdarzenia, '+getSafePlace(ev);
    let senderId=first.id, label=osp?ospRadioName(osp).slice(4):movementRadioLabel(first);
    let departure=m&&group.length===1?outingPick(['wyjazd','wyjeżdżamy','zgłaszam wyjazd']):'wyjazd';
    if(osp && group.length>1){
        const kinds=group.map(v=>{
            const car=osp.vehicles.find(p=>p.id===v.id)||v;
            return ospVehicleKind(car)||(/^GL(?:BM|M)/i.test(car.name)?'lekki':/^SLBus/i.test(car.name)?'bus':
                /^SLRr/i.test(car.name)?'rozpoznawczy':/SCCn/i.test(car.name)?'cysterna':ospVehicleBrand(car)||car.id);
        });
        if(group.length===2){
            const pair={'średni':'dwa średnie','ciężki':'dwa ciężkie','lekki':'dwa lekkie'};
            const detail=kinds[0]===kinds[1]&&pair[kinds[0]]||kinds.join(' i ');
            departure='wyjeżdżamy na dwa zastępy, '+detail;
        } else departure='wyjazd, liczba zastępów – '+group.length+',';
    }
    else if(group.length>1&&m){
        const j=['','jedynki','dwójki','trójki','czwórki','piątki','szóstki'][Number(m[1])];
        senderId=(group.find(x=>commanderForVehicle(x.id)===m[1]+'-13')||first).id;
        label=group.length>=3?`zastępy z ${j}`:group.map(v=>movementRadioLabel(v)).join(' i ');
    }
    const header=`${senderId} ➔ ${currentCountyCallsign}`;
    const equipment=group.filter(v=>v.gear).map(v=>`${v.id} z ${v.gear.kind==='boat'?'łodzią':v.gear.kind==='container'?'kontenerem':'przyczepą'} (${v.gear.name})`).join(', ');
    const target=dest;
    if(ev.type!=='PZR'&&!ev.plannedOuting&&!ev.regionalTrip){
      if(osp&&!first.eremizaInformed&&!first.brief88&&group.length===1&&!equipment&&!first.alert83&&!first.askedPrep6&&askAddress6(ev,first,osp))return;
      const send=answered=>{
        const active=group.filter(v=>ev.vehicles.includes(v)&&v.phase==='TRAVEL'&&!v.detachedReturn);
        if(ev.status!=='ACTIVE'||!active.length)return;
        const gear=active.filter(x=>x.gear).map(x=>(active.length>1?x.id.replace('[L]','-')+' ':'')+'z '+(x.gear.kind==='boat'?'łodzią':x.gear.kind==='container'?'kontenerem':'przyczepą')+(x.gear.name?' ('+x.gear.name+')':'')).join(', ');
        const body=departure84(ev,active,osp,gear);
        const reporting=active.find(v=>v.id===senderId)||active[0];
        logToMainRadio(reporting.id+' ➔ '+currentCountyCallsign,body,'#7CFC00',true,true,!answered);
      };
      if(first.brief88||busy88()||osp&&group.length===1&&(first.alert83?.confirmed||Math.random()<.65))send(false);
      else queueRadioCall('main',senderId,send,osp&&group.length===1&&first.alert83?{e:ev,v:first,depart:true}:null);
      return;
    }
    const message=`${label}, ${departure} ${target}${equipment?", "+equipment:""}.`;
    if(group.length>1&&m) queueRadioCall('main',senderId,answered=>logToMainRadio(header,message,'#7CFC00',true,true,!answered));
    else logToMainRadio(header,message,'#7CFC00',true);
}

// Czas działań rusza dopiero po przyjeździe wszystkich zadysponowanych pojazdów.
function allDispatchedUnitsArrived(ev) {
    if(Object.values(ev.outsideGroups||{}).some(g=>g.left>0))return false;
    const assigned = ev && Array.isArray(ev.vehicles) ? ev.vehicles.filter(v => !v.awaitAlarm && v.detachedReturn !== true && v.phase !== 'DONE' && !v.refusalReason) : [];
    // Gdy wszystkie OSP odmówiły i zostały zdjęte z karty, zdarzenie nie może wisieć bez końca.
    if (ev.needsReplacement && !assigned.length) return false;
    return assigned.length > 0 && assigned.every(v => v.phase === 'ONSITE');
}

const pendingRoadRetries = new WeakMap();
function ensureMovingRoad(ev,v,returning){
    const field=returning?'returnGeometry':'travelGeometry';
    if(returning&&ev.road822&&!v.checked822&&!v.detachedReturn&&!v.returnOrigin){v.checked822=true;v.returnGeometry=[];}
    if(v[field]?.length>1)return true;
    if(!window.swdEngine)return false;
    const now=Date.now();

    const base=unitExactLocations[v.unitName];
    const point=x=>Array.isArray(x)?x:[x?.lat,x?.lng];
    const target=point(v.recalledReturnTarget||base);
    const incident=destination22(ev,v);
    const from=v[field]?.[0]|| (returning?point(v.returnOrigin||incident):point(v.travelOrigin||v.recalledReturnTarget||base));
    const to=returning?target:incident;
    if(![...from,...to].every(n=>n!=null&&Number.isFinite(Number(n))))return false;
    if(haversineKm(...from,...to)<0.015){v[field]=[from,from];return true;}
    // Na ekspresówce brak geometrii nie zatrzymuje czasu przejazdu.
    const estimate=!!ev.road822;
    const left=returning?'returnTime':'travelTime',total=returning?'returnRouteSeconds':'baseRouteSeconds';
    if(estimate&&(!Number.isFinite(v[left])||!Number.isFinite(v[total])||v[total]<=0)){
        const seconds=Math.max(5,Math.round(haversineKm(...from,...to)*23));
        v[total]=v[left]=seconds;
    }
    if((pendingRoadRetries.get(v)||0)>now)return estimate;
    pendingRoadRetries.set(v,Infinity);
    const phase=v.phase,token=v.route22,via=!returning&&v.via22;
    getRoadRouting(...from,...(via?via[0]:to),true).then(route=>{
        if(v.route22!==token)return;
        if(via&&route.coordinates?.length>1){
            if(haversineKm(...route.coordinates.at(-1),...via[0])>.035)return;
            route={...route,coordinates:[...route.coordinates,...via],durationSec:route.durationSec+via.slice(1).reduce((sum,p,i)=>sum+23*haversineKm(...via[i],...p),0)};
        }
        if(v.phase!==phase||v[field]?.length>1)return;
        if(estimate){
            const dest=returning?point(v.recalledReturnTarget||base):destination22(ev,v);
            if(v[left]<=0||dest[0]!==to[0]||dest[1]!==to[1])return;
        }
        if(route.coordinates?.length>1){
            v[field]=route.coordinates;
            const sec=Math.max(1,Math.round(route.durationSec));
            const ratio=estimate?Math.min(1,v[left]/Math.max(1,v[total])):1;
            v[total]=sec;
            v[left]=Math.max(1,Math.round(sec*ratio));
            if(!returning){delete v.railStops;if(!v.toPoint&&!v.reassignedFromRoute){v.returnGeometry=[];}}
            saveSimulationState();
        }
    }).catch(console.warn).finally(()=>{if(v.route22===token)pendingRoadRetries.set(v,Date.now()+5000)});
    return estimate;
}
function runSimulationTick() {
 tick90();
 resume89();
    advanceSimulationClock();
    routineRadioTick();
    processWeatherGame();runQueue813();
    operationsTick();tickRegional();
    tickEwid();
    processPlannedOutings();sportsTick();hospitalTick();reignitionTick();inspectionTick();
    let needsRender = false;

    events.forEach(ev => {
        if (ev.status === 'ACTIVE') {
            const commander89=incidentLead(ev);
 if(ev.platoon90){move90(ev);return;}
            if(commander89&&ev.reconReport&&!ev.plannedOuting&&!ev.regionalTrip&&ev.type!=='PZR')scene90(ev,commander89);
            if(commander89&&ev.reconReport&&!ev.plannedOuting&&!ev.regionalTrip&&ev.type!=='PZR'&&!ev.falseAlarmDetected&&!ev.closure&&!ev.awaitingProvince){
             secondFire89(ev,commander89);power89(ev,commander89);smoke89(ev);
             if(ev.worse89&&!ev.patientSent&&ev.services?.prm&&!serviceDone(ev,'prm')&&ev.remainingSeconds<=1){
              if(!ev.serviceArrivals?.prm)ev.remainingSeconds=2;
              else if(!patientWaiting(ev)){ev.patientSent=true;actionReport(ev,medicalUpdate(ev)||'Poszkodowany przekazany ZRM.');}
             }
            }
            command87(ev);incidentExtras(ev);
            syncDuty(ev);
            if(ev.type!=='PZR' && ev.kdrVehicleId && !ev.vehicles.some(v=>v.id===ev.kdrVehicleId&&v.phase==='ONSITE')) {
                const next=ev.vehicles.filter(v=>v.phase==='ONSITE'&&!cargo87(v)).sort((a,b)=>getCommandRank(b,ev)-getCommandRank(a,ev))[0];
                if(next) updateIncidentCommand(ev,next); else {ev.kdrVehicleId=null;ev.kdrUnitName=null;ev.kdrRank=0;ev.kdrCallsign=null;}
            }
            advanceGroups(ev);
            for(const v of ev.vehicles)if(v.phase==="PREP"){if(!v.shiftRole)commanderForVehicle(v.id);if(!ev.plannedOuting&&ev.type!=="PZR")scanCrossings(v)}
            processEventRadioFollowups(ev);
            processIncidentDevelopment(ev);
            monitoringCallback(ev);
            incidentIntelligence(ev);radioProgress(ev);field813(ev);commandTick(ev);if(!ev.finding){fieldMessages(ev);incidentProgress(ev);}
            fieldCorrection6(ev);radioJobs6(ev);extraScene83(ev);kdrRelease(ev);
            crewReliefTick(ev);
            if (ev.recognitionPending && Date.now() >= Number(ev.recognitionDueAt || 0)) {
                const firstOnScene = (ev.vehicles || []).find(v => v.id === ev.recognitionVehicleId && v.phase === 'ONSITE')
                    || (ev.vehicles || []).find(v => v.phase === 'ONSITE');
                if (firstOnScene) triggerArrivalRadioReport(ev, firstOnScene);
            }
            const departedThisTick=[],arrivals88=[];
            ev.vehicles.forEach(v => {
                if (v.detachedReturn === true && v.phase === 'RETURN') {
                    if(!ensureMovingRoad(ev,v,true))return;
                    returningCrewReport(ev,v);
                    if(v.roadStop)return;
                    watch88(ev,v);beginReturn83(ev,v);if (v.returnTime > 0) { if(!trafficWait(ev,v,true))v.returnTime--; needsRender = true; }
                    else {
                        v.phase = 'DONE';
                        stampEremiza(ev,v,'returnTime');v.base83=!getActivePzrForVehicle(v.id);
                        const activePzr = getActivePzrForVehicle(v.id);
                        [...unitsPSP, ...unitsOSP].forEach(u => {
                            const veh = u.vehicles.find(vObj => vObj.id === v.id&&!withdrawn(vObj));
                            if (veh) veh.status = activePzr ? 'yellow' : 'green';
                        });
                        if(activePzr||!ewEligible8(ev)||Math.random()>=.5)logToMainRadio(
                            `${v.id} ➔ ${currentCountyCallsign}`,
                            activePzr?movementRadioMessage(v,['na zabezpieczeniu rejonu.']):baseReport(v),
                            activePzr ? '#ffd700' : '#00ff7f', true
                        );
                        needsRender = true;
                    }
                    return;
                }
                if (v.phase === 'PREP') {
                    if(v.awaitAlarm)return;
 alarm90(v);
                    alarmHold88(ev,v);tryAlarm83(ev,v);
                    const question=ospDispatchQuestions.get(v.unitName);
                    if(question && question.v===v && Date.now()>=question.next) repeatOspDispatch(question);
                    if(v.ospDepartureAt) delete v.ospDepartureAt;
                    if (v.prepTime > 1) {
                        v.prepTime--; needsRender = true;
                        if (!v.eremizaInformed && v.alarmQuestionAt != null && v.prepTime <= v.alarmQuestionAt) {
                            delete v.alarmQuestionAt;
                            askOspDispatch(ev,v);
                        }
                    }
                    else {
                        depart83(ev,v,departedThisTick);
                        needsRender = true;
                    }
                }
                else if (v.phase === 'TRAVEL') {
                    if(v.staged)return;
                    if(ev.road822){start22(ev);if(approach22(ev,v))return;}
                    if(ev.field813){
                      roadFind813(ev,v);
                      const h=ev.field813.hazard;
                      if(h?.car===v.id&&(!h.done||h.hold>simClockSeconds))return;
                      if(h?.hold&&h.car===v.id){delete h.hold;incidentUpdate(ev,v,'Konar usunięty z pobocza, kontynuujemy dojazd.',currentCountyCallsign,true);}
                    }
                    if(v.toPoint&&v.travelTime<=0){
                       v.staged=true;incidentUpdate(ev,v,'Jesteśmy w punkcie koncentracji, czekamy na dyspozycję.',currentCountyCallsign,true);return;
                    }
                    if(!ensureMovingRoad(ev,v,false))return;
                    if(v.diverted){delete v.diverted;incidentUpdate(ev,v,'Droga zamknięta, jedziemy objazdem.',currentCountyCallsign,true);}
                    verifyNumber88(ev,v);enRouteFacts(ev,v);if(!v.check88)firstEnRouteQuestion(ev,v);
                    // Awarie wyłączone na życzenie gracza.
                    if (v.travelTime > 0) { if(!roadObstruction(ev,v)&&!handleDelay(ev,v)) v.travelTime--; needsRender = true; }
                    else {
                        if(ewEligible8(ev)&&!ev.regionalTrip&&!v.reliefFor){
                          if(!v.pending83){
                           const tablet=Math.random()<.58;
                           v.pending83={tablet,left:ev.search&&!ev.search.fixed?1:tablet&&Math.random()<.06?10:2};
                          }
                          if(--v.pending83.left>0)return;
                        }
                        arrive83(ev,v,!!v.pending83?.tablet,arrivals88);
                        needsRender = true;
                    }
                }
            });

            arrival88(ev,arrivals88);routeTalk88(ev);reportDepartures(ev, departedThisTick);
            // Po odmowie wyjazdu OSP usuń zastęp z listy SiS na karcie zdarzenia.
            // Meldunek odmowy pozostaje w korespondencji radiowej, a pojazd w remizie jest gotowy.
            const refusedVehicleIds = ev.vehicles.filter(v => v.refusalReason).map(v => String(v.id));
            if (refusedVehicleIds.length) {
                fleetLog6();
                ev.vehicles = ev.vehicles.filter(v => !v.refusalReason);
                selectedVehicles = selectedVehicles.filter(v => !refusedVehicleIds.includes(String(v.id)));
                needsRender = true;
            }

            // Nie skracaj czasu działań, dopóki choć jeden zadysponowany zastęp jest w drodze.
            if(ev.closure?.stage==='wait'&&(ev.serviceArrivals?.[ev.closure.key]||serviceDone(ev,ev.closure.key)))ev.remainingSeconds=0;
            if(nightLanding(ev)){updateServices(ev);if(serviceDone(ev,'lpr'))ev.remainingSeconds=0;}
            const allUnitsOnScene = (!ev.search||ev.search.fixed)&&allDispatchedUnitsArrived(ev)&&(!nightLanding(ev)||serviceDone(ev,'lpr'));
            if (ev.type !== 'PZR' && allUnitsOnScene && !ev.recognitionPending && ev.remainingSeconds > 0) {
                if(!hold90(ev)&&(!ev.flow90||ev.flow90.ready||ev.contained||ev.overhaul||ev.flow90.rounds>0||simClockSeconds%36===0)&&!heightPaused87(ev)&&(!grassWork(ev)||grassStaff(ev,atScene(ev)).sufficient||simClockSeconds%24===0))ev.remainingSeconds--; needsRender = true;
            } else if (ev.type !== 'PZR' && allUnitsOnScene && !ev.recognitionPending && ev.remainingSeconds === 0) {
                if(hold90(ev)||ev.awaitingProvince&&reportDue(ev))return;
                if(ev.awaitingProvince){delete ev.awaitingProvince;triggerEventFinishAndReturn(ev);needsRender=true;return;}
                if((ev.story&&!ev.story.result)||ev.finding?.review)ev.remainingSeconds=1;
                else if(nightLanding(ev)||(!startOverhaul(ev)&&!closureStep(ev)))triggerEventFinishAndReturn(ev); needsRender = true;
            }
        }
        else if (ev.status === 'FINISHED'||ev.hold8) {
            if(ev.serviceLog?.some(r=>!r.end))updateServices(ev);
            ev.vehicles.forEach(v => {
                if (v.phase === 'RETURN') {
                    if(!ensureMovingRoad(ev,v,true))return;
                    returningCrewReport(ev,v);
                    if(v.roadStop)return;
                    watch88(ev,v);beginReturn83(ev,v);if (v.returnTime > 0) { if(!trafficWait(ev,v,true))v.returnTime--; needsRender = true; }
                    else {
                        v.phase = 'DONE';
                        stampEremiza(ev,v,'returnTime');v.base83=!getActivePzrForVehicle(v.id);
                        const activePzr = (ev.type !== 'PZR') ? getActivePzrForVehicle(v.id) : null;

                        [...unitsPSP, ...unitsOSP].forEach(u => {
                            const veh = u.vehicles.find(vObj => vObj.id === v.id&&!withdrawn(vObj));
                            if (veh) veh.status = activePzr ? 'yellow' : 'green';
                        });

                        if (activePzr) {
                            const pzrVehObj = activePzr.vehicles.find(pv => pv.id === v.id);
                            if (pzrVehObj) pzrVehObj.phase = 'ONSITE';
                            logToMainRadio(`${v.id} ➔ ${currentCountyCallsign}`, movementRadioMessage(v, [`powrót na zabezpieczenie rejonu w ${activePzr.city}.`, `jesteśmy ponownie na zabezpieczeniu w ${activePzr.city}.`]), '#ffd700', true);
                        } else {
                            if(!ewEligible8(ev)||Math.random()>=.5)logToMainRadio(`${v.id} ➔ ${currentCountyCallsign}`, baseReport(v), '#00ff7f', true);
                        }
                        needsRender = true;
                    }
                }
            });
        }
    });

    fleetLog6();track8();
    if(window.swdEngine)return;
    renderEvents(); 
    updateMapMarkers(); 
    saveSimulationState();

    renderSelectedEventDetails();
    ensureVersionBadgeInStatusBar();

    const clockEl = document.getElementById('clock-box');
    if (clockEl) clockEl.innerText = getSimulationClockLabel();
    updateWeatherDisplay();
}

function renderEvents() {
    if (window.swdEngine) return;
    const merged=events.find(e=>e.id===selectedEvIdForRadio)?.merged8;
    if(merged&&events.some(x=>x.id===merged&&!x.merged8)){selectEvent(merged);return;}
    ewidMenu();
    const tbody = document.getElementById('events-body');
    if (!tbody) return;
    const rows=new Map([...tbody.rows].map(row=>[row.dataset.evId,row]));
    let cursor=tbody.firstElementChild;
    if (typeof events === 'undefined' || !Array.isArray(events)) return;

    list8().forEach(({e:ev,first,count,hidden}) => {
        const key=String(ev.id);
        const tr=rows.get(key)||document.createElement('tr');
        rows.delete(key);
        if(tr!==cursor)tbody.insertBefore(tr,cursor);
        else cursor=cursor.nextElementSibling;
        if(tr.dataset.evId===undefined)tr.dataset.evId=key;tr.hidden=hidden;tr.style.display=hidden?'none':'';
        tr.style.color='';
        tr.className = (ev.status === 'ACTIVE' ? 'active-ev' : 'finished-ev') + (typeof selectedEvIdForRadio !== 'undefined' && selectedEvIdForRadio === ev.id ? ' selected-ev' : '');
        if (ev.status === 'ACTIVE' && ev.type === 'PZR' && selectedEvIdForRadio !== ev.id) tr.style.color = '#ffff00';
        tr.ondblclick = () => {if(ev.hold8)return desk8(ev.id); if (typeof openEditEventModal === 'function') openEditEventModal(ev.id); };
        tr.onclick = () => { if (typeof selectEvent === 'function') selectEvent(ev.id); };

        let timeDisplay = "";
        if(ev.hold8)timeDisplay='Długotrwałe • zamknij w Karcie manipulacyjnej';
        else if (ev.status === 'FINISHED') {
            const anyReturning = ev.vehicles.some(v => v.phase === 'RETURN' && v.returnTime > 0);
            timeDisplay = ev.vehicles.some(v=>v.phase==='RETURN'&&v.roadStop)?'Postój – zgłoszenie':anyReturning ? "Powrót SiS..." : "0:00 min (Zakończono)";
        } else if (ev.vehicles.some(v=>v.awaitAlarm&&v.phase==='PREP')&&!activeSupportVehicles(ev).length) {
            timeDisplay = 'OSP • oczekuje na alarmowanie';
        } else if (ev.search?.asked&&!ev.search.fixed) {
            timeDisplay = 'Sprawdź adres • Dowodzenie';
        } else if (!ev.vehicles.some(v=>!v.detachedReturn && !['DONE','RETURN'].includes(v.phase))) {
            timeDisplay = 'Nie zadysponowano SiŚ';
        } else if (ev.type === 'PZR') {
            timeDisplay = !ev.firstArrived ? "Dojazd na PZR..." : "Zabezpieczenie rejonu (Aktywne)";
        } else if (ev.recognitionPending) {
            timeDisplay = `Rozpoznanie na miejscu...`;
        } else if (typeof allDispatchedUnitsArrived === 'function' && !allDispatchedUnitsArrived(ev)) {
            timeDisplay = `Oczekiwanie na dojazd wszystkich jednostek...`;
        } else {
            timeDisplay = `${ev.closure?.stage==='inquiry'?'Oględziny':ev.closure?.stage==='light'?'Oświetlanie':ev.closure?.stage==='guard'?'Dozór':ev.closure?'Przekazanie miejsca':ev.overhaul?'Dogaszanie':'Działania'}: ${typeof formatMMSS === 'function' ? formatMMSS(ev.remainingSeconds) : ev.remainingSeconds + 's'}`;
        }

        if(reportDue(ev))timeDisplay='☎ Meldunek SKKW • '+timeDisplay;
        const fullPlace = formatEventListPlace(ev);

        const rowData=JSON.stringify([timeDisplay==='Nie zadysponowano SiŚ',ev.time,ev.jrg,fullPlace,ev.vehicles.length,ev.type,ev.desc,ev.falseAlarmDetected,ewState8(ev),count,first,ev.group8,ev.status]);
        if(tr._swdRow===rowData){
            const timer=tr.cells[9].firstElementChild;
            if(timer.textContent!==timeDisplay)timer.textContent=timeDisplay;
            return;
        }
        tr._swdRow=rowData;
        tr.innerHTML = `
            <td>${ev.id}/???/2026</td>
            <td class="ewid-number" style="color:${ev.type==='PZR'?'inherit':['kw','done'].includes(ewState8(ev))?'var(--text-green, #00ff00)':'#ff3030'} !important">${ev.type==='PZR'?'—':ewidNumber(ev)}</td>
            <td>${ev.time}</td>
            <td>KM PSP Lublin</td>
            <td>${ev.jrg}</td>
            <td>${fullPlace} <span style="cursor:pointer;" onclick="event.stopPropagation(); if(typeof focusEventOnMap==='function') focusEventOnMap(${ev.id});">📍</span></td>
            <td>${ev.vehicles.length}</td>
            <td>${ev.type}</td>
            <td>${ev.desc || (ev.type === 'PZR' ? 'Przekazanie na zabezpieczenie rejonu' : '')}${ev.falseAlarmDetected ? ' <span style="color:#b00000;font-weight:bold;">[ALARM FAŁSZYWY]</span>' : ''}</td>
            <td><b style="${timeDisplay==='Nie zadysponowano SiŚ'?'color:#e33838':''}">${timeDisplay}</b></td>
        `;
        if(ewEligible8(ev)){
          tr.cells[0].textContent='';
          if(first)extraButton(tr.cells[0],(collapsed8.has(ev.group8)?'▶ ':'▼ ')+count,a=>{a.stopPropagation();if(collapsed8.has(ev.group8))collapsed8.delete(ev.group8);else collapsed8.add(ev.group8);tr._swdRow=null;renderEvents()});
          extraButton(tr.cells[0],(count>1&&!first?'↳ ':'')+'ID '+ev.id,a=>{a.stopPropagation();desk8(ev.id)}).title='Karta manipulacyjna';
          tr.cells[1].onclick=a=>{a.stopPropagation();openEwid(ev.id)};tr.cells[1].style.cursor='pointer';
        }
    });
    for(const row of rows.values())row.remove();
}


function startSimulationLoop() {
    if (simIntervalId) clearInterval(simIntervalId);
    const intervalMs = Math.max(100, Math.round(1000 / simSpeed));
    simIntervalId = setInterval(runSimulationTick, intervalMs);
}

function scheduleNextAutoCPR(isBurstEvent = false) {
    if (autoCprTimeoutId) clearTimeout(autoCprTimeoutId);

    // Normalnie zgłoszenie co 4–7 minut. Sporadycznie po zgłoszeniu
    // może wejść krótka seria: łącznie maksymalnie 2–3 zgłoszenia.
    const normalDelay = Math.floor(Math.random() * (7 * 60 * 1000 - 4 * 60 * 1000 + 1)) + 4 * 60 * 1000;
    const burstDelay = Math.floor(Math.random() * (30 - 15 + 1)) + 15;
    const warningDegree = Number(activeWeatherEpisode?.degree || 1);
    const stormMin = warningDegree === 3 ? 25000 : warningDegree === 2 ? 60000 : 150000;
    const stormMax = warningDegree === 3 ? 90000 : warningDegree === 2 ? 180000 : 300000;
    const stormDelay = Math.floor(Math.random() * (stormMax - stormMin + 1)) + stormMin;
    const delayMs = isStormWeather()
        ? Math.max(2000, Math.round(stormDelay / simSpeed))
        : (isBurstEvent
            ? Math.max(8000, Math.round(burstDelay * 1000 / simSpeed))
            : Math.max(8000, Math.round(normalDelay / simSpeed)));

    autoCprTimeoutId = setTimeout(() => {
        const cprModal = document.getElementById('cpr-modal');
        const launcherModal = document.getElementById('modal-launcher');
        const isLauncherOpen = launcherModal && launcherModal.style.display === 'flex';
        const isCprOpen = cprModal && cprModal.style.display === 'flex';

        // Nie nadpisujemy aktywnej formatki CPR. Czekamy krótko i próbujemy ponownie.
        if (isLauncherOpen || isCprOpen) {
            scheduleNextAutoCPR(autoCprBurstRemaining > 0);
            return;
        }

        simulateIncomingCPR();

        if (autoCprBurstRemaining > 0) {
            autoCprBurstRemaining--;
            scheduleNextAutoCPR(true);
        } else {
            // Około 1 na 6 zwykłych zgłoszeń rozpoczyna serię z 1–2 dodatkowymi.
            autoCprBurstRemaining = Math.random() < 0.16
                ? (Math.random() < 0.5 ? 1 : 2)
                : 0;
            scheduleNextAutoCPR(autoCprBurstRemaining > 0);
        }
    }, delayMs);
}

renderUnits();
updateWeatherDisplay(true);
const initialClockBox = document.getElementById('clock-box');
if (initialClockBox) initialClockBox.textContent = getSimulationClockLabel();

function saveEvent(alarmMode = null) {
    const cityInput = document.getElementById('inp-ev-city');
    let city = cityInput ? cityInput.value.trim() : "";
    if (!city) { alert('Proszę podać miejscowość!'); return; }

    // Miejscowość musi pochodzić z aktywnego profilu. Nie pozwalamy użyć
    // przypadkowej nazwy ani podstawiać współrzędnych miejscowości domyślnej.
    const exactTownKey = resolveTownKey(city);
    if (!exactTownKey) {
        const townKeys = Object.keys(locationsDatabase);
        const sameNameOptions = townKeys.filter(t =>
            getTownBaseName(t).toLocaleLowerCase('pl-PL') === city.toLocaleLowerCase('pl-PL')
        );
        if (sameNameOptions.length > 1) {
            alert(`Miejscowość „${city}” występuje w kilku gminach. Wybierz właściwą pozycję z podpowiedzi: ${sameNameOptions.join(' / ')}.`);
        } else {
            alert(`Nie znaleziono miejscowości „${city}” w aktywnym profilu. Wybierz miejscowość z podpowiedzi.`);
        }
        return;
    }
    city = exactTownKey;
    if (cityInput) cityInput.value = city;
    // Ustal rejon ponownie w chwili zapisu, aby ręczne wpisanie miejscowości
    // bez kliknięcia podpowiedzi nie zostawiało domyślnej JRG 1 Lublin.
    const selectedJrgNow = document.getElementById('inp-ev-jrg')?.value || '';
    const assignedJrg = (eventJrgManualOverride && selectedJrgNow) ? selectedJrgNow : autoSelectJRGByCity(city);
    const regionField = document.getElementById('inp-ev-region');
    if (regionField) regionField.value = locationsDatabase[city] || '';

    const typeChecked = document.querySelector('input[name="ev-type"]:checked');
    const typeVal = typeChecked ? typeChecked.value : 'P';
    const subSel = document.getElementById('inp-ev-subtype');
    const subtypeVal = typeVal === 'PZR' ? 'Zabezpieczenie rejonu' : (subSel && subSel.value ? subSel.value : 'Zgłoszenie operacyjne');
    
    const descInput = document.getElementById('inp-ev-desc');
    let descVal = descInput ? descInput.value : '';
    descVal = descVal.replace(/^(P|MZ|AF|CW|WG|BL|ZPR)\s*-\s*/i, "").trim();
    if (typeVal === 'PZR' && !descVal) descVal = `Przekazanie na zabezpieczenie rejonu operacyjnego (${city})`;

    const streetInput = document.getElementById('inp-ev-street');
    const streetVal = (streetInput && streetInput.value && !streetInput.value.includes('undefined')) ? streetInput.value.trim() : '';
    const editingEventForSave = activeEditingId !== null
        ? events.find(e => e.id === activeEditingId)
        : null;
    // Zapamiętaj SiS przed zmianą tablicy vehicles w obiekcie zdarzenia.
    const previouslyAssignedVehicleIds = new Set(
        (editingEventForSave?.vehicles || []).filter(v=>!v.detachedReturn&&v.phase!=='DONE'&&!v.cancelledDispatch&&!v.refusalReason).map(vehicle => String(vehicle.id))
    );
    const expresswayLocationForSave = pendingExpresswayEventLocation
        ? { ...pendingExpresswayEventLocation }
        : (editingEventForSave && editingEventForSave.highway &&
            Number.isFinite(Number(editingEventForSave.lat)) && Number.isFinite(Number(editingEventForSave.lng))
            ? { lat: Number(editingEventForSave.lat), lng: Number(editingEventForSave.lng), road: editingEventForSave.highway, area: editingEventForSave.highwayArea || '', direction: editingEventForSave.highwayDirection || '' }
            : null);

    return (async () => {
        // Zdarzenie ekspresowe ma własne współrzędne drogi; nie geokodujemy go jako adresu miejscowości.
        const savedPoint=getCurrentIncidentCoordinates(city,streetVal);
        const eventCoords = savedPoint || (expresswayLocationForSave
            ? { lat: expresswayLocationForSave.lat, lng: expresswayLocationForSave.lng }
            : await resolveExactCoordinates(streetVal, city));
        if(typeVal!=='PZR'&&(!eventCoords||(eventCoords.approximate&&(currentCountyId!=='opolski'||!savedPoint)))){
            const reason='Nie potwierdzono adresu. Sprawdź miejscowość, ulicę i numer budynku.';
            if(window.swdEngine)throw Error(reason);
            alert(reason);return;
        }
        const finalAssignedJrg = (editingEventForSave?.jrg && !eventJrgManualOverride) ? editingEventForSave.jrg : (eventJrgManualOverride && selectedJrgNow)
            ? selectedJrgNow
            : (eventCoords
                ? autoSelectJRGByCity(city, streetVal, eventCoords.lat, eventCoords.lng)
                : assignedJrg);
        if(typeVal!=='PZR'&&!finalAssignedJrg){
            const reason='Nie ustalono jednoznacznego rejonu JRG z mapy Abakus (granica lub poza obszarem). Sprawdź lokalizację lub wskaż rejon ręcznie.';
            if(window.swdEngine)throw Error(reason);
            alert(reason);return;
        }
        updateEventJrgRegionDisplay(finalAssignedJrg);

        for (const sv of selectedVehicles) {
            if (!sv.phase) {
                sv.phase = 'PREP';
                sv.prepTime = generateDeparturePrepSeconds(sv.unitName);
                const prox = await getUnitProximityAsync(
    sv.unitName,
    city,
    eventCoords ? eventCoords.lat : null,
    eventCoords ? eventCoords.lng : null
);
                sv.travelTime = prox.sec; sv.baseRouteSeconds = prox.sec; sv.returnTime = prox.sec;
                sv.travelGeometry = prox.coordinates || [];
                sv.returnGeometry = [...sv.travelGeometry].reverse();
            }
        }

        const savedFlags=readEventFlags(), savedNotes=document.getElementById('event-notes').value.trim().slice(0,2000);
        let targetEventObj = null;
        let detachedReturnVehicles = editingEventForSave?.vehicles?.filter(v=>v.detachedReturn && v.phase==='RETURN' && !selectedVehicles.some(x=>x.id===v.id)) || [];

        if (activeEditingId !== null && editingEventForSave && Array.isArray(editingEventForSave.vehicles)) {
            const selectedIdsNow = new Set(selectedVehicles.map(v => String(v.id)));
            const removedVehicles = editingEventForSave.vehicles.filter(v => !selectedIdsNow.has(String(v.id)) && v.detachedReturn !== true);
            for (const oldVehicle of removedVehicles) {
                if (['PREP','TRAVEL','ONSITE'].includes(oldVehicle.phase)) {
                    recallVehicle(editingEventForSave,oldVehicle);
                    if(oldVehicle.phase==='RETURN')detachedReturnVehicles.push(oldVehicle);
                }

            }
        }

        if (activeEditingId === null) {
            const timeInput = document.getElementById('inp-ev-time');
            const regInput = document.getElementById('inp-ev-region');
            const jrgInput = document.getElementById('inp-ev-jrg');
            const fallback = eventCoords
    ? [eventCoords.lat, eventCoords.lng]
    : (gpsCoords[city] || COUNTY_PROFILES[currentCountyId].mapCenter);
            const calcDuration = calculateActionDurationSeconds(descVal, subtypeVal, typeVal);
            const newEv = {
                id: events.length + 1,
                time: timeInput && timeInput.value ? timeInput.value : getSimulationTimeOnly(),
                city: city,
                region: regInput ? regInput.value : (locationsDatabase[city] || ''),
                street: streetVal,
                highway: expresswayLocationForSave ? expresswayLocationForSave.road : null,
                highwayArea: expresswayLocationForSave ? (expresswayLocationForSave.area || '') : '',
                highwayDirection: expresswayLocationForSave ? (expresswayLocationForSave.direction || '') : '',
                lat: fallback[0], lng: fallback[1],
                desc: descVal, type: typeVal, subtype: subtypeVal,
                remainingSeconds: calcDuration, firstArrived: false, radioReported: false, radioLogs: [],
                // Wynik eCall ustala classify6 po przypisaniu formatki.
                // Wynik jest ukryty do czasu rozpoznania zastępu na miejscu (10–15 s).
                // 90% alarmów z monitoringu okaże się fałszywych; pozostałe 10% będzie prawdziwe.
                monitoringAlarm: /alarm z monitoringu pożarowego/i.test(String(descVal || '')),
                falseAlarmCandidate: /alarm z monitoringu pożarowego/i.test(String(descVal || '')) && Math.random() < 0.90,
                recognitionPending: false, recognitionReported: false, recognitionDueAt: null, recognitionVehicleId: null,
                jrg: finalAssignedJrg || (jrgInput ? jrgInput.value : ''),
                services: { ...servicesState },
                vehicles: [...selectedVehicles],
                status: 'ACTIVE'
            };
            if(pendingCprPoint?.openLine || (pendingCprPoint?.street===streetVal&&pendingCprPoint.city===city))bindDispatch(newEv,pendingCprPoint);
            if(pendingCprPoint?.monitoringAlarm){newEv.monitoringAlarm=true;newEv.monitor8=pendingCprPoint.monitor8||monitor8(pendingCprPoint);newEv.originalSSP8=pendingCprPoint.desc;}
            if(pendingCprPoint?.street===streetVal&&pendingCprPoint.city===city){
                if(pendingCprPoint.search)newEv.search={...pendingCprPoint.search};
                if(pendingCprPoint.hospital)newEv.hospital=pendingCprPoint.hospital;
            }
            newEv.ewidYear=getSimulationClockParts().date.getFullYear();
            events.push(newEv);
            targetEventObj = newEv;
            selectEvent(newEv.id);
        } else {
            const ev = events.find(e => e.id === activeEditingId);
            if (ev) {
               ev.city = city;
               ev.region = locationsDatabase[city] || ev.region || '';
               ev.jrg = finalAssignedJrg || (jrgInput ? jrgInput.value : ev.jrg);
               ev.street = streetVal;
               if (expresswayLocationForSave) {
                   ev.highway = expresswayLocationForSave.road || ev.highway;
                   ev.highwayArea = expresswayLocationForSave.area || ev.highwayArea || '';
                   ev.highwayDirection = expresswayLocationForSave.direction || ev.highwayDirection || '';
               }

if (eventCoords) {
    ev.lat = eventCoords.lat;
    ev.lng = eventCoords.lng;
}

ev.desc = descVal;
ev.type = typeVal;
                ev.subtype = subtypeVal; ev.services = { ...servicesState, ...Object.fromEntries(Object.keys(ev.services||{}).filter(k=>ev.services[k]).map(k=>[k,true])) };
                for(const key of Object.keys(servicesState))if(!ev.services[key]){
                    if(ev.serviceArrivals)delete ev.serviceArrivals[key];
                    ev.aiFollowups=ev.aiFollowups?.filter(item=>item.service!==key);
                }
                ev.vehicles = [...selectedVehicles, ...detachedReturnVehicles];
                targetEventObj = ev;
            }
        }

        // Karta tylko rezerwuje OSP. Alarm uruchamia sendOspAlarm.
        if(targetEventObj) {
            for(const sv of selectedVehicles){
                if(sv.redirectedPlanId){const p=plannedOutings.find(x=>x.id===sv.redirectedPlanId);if(p)p.state='redirected';delete sv.redirectedPlanId;}
                if(sv.redirectedPlannedEventId!=null){const old=events.find(x=>x.id===sv.redirectedPlannedEventId);if(old&&old!==targetEventObj){old.vehicles=old.vehicles.filter(x=>x.id!==sv.id);if(!old.vehicles.length){old.status='FINISHED';old.remainingSeconds=0;}}delete sv.redirectedPlannedEventId;}
            }
            const planned = plannedOutings.find(p=>selectedVehicles.some(v=>v.plannedId===p.id)&&p.state==='departed');
            if(planned) { targetEventObj.plannedOuting=planned.kind; targetEventObj.lat=planned.lat; targetEventObj.lng=planned.lng; targetEventObj.remainingSeconds=Math.max(1,Math.ceil((planned.endGame-Math.max(simClockSeconds,planned.arriveGame))/12)); targetEventObj.firstArrived=planned.arrived; planned.state='linked'; }
        }
        if(targetEventObj)syncDuty(targetEventObj);
        const newlyAddedOspVehicles = selectedVehicles.filter(vehicle =>
            !vehicle.plannedId &&
            !previouslyAssignedVehicleIds.has(String(vehicle.id)) &&
            !vehicle.reassignedFromRoute && vehicle.pzrEventId == null &&
            isOspVehicleEntry(vehicle)
        );
        
        if (targetEventObj) {

            for(const v of newlyAddedOspVehicles)if(v.phase==='PREP'){
                v.awaitAlarm=true;
                delete v.alarmQuestionAt;
                delete v.ospDepartureAt;
            }
        }

        // PSP: po zapisaniu karty JRG może zgłosić przyjęcie dysponowania
        // z 50% prawdopodobieństwem. Numery radiowe wynikają z nazwy JRG,
        // nie są losowane. Przedysponowania są wyłączone.
        const newlyDispatchedPspVehicles = selectedVehicles.filter(vehicle =>
            !previouslyAssignedVehicleIds.has(String(vehicle.id)) &&
            !vehicle.reassignedFromRoute &&
            isPspVehicleEntry(vehicle)
        );
        logPspDispatchAcknowledgements(newlyDispatchedPspVehicles);

        // Zatwierdź przedysponowanie dopiero po zapisaniu nowego zdarzenia.
        // Jeśli operator zamknął formatkę bez zapisu, poprzedni powrót pozostaje aktywny.
        selectedVehicles.forEach(sv => {
            if (!sv.reassignedFromRoute || sv.reassignedFromEventId == null) return;
            const previousEvent = events.find(e => e.id === sv.reassignedFromEventId);
            const previousVehicle = previousEvent && (previousEvent.vehicles || []).find(v =>
                v.id === sv.id && v.phase === 'RETURN'
            );
            if (previousVehicle) {
                previousVehicle.redirect6=true;previousVehicle.phase = 'DONE';
                previousVehicle.returnTime = 0;delete previousVehicle.roadStop;
                previousVehicle.detachedReturn = false;
            }
            delete sv.reassignedFromRoute;
            delete sv.reassignedFromEventId;
        });

        selectedVehicles.forEach(sv => {
            [...unitsPSP, ...unitsOSP].forEach(u => {
                const v = u.vehicles.find(veh => veh.id === sv.id&&!withdrawn(veh));
                if (v) {
                    if(sv.awaitAlarm)return;else if (typeVal === 'PZR') v.status = 'yellow';
                    else if (v.status === 'green' || v.status === 'yellow') v.status = 'orange';
                }
            });
        });

        if (!alarmMode && !activeEditingId && !currentCPRData) stopCprFormatkaAlarm();
        if(targetEventObj){
            if(savedFlags.includes('Zdarzenia długotrwałe')&&!targetEventObj.longDurationSet&&typeVal!=='PZR'&&!targetEventObj.falseAlarmDetected){
                targetEventObj.longDurationSet=true;
                targetEventObj.remainingSeconds=Math.max(targetEventObj.remainingSeconds,Math.ceil(9*3600/12));
            }
            targetEventObj.flags=targetEventObj.people?.dead?[...new Set([...savedFlags,'Ofiara śmiertelna'])]:savedFlags;targetEventObj.notes=savedNotes;
        }
        if(targetEventObj) Object.assign(targetEventObj,readLocationFields(),{approximate:!targetEventObj.plannedOuting&&!!eventCoords?.approximate});
        if(targetEventObj)for(const key of ["lead","area"]){
            const el=document.getElementById("inp-ev-"+key);
            targetEventObj[key]=el.dataset.pinned&&el.value||targetEventObj.jrg;
        }
        if(targetEventObj){classify6(targetEventObj);updateServices(targetEventObj);for(const v of targetEventObj.vehicles)commanderForVehicle(v.id)}
        if(targetEventObj)targetEventObj.revision=(targetEventObj.revision||0)+1;
        if (targetEventObj && !targetEventObj.highway && !targetEventObj.plannedOuting && !eventCoords) geocodeEventAddress(targetEventObj);
        if (expresswayLocationForSave) pendingExpresswayEventLocation = null;
        renderUnits(); renderEvents(); saveSimulationState(); if (!alarmMode) closeModal('modal-event');
        // Od razu odśwież marker zdarzenia ekspresowego. Jeśli mapa jest otwarta,
        // przesuń widok dokładnie na współrzędne zgłoszenia.
        if (targetEventObj && targetEventObj.highway) {
            updateMapMarkers();
            const mapContainer = document.getElementById('view-map-container');
            if (leafletMap && mapContainer && mapContainer.style.display !== 'none') {
                leafletMap.setView([targetEventObj.lat, targetEventObj.lng], 16, { animate: true });
            }
        }
    })();
}

function turnBack(v,pzr){
    const path=v.travelGeometry||[];
    const progress=Math.max(0,Math.min(1,1-v.travelTime/Math.max(1,v.baseRouteSeconds)));
    const index=Math.floor(progress*(path.length-1));
    const stop=v.delayPlan?.rail&&v.delayPlan.sent&&!v.delayPlan.cleared?v.delayPlan.point:null;
    const origin=stop||path[index]||v.travelOrigin||[ (v.recalledReturnTarget||unitExactLocations[v.unitName])?.lat, (v.recalledReturnTarget||unitExactLocations[v.unitName])?.lng ];
    delete v.delayPlan;
    v.returnOrigin=origin;
    v.returnGeometry=path.slice(0,index+1).reverse();
    if(stop)v.returnGeometry.unshift(stop);
    v.returnRouteSeconds=Math.max(1,Math.round(v.baseRouteSeconds*progress));
    if(!origin||!origin.every(Number.isFinite)||(!v.reassignedFromRoute&&path.length>1))return;
    const target=pzr||unitExactLocations[v.unitName];
    if(!target)return;
    v.returnGeometry=[origin];
    const pending=v.returnGeometry;
    getRoadRouting(...origin,target.lat,target.lng,true).then(route=>{
        if(v.phase!=='RETURN'||v.returnGeometry!==pending)return;
        v.returnGeometry=route.coordinates||[];
        v.returnTime=v.returnRouteSeconds=Math.max(1,Math.round(route.durationSec));
        saveSimulationState();
    }).catch(console.warn);
}
let lastDestination='';
function finishLine(group,onsite,pzr,ospOnly){
    const choices=['do koszar','do bazy'];
    if(ospOnly)choices.push('do remizy');
    const options=choices.filter(x=>x!==lastDestination);
    const dest=pzr===group.length?'na zabezpieczenie rejonu':(lastDestination=options[Math.floor(Math.random()*options.length)]);
    const subject=group.length===1?'zastęp ':'zastępy ';
    const verb=onsite?(group.length===1?'wraca':'wracają'):(group.length===1?'zawraca':'zawracają');
    return (onsite?'działania zakończone, ':'')+subject+verb+' '+dest+(pzr&&pzr<group.length?', a siły z PZR na zabezpieczenie rejonu':'')+'.';
}
function triggerEventFinishAndReturn(ev) {
    if (!ev || ev.status !== 'ACTIVE') return;
    if(ev.people?.dead&&!ev.inquiry)beginInvestigation(ev);
    notifyProvince(ev);
    if(reportDue(ev)){ev.awaitingProvince=true;ev.remainingSeconds=0;return;}
    if(ev.reinforcement){
        const lead=ev.vehicles.find(v=>v.phase==='ONSITE');
        if(lead&&/Nadal|czekamy/.test(reinforcementStatus(ev)))incidentUpdate(ev,lead,'Kończymy działania, dodatkowe wsparcie już zbędne.',currentCountyCallsign,true);
        delete ev.reinforcement;
    }
    if(ev.type==='P'&&!ev.plannedOuting&&!ev.regionalTrip&&!ev.falseAlarmDetected&&!ev.monitoringAlarm&&ev.reconReport&&ev.street&&Number.isFinite(ev.lat)&&Number.isFinite(ev.lng)&&Math.random()<.03)
      ev.reigniteAt=simClockSeconds+1200+Math.floor(Math.random()*3600);
    for(const c of swdPhoneCalls)if(['incoming','witness'].includes(c.source)&&c.id===ev.id&&c.status==='ringing')c.status='ended';
    if(ev.neighborAid)deskCall('aidEnd','Działania w miejscowości '+ev.city+' zakończone. Zastępy z Lublina mogą wracać do jednostek.',{id:ev.id});
    roadEnd83(ev,true);
    const finalLead84=incidentLead(ev);
    if(finalLead84&&ewEligible8(ev)&&!ev.regionalTrip){
      ev.finishedBy84=finalLead84.id;
      ev.endTablet84=Math.random()<.45;
      log8(ev,finalLead84.id,'Zakończenie działań • '+(ev.endTablet84?'tablet':'radio'));
    }
    ev.hold8=!!(ewEligible8(ev)&&ev.flags?.includes('Zdarzenia długotrwałe'));
    ev.status=ev.hold8?'HOLD':'FINISHED';
    for(const v of ev.vehicles)if(v.phase==='ONSITE')ewArrival8(ev,v);
    updateServices(ev);
    ev.remainingSeconds = 0;
    ev.recognitionPending = false;
    const finishing=ev.vehicles.filter(v=>!v.detachedReturn&&['ONSITE','TRAVEL'].includes(v.phase));
    const onsite=finishing.filter(v=>v.phase==='ONSITE');
    for(const group of [onsite,finishing.filter(v=>v.phase==='TRAVEL')]){
        if(!group.length)continue;
        if(group===onsite&&ev.endTablet84)continue;
        const leader=group.find(v=>v.id===ev.kdrVehicleId)||group[0];
        const pzr=ev.type==='PZR'?0:group.filter(v=>getActivePzrForVehicle(v.id)).length;
        const msg=ev.plannedOuting==='zabezpieczenie imprezy'?'Zabezpieczenie imprezy zakończone, wracamy do jednostki.':finishLine(group,group===onsite,pzr,finishing.every(v=>unitsOSP.some(u=>u.name===v.unitName)));
        const closing88=group===onsite&&!pzr&&!ev.plannedOuting&&ev.type!=='PZR'&&!ev.regionalTrip;
        const phrase88=closing88?vary88('return',['działania zakończone, powrót '+(group.length>1?'do jednostek.':ospOnCard861(leader)?'do remizy.':'do koszar.'),'zakończyliśmy, wracamy.','koniec działań, powrót.']):msg;
        logToMainRadio(leader.id+' ➔ '+currentCountyCallsign,sk88(group.length>1?list88([leader,...group.filter(v=>v!==leader)]):label88(leader))+phrase88,'#ffcc00',true,true);
    }
    ev.vehicles.forEach(sv => {
        cancelAlert83(sv);
        const activePzr = (ev.type !== 'PZR') ? getActivePzrForVehicle(sv.id) : null;

        if (sv.phase === 'ONSITE' || sv.phase === 'TRAVEL') {
            if(sv.returnAfterWork){
                logToMainRadio(sv.id+' ➔ '+currentCountyCallsign,'Działania zakończone. Zgodnie z dyspozycją wracamy do koszar.','#ffcc00',true,true);
                delete sv.returnAfterWork;
            }
            const recalled=sv.phase==='TRAVEL';
            if(recalled)turnBack(sv,activePzr);
            sv.phase = 'RETURN';
            stampEremiza(ev,sv,'finish');
            sv.returnTime = sv.returnRouteSeconds || sv.baseRouteSeconds || getUnitProximity(sv.unitName, ev.city).sec;
        

            [...unitsPSP, ...unitsOSP].forEach(u => {
                const veh = u.vehicles.find(vObj => vObj.id === sv.id&&!withdrawn(vObj));
                if (veh) veh.status = 'orange';
            });

        } else if (sv.phase === 'PREP') {
            sv.phase = 'DONE';sv.cancelledDispatch=true;
            sv.returnTime = 0;
            [...unitsPSP, ...unitsOSP].forEach(u => {
                const veh = u.vehicles.find(vObj => vObj.id === sv.id&&!withdrawn(vObj));
                if (veh) veh.status = activePzr ? 'yellow' : 'green';
            });
            if(!sv.awaitAlarm)logToMainRadio(
                `${currentCountyCallsign} ➔ ${sv.id}`,
                `${sv.id}, odwołuję alarm dla waszego zastępu, ${activePzr ? 'pozostańcie na zabezpieczeniu rejonu' : 'pozostańcie w koszarach'}.`,
                '#00ffff', false
            );
        }
    });
    if(!ev.hold8)ewidFinish(ev);
    saveSimulationState();
}

function finishCurrentEvent() {
    const targetId = activeEditingId !== null ? activeEditingId : selectedEvIdForRadio;
    if (targetId === null) return;
    const ev = events.find(e => e.id === targetId);
    if (ev) triggerEventFinishAndReturn(ev);
    renderUnits(); renderEvents(); closeModal('modal-event');
}

function switchModalTab(tab) {
    document.getElementById('tab-modal-groups').classList.toggle('active',tab==='groups');
    document.getElementById('modal-tab-groups-content').style.display=tab==='groups'?'block':'none';
    if(tab==='groups')renderLocalGroups();
    const daneContent = document.getElementById('modal-tab-dane-content');
    const czasyContent = document.getElementById('modal-tab-czasy-content');
    const tabDane = document.getElementById('tab-modal-dane');
    const tabCzasy = document.getElementById('tab-modal-czasy');

    if(daneContent) daneContent.style.display = tab === 'dane' ? 'block' : 'none';
    if(czasyContent) czasyContent.style.display = tab === 'czasy' ? 'block' : 'none';
    if(tabDane) tabDane.className = 'tab-btn ' + (tab === 'dane' ? 'active' : '');
    if(tabCzasy) tabCzasy.className = 'tab-btn ' + (tab === 'czasy' ? 'active' : '');
}

function openSiSModal() { 
    ensureSiSModalExists(); renderSiSManagerList();
    const modal = document.getElementById('modal-sis');
    if(modal) modal.style.display = 'flex'; 
}

function closeModal(id) { 
    const modal = document.getElementById(id);
    if(modal) modal.style.display = 'none'; 
}

// Rozszerzenia operacyjne – radio, rozwój zdarzeń, awarie i kolejne formatki.
const missedRadioCalls = new Map();
async function radioAnswerDelay(text,id) {
    if(/bojem|wstepne rozpozn|krotkie rozpozn/.test(normalizeRadioText(text))){await new Promise(r=>setTimeout(r,600+Math.random()*600));return true;}
    const now=Date.now(), missed=missedRadioCalls.get(id)||0;
    if(isSimpleRadioCall(text) && now-missed>60000 && Math.random()<0.05) { missedRadioCalls.set(id,now); return false; }
    missedRadioCalls.delete(id);
    await new Promise(resolve=>setTimeout(resolve,2000+Math.random()*6000)); return true;
}
async function scheduleRadioAnswer(text,id,callback) { if(await radioAnswerDelay(text,id)) callback(); }
function incidentUpdate(ev,v,text,recipient=currentCountyCallsign,direct=false) {
    if(currentCountyId==='opolski')text=String(text).replace(/Lublin (?=998|98)/g,'Opole ');
    if(pauseRadio89('event:'+ev.id)&&!/pilne|bezpośrednie zagrożenie życia/i.test(text)&&!direct){
     queueRadioCall('event:'+ev.id,v.id,()=>{if(ev.status==='ACTIVE'&&ev.vehicles.includes(v)&&!v.detachedReturn)incidentUpdate(ev,v,text,recipient,true)});return;
    }
    if(recipient!==currentCountyCallsign&&v.phase==='TRAVEL'&&ev.vehicles.some(x=>x.phase==='ONSITE'&&radioVehicleLabel(x.id)===recipient)){
      v.contact861=ev.id;closeKnown861(ev);
    }
    if(v.phase==='TRAVEL'&&!radioReady83(ev)&&recipient===currentCountyCallsign){
      const safe=String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,safe,'#ffcc00',true,true);
      log8(ev,v.id,text);return;
    }
    const label=radioVehicleLabel(v.id), body=recipient===currentCountyCallsign?radioTransmission(text):text;
    ev.radioLogs ||= [];
    const safe=body.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const format=intro=>`<div style="color:${/PILNE!/.test(body)?'#ff6464;font-weight:bold':'#ffcc00'}">[${getSimulationTimeOnly()}] ${label} ➔ ${recipient}: ${intro}${safe}</div>`;
    if(!direct && recipient===currentCountyCallsign){queueEventMeld(ev,v.id,format);return;}
    ev.radioLogs.push(format(''));
    rememberRadioSender(`event:${ev.id}`,v.id); showIncomingEventRadio(ev.id); audioMotorola.currentTime = 0; audioMotorola.play().catch(() => {});
}
function processIncidentDevelopment(ev) {
    if(ev.awaitingProvince||ev.closure||ev.finding)return;
    if(ev.plannedOuting||ev.type==='PZR'||ev.regionalTrip||ev.falseAlarmDetected)return;
    operationalCalls(ev);extraOspTick(ev);
    if(case86(ev)||ev.issue87||ev.second89==='active')return; // Postęp tych zdarzeń obsługuje fieldMessages.
    gearKdrTick(ev);
    if(!ev.plannedOuting && ev.type==='P' && !ev.monitoringAlarm && !ev.firstArrived && /traw|las|pol|budyn|mieszkan/i.test(normalizeRadioText(ev.desc))) {
        if(ev.preArrivalStart==null) ev.preArrivalStart=simClockSeconds;
        if(!ev.preArrivalChecked && simClockSeconds-ev.preArrivalStart>=600){
          ev.preArrivalChecked=true;
          const engines=activeSupportVehicles(ev).filter(x=>/^G(C|L)?BA/i.test(x.name)).length;
          if(Math.random()<((grassWork(ev)?grassStaff(ev).sufficient:engines>=2)?.15:.55)){ev.preArrivalGrowth=true;ev.remainingSeconds+=60;}
        }
    }
    if (ev.plannedOuting||ev.type==='PZR'||ev.falseAlarmDetected||ev.monitoringAlarm||ev.recognitionPending||!ev.reconReport) return;
    const v=ev.vehicles.find(x=>x.id===ev.kdrVehicleId&&x.phase==='ONSITE'); if(!v)return;
    if(!ev.overhaul&&!ev.developmentAt)sceneChanges(ev,v);
    if(ev.type==='P'&&!ev.developmentAt)return;
    if(!ev.developmentChecked){ev.developmentChecked=true;ev.developmentAt=(ev.preArrivalGrowth||Math.random()<.20)?Date.now()+30000+Math.random()*60000:0;}
    if(ev.overhaul||!ev.developmentAt||Date.now()<ev.developmentAt)return;
    ev.developmentAt=0;
    const d=normalizeRadioText(ev.desc), fire=ev.type==='P';
    let text=fire&&/traw|las|pol/.test(d)?'Ogień rozprzestrzenia się poza pierwotny obszar. Potrzebny dodatkowy zastęp gaśniczy.':fire&&/mieszkan|budyn|stod|pustostan|blok/.test(d)?'Ogień rozprzestrzenia się na kolejną część obiektu. Proszę o ciężki samochód gaśniczy i drabinę.':/wypad|koliz/.test(d)?'Zabezpieczenie miejsca wymaga więcej czasu. Proszę o dodatkowy zastęp do zabezpieczenia.':null;
    if(!text)return;
    ev.reinforcement={before:ev.vehicles.filter(x=>x.phase==='ONSITE').map(x=>x.id),
        kinds:fire?(text.includes('drabinę')?['ciężki samochód gaśniczy','drabina']:['zastęp gaśniczy']):['zastęp do zabezpieczenia']};
    ev.developmentReport=text.split('.')[0]+'.';
    ev.reconReport=String(ev.reconReport).replace(/(?:Siły wystarczające|Na tę chwilę poradzimy sobie własnymi siłami|Po dojeździe zadysponowanych zastępów siły i środki będą wystarczające)\./gi,'').trim()+' Aktualizacja: '+ev.developmentReport; ev.remainingSeconds=Math.max(60,Number(ev.remainingSeconds)||0)+120;
    incidentUpdate(ev,v,text);
    const other=ev.vehicles.find(x=>x.id!==v.id&&x.phase==='ONSITE');
    if(other) {incidentUpdate(ev,v,'Proszę o wsparcie przy zabezpieczeniu miejsca działań.',radioVehicleLabel(other.id)); incidentUpdate(ev,other,'Przyjąłem polecenie.',radioVehicleLabel(v.id));}
}
function checkVehicleFailure(ev,v){
    if(v.failureChecked||ev.type==='PZR')return false;
    v.failureChecked=true;
    const unit=[...unitsPSP,...unitsOSP].find(u=>u.vehicles.some(x=>x.id===v.id));
    const base=unit?.vehicles.find(x=>x.id===v.id); if(!base)return false;
    const chance=unitsPSP.includes(unit)?.003:/KSRG/i.test(unit.name)?.005:.01;
    if(Math.random()>=chance)return false;
    const reasons=['usterka silnika','uszkodzenie opony','usterka układu pneumatycznego'];
    v.failureReason=reasons[Math.floor(Math.random()*reasons.length)]; v.phase='DONE'; ev.needsReplacement=true;
    base.failureUntil=Date.now()+300000+Math.random()*600000; base.status='red';
    incidentUpdate(ev,v,'Przerywamy dojazd – '+v.failureReason+'. Proszę o zastęp zastępczy.'); renderUnits(); return true;
}
function processVehicleRepairs(){
    for(const u of [...unitsPSP,...unitsOSP])for(const v of u.vehicles)if(v.failureUntil&&Date.now()>=v.failureUntil){delete v.failureUntil;v.status='green';logToMainRadio(`${v.id} ➔ ${currentCountyCallsign}`,'Usterka usunięta, odzyskaliśmy gotowość bojową.','#00ff7f');renderUnits();}
}
function generateRelatedCPR(id){
    const candidates=events.filter(e=>e.status==='ACTIVE'&&!e.plannedOuting&&!e.regionalTrip&&!e.overhaul&&e.type!=='PZR'&&!e.approximate&&Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&!e.highway&&!e.isExpressway&&!e.falseAlarmDetected&&e.street&&getJRGForCoordinates(e.lat,e.lng)&&(!e.additionalCPR||e.additionalCPR.length<2));
    if(!candidates.length||Math.random()>.15)return false;
    const e=candidates[Math.floor(Math.random()*candidates.length)];
    const original=String(e.desc||'');
    const normalized=normalizeRadioText(original+' '+e.subtype);
    const variants=e.monitoringAlarm?['Pracownik obiektu informuje o słyszalnym alarmie pożarowym. Prosi o sprawdzenie.']:/traw|sciern|pole|las/.test(normalized)?['Osoba przejeżdżająca zauważyła dym unoszący się nad terenem zielonym. Widać miejscami płomienie.','Zgłaszający widzi zadymienie od strony pobliskich pól, nie potrafi określić powierzchni pożaru.']:/koliz|wypad|zderz/.test(normalized)?['Kierowca informuje o utrudnieniach w ruchu i pojazdach stojących na jezdni. Nie zna liczby poszkodowanych.'] : e.type==='P'?['Zgłaszający zauważył dym w okolicy. Nie potrafi dokładnie określić źródła.']:/drzew|konar/.test(normalized)?['Mieszkaniec informuje o przeszkodzie na drodze, prawdopodobnie uszkodzonym drzewie.']:['Zgłaszający zauważył zagrożenie w okolicy: '+original.replace(/^(zgłaszający|zgłaszająca)\s*/i,'').split('\n')[0]];
    const choices=(e.preArrivalGrowth||e.fireStage)&&!e.contained?['Kolejny świadek widzi coraz więcej dymu i ogień na większej powierzchni.','Zgłaszający potwierdza rozprzestrzenianie się pożaru.']:variants;
    const desc='Uzupełnienie karty '+e.id+'. '+(choices.find(x=>!e.additionalCPR?.some(y=>y.desc.includes(x)))||outingPick(choices));
    const street=e.street;
    currentCPRData={id,relatedId:e.id,city:e.city,street,type:e.type,subtype:e.subtype,desc,caller:generateRandomPolishCaller(),jrg:getJRGForCoordinates(e.lat,e.lng),lat:e.lat,lng:e.lng,approximate:!!e.approximate};
    for(const [k,val] of Object.entries({id,city:e.city,street,caller:currentCPRData.caller,desc}))safeSetElementText('cpr-'+k,val);
    updateMapMarkers();return true;
}

function formatGameTime(seconds) { const n=Math.floor(seconds)%86400; return [Math.floor(n/3600),Math.floor(n/60)%60].map(x=>String(x).padStart(2,'0')).join(':'); }
function stormZone(){const zones=['garbow','jastkow','lublin','niemce','wolka','glusk']; const e=activeWeatherEpisode; return zones[Math.min(zones.length-1,Math.max(0,Math.floor((simClockSeconds-e.startGame)/(Math.max(1,e.endGame-e.startGame)/zones.length))))];}
function processWeatherGame(){const e=activeWeatherEpisode;
 if(e?.local87)return tickWeather87(e);if(!e||!e.startGame)return;if(simClockSeconds>=e.endGame){stormTail813(e);if(e.id&&e.zones)return wxClosed87(e);activeWeatherEpisode=null;currentWeather=getWeatherSnapshot(getSimulationClockParts().date);logToMainRadio('IMGW ➔ SKKM','Odwołanie ostrzeżenia – zjawisko ustąpiło.','#ffb347',false);scheduleAutomaticWeatherChange();scheduleNextAutoCPR(false);return;}if(simClockSeconds>=e.startGame&&!e.started){e.started=true;currentWeather={...currentWeather,condition:e.kind==='burza'?'burze':e.kind==='wiatr'?'silny wiatr':'ulewny deszcz',icon:e.icon};scheduleNextAutoCPR(false);}}
const massVenues=[
 ['Lublin','Stadionowa 1','Arena Lublin – mecz piłkarski'],
 ['Lublin','Aleje Zygmuntowskie 5','stadion żużlowy – zawody żużlowe'],
 ['Lublin','Kazimierza Wielkiego 8','Hala Globus – koncert'],
 ['Lublin','Dworcowa 11','Targi Lublin – wystawa motoryzacyjna'],
 ['Bełżyce','Zamkowa 47','Stadion Miejski – dni miasta'],
 ['Bychawa','Sportowa 8','Stadion Miejski – koncert plenerowy']
];
const ospDistrictExceptions={
 'Chmiel':'Jabłonna','Matczyn-Wojcieszyn':'Bełżyce','Piotrków':'Jabłonna','Świdnik Duży':'Wólka',
 'Tarnawka':'Zakrzew','Wojciechów Kolonia Pierwsza':'Wojciechów','Żabia Wola':'Strzyżewice',
 'Żuków':'Krzczonów','Jakubowice Konińskie - Kolonia':'Niemce','Lublin - Głusk':'Lublin',
 'Miłocin - Czajki':'Wojciechów','Chmielnik - Kolonia':'Bełżyce','Łuszczów - Pierwszy':'Wólka',
 'Stoczek - Kolonia':'Niemce','Motycz - Leśny':'Konopnica','Zemborzyce':'Konopnica',
 'Wzgórze':'Bełżyce','Stasin':'Wojciechów','Kłodnica':'Borzechów','Zalesie':'Bełżyce',
 'Jabłonna':'Jabłonna','Osmolice':'Strzyżewice','Giełczew':'Wysokie','Wysokie':'Wysokie'
};
function ospDistrict(town){
 const district=ospDistrictExceptions[town];
 return district?district==='Lublin'?'m. Lublin':'gm. '+district:
 RAW_PROFILES.find(p=>p.id===currentCountyId)?.towns.find(t=>t[0]===town)?.[1];
}
function outingPick(rows){return rows[Math.floor(Math.random()*rows.length)];}
function drillVenue(district){
 // Scenariusze fikcyjne, punkty adresowe PRG z jednej gminy.
 const towns=RAW_PROFILES.find(p=>p.id===currentCountyId).towns;
 const options=towns.filter(([city,area])=>area===district&&PRG_ADDRESS_DATA[city]?.length&&towns.filter(t=>t[0]===city).length===1);
 if(!options.length)return;
 const [city]=outingPick(options);
 const row=outingPick(PRG_ADDRESS_DATA[city]);
 const name=outingPick(['szkoła – próbna ewakuacja','hala magazynowa – pożar składowiska','zakład produkcyjny – poszukiwanie pracownika','obiekt sportowy – ewakuacja trybun','gospodarstwo rolne – obrona zabudowań']);
 return {city,street:prgAddress(row),name,lat:row[2],lng:row[3]};
}
function eveningDutyOpen(){
 const seconds=simClockSeconds%86400;
 return seconds>=15*3600 && seconds<86400-900;
}
async function createPlannedOuting(exercise){
 if(!exercise&&!eveningDutyOpen())return;
 if(planningBusy)return;
 const kind=exercise?'ćwiczenia':'zabezpieczenie imprezy';
 const active=p=>['scheduled','departed','returning'].includes(p.state);
 if(plannedOutings.some(p=>p.kind===kind&&active(p)))return;
 planningBusy=true;
 const county=currentCountyId;
 try{
  const free=v=>!withdrawn(v)&&!gearKind(v)&&v.status==='green'&&!isVehicleInCombatAction(v.id)&&!plannedOutings.some(p=>active(p)&&p.vehicleId===v.id);
  let pool=unitsOSP.filter(u=>exercise||/^OSP KSRG /i.test(u.name)).map(u=>({u,loc:unitExactLocations[u.name],v:u.vehicles.find(free)}))
   .filter(x=>x.loc&&x.v&&!plannedOutings.some(p=>active(p)&&p.unit===x.u.name));
  if(!pool.length)return;
  let venue,count=1;
  if(exercise){
   const district=ospDistrict(outingPick(pool).loc.town);
   if(!district)return;
   venue=drillVenue(district);
   pool=pool.filter(x=>ospDistrict(x.loc.town)===district);
   count=1+Math.floor(Math.random()*Math.min(3,pool.length));
  }else{
   const near=(x,dest)=>haversineKm(x.loc.lat,x.loc.lng,dest.lat,dest.lng)<=20;
   venue=outingPick(massVenues.map(([city,street,name])=>({city,street,name,...prgExact(city,street)}))
    .filter(dest=>pool.some(x=>near(x,dest))));
   if(venue)pool=pool.filter(x=>near(x,venue));
   if(pool.length>1&&Math.random()<.5)count=2;
  }
  if(!venue)return;
  const selected=[];
  while(selected.length<count&&pool.length)selected.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
  const routes=await Promise.all(selected.map(async({u,loc,v})=>{
   const route=await getRoadRouting(loc.lat,loc.lng,venue.lat,venue.lng,true);
   return {u,v,route};
  }));
  if(county!==currentCountyId)return;
  const ready=routes.filter(x=>x.route?.coordinates?.length&&free(x.v));
  if(!ready.length)return;
  if(!exercise&&!eveningDutyOpen())return;
  const depart=simClockSeconds+(exercise?12:900);
  const ticks=x=>Math.max(2,Math.round(x.route.durationSec||2));
  const duration=exercise?15+Math.floor(Math.random()*11):20+Math.floor(Math.random()*26);
  const midnight=(Math.floor(simClockSeconds/86400)+1)*86400;
  const arrival=depart+(exercise?Math.max(...ready.map(ticks)):ticks(ready[0]))*12;
  const endGame=Math.min(exercise?Infinity:midnight,arrival+duration*60);
  if(!exercise&&endGame-arrival<1200)return;
  const swapAt=Math.floor((arrival+endGame)/2);
  if(!exercise&&ready[1]&&(endGame-arrival<1800||swapAt-ticks(ready[1])*12<arrival))ready.pop();
  let firstId;
  for(const x of ready){
   const {u,v,route}=x;
   const replaces=exercise?undefined:firstId;
   const start=replaces?swapAt-ticks(x)*12:depart;
   const id='plan-'+simClockSeconds+'-'+v.id;
   firstId??=id;
   plannedOutings.push({id,replaces,kind,city:venue.city,street:venue.street,venue:venue.name,unit:u.name,vehicleId:v.id,lat:venue.lat,lng:venue.lng,departGame:start,arriveGame:start+ticks(x)*12,endGame,routeTicks:ticks(x),geometry:route.coordinates,state:'scheduled'});
  }
  const label=exercise?'Ćwiczenia OSP':'Zabezpieczenie imprezy masowej';
  logToMainRadio('INFORMACJA SŁUŻBOWA SKKM',label+' – '+venue.name+', '+venue.city+' '+venue.street+'. '+ready.map(x=>x.u.name+' ('+x.v.id+')').join(exercise?', ':' – podmiana we własnym zakresie około '+formatGameTime(swapAt)+' przez ')+'. Wyjazd '+formatGameTime(depart)+', zakończenie około '+(endGame===midnight?'24:00':formatGameTime(endGame))+'.','#ffb347',false);
 }finally{planningBusy=false;}
}
const lastOutingPhrase = new Map();
const outingTasks={
    'zajęcia sportowe':['zajęcia sportowe','zajęcia sportowe zakończone','zajęcia sportowe','zajęć sportowych','na zajęcia sportowe'],
    'tankowanie pojazdu':['tankowanie pojazdu','tankowanie zakończone','tankowanie pojazdu','tankowania','zatankować pojazd'],
    'odbiór sprzętu':['odbiór sprzętu','sprzęt odebrany','odbiór sprzętu','odbioru sprzętu','odebrać sprzęt'],
    'ćwiczenia':['ćwiczenia','ćwiczenia zakończone','ćwiczenia','ćwiczeń','na ćwiczenia'],
    'zabezpieczenie imprezy':['zabezpieczenie imprezy','zabezpieczenie zakończone','zabezpieczenie imprezy','zabezpieczenia imprezy','zabezpieczyć imprezę'],
    'uroczystość':['uroczystość','uroczystość zakończona','udział w uroczystości','uroczystości','na uroczystość'],
    'przejazd służbowy':['przejazd służbowy','przejazd zakończony','przejazd służbowy','przejazdu służbowego','służbowo']
};
function outingReport(p,stage){
    const street=String(p.street||'').trim();
    const prefix=/^(?:\d|ul\.?\s|al\.?\s|alej[ae]\s|pl\.?\s|plac\s|rondo\s|os\.?\s|rynek\b)/i.test(street)?'':'ul. ';
    const address=[p.city,street&&prefix+street].filter(Boolean).join(/^\d/.test(street)?' ':', ');
    const place=p.venue&&p.venue!=='rejon operacyjny'&&p.venue!==p.city&&p.venue!==p.street?address+', '+p.venue:address;
    const [goal,done,action,genitive,purpose]=outingTasks[p.kind]||outingTasks['przejazd służbowy'];
    const phrases={
        departure:[
            'zgłaszam wyjazd na '+goal+', '+place+'.',
            'wyjeżdżamy na '+goal+'. Kierunek '+place+'.',
            'wyjazd z jednostki, '+place+'. Cel wyjazdu – '+p.kind+'.',
            'zgłaszam wyjazd, '+place+'. Jedziemy na '+goal+'.',
            'jedziemy '+purpose+', '+place+'.'
        ],
        arrival:[
            'na miejscu, '+address+'. Rozpoczynamy '+action+'.',
            'zgłaszam dojazd, '+address+'.',
            'jesteśmy na miejscu, '+place+'.',
            'dojechaliśmy na '+goal+', '+address+'.'
        ],
        return:[
            done+', wracamy do jednostki.',
            'zakończyliśmy '+action+', zgłaszam powrót do bazy.',
            'zgłaszam zakończenie '+genitive+'. Wracamy do jednostki.'
        ]
    }[stage];
    const previous=lastOutingPhrase.get(stage);
    let next=Math.floor(Math.random()*(phrases.length-(previous===undefined?0:1)));
    if(next>=previous)next++;
    lastOutingPhrase.set(stage,next);
    return phrases[next];
}
function pickupCallsign(v){
    if(!/^SL(?:Op|Rr)\b/i.test(v.name))return '';
    const code=commanderForVehicle(v.id);
    return /-1[12]$/.test(code)?code:'';
}
function migrateOldOutings(){
 const obsolete=kind=>kind==='rozpoznanie rejonu'||kind==='wymiana butli do aparatów';
 for(const p of plannedOutings){
    if(p.kind==='odbiór sprzętu'&&!p.callSign){
        const vehicle=unitsPSP.find(u=>u.name===p.unit)?.vehicles.find(v=>v.id===p.vehicleId);
        if(vehicle&&pickupCallsign(vehicle)){p.callSign=pickupCallsign(vehicle);continue;}
    }else if(!obsolete(p.kind))continue;
    if(p.state==='scheduled')p.state='cancelled';
    p.kind='przejazd służbowy';p.venue='';
 }
 for(const e of events)if(obsolete(e.plannedOuting))e.plannedOuting='przejazd służbowy';
}
function processPlannedOutings(){
 cancelShow89();
 migrateOldOutings();
 if(currentCountyId!=='lubelski')return;
 ceremonyTick();
 const nowReal=Date.now();
 if(!nextSecurityRealAt)nextSecurityRealAt=nowReal+(10+Math.random()*5)*60000;
 const hour=getSimulationClockParts().hour;
 if(!nextExerciseRealAt)nextExerciseRealAt=nowReal+(15+Math.random()*5)*60000;
 if(!planningBusy&&hour>=8&&hour<20&&nowReal>=nextExerciseRealAt){nextExerciseRealAt=nowReal+(15+Math.random()*5)*60000;if(Math.random()<.25)createPspOuting().catch(console.warn);else createPlannedOuting(true).catch(console.warn);}
 if(!planningBusy&&nowReal>=nextSecurityRealAt&&eveningDutyOpen()&&!plannedOutings.some(p=>p.kind==='zabezpieczenie imprezy'&&['scheduled','departed'].includes(p.state))){nextSecurityRealAt=nowReal+(10+Math.random()*5)*60000;createPlannedOuting(false).catch(console.warn);}
 for(const p of plannedOutings){const v=[...unitsOSP,...unitsPSP].find(u=>u.name===p.unit)?.vehicles.find(v=>v.id===p.vehicleId&&!withdrawn(v));if(!v)continue;
 const sender=p.callSign?p.callSign+' ('+v.id+')':v.id;
 const radioIntro=`${currentCountyCallsign}, ${p.unit.startsWith('JRG')?(p.callSign||p.vehicleId):ospRadioName({name:p.unit}).replace(/^OSP /,'')}, `;
 if(p.state==='scheduled'&&simClockSeconds>=p.departGame){
 if(p.kind==='zabezpieczenie imprezy'&&(p.departGame%86400<54000||simClockSeconds>=p.endGame||p.endGame>(Math.floor(p.departGame/86400)+1)*86400)){p.state='cancelled';continue;}
 if(p.replaces&&!plannedOutings.some(a=>a.id===p.replaces&&a.state==='departed'&&a.arrived)){p.state='cancelled';continue;}
 if(['tankowanie pojazdu','odbiór sprzętu'].includes(p.kind)&&getJRGForCoordinates(p.lat,p.lng)!==p.unit){p.state='cancelled';continue;}
 if(v.status!=='green'||isVehicleInCombatAction(v.id)||(staffLimit(p.unit)&&staffCrew(v)>staffFree(p.unit))){p.state='cancelled';logToMainRadio('SKKM','Planowany wyjazd odwołany – zastęp niedostępny.','#ffb347',false);continue;}p.state='departed';v.status='orange';logToMainRadio(sender+' ➔ '+currentCountyCallsign,radioIntro+(p.replaces?'wyjazd na podmianę, '+p.venue+', '+p.city+' '+p.street+'.':outingReport(p,'departure')),'#ffcc00');renderUnits();}
 if(p.state==='departed'&&!p.arrived&&simClockSeconds>=p.arriveGame){p.arrived=true;v.status='red';
 const first=p.replaces&&plannedOutings.find(a=>a.id===p.replaces&&a.state==='departed'&&a.arrived);
 if(first&&simClockSeconds<p.endGame){
   first.endGame=simClockSeconds;
   first.relievedBy=p.unit;
   first.state='returning';
   const old=unitsOSP.find(u=>u.name===first.unit)?.vehicles.find(c=>c.id===first.vehicleId);
   if(old)old.status='orange';
   logToMainRadio(sender+' ➔ '+currentCountyCallsign,radioIntro+'przejmujemy zabezpieczenie imprezy. '+first.unit+' wraca do remizy.','#ffcc00');
 }else logToMainRadio(sender+' ➔ '+currentCountyCallsign,radioIntro+outingReport(p,'arrival'),'#ffcc00');renderUnits();}
 if(p.state==='departed'&&simClockSeconds>=p.endGame){p.state='returning';v.status='orange';logToMainRadio(sender+' ➔ '+currentCountyCallsign,radioIntro+outingReport(p,'return'),'#ffcc00');renderUnits();}
 if(p.state==='returning'&&simClockSeconds>=p.endGame+p.routeTicks*12){p.state='done';if(!isVehicleInCombatAction(v.id))v.status='green';logToMainRadio(sender+' ➔ '+currentCountyCallsign,baseReport(v,p.callSign),'#7CFC00');renderUnits();}
 }
}

// Oddzielne okno symulowanego alarmowania OSP.
let ospAlarmMode='digitex', ospAlarmBusy=false;
const ospAlarmSelections=new Map();
function alarmSelection(){const key=String(ospAlarmEvent()?.id);if(!ospAlarmSelections.has(key))ospAlarmSelections.set(key,new Set());return ospAlarmSelections.get(key);}
function openOspAlarm(){
 if(ospAlarmBusy)return;
 const active=events.filter(e=>e.status==='ACTIVE');
 if(!active.length){alert('Najpierw zapisz kartę zdarzenia.');return;}
 const sel=document.getElementById('osp-alarm-event');sel.replaceChildren();
 for(const e of active){const o=new Option(`${e.id} – ${e.city} ${e.street||''}`,String(e.id));sel.add(o);}
 if(active.some(e=>e.id===selectedEvIdForRadio))sel.value=String(selectedEvIdForRadio);
 document.getElementById('osp-alarm-search').value='';
 document.getElementById('modal-osp-alarm').style.display='flex';
 if(!window.swdEngine)switchOspAlarm('digitex');
}
function ospAlarmEvent(){return events.find(e=>String(e.id)===document.getElementById('osp-alarm-event').value&&e.status==='ACTIVE');}
function switchOspAlarm(mode){
 if(window.swdEngine)window.swdAlarmForm=true;
 ospAlarmMode=mode;
 document.getElementById('osp-digitex-tab').classList.toggle('active',mode==='digitex');
 document.getElementById('osp-eremiza-tab').classList.toggle('active',mode==='eremiza');
 document.getElementById('osp-alarm-details').style.display=mode==='eremiza'?'block':'none';
 document.getElementById('osp-alarm-send').textContent=mode==='digitex'?'Alarmuj (Digitex)':'Zapisz i wyślij (e-Remiza)';renderOspAlarm();if(window.swdEngine)window.swdAlarmForm=false;
}
function renderOspAlarm(){
 if(window.swdEngine && !window.swdAlarmForm)return;
 const ev=ospAlarmEvent(), list=document.getElementById('osp-alarm-list');list.replaceChildren();if(!ev)return;
 const details=document.getElementById('osp-alarm-details');details.replaceChildren();
 const data={event:ev.id,time:ev.time,city:ev.city,street:ev.street,region:ev.region,lat:ev.lat,lng:ev.lng,type:ev.type,subtype:ev.subtype,desc:ev.desc};
 const saved=ev.eremizaForm||eremizaRecords.find(r=>r.event===ev.id);
 if(saved)for(const k of ['type','subtype','desc'])data[k]=saved[k];
 buildEremizaForm(details,data);
 if(!window.swdEngine&&ospAlarmMode==='eremiza'){
    const save=document.createElement('button');
    save.type='button';save.className='btn-win';save.textContent='Zapisz opis bez alarmowania';
    save.onclick=()=>saveErForm(ev.id,details,save);
    details.append(save);
 }

 const assigned=new Set(ev.vehicles.filter(v=>v.phase!=='DONE'&&!v.detachedReturn).map(v=>String(v.id)));
 const units=unitsOSP.map(u=>({u,p:getUnitProximity(u.name,ev.city,ev.lat,ev.lng)})).sort((a,b)=>a.p.sec-b.p.sec);
 for(const {u,p} of units){const group=document.createElement('div');group.className='dispatch-unit-group';group.dataset.search=normalizeRadioText(u.name+' '+u.vehicles.map(v=>v.id+' '+v.name).join(' '));const h=document.createElement('div');h.className='dispatch-unit-header';h.textContent=u.name+' — '+p.km;group.append(h);for(const v of u.vehicles){const label=document.createElement('label');label.className='dispatch-vehicle-item';const cb=document.createElement('input');cb.type='checkbox';cb.value=v.id;cb.dataset.unit=u.name;const linked=ev.vehicles.find(x=>String(x.id)===String(v.id)&&x.phase!=='DONE'&&!x.detachedReturn);cb.disabled=withdrawn(v)|| (linked?(ospAlarmMode==='digitex'?!!linked.digitexSent:!!linked.eremizaInformed):(isVehicleInCombatAction(v.id)||gearBusy(v.id)));if(withdrawn(v))label.style.color="#c00000";cb.checked=alarmSelection().has(String(v.id))&&!cb.disabled;cb.onchange=()=>{if(cb.checked)alarmSelection().add(String(v.id));else alarmSelection().delete(String(v.id));};label.append(cb,document.createTextNode(v.id+' – '+v.name+(linked?.awaitAlarm?' (czeka na alarm)':assigned.has(String(v.id))?' (zadysponowany)':cb.disabled?' (w akcji)':'')));group.append(label);}list.append(group);}
 filterOspAlarm();
}
function filterOspAlarm(){const q=normalizeRadioText(document.getElementById('osp-alarm-search').value);for(const g of document.querySelectorAll('#osp-alarm-list .dispatch-unit-group'))g.hidden=!g.dataset.search.includes(q);}
async function sendOspAlarm(){
 if(ospAlarmBusy)return;const ev=ospAlarmEvent();if(!ev)return;
 const chosen=[...document.querySelectorAll('#osp-alarm-list input:checked:not(:disabled)')];if(!chosen.length){alert('Wybierz zastępy OSP.');return;}
 if(ospAlarmMode==='eremiza'&&new Set(chosen.filter(c=>!gearKind(gearProfile(c.value,c.dataset.unit))).map(c=>c.dataset.unit)).size!==chosen.filter(c=>!gearKind(gearProfile(c.value,c.dataset.unit))).length){alert('Wybierz jeden zastęp z każdej OSP.');return;}
 ospAlarmBusy=true;const btn=document.getElementById('osp-alarm-send');btn.disabled=true;
 try{const form=readEremizaForm(document.getElementById('osp-alarm-details'));const wasOpen=document.getElementById('modal-event').style.display==='flex';openEditEventModal(ev.id);if(!wasOpen)closeModal('modal-event');const existing=selectedVehicles.flatMap(gearBoxes);await confirmDispatch([...existing,...chosen.filter(c=>!existing.some(x=>x.value===c.value))]);await saveEvent(ospAlarmMode);
 for(const v of ev.vehicles)if(v.awaitAlarm&&chosen.some(c=>c.value===v.id)){
   delete v.awaitAlarm;
   const source=unitsOSP.find(u=>u.name===v.unitName)?.vehicles.find(x=>x.id===v.id&&!withdrawn(x));
   if(source)source.status='orange';
   v.prepTime=generateDeparturePrepSeconds(v.unitName);
   if(ospAlarmMode==='digitex')v.alarmQuestionAt=Math.ceil(v.prepTime/2);
 }
 const selected83=new Set();
 for(const v of ev.vehicles.filter(v=>v.phase==='PREP'&&!v.awaitAlarm&&chosen.some(c=>c.value===v.id))){
   delete v.alarmQuestionAt;
   if(ospAlarmMode==='digitex'){v.askAt88=Math.max(1,Math.ceil(v.prepTime/2));delete v.brief88;}
   if(!v.alert83)v.alert83={elapsed:0,early:ospAlarmMode==='eremiza'&&!selected83.has(v.unitName)&&Math.random()<.10};
   selected83.add(v.unitName);
 }
 if(ospAlarmMode==='digitex'){const batch=[];for(const c of chosen){const v=ev.vehicles.find(x=>String(x.id)===String(c.value)&&x.phase!=='DONE'&&!x.detachedReturn);if(v&&!v.digitexSent){v.digitexSent=true;batch.push(v);}}if(batch.length)playOspAlarmRepeated(batch);}if(ospAlarmMode==='eremiza'){let sent=false;for(const c of chosen){if(ev.vehicles.some(v=>String(v.id)===String(c.value))) {for(const v of ev.vehicles.filter(x=>x.unitName===c.dataset.unit&&!x.detachedReturn&&x.phase!=='DONE')){v.eremizaInformed=true;v.address88=ev.street;delete v.wait88;delete v.alarmQuestionAt;}const q=ospDispatchQuestions.get(c.dataset.unit);if(q&&q.ev===ev&&q.stage!=='offer')ospDispatchQuestions.delete(c.dataset.unit);sent=recordEremiza(ev,c.dataset.unit,c.value,form)||sent;}}if(sent)playEremizaAlarm();}saveSimulationState();renderOspAlarm();}catch(e){console.error(e);alert('Nie udało się zakończyć alarmowania. Sprawdź kartę zdarzenia.');}finally{ospAlarmBusy=false;btn.disabled=false;}
}

// Lokalny rejestr symulowanych alarmów e-Remiza.
let eremizaRecords=[];
function persistEremiza(){try{localStorage.setItem('swd-eremiza-history',JSON.stringify(eremizaRecords));}catch(e){console.warn(e);}}
function recordEremiza(ev,unit,id,form={}){
 if(eremizaRecords.some(r=>r.event===ev.id&&r.unit===unit&&r.vehicle===id))return;
 const v=ev.vehicles.find(x=>x.id===id);const r={key:Date.now()+'-'+id,event:ev.id,unit,vehicle:id,time:eremizaTime(),date:getSimulationClockParts().date.toLocaleDateString('pl-PL'),address:[ev.city,ev.street].filter(Boolean).join(', '),type:ev.type,subtype:ev.subtype,desc:ev.desc,alarm:eremizaRoster(unit),status:'Alarmowanie w toku',...form,city:ev.city,street:ev.street,region:ev.region,lat:ev.lat,lng:ev.lng};eremizaRecords.unshift(r);if(v&&v.phase!=='PREP') finishEremiza(ev,v,v.phase!=='DONE');persistEremiza();return true;
}
function finishEremiza(ev,v,ok){for(const r of eremizaRecords.filter(r=>r.event===ev.id&&r.vehicle===v.id&&r.status==='Alarmowanie w toku')){const crew=Math.min(r.alarm,Math.max(0,Number(v.obsada)||0));const refused=Math.floor(Math.random()*Math.min(5,r.alarm-crew+1));Object.assign(r,{status:ok?'Wyjazd':'Brak wyjazdu',departure:ok?eremizaTime():null,confirmed:crew,refused,drivers:crew&& !/brak kierowcy/i.test(v.refusalReason||'')?1:0,kpp:Math.min(crew,Math.floor(Math.random()*3)),pending:r.alarm-crew-refused,reason:v.refusalReason||''});}persistEremiza();if(document.getElementById('modal-eremiza-history')?.style.display==='flex')renderEremizaHistory();}
let eremizaSelected=null;
function eremizaTime(){const t=getSimulationClockParts();return [t.hour,t.minute,t.second].map(x=>String(x).padStart(2,'0')).join(':');}
function eremizaRoster(unit){const key='swd-eremiza-roster:'+unit;const min=/KSRG/i.test(unit)?22:15,max=/KSRG/i.test(unit)?30:24;let n=Number(localStorage.getItem(key));if(n<min||n>max){n=min+Math.floor(Math.random()*(max-min+1));localStorage.setItem(key,String(n));}return n;}
function stampEremiza(ev,v,key){for(const r of eremizaRecords)if(r.event===ev.id&&String(r.vehicle)===String(v.id)&&!r[key])r[key]=eremizaTime();persistEremiza();}
function buildEremizaForm(root,r){root.replaceChildren();root.classList.add('er-form');function section(name){const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=name;f.append(l);root.append(f);return f;}function field(f,label,key,value,editable=false,tag='input'){const l=document.createElement('label'),x=document.createElement(tag);l.textContent=label;x.dataset.field=key;x.value=value??'';if(tag!=='select')x.readOnly=!editable;l.append(x);f.append(l);return x;}
let f=section('Czas (data / godzina)');field(f,'Alarmowanie','time',r.time);field(f,'Wyjazd','departure',r.departure);field(f,'Przybycie','arrival',r.arrival);field(f,'Zakończenie','finish',r.finish);field(f,'Powrót','returnTime',r.returnTime);f=section('Lokalizacja');field(f,'Gmina / rejon','region',r.region);field(f,'Miejscowość','city',r.city||r.address);field(f,'Ulica / numer','street',r.street);field(f,'Szerokość','lat',r.lat);field(f,'Długość','lng',r.lng);f=section('Rodzaj zdarzenia');const type=field(f,'Rodzaj','type','',true,'select'),sub=field(f,'Podrodzaj','subtype','',true,'select');for(const k of Object.keys(subtypesData).filter(k=>k!=='AF'))type.add(new Option(k,k));type.value=r.type==='AF'?'P':r.type||'P';function fill(){sub.replaceChildren(...(subtypesData[type.value]||[]).map(x=>new Option(x,x)));}type.onchange=fill;fill();if([...sub.options].some(o=>o.value===r.subtype))sub.value=r.subtype;f=section('Informacje dodatkowe');field(f,'Numer zdarzenia','event',r.event);field(f,'Opis','desc',r.desc,true,'textarea');}
function readEremizaForm(root){const out={};for(const k of ['type','subtype','desc']){const el=root.querySelector('[data-field="'+k+'"]');if(el)out[k]=el.value;}return out;}
function openEremizaHistory(){document.getElementById('modal-eremiza-history').style.display='flex';const sel=document.getElementById('eremiza-unit');sel.replaceChildren(new Option('Wszystkie jednostki',''),...unitsOSP.map(u=>new Option(u.name,u.name)));renderEremizaHistory();}
function renderEremizaHistory(){const unit=document.getElementById('eremiza-unit').value,list=document.getElementById('eremiza-history-list'),detail=document.getElementById('eremiza-history-detail');list.replaceChildren();detail.replaceChildren();const records=eremizaRecords.filter(r=>!unit||r.unit===unit);for(const r of records){const b=document.createElement('button');b.className='btn-win';b.style.cssText='display:block;width:100%;margin-bottom:5px;text-align:left';b.textContent='#'+r.event+' | '+r.unit+' | '+r.time+' | '+r.status;b.onclick=()=>{eremizaSelected=r.key;renderEremizaHistory();};list.append(b);}const r=records.find(x=>x.key===eremizaSelected)||records[0];if(!r){detail.textContent='Brak alarmów.';return;}eremizaSelected=r.key;const h=document.createElement('h3');h.textContent=r.unit+' – '+r.vehicle;detail.append(h);const form=document.createElement('div');detail.append(form);buildEremizaForm(form,r);const stats=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent='Status alarmowania';stats.append(legend);for(const [k,v] of [['Status',r.status],...(r.confirmed==null?[]:[['Alarmowani',r.alarm],['Potwierdzili',r.confirmed],['Odmówili',r.refused],['Kierowcy',r.drivers],['KPP',r.kpp],['Bez odpowiedzi',r.pending],['Powód',r.reason]])]){const d=document.createElement('div');d.textContent=k+': '+(v??'');stats.append(d);}detail.append(stats);const b=document.createElement('button');b.className='btn-win';b.textContent='Zapisz zmiany';b.onclick=()=>saveErForm(r.event,form,b,r.key);detail.append(b);}

const locationFields = ['site','roadNo','kmMark','floorNo','floorText'];
function fillLocationFields(data={}) {
    for(const key of locationFields) document.getElementById('inp-ev-'+key).value=data[key]??(key==='floorNo'?'0':'');
}
function readLocationFields(){
    return Object.fromEntries(locationFields.map(key=>[key,document.getElementById('inp-ev-'+key).value.trim()]));
}

function existingSubtype(value,desc=''){
    switch(value){
        case 'MZ - Wypadek drogowy':return 'MZ - Wypadek';
        case 'MZ - Plama oleju / substancji ropopochodnej':return 'MZ - Chemiczne';
        case 'MZ - Pompowanie wody':return /opad|ulew/i.test(desc)?'MZ - Atmosferyczne':'Inne MZ';
        case 'MZ - Usuwanie gniazd':return 'MZ - Zwierzęta';
        case 'MZ - Przeszukanie terenu, pomoc Policji':return 'MZ - Pomoc Policji';
        case 'MZ - Zabezpieczenie lądowania śmigłowca LPR':return 'MZ - Pomoc PRM';
        case 'MZ - Poszukiwanie ludzi i zwierząt':
            if(/zagini/i.test(desc))return 'MZ - Poszukiwanie osób zaginionych';
            return /do wody|tonie/i.test(desc)?'MZ - Topienie się':'MZ - Zwierzęta';
        default:return value;
    }
}
const dispatchScenarios = [
    ["P", "4", "Budynek mieszkalny jednorodzinny", "Pożar sadzy w przewodzie kominowym domu jednorodzinnego, widoczne iskry i gęsty dym.", "Pali się sadza w kominie. Sprawdzamy poddasze.", "Z komina nadal lecą iskry. Sprawdzamy, czy przewód nie nagrzał się przy przejściu przez strop."],
    ["P", "4", "Budynek wielorodzinny", "Zadymienie klatki schodowej na [1–4]. piętrze, zapach spalenizny z mieszkania.", "Potwierdzam zadymienie klatki schodowej.", "Najwięcej dymu jest przy drzwiach lokalu. Sprawdzamy też mieszkania powyżej."],
    ["P", "2", "Budynek gospodarczy / stodoła", "Pożar dachu budynku gospodarczego o powierzchni ok. [40–200] m².", "Pali się dach budynku gospodarczego. Sprawdzamy sąsiednie zabudowania.", "Ogień widać od strony podwórza, dym wychodzi spod pokrycia."],
    ["P", "11", "Nieużytki rolne", "Pożar suchej trawy i zakrzaczeń na powierzchni ok. [2–35] arów w pobliżu zabudowań.", "Pali się trawa i krzewy przy zabudowaniach.", "Ogień idzie w stronę zabudowań. Z tej strony osłaniamy posesję."],
    ["P", "7", "Pojazd samochodowy", "Pożar komory silnika samochodu osobowego na poboczu drogi.", "Osobówka na poboczu, ogień w komorze silnika.", "Kierowca jest na zewnątrz. Sprawdzamy, czy ogień przeszedł do kabiny."],
    ["P", "6", "Kontener / śmietnik", "Pożar kontenerów na odpady komunalne przy altanie śmietnikowej.", "Palą się kontenery przy altanie.", "Od temperatury zaczyna się odkształcać obudowa altany. Sprawdzamy sąsiednie pojemniki."],
    ["P", "11", "Kompleks leśny", "Pożar poszycia leśnego, widoczny słup dymu znad lasu.", "Pali się poszycie. Ustalamy granice pożaru.", "Dym wychodzi spomiędzy drzew, dojazd do samego pogorzeliska jest utrudniony."],
    ["P", "4", "Kotłownia w budynku", "Zadymienie kotłowni budynku mieszkalnego, podejrzenie zapalenia opału.", "Dym w kotłowni. Sprawdzamy, skąd się wydobywa.", "Największe zadymienie przy składzie opału. Sprawdzamy część mieszkalną."],
    ["P", "2", "Maszyna rolnicza / kombajn", "Pożar kombajnu zbożowego podczas prac polowych, zagrożone zboże na sąsiednim polu.", "Kombajn objęty ogniem, obok zboże na pniu.", "Dym ogranicza widoczność od strony pola, sprawdzamy granicę uprawy."],
    ["P", "11", "Stóg słomy / siana", "Pożar stogu słomy na polu, ok. [60–180] bel, silne zadymienie.", "Pali się stóg, duże zadymienie w rejonie pola.", "Ogień jest także wewnątrz stosu, od strony pola widać kolejne zarzewia."],
    ["P", "3", "Hala magazynowo-produkcyjna", "Pożar części magazynowej hali, przed przybyciem JOP ewakuowano [10–35] pracowników.", "Ogień w części magazynowej. Ustalamy, czy wszyscy wyszli.", "Dym przedostaje się pod dach. Uzgadniamy stan załogi z kierownikiem zmiany."],
    ["P", "5", "Transformator / słup energetyczny", "Iskrzenie i pożar izolacji na słupie średniego napięcia. Wezwano pogotowie energetyczne.", "Pali się izolacja na słupie. Proszę potwierdzić przyjęcie przez energetykę.", "Iskrzenie nadal widoczne na wysokości izolatorów, teren pod słupem wygrodzony."],
    ["P", "2", "Garaż wolnostojący", "Pożar murowanego garażu, wewnątrz samochód osobowy oraz butle z gazem propan-butan.", "Pożar wewnątrz garażu. Mamy informację o butlach z gazem.", "W środku samochód, dym wychodzi przez bramę. Ustalamy z właścicielem liczbę butli."],
    ["P", "4", "Poddasze budynku mieszkalnego", "Pożar więźby dachowej i ocieplenia poddasza domu jednorodzinnego. Wszyscy mieszkańcy opuścili budynek.", "Pali się poddasze. Mieszkańcy na zewnątrz.", "Dym wydobywa się spod okapu. Sprawdzamy, czy ogień przeszedł na niższą kondygnację."],
    ["P", "7", "Samochód ciężarowy / naczepa", "Pożar opon i układu hamulcowego naczepy zestawu ciężarowego na poboczu drogi.", "Ogień w rejonie kół naczepy, zestaw stoi na poboczu.", "Opony nadal się palą, sprawdzamy, czy nagrzewa się przestrzeń ładunkowa."],
    ["P", "0", "Pustostan", "Pożar śmieci i wyposażenia w opuszczonym budynku murowanym, brak informacji o osobach wewnątrz.", "Palą się śmieci w pustostanie. Sprawdzamy, czy ktoś jest w środku.", "Dym wychodzi przez otwory okienne na parterze, wejście częściowo zasypane odpadami."],
    ["P", "2", "Ciągnik rolniczy / prasa", "Pożar ciągnika z prasą rolującą na polu uprawnym, silne zadymienie.", "Pali się ciągnik i prasa na polu.", "Największe zadymienie przy prasie. Sprawdzamy, czy zapaliło się ściernisko."],
    ["P", "5", "Magazyn zbożowy / suszarnia", "Pożar suszarni zboża z kukurydzą, zagrożony sąsiedni silos.", "Potwierdzam pożar suszarni. Zagrożony silos.", "Dym wychodzi z komory suszarni, na miejscu jest obsługa obiektu."],
    ["P", "1", "Kuchnia w lokalu gastronomicznym", "Zapalenie oleju i okapu wentylacyjnego na zapleczu kuchennym lokalu.", "Ogień w kuchni, sprawdzamy przewód wentylacyjny.", "Dym jest też w części dla gości. Ustalamy z obsługą, czy lokal został opróżniony."],
    ["P", "7", "Samochód elektryczny / hybrydowy", "Dym i ogień spod podwozia samochodu hybrydowego na parkingu.", "Dym spod hybrydy na parkingu. Ustalamy źródło.", "Pojazd stoi między innymi autami. Sprawdzamy, czy zagrożone są sąsiednie stanowiska."],
    ["P", "11", "Szkółka leśna / młodnik", "Pożar młodnika sosnowego na powierzchni ok. [5–25] arów przy drodze leśnej.", "Pali się młodnik przy drodze leśnej.", "Ogień obejmuje dolne gałęzie sosen. Sprawdzamy drugą stronę drogi."],
    ["P", "4", "Rozdzielnia elektryczna w piwnicy", "Pożar głównej rozdzielni elektrycznej w piwnicy budynku wielorodzinnego. Brak prądu na klatce.", "Dym z rozdzielni w piwnicy. Na klatce brak zasilania.", "Dym przedostaje się z piwnicy na klatkę. Sprawdzamy pozostałe pomieszczenia."],
    ["P", "0", "Altana działkowa / domek letniskowy", "Pożar drewnianej altany na terenie ogródków działkowych, zagrożone sąsiednie zabudowania.", "Płonie altana, zagrożone sąsiednie działki.", "Ogień objął drewnianą ścianę i dach. Dojazd tylko do bramy ogrodów."],
    ["P", "3", "Składowisko opon / odpadów", "Pożar składowiska zużytych opon i tworzyw sztucznych na placu gospodarczym.", "Palą się opony i tworzywa, duże zadymienie.", "Dym wychodzi poza plac. Sprawdzamy, czy ogranicza widoczność na drodze."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Zderzenie [2–3] samochodów osobowych na {droga}. Liczba poszkodowanych – [1–3]. Zablokowany pas ruchu.", "Potwierdzam zderzenie osobówek. Jeden pas zablokowany.", "Na jezdni leżą części karoserii, sprawdzamy, czy z aut wyciekają płyny."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Samochód osobowy wypadł z drogi do rowu i dachował na {droga}, wyciek płynów eksploatacyjnych.", "Osobówka na dachu w rowie. Mamy wyciek.", "Samochód leży poniżej poziomu jezdni. Sprawdzamy dostęp do kabiny."],
    ["D", "Plama oleju / substancji ropopochodnej", "Jezdnia", "Plama oleju napędowego na jezdni na długości ok. [50–400] metrów.", "Olej na jezdni, pas jest śliski.", "Ślad ciągnie się wzdłuż pasa, sprawdzamy, czy olej nie dostał się do studzienek."],
    ["D", "1", "Pas drogowy", "Powalone drzewo całkowicie blokuje przejazd na {droga}.", "Drzewo w poprzek jezdni, przejazdu brak.", "Korona leży na obu pasach. Po obu stronach stoją już samochody."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Zderzenie czołowo-boczne osobówki z samochodem dostawczym na {droga}, jedna osoba zakleszczona.", "Osobówka i dostawczy, jedna osoba uwięziona w pojeździe.", "Drzwi od strony uderzenia są odkształcone. Trwa uzyskiwanie dostępu do kabiny."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Potrącenie rowerzysty na {droga}, na miejscu ZRM i Policja, ruch wahadłowy.", "Rowerzysta pod opieką ZRM, Policja na miejscu. Ruch wahadłowy.", "Zabezpieczamy pas, na którym leży rower. Drugi pas jest przejezdny."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Samochód ciężarowy zjechał do rowu na {droga}. Rozszczelniony zbiornik paliwa, ok. [150–400] l ON.", "Ciężarówka w rowie. Potwierdzam wyciek oleju napędowego.", "Paliwo spływa na grunt przy poboczu. Sprawdzamy zasięg rozlewiska."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Zderzenie motocykla z samochodem osobowym na skrzyżowaniu na {droga}, motocyklista przytomny pod opieką świadków.", "Motocykl i osobówka. Motocyklista przytomny.", "Motocykl leży na skrzyżowaniu, kierujący jest poza jezdnią. Zabezpieczamy miejsce."],
    ["D", "6", "Droga publiczna", "Kolizja dwóch osobówek na {droga}, zgłoszenie eCall. Brak osób poszkodowanych, wyciek płynu chłodniczego.", "Dwie osobówki. Płyn chłodniczy na jezdni.", "Wyciek jest przy przednim zderzaku, na pasie zostały elementy karoserii."],
    ["D", "1", "Pas drogowy", "Nadłamany konar zwisa bezpośrednio nad pasem ruchu na {droga}.", "Konar nad pasem ruchu, zabezpieczamy miejsce.", "Konar trzyma się na części pnia. Ruch pod drzewem wstrzymany."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Zderzenie busa przewożącego pasażerów z osobówką na {droga}. Liczba lekko poszkodowanych – [3–6].", "Bus z pasażerami i osobówka.", "Część pasażerów wyszła na pobocze, sprawdzamy jeszcze wnętrze busa."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Samochód osobowy uderzył w przepust drogowy na {droga}. Kierowca nieprzytomny w pojeździe.", "Osobówka na przepuście. Kierowca nieprzytomny.", "Przód auta mocno uszkodzony, sprawdzamy dostęp od strony pasażera."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Zderzenie osobówki z ciągnikiem rolniczym z przyczepą na {droga}. Rozsypane płody rolne na jezdni.", "Osobówka i ciągnik, część ładunku na jezdni.", "Na jezdni rozsypany ładunek z przyczepy, przejazd utrudniony."],
    ["D", "20", "Droga publiczna", "Z naczepy ciężarówki na {droga} wypadły palety z materiałami budowlanymi, oba pasy zablokowane.", "Palety na jezdni. Droga zablokowana w obu kierunkach.", "Część materiałów nadal na naczepie. Sprawdzamy, czy pozostały ładunek jest stabilny."],
    ["D", "Wypadek drogowy", "Droga publiczna", "Potrącenie pieszego na przejściu na {droga}. Trwa resuscytacja krążeniowo-oddechowa.", "Potrącenie na przejściu. Trwa resuscytacja.", "Przejście i przyległy pas są wyłączone z ruchu."],
    ["D", "4", "Pas drogowy", "Po uderzeniu pojazdu w słup zerwana linia niskiego napięcia zwisa nad jezdnią na {droga}.", "Przewód nad jezdnią po uderzeniu w słup. Potrzebna energetyka.", "Uszkodzony słup stoi przy krawędzi drogi. Przejazd wstrzymany w obu kierunkach."],
    ["L", "Pompowanie wody", "Budynek mieszkalny", "Zalana piwnica po intensywnych opadach, poziom wody ok. [30–90] cm.", "Woda w piwnicy, sprawdzamy pozostałe pomieszczenia.", "Ustalamy, czy woda nadal napływa i które części piwnicy są zalane."],
    ["L", "Usuwanie gniazd", "Posesja prywatna", "Gniazdo szerszeni pod podbitką przy wejściu do budynku mieszkalnego.", "Gniazdo przy samym wejściu do domu.", "Owady wlatują pod podbitkę nad drzwiami. Mieszkańcy korzystają z drugiego wejścia."],
    ["L", "Przeszukanie terenu, pomoc Policji", "Mieszkanie", "Pomoc Policji i ZRM w otwarciu mieszkania, wewnątrz osoba wymagająca pomocy medycznej.", "Jesteśmy pod mieszkaniem. Pomagamy służbom w uzyskaniu dostępu.", "Nikt nie otwiera drzwi. Ustalamy z administracją, czy jest drugi dostęp do lokalu."],
    ["L", "Zabezpieczenie lądowania śmigłowca LPR", "Lądowisko przygodne", "Zabezpieczenie lądowania śmigłowca LPR – Ratownik 7.", "Jesteśmy na lądowisku, sprawdzamy teren.", "Sprawdzamy przeszkody w sąsiedztwie lądowiska. Czekamy na kontakt z załogą."],
    ["L", "2", "Budynek mieszkalny", "Naderwany arkusz blachy na dachu zagraża przechodniom.", "Blacha odchodzi od dachu nad chodnikiem.", "Przy podmuchach arkusz unosi się nad krawędzią dachu. Przejście pod budynkiem zamknięte."],
    ["L", "3", "Budynek mieszkalny", "Alarm czujnika tlenku węgla w łazience, lokatorzy zgłaszają zawroty głowy.", "Czujnik w łazience, lokatorzy zgłaszają dolegliwości. Trwają pomiary.", "Mieszkańcy są już na zewnątrz. Sprawdzamy także pozostałe pomieszczenia."],
    ["L", "Poszukiwanie ludzi i zwierząt", "Teren leśny / pola", "Poszukiwania zaginionej starszej osoby w lesie. Wsparcie Policji z wykorzystaniem quada i drona.", "Jesteśmy w rejonie poszukiwań. Uzgadniamy sektory z Policją.", "Punktem zbiórki jest skraj lasu. Ustalamy ostatnie miejsce, w którym widziano zaginioną osobę."],
    ["L", "3", "Przyłącze gazowe", "Uszkodzenie skrzynki gazowej podczas prac ziemnych koparką, silny zapach gazu.", "Uszkodzona skrzynka, wyczuwalny gaz. Potrzebne pogotowie gazowe.", "Prace ziemne wstrzymane. Sprawdzamy budynki przyległe do wykopu."],
    ["L", "Poszukiwanie ludzi i zwierząt", "Budynek gospodarczy / obora", "Krowa wpadła do niezabezpieczonego kanału gnojowego, konieczna ewakuacja.", "Zwierzę w kanale, ustalamy dostęp.", "Krowa jest poniżej poziomu posadzki. Sprawdzamy możliwość dojazdu od podwórza."],
    ["L", "13", "Zespół Ratownictwa Medycznego", "Pomoc ZRM w zniesieniu pacjenta z [2–4]. piętra budynku wielorodzinnego do karetki.", "Mamy kontakt z zespołem, pomagamy w transporcie pacjenta.", "Klatka jest wąska, uzgadniamy z ratownikami sposób zniesienia."],
    ["L", "8", "Zbiornik wodny / staw", "Plama substancji ropopochodnej na lokalnym cieku wodnym, potrzebne zapory sorpcyjne.", "Plama na wodzie, sprawdzamy zasięg zanieczyszczenia.", "Ślad przemieszcza się z nurtem. Szukamy miejsca, z którego substancja dostaje się do wody."],
    ["L", "Poszukiwanie ludzi i zwierząt", "Studnia kopana / wykop", "Pies wpadł do niezabezpieczonej studni o głębokości ok. [3–6] m na nieogrodzonej posesji.", "Pies w studni, potwierdzam lokalizację.", "Z góry słychać zwierzę. Sprawdzamy dostęp do krawędzi studni."],
    ["L", "11", "Budynek mieszkalny", "Zatrzaśnięte małe dziecko w pokoju na [1–2]. piętrze, brak możliwości otwarcia drzwi z zewnątrz.", "Dziecko za zamkniętymi drzwiami, jesteśmy z opiekunem.", "Mamy kontakt głosowy z dzieckiem. Sprawdzamy możliwość wejścia z sąsiedniego pokoju."],
    ["L", "0", "Instalacja fotowoltaiczna", "Przegrzanie i dymienie z falownika instalacji fotowoltaicznej na ścianie domu.", "Dym z falownika na elewacji.", "Obudowa jest wyraźnie nagrzana. Sprawdzamy ścianę od strony wnętrza domu."],
    ["L", "2", "Teren budowy / wykop", "Osuwisko w wykopie instalacyjnym przysypało pracownika do pasa, osoba przytomna.", "Jedna osoba częściowo przysypana, mamy z nią kontakt.", "Prace na budowie wstrzymane. Sprawdzamy stabilność ścian wykopu."],
    ["L", "Poszukiwanie ludzi i zwierząt", "Zbiornik wodny / rzeka", "Osoba wpadła do wody w rejonie mostu, konieczne zadysponowanie łodzi ratowniczej.", "Jesteśmy przy moście. Trwają poszukiwania na wodzie.", "Świadkowie wskazali miejsce przy przęśle. Sprawdzamy oba brzegi poniżej mostu."],
    ["L", "11", "Plac budowy / pole", "Odnaleziony niewybuch z okresu II wojny światowej podczas prac polowych. Zabezpieczenie miejsca do przybycia patrolu saperskiego.", "Jesteśmy na miejscu zgłoszenia, oczekujemy na patrol saperski.", "Prace wstrzymane, dostęp do miejsca znaleziska jest ograniczony."],
    ["L", "3", "Obiekt użyteczności publicznej", "Nieznana substancja drażniąca na korytarzu szkoły, uczniowie kaszlą. Zarządzono ewakuację.", "W szkole trwa ewakuacja, uczniowie zgłaszają kaszel.", "Nauczyciele sprawdzają obecność klas na zbiórce. Ustalamy, z której części korytarza pochodzi zapach."],
    ["L", "0", "Maszyna rolnicza", "Ręka rolnika wciągnięta w mechanizm podajnika maszyny rolniczej, na miejscu ZRM.", "Jedna osoba uwięziona przy maszynie.", "Uwięziona jest ręka w podajniku. Uzgadniamy działania z zespołem medycznym."],
    ["L", "Pompowanie wody", "Sieć wodociągowa / kotłownia", "Pęknięcie głównej rury wodociągowej w piwnicy budynku, woda zalewa węzeł cieplny.", "Wyciek w piwnicy, zalany węzeł cieplny. Potrzebne wodociągi.", "Woda wciąż napływa, sprawdzamy sąsiednie piwnice."],
    ["L", "Poszukiwanie ludzi i zwierząt", "Drzewo / konstrukcja", "Kot od dwóch dni na wysokości ok. 12 m na drzewie przy budynku mieszkalnym, prośba o podnośnik.", "Kot na drzewie przy budynku, sprawdzamy dostęp dla podnośnika.", "Zwierzę jest na wysokości około dwunastu metrów, od strony podwórza."],
    ["L", "2", "Dach budynku / komin", "Po silnym wietrze pochylony i popękany komin murowany grozi zawaleniem na chodnik.", "Komin popękany, zagrożony chodnik pod budynkiem.", "Pod kominem leżą odłamki cegieł. Chodnik przy budynku został zamknięty."]
].map(([group,code,site,desc,brief,detail])=>{
    const list=subtypesData[group==='P'?'P':'MZ'];
    const mapped=existingSubtype('MZ - '+code,desc);
    const subtype=list[code] || (list.includes(mapped)?mapped:list[0]);
    return {group,site,desc,brief,detail,subtype};
});
function isRoadCall(item){
    if(item.road822)return item.road822.kind!=='mop';
    if(item.case86)return item.case86===17;
    return item.group ? item.group==='D' : /wypadek|kolizja|drogowe|jezdni|na drodze|zderzenie|dachowa|potrącen|pas ruchu|poboczu/i.test(item.subtype+' '+item.desc);
}
function expandScenario(item,road){
    if(landing(item.desc))return landingDescription();
    return stripWeatherFromCPRDescription(item.desc.replace(/\[(\d+)–(\d+)\]/g,(_,a,b)=>Number(a)+Math.floor(Math.random()*(b-a+1)))
        .replace(/\[3\/5\/6\]/g,()=>[3,5,6][Math.floor(Math.random()*3)]).replaceAll('{droga}',road));
}
function dispatchLocation(item,desc,roadNo,kmMark){
    const floor=desc.match(/(\d+)\.\s*piętr/i)?.[1];
    const site=item.site || (roadNo||isRoadCall(item)?'Droga publiczna':/mieszka|domu/i.test(desc)?'Budynek mieszkalny':/traw/i.test(desc)?'Nieużytki rolne':/pojazd|samoch/i.test(desc)?'Pojazd samochodowy':'');
    const floorText=floor?(/klatce|klatki/i.test(desc)?'Klatka schodowa':'Mieszkanie'):
        /piwnic/i.test(desc)?'Piwnica':/poddasz/i.test(desc)?'Poddasze':/na dachu|pożar dachu/i.test(desc)?'Dach':/parter/i.test(desc)?'Parter':'';
    return {site,roadNo,kmMark,floorNo:floor??(floorText==='Piwnica'?'-1':'0'),floorText};
}
function sceneFor(ev){
    return dispatchScenarios.find(item=>{
        if(trafficScene(ev)&&item.group!=='D')return false;
        const parts=item.desc.split(/\[.*?\]|\{droga\}/);
        let rest=ev.desc||'';
        if(!rest.startsWith(parts[0])||!rest.endsWith(parts.at(-1))) return false;
        for(const piece of parts.slice(0,-1)){
            const pos=rest.indexOf(piece);
            if(pos<0)return false;
            rest=rest.slice(pos+piece.length);
        }
        return rest.endsWith(parts.at(-1));
    });
}
function reinforcementStatus(e){
 const r=e.reinforcement;
 if(!r||e.falseAlarmDetected||e.overhaul||e.status==='FINISHED')return '';
 const pool=e.vehicles.filter(x=>(x.phase==='ONSITE'||known861(e,x))&&!r.before.includes(x.id)&&!x.awaitAlarm&&!x.reliefFor&&!x.detachedReturn&&!x.cancelledDispatch&&!x.refusalReason&&!gearKind(x)&&['ONSITE','TRAVEL','PREP'].includes(x.phase));
 const missing=[],moving=[],here=[];
 for(const kind of r.kinds){
   const match=x=>kind==='drabina'?/^(SD|SH)/i.test(x.name):kind.startsWith('ciężki')?/^GCBA/i.test(x.name):kind==='zastęp gaśniczy'?/^G(C|L)?BA/i.test(x.name):true;
   const car=pool.find(x=>match(x)&&x.phase==='ONSITE')||pool.find(match);
   if(!car)missing.push(kind);
   else (car.phase==='ONSITE'?here:moving).push(label88(car));
 }
 return [missing.length?'Nadal potrzebne wsparcie – '+missing.join(' i ')+'. Jeśli wysłałeś wsparcie, czekamy na dojazd. Potwierdź.':'',
   moving.length?'Czekamy na '+moving.join(', ')+'.':'',
   here.length?'Wsparcie na miejscu – '+here.join(', ')+'.':''].filter(Boolean).join(' ');
}
// Wspólna pamięć dyspozycji dla radia i telefonu, osobna dla każdej karty.
const supportGear = {
    air: ['kontener AODO', /\ba ?odo\b|\ba o d o\b|kontener\w* (?:z |na )?aparat/],
    hose: ['kontener wężowy', /wezow/],
    tank: ['kontener cysternę', /cystern/],
    boat: ['zastęp z łodzią', /\blodz\w*\b|ponton/],
    pump: ['przyczepę pompową', /pompow/],
    decon: ['przyczepę dekontaminacyjną', /dekontamin/]
};
function supportGearKey(text){
    const q=normalizeRadioText(text);
    return Object.keys(supportGear).find(k=>supportGear[k][1].test(q));
}
function requestedGear(e){
    if(Object.hasOwn(supportGear,e.requestedGear))return e.requestedGear;
    if(!e.gearRequested)return '';
    // Odzyskaj tylko rzeczywisty meldunek KDR ze starszego zapisu.
    for(const line of [...(e.radioLogs||[])].reverse()){
        const match=normalizeRadioText(line).match(/prosze o ((?:kontener|przyczepe|zastep z lodzia)\b.*)/);
        if(match){const key=supportGearKey(match[1]);if(key)return key;}
    }
    return '';
}
function activeSupportVehicles(e){
    return (e.vehicles||[]).filter(x=>['ONSITE','TRAVEL','PREP'].includes(x.phase)&&
        !x.awaitAlarm&&!x.reliefFor&&!x.detachedReturn&&!x.cancelledDispatch&&!x.refusalReason&&!gearKind(x));
}
function gearAnswer(e,key,explicit){
    if(!key)return '';
    const name=supportGear[key][0];
    const carrier=activeSupportVehicles(e).filter(x=>x.gear&&supportGearKey(x.gear.name)===key)
        .sort((a,b)=>['ONSITE','TRAVEL','PREP'].indexOf(a.phase)-['ONSITE','TRAVEL','PREP'].indexOf(b.phase))[0];
    if(e.falseAlarmDetected||e.overhaul||e.status==='FINISHED')
        return explicit?'Nie, nie potrzebujemy już tego sprzętu.':'';
    if(carrier){
        const state={PREP:'przygotowuje się do wyjazdu',TRAVEL:'jest w drodze',ONSITE:'jest już na miejscu'};
        return carrier.id+' '+state[carrier.phase]+' ('+carrier.gear.name+'). Nie dubluj sprzętu.';
    }
    if(requestedGear(e)===key)return (explicit?'Tak, nadal potrzebujemy wsparcia. ':'')+'Proszę o '+name+'.';
    return explicit?'Na tę chwilę nie prosiliśmy o '+name+'.':'';
}
function gearQuestion(q,e){
    const requested=requestedGear(e);
    let key=supportGearKey(q);
    if(!key&&/\bkontener/.test(q)&&['air','hose','tank'].includes(requested))key=requested;
    if(!key&&/^(?:a |to )?(?:nadal |dalej )?(?:aktualne|aktualna|dysponowac go|wyslac go|podslac go)$/.test(q))return gearAnswer(e,requested,true);
    if(!key||!(/kontener|przyczep|\baodo\b|\ba o d o\b|ponton|\blodz/.test(q)||key===requested))return '';
    if(!/aktualn|potrzeb|dyspon|wyslac|doslac|podslac|prosili|prosil|dalszym ciagu|nadal|dalej|co z |jak z |jedzie|dotarl|na miejscu|w drodze|mowa|sciagac|^kontener|^aodo/.test(q))return '';
    return gearAnswer(e,key,true);
}
function detailedSupport(e,vehicles){
 vehicles=vehicles.filter(v=>!cargo87(v));
    if(heightPaused87(e))return 'Praca na wysokości wstrzymana do osłabnięcia wiatru.';
    if(case86(e))return force86(e,vehicles.length).reason;
    if(grassWork(e))return grassStaff(e,vehicles).reason;
    const text=normalizeRadioText(e.desc+' '+(e.subtype||''));
    const count=vehicles.length, jrg=vehicles.some(x=>/JRG/.test(x.unitName));
    const heavy=vehicles.filter(x=>/GCBA/i.test(x.name)).length;
    const ladder=vehicles.some(x=>/^(SD|SH)/i.test(x.name)||/\]5[13]$/.test(x.id));
    const list=[];
    let minimum=2,heavyMin=0,needLadder=false,needJrg=false;
    if(e.type==='P'&&/hala|hali|magazyn|zaklad|produkcyjn|skladowisk|tartak/.test(text)){
        minimum=4;heavyMin=2;needLadder=true;needJrg=true;
    }else if(e.type==='P'&&/mieszkan|kamienic|balkon|klatce|dach|poddasz|szkol|urzad|budynk|komin|sadz/.test(text)){
        minimum=3;needLadder=true;needJrg=true;
    }else if(e.type==='P'&&/las|lesn|traw|stog|stodol|gospodarcz|rolnicz/.test(text)){
        minimum=3;heavyMin=1;needJrg=count<3;
    }else if(/wypadek|zderzenie|czolow|zakleszcz/.test(text)){
        return 'Proszę o jeden zastęp ratownictwa technicznego z JRG.';
    }else if(/poszukiwan|zaginion/.test(text)){
        return 'Proszę o '+(3-count)+' zast. do przeszukania terenu.';
    }
    const missingHeavy=Math.max(0,heavyMin-heavy),missingLadder=needLadder&&!ladder;
    if(missingHeavy)list.push(missingHeavy+' GCBA');
    if(missingLadder)list.push('1 drabinę lub podnośnik');
    const more=Math.max(0,minimum-count-missingHeavy-Number(missingLadder));
    if(more)list.push(more+' GBA lub GCBA');
    if(!list.length)list.push('1 zastęp '+(e.type==='P'?'gaśniczy':'do zabezpieczenia miejsca zdarzenia'));
    return 'Proszę o '+list.join(' oraz ')+'.'+(needJrg&&!jrg?' Co najmniej jeden zastęp z JRG.':'');
}
function radioNeeds(ev){
 if(heightPaused87(ev))return 'Ze względu na wiatr czekamy z rozstawieniem sprzętu.';
 if(grassWork(ev))return reinforcementStatus(ev)||grassStaff(ev).reason;
 if(ev.finding)return 'Na miejscu wystarczymy.';
 if(ev.plannedOuting)return 'Wyjazd planowy, bez potrzeby dodatkowych sił.';
    if(ev.falseAlarmDetected||ev.overhaul||ev.status==='FINISHED')return 'Dodatkowe wsparcie nie jest już potrzebne.';
    if(waterGap(ev))return waterRequest(ev);
    const gear=gearAnswer(ev,requestedGear(ev),false);
    const current=reinforcementStatus(ev);if(current)return [current,gear].filter(Boolean).join(' ');
    const d=ev.desc||'', vehicles=activeSupportVehicles(ev);
    const sufficient=evaluateTacticalForces({...ev,vehicles}).sufficient;
    const enRoute=vehicles.some(x=>x.phase!=='ONSITE');
    const request=groupMessage(ev);
    const forceReply=!sufficient?detailedSupport(ev,vehicles):gear||request?'':enRoute?
        'Po dojeździe zadysponowanych zastępów siły i środki będą wystarczające.':'Siły wystarczające.';
    const replies=[request,forceReply,gear];
    if(case86(ev)){
      const missing=neededServices(ev);
      if(missing.length)replies.push(serviceCall(missing));
      return replies.filter(Boolean).join(' ');
    }
    if(/na miejscu ZRM i Policja/i.test(d)) return replies.filter(Boolean).join(' ');
    if(/na miejscu ZRM|pomoc .*ZRM|pomoc ZRM|pod opieką ZRM/i.test(d)) replies.push('ZRM na miejscu.');
    else if(ev.people?.injured && !serviceDone(ev,'prm') && !ev.serviceArrivals?.prm) replies.push(ev.services?.prm?'Czekamy na ZRM.':'Potrzebny ZRM.');
    if(isRoadCall(ev)&&!serviceDone(ev,'police')) replies.push(ev.serviceArrivals?.police?'Policja jest na miejscu.':ev.services?.police?'Policja zadysponowana.':'Proszę o Policję do ruchu.');
    return replies.filter(Boolean).join(' ');
}
function sceneBrief(ev){
    if(ev.finding)return '';
    const brief=sceneFor(ev)?.brief;
    if(brief)return brief;
    if(suggestedGroup(ev)==='chem')return /amoniak/i.test(ev.desc)?'Na miejscu zgłoszonego wycieku amoniaku.':'Jesteśmy na miejscu zgłoszenia chemicznego.';
    return '';
}
function officerReason(e,q){
 if(!e||!/(?:po co|czemu|dlaczego|w jakim celu|na co|uzasadnij)/.test(q)||!/(?:oficer|km psp|300 95|operacyjn)/.test(q))return '';
 if(e.falseAlarmDetected||e.status==='FINISHED')return 'Wsparcie oficera nie jest już potrzebne.';
 if(e.contained||e.overhaul||e.closure||!e.officerAsked&&!officerEligible(e))return 'Nie potrzebuję oficera operacyjnego.';
 const reason=e.officerReason||officerTrigger(e);
 if(!reason&&!e.officerRequested&&!e.officerAsked)return 'Nie zgłaszałem potrzeby zadysponowania oficera.';
 return (reason||'Na miejscu pracuje kilka zastępów.')+' Potrzebuję oficera do wsparcia w dowodzeniu i koordynacji działań.';
}
function officerTrigger(e){
 if(e.people?.injured>=4)return 'Mamy '+e.people.injured+' poszkodowanych.';
 if(e.fireStage>=2)return buildingFire(e)?'Mamy rozwinięty pożar budynku.':'Pożar się rozwinął.';
 const active=activeSupportVehicles(e);
 if(new Set(active.map(x=>x.specialistKind).filter(Boolean)).size>=2)return 'Działania prowadzą różne grupy specjalistyczne.';
 if(active.length>=15)return 'Do zdarzenia zadysponowano '+active.length+' zastępów.';
 return '';
}
function situationReply(q,ev,v){
 if(ev?.closure?.stage==='light'&&/kiedy|ile jeszcze|kto zost|oswietl|wraca/.test(q))return ev.closure.car+' oświetla miejsce do zakończenia oględzin, orientacyjnie do '+formatGameTime(ev.closure.until)+'.';
 if(ev?.intake83&&/hydrant|punkt.*(?:wod|czerp)|skad.*wod|gdzie.*wod/.test(q))return ev.intake83;
 if(ev?.found83&&/poszuk|odnal|znalez/.test(q))return 'Policja potwierdziła odnalezienie osoby. Czekamy na decyzję o powrocie.';
 if(v?.terminal8?.ack&&/terminal|aktualizac|ostatni opis/.test(q))return 'Odczytaliśmy na terminalu: '+v.terminal8.text;
 if(ev?.monitoringAlarm&&/stref|czujk/.test(q))return monitorText8(ev.monitor8||monitor8(ev))+'.';
 const contextual=dispatchFacts(ev,v,q);if(contextual)return contextual;
 const reason=officerReason(ev,q);if(reason)return reason;
 if(ev&&v&&v.phase==='ONSITE'&&ev.reconReport&&!ev.falseAlarmDetected&&/^(?:a |no )?(?:po co|czemu|dlaczego)(?: ci| wam)?$/.test(q)){
   if(ev.officerRequested&&!ev.officerAsked)return officerReason(ev,'po co oficer');
   if(ev.waterSupply&&waterGap(ev))return 'Hydranty nie zapewniają dość wody. '+waterRequest(ev);
   if(ev.reinforcement)return supportReason(ev);
   return 'O którą prośbę chodzi?';
 }
 if(!ev||!v)return '';
 if(ev.plannedOuting==='zabezpieczenie imprezy'&&/meldunek|co (?:tam|robicie|u was)|sytuac|rozpozn|dodatkow|wsparci|jak (?:tam|przebiega)|potrzeb|sil|sis/.test(q))return v.phase==='ONSITE'?'Zabezpieczamy imprezę. Spokojnie, bez interwencji. Dodatkowe siły zbędne.':'W drodze na zabezpieczenie imprezy.';
 if(/po co|dlaczego|czemu|w jakim celu/.test(q)&&/sis|dodatkow|wsparci|zastep|gba|sil/.test(q))return supportReason(ev);
    if(!ev||!v)return '';
    const facts=radioFacts(q,ev,v);if(facts)return facts;
    const info=ewidReply(q,ev,v);
    if(info)return info;

    if(/bojem|wstepne rozpozn|krotkie rozpozn/.test(q)){
        if(v.phase!=='ONSITE')return 'Rozpoznanie podam po dojeździe.';
        return quickRecon(ev);
    }
    if(v.phase==='ONSITE'&&ev.reconReport&&/rozpozn|meldunek/.test(q)&&!/powtorz/.test(q)){
        if(ev.developmentReport&&ev.lastSentDevelopment!==ev.developmentReport){
            ev.lastSentDevelopment=ev.developmentReport;return ev.developmentReport+' '+radioNeeds(ev);
        }
        const ongoing=ev.vehicles.filter(x=>x.phase==='ONSITE').length;
        const updates=['Od ostatniego meldunku sytuacja bez zmian.','Liczba zastępów na miejscu: '+ongoing+'. Kolejne ustalenia przekażę na bieżąco.','Kontynuujemy działania zgodnie z rozpoznaniem.'];
        ev.updateNumber=((ev.updateNumber||0)+1);
        return updates[(ev.updateNumber-1)%updates.length];
    }
    if(v.phase==='ONSITE'&&landing(ev.desc)&&/rozpozn|sytuac|ratownik 7|lpr/.test(q))return ev.reconReport||quickRecon(ev);
    if(supportIntent(q))return supportReply(q,ev,v);
    const operational=operationalReply(q,ev,v);
    if(operational)return operational;
    if(/powtorz.*adres|podaj.*adres|jaki adres|jaka lokalizacja/.test(q))return 'Adres ze zgłoszenia, '+getSafePlace(ev)+'.';
    if(!/sytuac|rozpozn|co zastal|co macie|co sie dzieje|jak wyglada|meldunek|wsparci|wystarcz|potrzeb|poszkod|zgon|rann|ofiar|zgin|ile osob|nie zyje|gdzie jestesc|dojazd|za ile|jaki status|powtorz meld|zrm|policj|sily i srodki/.test(q))return '';
    if(v.phase==='RETURN')return 'Wracamy do bazy.';
    if(v.phase==='PREP')return 'Jeszcze w jednostce, przygotowujemy wyjazd.';
    if(v.phase==='TRAVEL')return /za ile|dojazd|gdzie jestesc/.test(q)?'W drodze, zgłoszę dojazd.':'Jeszcze w drodze. Po dojeździe podamy rozpoznanie.';
    if(v.phase!=='ONSITE')return '';
    if(ev.falseAlarmDetected)return 'Nie potwierdzamy zagrożenia. Alarm fałszywy.';
    if(!ev.reconReport)return 'Na miejscu, trwa rozpoznanie. Za chwilę podam szczegóły.';
    if(/poszkod|zgon|rann|ofiar|zgin|ile osob|nie zyje/.test(q)){
        if(!ev.people)return 'Sprawdzam, za chwilę potwierdzę.';
        if(/zgon|zgin|nie zyje|smierteln/.test(q)&&!ev.people.dead&&!/rann|poszkod/.test(q))return 'Nie potwierdzam zgonów.';
        return peopleReport(ev)||'Nikt nie ucierpiał.';
    }
    if(/wsparci|wystarcz|potrzeb|zrm|policj|sily i srodki/.test(q))return radioNeeds(ev);
    return [ev.developmentReport||(!ev.people?.dead?[sceneBrief(ev),sceneDetail(ev)].filter(Boolean).join(' '):''),peopleReport(ev),radioNeeds(ev)].filter(Boolean).join(' ');
}

function supportIntent(q){
    if(/\bosp\b/.test(q)&&/osp moze byc|moze byc osp|osp wystarczy|wystarczy osp|zamiast was|was zastap|odjedziecie|wrocicie do koszar/.test(q))return 'replace';
    if(/\b(zawroc\w*|cofn\w*|odwolac|odeslac|zawrac\w*|zwolnic)\b/.test(q))return 'recall';
    if(/\b(jedzie|jada|dojezdza|dojezdzaja|wyslalem|dysponuje|wyjechala|wyjechal|w drodze do was)\b/.test(q)&&!/\b(kto|kiedy|czy|gdzie)\b/.test(q))return 'incoming';
    return '';
}
function supportReply(q,ev,v){
    const intent=supportIntent(q);
    if(!intent||!ev||!v)return '';
    const team=(ev.vehicles||[]).filter(x=>x.id!==v.id&&!x.detachedReturn&&['TRAVEL','PREP','ONSITE'].includes(x.phase));
    if(intent==='replace'){
        if(v.phase!=='ONSITE'||!ev.reconReport)return 'Najpierw skończymy rozpoznanie, wtedy potwierdzę, czy OSP wystarczy.';
        if(ev.falseAlarmDetected)return 'Nie trzeba podmiany, alarm fałszywy.';
        const relief=team.find(x=>/OSP/i.test(x.unitName));
        const simple=ev.type==='MZ'&&!ev.developmentReport&&!ev.people?.critical&&
            !/zakleszcz|uwiezion|resuscyt|nieprzytom|karambol|wyciek paliwa/.test(normalizeRadioText(ev.desc))&&
            /kolizj|plama oleju|konar|zabezpieczenie ruchu|sprzatanie jezdni/.test(normalizeRadioText(ev.desc+' '+ev.subtype));
        if(!simple&&!evaluateTacticalForces({...ev,vehicles:team}).sufficient)
            return 'OSP może nas wesprzeć, ale na razie musimy zostać na miejscu.';
        if(relief?.phase==='ONSITE')return 'Tak, OSP już na miejscu. Po przekazaniu działań możemy wrócić do koszar.';
        return relief?'Tak, zaczekamy na dojazd OSP. Po przekazaniu działań możemy wrócić do koszar.':'Tak, podeślij OSP na podmianę. Jak przejmą zabezpieczenie, możemy wrócić do koszar.';
    }
    const named=team.filter(x=>{
        const name=ospRadioName({name:x.unitName}).slice(4);
        const forms=[name,name.replace(/a$/,'ę'),name.replace(/a$/,'ą'),ospGenitive({name:x.unitName}),x.id,x.id.replace('[L]','-'),commanderForVehicle(x.id)];
        return forms.some(s=>s&&(' '+q+' ').includes(' '+normalizeRadioText(s)+' '));
    });
    if(intent==='incoming'){
        if(named.length && named.every(x=>x.phase==='ONSITE'))return 'Ten zastęp jest już z nami na miejscu.';
        const unit=named[0]?.unitName?.replace(/^\.|KSRG /g,'');
        return 'Przyjąłem, '+(unit?unit+' w drodze.':'wsparcie w drodze.')+(v.phase==='ONSITE'?' Po dojeździe zgłoszą się do mnie.':'');
    }
    if(v.phase!=='ONSITE')return 'Nie jesteśmy na miejscu. Decyzję potwierdź z kierującym działaniami.';
    if(intent==="recall"&&team.length&&(named.length===1||team.length===1||/jeden|jednego/.test(q)))return "Tak, możesz zwolnić jeden zastęp. Pozostałe siły zostają na miejscu.";
    if(!ev.reconReport)return 'Jeszcze nie zawracaj. Kończymy rozpoznanie, zaraz potwierdzę.';
    const incoming=team.filter(x=>x.phase!=='ONSITE');
    const selected=named.length?named:incoming.length===1&&!/\bosp\b/.test(q)&&/zastep|wsparcie|ich\b/.test(q)?incoming:[];
    if(!selected.length)return 'Który zastęp masz na myśli? Podaj kryptonim.';
    const remaining=team.filter(x=>!selected.includes(x)).concat(v);
    if(ev.falseAlarmDetected)return 'Tak, możesz zawrócić. Nie potwierdziliśmy zagrożenia.';
    const enough=evaluateTacticalForces({...ev,vehicles:remaining}).sufficient;
    if(!enough||ev.developmentReport&&remaining.length<2)
        return 'Nie zawracaj. '+(remaining.length===1?'Zostalibyśmy sami. ':'')+'Potrzebujemy ich '+supportTask(ev)+'.';
    return 'Tak, możesz '+(selected.some(x=>x.phase==='ONSITE')?'ich zwolnić':'ich zawrócić')+'. '+(remaining.length===1?'Poradzimy sobie sami.':'Pozostałe siły wystarczą.');
}
function supportTask(ev){
    const d=normalizeRadioText(ev.desc);
    if(/traw|stog|lasu|poszyci/.test(d))return 'do zabezpieczenia drugiej strony pożaru';
    if(ev.type==='P')return 'do działań gaśniczych';
    if(/poszukiwan|zaginion/.test(d))return 'do sprawdzenia kolejnego sektora';
    if(isRoadCall(ev))return 'do zabezpieczenia drogi od drugiej strony';
    if(/zalani|woda w|zalana/.test(d))return 'do pomocy przy odpompowywaniu wody';
    return 'do zabezpieczenia miejsca zdarzenia';
}
function trafficScene(ev){
    return /kolizj|zderz|potracen|dachowal|wypadek drogow|uderzyl.{0,30}(slup|drzew|barier|przepust)|wypadl z drogi/.test(normalizeRadioText(ev.desc));
}
function buildingFire(e){
 if(e.type!=='P'||monitoringCall(e))return false;
 const d=normalizeRadioText(e.desc);
 if(/sadzy|komin/.test(d))return false;
 const building=/\b(?:budyn\w*|dom(?:u|ek|ow)?|mieszkan\w*|garaz\w*|hal(?:a|i|e|y)|magazyn\w*|stodol\w*|poddasz\w*|dach\w*|piwnic\w*|kamienic\w*|kuchni\w*|lokal\w*|bloku)\b/;
 const grass=/\b(?:traw(?:a|y|e|ie|ami|ach)?|nieuzytk\w*)\b/;
 if(grass.test(d)&&(!building.test(d)||d.search(grass)<d.search(building)))return false;
 return building.test(d)||(!grass.test(d)&&/obiekty mieszkalne|budynek mieszkalny/.test(normalizeRadioText(e.subtype)));
}
function sceneDetail(ev){
    if(ev.finding)return ev.finding.report;
    if(buildingFire(ev)&&!sceneFor(ev))return 'Sprawdzamy pomieszczenia i ustalamy, czy wszyscy opuścili budynek.';
    if(trafficScene(ev)&&sceneFor(ev)?.group!=='D'){
        const d=normalizeRadioText(ev.desc);
        return (/potracen/.test(d)?'Sprawdzamy stan osoby potrąconej i zabezpieczamy miejsce zdarzenia.':'Zabezpieczamy jezdnię i sprawdzamy pojazdy uczestniczące w zdarzeniu.')+
        (/wyciek/.test(d)&&!/bez wyciek|brak wyciek/.test(d)?' Weryfikujemy zgłoszony wyciek.':' Oceniamy możliwość utrzymania przejazdu.');
    }
    const item=sceneFor(ev),d=ev.desc||'';
    if(!item && suggestedGroup(ev)==='chem')return 'Zabezpieczamy rejon zgłoszenia. Ustalamy zasięg zagrożenia i czy wszystkie osoby opuściły teren.';
    const scale=d.match(/\d+\s*(?:arów|m²|bel\b|metrów|cm\b|pracowników|l ON|m studni)/i)?.[0];
    const floor=d.match(/\d+\.\s*piętr\w*/i)?.[0];
    const info=[];
    if(floor)info.push('Jesteśmy na '+parseInt(floor,10)+'. piętrze.');
    if(scale)info.push((/pracown/.test(scale)?'Według zgłoszenia ewakuowano ':/l ON/.test(scale)?'Według zgłoszenia w zbiorniku około ':/cm/.test(scale)?'Wody około ':/m studni/.test(scale)?'Głębokość około ':/metr/.test(scale)?'Długość rozlewiska około ':/bel/.test(scale)?'W stogu około ':'Powierzchnia około ')+scale.replace(' studni','')+'.');
    const cars=d.match(/^Zderzenie ([23]) samochodów osobowych/i);
    if(cars)info.push(cars[1]==='2'?'W zdarzeniu biorą udział dwa auta.':'W zdarzeniu biorą udział trzy auta.');
    if(item)info.push(item.detail);
    else {
        const rule=[
            [/\btraw(?:a|y|ę|ie|ami|ach)?(?=\s|[.,;:]|$)|\bnieużytk/i,'Sprawdzamy granicę wypaleniska i kierunek rozwoju ognia.'],
            [/sadzy|komin/i,'Kontrolujemy przewód na wysokości stropu i poddasza.'],
            [/drzew|konar/i,'Sprawdzamy stabilność pozostałych gałęzi i dostęp do miejsca od strony drogi.'],
            [/olej|rozlewis/i,'Sprawdzamy zasięg plamy i najbliższe studzienki.'],
            [/zderzen|kolizj|dachowa|wypadek/i,'Sprawdzamy wnętrza pojazdów i stan nawierzchni w miejscu zdarzenia.'],
            [/zalani|zalana|podtop/i,'Sprawdzamy źródło napływu wody i dostęp do zalanych pomieszczeń.'],
            [/mieszka|klatce|bloku/i,'Sprawdzamy lokal i klatkę schodową. Ustalamy, czy wszyscy wyszli.'],
            [/dach|blach/i,'Sprawdzamy krawędź dachu i zagrożenie dla osób przy budynku.']
        ].find(([re])=>re.test(d));
        info.push(rule?.[1]||'Sprawdzamy najbliższe otoczenie i dostęp do miejsca działań.');
    }
    return info.join(' ');
}

// Pozycje odniesienia PRNG z 11.12.2026 dla rozbieżności powyżej kilometra.
function townReference(name,region,lat,lng){
    const fixes={
    "Snopków|gm. Jastków": [
        51.3105556,
        22.4763889
    ],
    "Płouszowice - Kolonia|gm. Jastków": [
        51.2641667,
        22.4305556
    ],
    "Smugi|gm. Jastków": [
        51.3313889,
        22.5116667
    ],
    "Kolonia Pliszczyn|gm. Wólka": [
        51.2913889,
        22.6175
    ],
    "Łuszczów Drugi|gm. Wólka": [
        51.2991667,
        22.7644444
    ],
    "Konopnica|gm. Konopnica": [
        51.2277778,
        22.4597222
    ],
    "Lipniak|gm. Konopnica": [
        51.2419444,
        22.4691667
    ],
    "Motycz - Józefin|gm. Konopnica": [
        51.2569444,
        22.3991667
    ],
    "Zemborzyce Podleśne|gm. Konopnica": [
        51.1858333,
        22.4905556
    ],
    "Zemborzyce Wojciechowskie|gm. Konopnica": [
        51.1713889,
        22.4666667
    ],
    "Majdan Krasieniński|gm. Niemce": [
        51.3433333,
        22.4758333
    ],
    "Jakubowice Konińskie|gm. Niemce": [
        51.3022222,
        22.5402778
    ],
    "Dys|gm. Niemce": [
        51.3130556,
        22.5636111
    ],
    "Łagiewniki|gm. Niemce": [
        51.3055556,
        22.6180556
    ],
    "Baszki|gm. Niemce": [
        51.3244444,
        22.6283333
    ],
    "Wólka Abramowicka|gm. Głusk": [
        51.1708333,
        22.5844444
    ],
    "Głusk|gm. Głusk": [
        51.1886111,
        22.63
    ],
    "Prawiedniki|gm. Głusk": [
        51.1383333,
        22.5055556
    ],
    "Malinowszczyzna|gm. Bełżyce": [
        51.1486111,
        22.1997222
    ],
    "Chmielnik - Kolonia|gm. Bełżyce": [
        51.2066667,
        22.2141667
    ],
    "Strzeszkowice Małe|gm. Niedrzwica Duża": [
        51.1586111,
        22.3925
    ],
    "Sobieszczany|gm. Niedrzwica Duża": [
        51.0611111,
        22.3766667
    ],
    "Skrzynice Drugie|gm. Jabłonna": [
        51.1330556,
        22.6216667
    ],
    "Piotrków Pierwszy|gm. Jabłonna": [
        51.0463889,
        22.6358333
    ],
    "Jabłonna Druga|gm. Jabłonna": [
        51.0836111,
        22.5908333
    ]
};
    return fixes[name+'|'+region]||[lat,lng];
}
function validTownPoint(key,lat,lng,name,municipality){
    const center=gpsCoords[key];
    if(!center||!Number.isFinite(lat)||!Number.isFinite(lng))return false;
    const town=normalizeRadioText(getTownBaseName(key));
    const distance=haversineKm(center[0],center[1],lat,lng);
    if(distance>(town==='lublin'?14:3.5))return false;
    const region=normalizeRadioText((locationsDatabase[key]||'').split(',')[0]).replace(/^gm /,'');
    if(municipality && town!=='lublin' && normalizeRadioText(municipality).replace(/^(gmina|gm) /,'')!==region)return false;
    if(name && normalizeRadioText(name)!==town)return false;
    return Boolean(name)||distance<0.7;
}

const specialistGroups={
    chem:'SGRChem-Eko',water:'SGRW-N',height:'SGRWys',search:'SGPR',tech:'SGRT'
};
function suggestedGroup(ev){if(ev.job90==='silo')return 'height';
    if(ev.falseAlarmCandidate||ev.falseAlarmDetected||ev.plannedOuting||ev.type==='PZR')return '';
    if(['human','dog'].includes(ev.issue87))return 'water';if(ev.case86===28)return 'height';
    if([25,34,35].includes(ev.case86))return 'chem';
    const d=normalizeRadioText(ev.desc);
    if(/chemikali|chemiczn|niebezpieczn.{0,12}substanc|substancj.{0,10}niebezpieczn|substancj.{0,30}(drazni|nieznan|toksycz|zrac)|nieznan.{0,20}substanc|amoniak|chloru|rozszczeln.{0,30}cystern|cystern.{0,35}wyciek|kwasu|oparow|substancj.{0,30}ropopochodn.{0,40}(wod|cieku)/.test(d)||/zagrożenie chemiczne/i.test(ev.subtype))return 'chem';
    if(/tonac|tonie|osob.{0,24}do wody|pod woda|lodzi ratowniczej/.test(d))return 'water';
    if(/przysypa|zawaleni.{0,18}budyn/.test(d))return 'tech';
    if(/studni|na zurawiu|na maszcie|uwiezion.{0,24}wysokosc/.test(d))return 'height';
    if(/karambol|zakleszcz.{0,25}ciezar|ciezar.{0,35}zakleszcz/.test(d))return 'tech';
    return '';
}
function groupMessage(ev){
    const k=suggestedGroup(ev);
    if(ev.regionalTrip)return "";
    if(localGroupActive(ev,k))return localGroups[k].name+" już zadysponowana.";
    if(localGroups[k]&&!ev.outsideGroups?.[k])return "Proszę o zadysponowanie "+localGroups[k].name+".";
    return "";
}







function groupLog(ev,text){
    ev.radioLogs ||= [];
    ev.radioLogs.push('<div style="color:#90e7ff">['+getSimulationTimeOnly()+'] SK KW ➔ SKKM: '+text+'</div>');
    audioMotorola.play().catch(()=>{});
}







function advanceGroups(ev){
    for(const [k,g] of Object.entries(ev.outsideGroups||{})){
        if(g.left>0 && --g.left===0){
            groupLog(ev,(specialistGroups[k]||k.toUpperCase())+' na miejscu, zgłasza się do KDR.');
            ev.remainingSeconds=Math.max(30,ev.remainingSeconds||0);
        }
    }
}




















































function driveETA(v){
    if(v.phase==='PREP')return v.awaitAlarm?'brak alarmu':'jeszcze nie wyjechaliśmy';
    if(v.phase==='ONSITE')return 'na miejscu';
    const blocked=Math.max(0,Math.ceil(((v.trafficUntil||0)-simClockSeconds)/12));
    return formatMMSS(v.travelTime+(v.delayPlan?.wait||0)+blocked+(v.obstruction?.sent&&!v.obstruction.done?Math.max(0,v.obstruction.left):0));
}
function operationalReply(q,ev,v){
    if(/grup.{0,15}specjal|chemik|sg r|sgr|sgpr|nurkow/.test(q)){
        if(ev.falseAlarmDetected)return 'Nie potwierdziliśmy zagrożenia.';
        if(!ev.reconReport)return 'Po rozpoznaniu potwierdzę, czy potrzebujemy grupy.';
        return groupMessage(ev)||'Na tę chwilę nie wnioskuję o grupę specjalistyczną.';
    }
    if(v.phase==='TRAVEL'&&/za ile|kiedy|dojazd|opozni|gdzie jestesc|ile jeszcze/.test(q))
        return (v.delayPlan?.sent&&v.delayPlan.wait?'Stoimy, '+v.delayPlan.why+'. ':'Jesteśmy w drodze. ')+'Przewidywany dojazd za '+driveETA(v)+'.';
    if(v.phase!=='ONSITE'||!ev.reconReport||ev.falseAlarmDetected)return '';
    if(/co robicie|jak dzialania|jak idzie|postep|co dalej/.test(q))return ev.developmentReport||sceneDetail(ev);
    if(/kto jedzie|kto jeszcze|jakie zastepy|kto dojezdza/.test(q)){
        const rolling=ev.vehicles.filter(x=>x.phase==='TRAVEL').map(x=>radioSpokenCallsign(x.id)+' za '+driveETA(x));
        return rolling.length?'W drodze '+rolling.join(', ')+'.':'Żaden kolejny zastęp nie jest obecnie w drodze.';
    }
    if(/czy .*zrm|potrzeb.*karetk|pogotowie medyczne/.test(q))
        return ev.serviceArrivals?.prm||/na miejscu ZRM|pomoc .*ZRM/i.test(ev.desc)?'ZRM już na miejscu.':ev.services?.prm?'ZRM zadysponowany, czekamy na dojazd.':ev.people?.injured?'Tak, proszę o ZRM. '+peopleReport(ev):'Na tę chwilę ZRM nie jest potrzebny.';
    if(/czy .*policj|potrzeb.*patrol/.test(q))
        return ev.serviceArrivals?.police||/na miejscu ZRM i Policja/i.test(ev.desc)?'Patrol jest na miejscu.':ev.services?.police?'Patrol już zadysponowany.':isRoadCall(ev)?'Tak, proszę o patrol do zabezpieczenia ruchu.':'Na razie nie potrzebujemy patrolu.';
    return '';
}

async function saveErForm(id,root,btn,key){
    const form=readEremizaForm(root);
    btn.disabled=true;
    try{
        await swdRequest({op:'history',id,key,form});
        btn.textContent='Zapisano';
    }catch(error){alert(error.message);}
    finally{btn.disabled=false;}
}
const regionalCities=[["Biała Podlaska", "Biała Podlaska", 52.0325, 23.116389], ["Chełm", "Chełm", 51.133611, 23.470278], ["Dęblin", "rycki", 51.561389, 21.842778], ["Janów Lubelski", "janowski", 50.706667, 22.410833], ["Krasnystaw", "krasnostawski", 50.984444, 23.173333], ["Kraśnik", "kraśnicki", 50.923056, 22.226667], ["Lubartów", "lubartowski", 51.462222, 22.608889], ["Łęczna", "łęczyński", 51.300278, 22.887222], ["Opole Lubelskie", "opolski", 51.1475, 21.969167], ["Puławy", "puławski", 51.416389, 21.969167], ["Radzyń Podlaski", "radzyński", 51.782778, 22.621389], ["Ryki", "rycki", 51.625556, 21.9325], ["Świdnik", "świdnicki", 51.215833, 22.698611], ["Włodawa", "włodawski", 51.544722, 23.548056], ["Zamość", "Zamość", 50.723056, 23.251944]];
function smallOsp(v){
    if(/Q\d+$/i.test(v.id)||/quad/i.test(v.name))return 'quad';
    return /^(SD|SH)|drabin|podnośnik/i.test(v.name)?'lift':'';
}
function ospCrew(v,init){
    const type=smallOsp(v);
    if(!type)return init?3+Math.floor(Math.random()*4):v.obsada;
    if(!init&&[1,2].includes(v.obsada))return v.obsada;
    return type==='quad'?1+Math.floor(Math.random()*2):2;
}
function normalizeOspCrews(){
    const crews=new Map();
    for(const u of unitsOSP)for(const v of u.vehicles)if(smallOsp(v)){
        v.obsada=ospCrew(v);crews.set(v.id,v.obsada);
    }
    for(const e of events)for(const v of e.vehicles||[])if(crews.has(v.id)&&![1,2].includes(v.obsada))v.obsada=crews.get(v.id);
}
const localGroups={
    chem:{name:'SGRChem-Eko Lublin 1',jrg:1,codes:['25','43','60','64','90'],desc:'Wyciek nieznanej substancji z cysterny, potrzebne rozpoznanie chemiczne.'},
    height:{name:'SGRWys Lublin 2',jrg:2,codes:['72'],desc:'Pracownik uwięziony na konstrukcji wieży, utrudniony dostęp.'},
    tech:{name:'SGRT Lublin 3',jrg:3,codes:['43','48','49','91'],desc:'Samochód ciężarowy przewrócony na bok, kierowca uwięziony w kabinie.'},
    water:{name:'SGRW-N Lublin 4',jrg:4,codes:['71','72'],desc:'Poszukiwania osoby pod wodą, potrzebne wsparcie grupy wodno-nurkowej.'}
};
function localGroupActive(ev,k){
    return !!localGroups[k]&&ev.vehicles?.some(v=>v.specialistKind===k&&['PREP','TRAVEL','ONSITE'].includes(v.phase)&&!v.detachedReturn);
}
// Dyspozycje SKKW używają czasu rzeczywistego niezależnie od tempa zmiany.
function regionalTime(now=Date.now()){
    return now+(300+Math.floor(Math.random()*3301))*1000;
}
let regional={nextAt:regionalTime(),notice:null};
const regionalDecisionMs = 15 * 60 * 1000;
const regionalAfterReturnMs = 3 * 60 * 1000;
function regionalGroupReturning(kind){
    const spec=localGroups[kind];
    if(!spec)return false;
    const ids=new Set(spec.codes.map(code=>'30'+spec.jrg+'[L]'+code));
    return events.some(e=>e.vehicles?.some(v=>ids.has(v.id)&&v.phase==='RETURN')) ||
        plannedOutings.some(p=>ids.has(p.vehicleId)&&p.state==='returning');
}
function tickRegional(){
 if(currentCountyId==="opolski")return;
    if(!window.swdEngine)return;
    const now=Date.now();
    const n=regional.notice;
    if(n){
        // The key stores the creation time, including in older shift saves.
        const created=Number(n.key);
        if(Number.isFinite(created))n.expires=Math.max(n.expires,created+regionalDecisionMs);
        if(regionalGroupReturning(n.kind)){
            n.waitingForReturn=true;
            return;
        }
        if(n.waitingForReturn){
            n.expires=Math.max(n.expires,now+regionalAfterReturnMs);
            delete n.waitingForReturn;
        }
        if(n.busy||now<n.expires)return;
        regional.notice=null;
    }
    if(now<regional.nextAt)return;
    regional.nextAt=regionalTime(now);
    const aid=regional.nextAid??(Math.random()<.10);
    delete regional.nextAid;
    if(aid&&!swdPhoneCalls.some(x=>x.aid&&!x.decision&&x.status!=='ended')){
       delete regional.advanceKind;newNeighborCall();return;
    }
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const kind=regional.advanceKind||pick(Object.keys(localGroups)),[city,county,lat,lng]=pick(regionalCities);
    delete regional.advanceKind;regional.notice={kind,city,county,lat,lng,desc:localGroups[kind].desc,key:String(now),expires:now+regionalDecisionMs};
    if(regionalGroupReturning(kind))regional.notice.waitingForReturn=true;
}
function renderRegionalNotice(){
    const old=document.getElementById('regional-order'),n=regional.notice;
    if(old&&old.dataset.key===n?.key)return;
    old?.remove();
    if(n)groupDialog(n.kind,{op:'regional',key:n.key},n);
}
function groupDialog(kind,cmd,n){
    const previous=document.getElementById(n?'regional-order':'local-order');
    if(previous){previous.restoreOrder?.();return;}
    const spec=localGroups[kind],box=document.createElement('dialog');
    box.id=n?'regional-order':'local-order';
    box.dataset.key=cmd.key||'';
    box.style.cssText='background:#ece9d8;color:black;padding:12px;width:420px;max-width:90vw;font:13px Arial;border:2px solid #082565';
    const line=(t,tag='p')=>{const el=document.createElement(tag);el.textContent=t;box.append(el);return el};
    line(n?'SKKW PSP LUBLIN – DYSPOZYCJA WYJAZDU':'Dyspozycja dowódcy JRG '+spec.jrg,'b').style.color='#082565';
    line('Grupa: '+spec.name);
    if(n){
        line('Miejscowość: '+n.city);line('Powiat: '+n.county);line('Opis: '+n.desc);
    }
    for(const code of spec.codes){
        const id='30'+spec.jrg+'[L]'+code;
        const v=unitsPSP.flatMap(u=>u.vehicles).find(v=>v.id===id);
        const row=line(id+' '+(v?.name||'')+(v?.status==='green'?'':' – niedostępny'),'label');
        row.style.cssText='margin:6px 0';line('','br');
        const c=document.createElement('input');
        c.type='checkbox';c.value=code;c.disabled=v?.status!=='green';c.checked=!c.disabled;row.prepend(c);
    }
    const send=async accept=>{
        if(!accept&&!n)return box.remove();
        const codes=[...box.querySelectorAll('input:checked')].map(c=>c.value);
        if(accept&&!codes.length)return alert('Wybierz pojazd.');
        if(box.dataset.pending)return;
        box.dataset.pending='1';
        try{
            await swdRequest({...cmd,codes,accept});box.remove();
            if(!n&&activeEditingId===cmd.id){
                const current=events.find(e=>e.id===cmd.id);
                if(current&&current.revision===swdRevision+1){
                    swdRevision=current.revision;
                    for(const v of current.vehicles)if(v.specialistKind===kind&&!selectedVehicles.some(x=>x.id===v.id))selectedVehicles.push(v);
                    document.getElementById('lbl-selected-count').textContent='Wybrano pojazdów: '+selectedVehicles.length;
                }
                renderLocalGroups();
            }
        }
        catch(e){delete box.dataset.pending;alert(e.message)}
    };
    for(const yes of [true,false]){
        const b=line(yes?(n?'Przyjmij':'Dysponuj'):(n?'Odrzuć':'Anuluj'),'button');
        b.className='btn-win';b.onclick=()=>send(yes);
    }
    const minimize=line('Minimalizuj','button');minimize.className='btn-win';
    const normal=box.style.cssText;
    const modal=document.getElementById('modal-event');
    let hiddenCard=false;
    const closeBox=()=>box.close?box.close():box.removeAttribute('open');
    box.refreshVehicles=()=>{
      for(const c of box.querySelectorAll('input')){
        const v=unitsPSP.flatMap(u=>u.vehicles).find(v=>v.id==='30'+spec.jrg+'[L]'+c.value);
        c.disabled=v?.status!=='green';if(c.disabled)c.checked=false;
        c.parentNode.lastChild.textContent=v?v.id+' '+v.name+' • '+staffCrew(v)+' os.'+(c.disabled?' – niedostępny':''):'Niedostępny';
      }
    };
    box.restoreOrder=()=>{
      if(!box.dataset.mini)return;
      delete box.dataset.mini;closeBox();box.style.cssText=normal;
      for(const child of box.children)child.hidden=false;
      minimize.textContent='Minimalizuj';
      if(hiddenCard&&activeEditingId===cmd.id)modal.style.display='flex';
      box.refreshVehicles();
      if(box.showModal)box.showModal();else box.setAttribute('open','');
    };
    minimize.onclick=()=>{
      if(box.dataset.pending)return;
      if(box.dataset.mini)return box.restoreOrder();
      hiddenCard=!n&&modal.style.display==='flex';
      if(hiddenCard)modal.style.display='none';
      closeBox();box.dataset.mini='1';
      for(const child of box.children)child.hidden=child!==minimize;
      minimize.textContent='Przywróć • '+spec.name;
      box.style.cssText=normal+';position:fixed;inset:auto 12px '+(n?70:12)+'px auto;width:auto;margin:0;z-index:999999;padding:5px';
      if(box.show)box.show();else box.setAttribute('open','');
    };
    box.oncancel=e=>{if(n)e.preventDefault();else box.remove()};
    document.body.append(box);if(box.showModal)box.showModal();else box.setAttribute("open","");
}

function serviceSummary(ev){
    const labels=Object.fromEntries(Object.entries(serviceTypes).map(([k,x])=>[k,x[0]]));
    return Object.keys(labels).filter(k=>ev.services?.[k]).map(k=>{
        const arrived=ev.serviceArrivals?.[k];
        const state=ev.serviceLog?.some(r=>r.key===k&&r.end)?'zakończono':arrived?'na miejscu':'zadysponowano';
        return '<span style="font-weight:bold;background:#fff;color:'+(arrived?'#106137':'#143c82')+'">'+labels[k]+' – '+state+'</span>';
    }).join(' · ');
}

// Służby współdziałające. Czasy w sekundach symulacji wyjazdu.
const serviceTypes={
 prm:['ZRM',45,109],police:['Policja',35,84],gas:['Pogotowie gazowe',60,149,/wyciek gazu|zapach gazu|skrzynki gazowej/],
 energy:['Pogotowie energetyczne',55,139,/linia energet|slup.{0,15}energet|transformator/],
 waterworks:['Pogotowie wodociągowe',55,120,/wodociag|pekniecie rury/],
 municipal:['Straż Miejska',50,130],building:['Nadzór Budowlany',75,160,/zawal|nosn|konstrukcj.{0,25}(dach|komin|budyn)|pozar (dachu|wiezby|budynku)|uderz.{0,40}(budyn|scian)|osuniecie strop/],
 wopr:['WOPR',45,105,/zalew zemborzycki/],
 generator:['Agregat z gminy',75,160,/potrzebny agregat/],
 bags:['Worki z piaskiem',60,140],
 road:['Zarządca drogi',50,110,/plama oleju|uszkodz.{0,18}(barier|jezdn)|ladunek.{0,40}jezdn/],
 rail:['Straż Ochrony Kolei',45,115,/przejazd.{0,10}kolej|na torach|pociag/],
 forest:['Straż Leśna',55,130,/pozar.{0,28}(lasu|lesn|mlodnik)|poszukiwan.{0,55}lesn/],
 vet:['Lekarz weterynarii',55,125,/zwierze|pies wpadl|ranny pies|uwiezion.{0,15}(kon|krow)/],
 environment:['Inspekcja Ochrony Środowiska',85,165,/skazeni|ropopochodn.{0,35}(wod|cieku)|wyciek.{0,30}chem/],
 tow:['Pomoc drogowa',45,95,/dachowal|samochod.{0,30}rowu|uszkodzone pojazdy/],
 lpr:['LPR – Ratownik 7',50,100,/resuscyt|ciezko rann|stan krytycz/]
};
function emptyServices(){return Object.fromEntries('prm police gas energy waterworks municipal building road rail forest vet environment tow lpr wopr generator bags'.split(' ').map(k=>[k,false]))}
function neededServices(e){
 if(wxServices87[e.issue87])return wxServices87[e.issue87].filter(k=>!e.services?.[k]&&!e.serviceArrivals?.[k]&&!serviceDone(e,k));
 if(e.lane89)return [...(e.road822?.kind==='mop'?[]:['road','police']),...((e.road822?.injured||e.road822?.mode==='crisis')?['prm']:[]),...(/bydła/.test(e.desc)?['vet']:[])].filter(k=>!e.services?.[k]&&!e.serviceArrivals?.[k]&&!serviceDone(e,k));
 if(case86(e))return case86(e).services.filter(k=>!e.services?.[k]&&!e.serviceArrivals?.[k]&&!serviceDone(e,k));
 const q=normalizeRadioText(e.desc);
 return Object.keys(serviceTypes).filter(k=>!e.services?.[k]&&!e.serviceArrivals?.[k]&&(serviceTypes[k][3]?.test(q)||k==='lpr'&&e.people?.critical)).slice(0,3);
}
function serviceCall(keys){return 'Proszę o powiadomienie służb: '+keys.map(k=>serviceTypes[k][0]).join(', ')+'.'}
function nightLanding(e){return !!e.hospital||/nocne zabezpieczenie lądowania LPR/i.test(e.desc);}
function updateServices(e){
 if(e.status==='ACTIVE'&&nightLanding(e)){
   e.services||={};e.services.lpr=true;e.services.prm=true;
   const lead=incidentLead(e);
   if(!lead)delete e.landingReady;
   else if(e.reconReport&&!e.landingReady){
     e.landingReady=true;
     actionReport(e,'Lądowisko przygotowane i zabezpieczone dla Ratownika 7.');
   }
 }
 const now=getSimulationTimeOnly(),leader=e.vehicles.find(v=>v.phase==='ONSITE'&&v.id===e.kdrVehicleId)||e.vehicles.find(v=>v.phase==='ONSITE');
 e.serviceLog ||= [];e.serviceArrivals ||= {};
 for(const [k,[name,min,max]] of Object.entries(serviceTypes)){
    let row=e.serviceLog.find(x=>x.key===k&&!x.end);
    if(e.cancelled87?.[k]&&e.services?.[k])delete e.cancelled87[k];
    if(!e.services?.[k]||e.serviceLog.some(x=>x.key===k&&!x.prev90&&x.end&&x.result!=='Odwołano przez KDR')&&!(k==='police'&&e.inquiryRecall&&!e.inquiry?.done))continue;
    if(!row){
       row=servicePlan(e,k,min,max,now);
       if(e.serviceArrivals[k]||k==='prm'&&landing(e.desc)){row.arrival=now;e.serviceArrivals[k]=true;row.reported=true}
       e.serviceLog.push(row);
    }
    if(k==='lpr'&&nightLanding(e)&&!e.landingReady&&!row.arrival)continue;
    if(!row.arrival&&serviceLeft(row)<=0){row.arrival=now;e.serviceArrivals[k]=true}
    if(row.arrival){
       const duration={police:260,prm:105,gas:160,energy:185,waterworks:210,municipal:125,building:240,road:190,rail:195,forest:170,vet:120,environment:270,tow:145,lpr:90,wopr:190,bags:160,generator:210};
       row.finishAt ??= Date.now()+1000*(duration[k]+Math.floor(Math.random()*60));
       if(Date.now()>=row.finishAt&&!(k==='police'&&e.status==='ACTIVE'&&e.inquiry&&!e.inquiry.done)&&!(k==='police'&&e.status==='ACTIVE'&&isRoadCall(e)&&(!e.lightChecked||e.closure?.stage==='light'))){
          row.end=now;row.result='Zakończono';
          delete e.serviceArrivals[k];
          continue;
       }
    }
    if(e.status==='ACTIVE'&&row.arrival&&leader&&!row.reported){
       row.reported=true;
       incidentUpdate(e,leader,k==='lpr'?'Ratownik 7 wylądował, załoga przejmuje opiekę nad pacjentem.':name+' na miejscu, przekazaliśmy informacje o sytuacji.');
       if(k==='prm'&&e.people?.injured)(e.aiFollowups ||= []).push({type:'handover',dueAt:Date.now()+30000});
    }
 }
 if(e.status==="ACTIVE"&&leader&&e.remindAt&&Date.now()>=e.remindAt){
    e.remindAt=0;
    const pending=e.requestedServices.filter(k=>!e.services?.[k]&&!e.serviceLog.some(x=>x.key===k));
    if(pending.length)incidentUpdate(e,leader,'Ponawiam prośbę. '+serviceCall(pending));
 }
}
function extraDialog(title,width){
 const d=document.createElement('dialog');d.className='swd-extra';
 d.style.cssText='padding:10px;border:2px solid #082565;background:#ece9d8;font:12px Tahoma;color:black;width:'+width+'px;max-width:94vw;max-height:85vh;overflow:auto';
 const h=document.createElement('div');h.textContent=title;h.style.cssText='padding:6px;color:white;background:#082565;font-weight:bold;margin-bottom:8px';
 d.append(h);document.body.append(d);
 d.oncancel=()=>d.remove();if(d.showModal)d.showModal();else d.setAttribute('open','');
 return d;
}
function extraButton(parent,text,action){
 const b=document.createElement('button');b.type='button';b.className='btn-win';b.textContent=text;b.onclick=action;parent.append(b);return b;
}
function serviceCount(){document.getElementById('service-picker').textContent='Służby współdziałające ('+Object.values(servicesState).filter(Boolean).length+') ▼'}
function chooseServices(){
 const d=extraDialog('Służby współdziałające',460),grid=document.createElement('div');
 grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0';d.append(grid);
 for(const [k,[name]] of Object.entries(serviceTypes)){
   const l=document.createElement('label'),c=document.createElement('input');
   c.type='checkbox';c.checked=!!servicesState[k];c.disabled=!!events.find(e=>e.id===activeEditingId)?.services?.[k];c.value=k;l.append(c,name);grid.append(l);
 }
 extraButton(d,'Zastosuj',()=>{for(const c of grid.querySelectorAll('input'))servicesState[c.value]=c.checked;serviceCount();d.remove()});
 extraButton(d,'Anuluj',()=>d.remove());
}
function serviceBoard(){
 const d=extraDialog('Służby współdziałające',990);d.id='service-board';
 for(const [label,options] of [['Wszystkie zdarzenia',events.map(e=>[e.id,'ID '+e.id+' • '+getSafePlace(e)])],['Wszystkie służby',Object.entries(serviceTypes).map(([k,s])=>[k,s[0]])],['Bieżące i historia',[['now','Bieżące'],['old','Historia']]]]){
   const sel=document.createElement('select');sel.style.cssText='margin:2px 6px 6px 0;max-width:33%';sel.add(new Option(label,''));for(const [k,v] of options)sel.add(new Option(v,k));
   sel.onchange=refreshServiceBoard;d.append(sel);
 }
 extraButton(d,'Zamknij',()=>d.remove());
 const table=document.createElement('table');table.style.cssText='width:100%;border-collapse:collapse;background:white;font:12px Tahoma';
 table.innerHTML='<thead><tr><th>ID</th><th>Adres</th><th>Służba</th><th>Status</th><th>Wezwano</th><th>Przybycie</th><th>Koniec</th></tr></thead><tbody></tbody>';d.append(table);refreshServiceBoard();
}
function refreshServiceBoard(){
 const d=document.getElementById('service-board');if(!d)return;
 const [id,key,scope]=[...d.querySelectorAll('select')].map(x=>x.value),body=d.querySelector('tbody');
 const list=events.flatMap(e=>(e.serviceLog||[]).map(r=>[e,r])).reverse().filter(([e,r])=>(!id||id===String(e.id))&&(!key||key===r.key)&&(!scope||(scope==='old')===!!r.end));
 const sig=JSON.stringify(list.map(([e,r])=>[e.id,e.city,e.street,e.firstArrived,r,r.arrival||r.end?0:serviceLeft(r)]));
 if(body._signature===sig)return;body._signature=sig;body.replaceChildren();
 for(const [e,r] of list){
   const tr=body.insertRow();
   for(const val of [e.id,getSafePlace(e),serviceTypes[r.key][0],r.result||(r.arrival?'Na miejscu':serviceLeft(r)?'W drodze • '+formatMMSS(serviceLeft(r)):'Oczekiwanie'),r.start,r.arrival||'—',r.end||'—']){
      const c=tr.insertCell();c.textContent=val;c.style.cssText='padding:5px;border:1px solid #ccc;white-space:normal';
   }
   tr.cells[3].style.color=r.end?'#555':r.arrival?'green':'navy';

 }
 if(!list.length){const c=body.insertRow().insertCell();c.colSpan=7;c.textContent='Brak zgłoszeń dla wybranych filtrów.'}
}
function renderLocalGroups(){
 const root=document.getElementById('modal-tab-groups-content'),ev=events.find(e=>e.id===activeEditingId);
 root.replaceChildren();
 if(!ev||ev.status!=='ACTIVE'||ev.plannedOuting||ev.type==='PZR'){root.textContent='Zapisz i otwórz aktywną kartę zdarzenia, aby zadysponować grupę.';return}
 for(const [kind,s] of Object.entries(localGroups)){
   const row=document.createElement('div');row.className='form-box';root.append(row);
   const b=extraButton(row,s.name,()=>groupDialog(kind,{op:'group',id:ev.id,kind}));
   b.disabled=localGroupActive(ev,kind);
   row.append('  '+s.codes.map(c=>'30'+s.jrg+'-'+c).join(', ')+(b.disabled?' • Zadysponowana':''));
 }
}
const causes=['Nagłe zatrzymanie krążenia u mężczyzny w wieku 58 lat.','Upadek z wysokości podczas prac na dachu.','Podejrzenie udaru u kobiety w wieku 67 lat.','Dziecko nieprzytomne po upadku z trampoliny.','Rolnik przygnieciony przez maszynę.','Ciężkie oparzenia podczas prac gospodarczych.','Podejrzenie zawału u mężczyzny w wieku 54 lat.','Osoba nieprzytomna w mieszkaniu.'];
function landing(d){
 const n=normalizeRadioText(d);
 return /\b(?:ladowisk\w*|ladowani\w*)/.test(n)&&/\b(?:lpr\b|smiglow\w*|ratownik(?:a)? 7\b)/.test(n);
}
function landingDescription(){return (getSimulationClockParts().phase==='Noc'?'Dyspozytor medyczny prosi o nocne zabezpieczenie lądowania LPR – Ratownik 7. ':'Zabezpieczenie lądowania LPR – Ratownik 7. ')+causes[Math.floor(Math.random()*causes.length)]}
function landingReason(d){return d.split('Ratownik 7. ')[1]||'Zgłoszenie medyczne.'}
function quickRecon(e){
 if(e.ecall6&&!e.reconReport)return 'Sprawdzamy współrzędne sygnału eCall.';
 if(e.recon814&&!e.falseAlarmCandidate)return e.reconReport||'Jesteśmy na miejscu. Trwa rozpoznanie.';
 if(!e.falseAlarmCandidate&&!e.finding&&!e.reconReport&&object813(e))return object813(e);
 if(e.finding)return findingReport(e);
 if(e.initialObservation&&!e.reconReport)return e.initialObservation;
 if(!e.reconReport&&!e.falseAlarmCandidate&&!e.quickRecon&&e.type==='P'&&!landing(e.desc))return e.quickRecon='Jesteśmy na miejscu. Sprawdzamy źródło zgłoszenia.';
 if(e.falseAlarmDetected)return 'Zgłoszenie niepotwierdzone.';
 if(e.quickRecon)return e.developmentReport|| (e.reconReport?'Bez zmian od pełnego meldunku.':'Trwa sprawdzanie, pełny meldunek po rozpoznaniu.');
 const first=landing(e.desc)?'ZRM przy pacjencie, sprawdzamy lądowisko dla Ratownika 7.':
 e.falseAlarmCandidate?'Z zewnątrz nie widać oznak zagrożenia, sprawdzamy obiekt.':
 sceneBrief(e)||firstObservation(e);
 return e.quickRecon=first;
}

// Wspólne dane OSM dla tras z tego samego obszaru. Bez danych nie ma postoju.
const crossingCache=new Map(),routeQueries=new WeakSet();
function railwayNodes(points){
 const ys=points.map(p=>p[0]),xs=points.map(p=>p[1]);
 const bounds=[Math.floor(Math.min(...ys)*10),Math.floor(Math.min(...xs)*10),Math.ceil(Math.max(...ys)*10),Math.ceil(Math.max(...xs)*10)].map(x=>x/10);
 return cachedLookup(crossingCache,bounds.join(','),async()=>{
    const query='[out:json][timeout:5];node["railway"="level_crossing"]('+bounds.join(',')+');out body;';
    const response=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query));
    if(!response.ok)throw Error('OSM');
    return (await response.json()).elements.filter(n=>n.tags?.railway==='level_crossing');
 },1800000,40);
}
async function scanCrossings(v){
 const path=v.travelGeometry;
 if(!path||path.length<3||routeQueries.has(v)||v.railStops||(path.length===11&&path.every(([y,x],i)=>Math.abs(y-path[0][0]-(path[10][0]-path[0][0])*i/10)<1e-10&&Math.abs(x-path[0][1]-(path[10][1]-path[0][1])*i/10)<1e-10)))return;
 routeQueries.add(v);
 try{
    const nodes=await railwayNodes(path);
    if(v.travelGeometry!==path){routeQueries.delete(v);return}
    const stops=[];
    for(const n of nodes){
       const i=path.findIndex(([y,x])=>Math.abs(y-n.lat)<0.000009&&Math.abs(x-n.lon)<0.000012);
       if(i>0&&i<path.length-2)stops.push({id:n.id,point:[n.lat,n.lon],at:Math.max(1,Math.floor(v.baseRouteSeconds*(1-i/(path.length-1))))});
    }
    v.railStops=stops.sort((a,b)=>b.at-a.at);
 }catch{v.railStops=[]}
}
function handleDelay(ev,v){
 if(v.delayPlan&&!v.delayPlan.rail)v.delayPlan=null;
 if(!v.railStops&&!ev.plannedOuting&&ev.type!=='PZR')scanCrossings(v);
 let p=v.delayPlan;
 if(!p||p.cleared){
    while(v.railStops?.length&&v.railStops[0].at>v.travelTime)v.railStops.shift();
    if(v.railStops?.[0]?.at!==v.travelTime)return false;
    const stop=v.railStops.shift();
    // Ten sam symulowany cykl zamknięcia dla wszystkich aut na przejeździe.
    const cycle=(Math.floor(simClockSeconds/12)+stop.id)%180;
    if(cycle>=35)return false;
    const silent=ev.vehicles.some(x=>x!==v&&x.unitName===v.unitName&&x.phase==='TRAVEL'&&x.delayPlan?.id===stop.id&&!x.delayPlan.cleared);
    p=v.delayPlan={...stop,rail:true,wait:35-cycle,sent:true,silent,why:'zamknięty przejazd kolejowy'};
    if(!silent)incidentUpdate(ev,v,movementRadioLabel(v)+', stoimy przed zamkniętym przejazdem kolejowym. Zgłoszę wznowienie jazdy.',currentCountyCallsign,true);
 }
 if(p.wait>0){p.wait--;return true}
 p.cleared=true;
 if(!p.silent)incidentUpdate(ev,v,movementRadioLabel(v)+', przejazd otwarty, jedziemy dalej.',currentCountyCallsign,true);
 return false;
}

function firstObservation(e){
    if(buildingFire(e))return 'Na miejscu zgłoszenia pożaru budynku. Sprawdzamy źródło ognia i zasięg zadymienia.';
    if(trafficScene(e))return /potrącen/i.test(e.desc)?'Na miejscu potrącenia.':/kolizj/i.test(e.desc)?'Na miejscu kolizji.':'Na miejscu zdarzenia drogowego.';
    const d=normalizeRadioText(e.desc);
    const cases=[
      [/konstrukcj|uszkodz.{0,25}dach|naderwan|zawal|strop/,'Widać uszkodzenia konstrukcji, sprawdzamy zagrożenie dla osób w pobliżu.'],
      [/sadzy|komin/,'Widoczne zadymienie przy kominie, sprawdzamy poddasze.'],
      [/\btraw(?:a|y|e|ie|ami|ach)?\b|\bnieuzytk/,'Pali się sucha roślinność, oceniamy kierunek rozwoju pożaru.'],
      [/pompowan|zalani|zalana|podtop/,'Woda w obiekcie, sprawdzamy skąd napływa.'],
      [/drzew|konar/,'Na miejscu uszkodzone drzewo, oceniamy zasięg zagrożenia.'],
      [/plama oleju/,'Na nawierzchni widać ślady oleju, sprawdzamy długość plamy.'],
      [/zderz|kolizj|dachowal|wypadek/,'Pojazdy na miejscu zdarzenia, ustalamy liczbę osób w środku.'],
      [/zapach gazu|wyciek gazu/,'Na miejscu zgłoszenia o gazie, trwa sprawdzanie obiektu.'],
      [/szerszeni|gniazdo/,'Zlokalizowaliśmy gniazdo, sprawdzamy czy zagraża mieszkańcom.']
    ];
    return cases.find(([pattern])=>pattern.test(d))?.[1]||(e.type==='P'?'Na miejscu zgłoszenia pożaru, sprawdzamy zasięg zadymienia.':'Sprawdzamy miejsce zgłoszenia, '+getSafePlace(e)+'.');
}

function serviceDone(ev,k){return !!ev.cancelled87?.[k]||ev.serviceLog?.some(r=>r.key===k&&!r.prev90&&r.end&&r.result!=='Odwołano przez KDR')}
function kdrRelease(e){
 if(e.road822?.split||e.road822?.s22?.wait)return;
 if(e.tasks90?.wait||e.vehicles.some(v=>v.run90))return;
    if(e.closure||e.overhaul||e.reinforcement||waterGap(e)||e.field813?.stuck&&!e.field813.free)return;
    if(e.reconReport&&!e.falseAlarmDetected&&!e.regionalTrip&&!e.plannedOuting&&e.type!=='PZR')releaseEnRoute(e);
    if(e.contained&&!e.releasedStage&&atScene(e).length>=3&&!e.people?.critical&&!e.people?.dead&&!e.falseAlarmDetected&&!e.plannedOuting&&!e.regionalTrip&&e.type==='P'&&e.reconReport&&allDispatchedUnitsArrived(e)){
      const team=atScene(e),lead=incidentLead(e);
      const spare=order88(e,team).find(x=>x!==lead&&!x.gear&&!x.specialistKind&&!x.dutyOfficer&&!x.sector&&!x.reliefFor&&!getActivePzrForVehicle(x.id)&&unitExactLocations[x.unitName]&&/^G(?:L|C)?BA/i.test(x.name)&&evaluateTacticalForces({...e,vehicles:team.filter(v=>v!==x)}).sufficient);
      if(spare){
        releaseCrew(e,spare);
        if(spare.phase==='RETURN'){
          e.releasedStage=true;e.releaseChecked=true;
          actionReport(e,'Sytuacja opanowana. '+label88(spare)+' odsyłam do jednostki. Pozostajemy w sile '+atScene(e).length+' zastępów.',lead);return;
        }
      }
    }
    if(e.releaseChecked||!e.reconReport||e.falseAlarmDetected||e.regionalTrip||e.plannedOuting||
       e.type==='PZR'||e.remainingSeconds<12||!allDispatchedUnitsArrived(e))return;
    const leader=e.vehicles.find(v=>v.id===e.kdrVehicleId&&v.phase==='ONSITE');
    if(!leader)return;
    e.releaseChecked=true;
    if(Math.random()>=.25||e.developmentReport||e.people?.critical||suggestedGroup(e))return;
    const active=e.vehicles.filter(v=>v.phase==='ONSITE');
    const spare=order88(e,active).find(v=>v!==leader&&!v.gear&&!v.specialistKind&&!getActivePzrForVehicle(v.id)&&
       /^G(?:L|C)?BA/i.test(v.name)&&active.some(x=>x!==v&&x.name.slice(0,3)===v.name.slice(0,3))&&
       evaluateTacticalForces({...e,vehicles:active.filter(x=>x!==v)}).sufficient);
    if(!spare)return;
    spare.sector=null;spare.phase='RETURN';spare.detachedReturn=true;spare.returnDestinationLabel='jednostki';
    spare.returnTime=spare.returnRouteSeconds=Math.max(5,spare.returnRouteSeconds||spare.baseRouteSeconds||60);
    stampEremiza(e,spare,'finish');
    const base=[...unitsPSP,...unitsOSP].find(u=>u.name===spare.unitName)?.vehicles.find(x=>x.id===spare.id);
    if(base)base.status='orange';
    e.revision=(e.revision||0)+1;
    incidentUpdate(e,leader,'Sytuacja opanowana. '+label88(spare)+' odsyłam do jednostki. Pozostałe siły wystarczą.',currentCountyCallsign,true);
}

// EWID — jeden meldunek na kartę, wspólny dla obsady zmiany.
const ewidCauses=['Nie ustalono','Nieostrożność osób dorosłych','Niezachowanie zasad bezpieczeństwa ruchu środków transportu','Wady urządzeń i instalacji elektrycznych','Podpalenie umyślne','Silne wiatry / zjawiska atmosferyczne','Inna przyczyna'];
const ewidLabels={rescue:'Zdarzenie ratownicze',partial:'Meldunek częściowy',owner:'Właściciel obiektu / poszkodowany',cause:'Przypuszczalna przyczyna',loss:'Straty ogółem (tys. zł)',saved:'Uratowane mienie (tys. zł)',actions:'Opis działań ratowniczych'};
function ewidType(e){return e.falseAlarmDetected?'AF':e.type}
function ewidNumber(e){return '300[L]'+String(e.id).padStart(4,'0')+'/'+(e.ewidYear||getSimulationClockParts().date.getFullYear())}
function ewidValues(e){
    const type=ewidType(e);
    const data={partial:true,owner:'',cause:ewidCauses[0],loss:'',saved:'',actions:'',...e.ewid?.data};
    if(e.handover&&!data.actions.includes(e.handover))data.actions=[data.actions,e.handover].filter(Boolean).join(' ');
    data.rescue=type==='P'||(type==='MZ'&&(data.rescue??true));
    return data;
}
function ewidLocked(e){return !!e.ewidFinishedAt&&Date.now()-e.ewidFinishedAt>=604800000&&!e.ewid?.unlocked}
function ewidTopic(q){
    return /dane do meldunku|caly meldunek|co potrzebujecie|czego jeszcze potrzeba|jakiego wsparcia/.test(q)||/\b(?:ewid\w*|strat\w*|szkod\w*|uratowan\w*|mieni\w*|przyczyn\w*|wlascici\w*|zapotrzebow\w*|czego wam|czego potrzeb|co potrzeb|co jeszcze potrzeba|jakie sily|opis dzialan|jakie dzialania|co zrobiliscie|co zostalo zrobione|numer meldunku|nr meldunku|co bylo powodem|co bylo przyczyna|co udalo sie uratowac)/.test(q);
}
function ewidReply(q,e,v){
    if(!ewidTopic(q))return '';
    if(/(?:numer|nr) (?:meldunku|ewid)/.test(q))return 'Numer meldunku '+ewidNumber(e)+'.';
    if(v.phase==='TRAVEL'||v.phase==='PREP')return 'Jeszcze przed dojazdem. Dane do meldunku podam po rozpoznaniu.';
    const f=ewidValues(e),out=[];
    const all=/dane do (?:ewid|meldunku)|podaj ewid|caly meldunek/.test(q);
    const info=!!e.reconReport||!!e.ewid;
    if(!info&&!e.falseAlarmDetected)return 'Trwa rozpoznanie. Podam ustalenia, jak tylko je potwierdzimy.';
    if(all||/przyczyn|bylo powodem/.test(q))out.push(f.cause===ewidCauses[0]?'Przyczyny jeszcze nie ustaliliśmy.':'Przypuszczalna przyczyna to '+f.cause.toLowerCase()+'.');
    if(all||/strat|szkod/.test(q))out.push(f.loss===''?'Straty nie zostały jeszcze oszacowane.':Number(f.loss)===0?'Strat nie stwierdzono.':'Straty szacujemy na '+f.loss.replace('.',',')+' tys. zł.');
    if(all||/mieni|uratowan|udalo sie uratowac/.test(q))out.push(f.saved===''?'Nie mamy jeszcze wyceny uratowanego mienia.':'Wartość uratowanego mienia to '+f.saved.replace('.',',')+' tys. zł.');
    if(all||/wlascici/.test(q))out.push(f.owner?'W meldunku figuruje '+f.owner+'.':'Nie mamy jeszcze danych właściciela.');
    if(all||/opis dzialan|jakie dzialania|co zrobiliscie|co zostalo zrobione/.test(q))out.push(f.actions||e.developmentReport||e.reconReport||'Nie mamy jeszcze opisu działań.');
    if(/zapotrzebow|czego wam|potrzeb|jakie sily|wsparci/.test(q)){
        if(v.phase==='RETURN'||e.falseAlarmDetected)out.push('Dodatkowego wsparcia nie potrzebujemy.');
        else{
            const keys=neededServices(e).filter(k=>!serviceDone(e,k));
            out.push(radioNeeds(e));
            if(keys.length)out.push(serviceCall(keys));
        }
    }
    return out.join(' ')||'Do EWID mogę podać przyczynę, straty, uratowane mienie lub opis działań. Co mam przekazać?';
}
// EWID 8.14. Terminy obsługi w sekundach gry. Blokada edycji pozostaje w czasie rzeczywistym.
const ewStates8={base:'Oczekiwanie na powrót do bazy',hold:'Akcja otwarta • zamknij ręcznie',active:'Działania w toku',partial:'Częściowy',osp:'Oczekiwanie na telefon OSP',desk:'Do opracowania w SKKM',jrg:'W opracowaniu JRG',review:'Do zatwierdzenia',fix:'Zwrócony do JRG',kw:'Zatwierdzony w SKKM • oczekuje na KW',change:'Żądanie zmiany z KW',done:'Zatwierdzony w KW'};
function ewEligible8(e){return e&&!e.merged8&&e.type!=='PZR'&&!e.plannedOuting;}
function ewState8(e){
 if(e.hold8)return 'hold';
 return e.flow8?.stage||(e.ewid?.data?.partial===false?'done':e.ewid?.data?'partial':e.status==='FINISHED'?'desk':'active');
}
function ewidStatus(e){return ewStates8[ewState8(e)];}
function ewidLabel(e){return ewidStatus(e)+' • '+ewidNumber(e)+' • '+getSafePlace(e);}
function ewidOutstanding(e){return ewEligible8(e)&&e.status==='FINISHED'&&!['done','kw'].includes(ewState8(e));}
function ewTime8(t){return t==null?'':formatGameTime(t)+':'+String(Math.floor(t%60)).padStart(2,'0');}
function ewRoster8(e,v){
 const j=Number(pspParts(v.id)?.[1]);
 if(!j||!staffLimit(v.unitName))return v.staffCommander?[v.staffCommander]:[];
 const shift=staffShift(),used=new Set();
 for(const event of events)for(const car of event.vehicles||[]){
  if(car===v||car.unitName!==v.unitName||!['TRAVEL','ONSITE','RETURN'].includes(car.phase))continue;
  for(const name of event.arrivals8?.[car.id]?.names||[])used.add(name);
 }
 const pool=[v.staffCommander,staffCommander(commanderForVehicle(v.id),shift),staffCommander(j+'-13',shift),staffCommander(j+'-14',shift)];
 for(let k=2;k<staffLimit(v.unitName);k++){
  const i=180+shift*61+(j===1?0:17+(j-2)*8)+k;
  pool.push(staffFirst[i%24]+' '+staffLast[(Math.floor(i/24)+i*5)%23]);
 }
 return [...new Set(pool)].filter(name=>name&&!used.has(name)).slice(0,staffCrew(v));
}
function ewArrival8(e,v){
 if(!ewEligible8(e)||v.awaitAlarm||v.refusalReason||v.cancelledDispatch||gearKind(v))return;
 const arrivals=e.arrivals8??={};
 if(Object.hasOwn(arrivals,v.id))return;
 const unit=v.unitName||'',osp=/^\s*\.?\s*OSP\b/i.test(unit);
 arrivals[v.id]={id:v.id,unit,osp,at:v.arrivedGame??v.onsiteSinceGame??simClockSeconds,
  crew:staffCrew(v),names:osp?[]:ewRoster8(e,v),gear:v.gear?.name||'',relief:!!v.reliefFor};
}
function ewTeams8(e){
 return Object.values(e.arrivals8||{}).sort((a,b)=>a.at-b.at);
}
function ewSource8(e){
 const teams=ewTeams8(e).filter(x=>!x.relief);
 const jrg=teams.filter(x=>!x.osp&&(/^JRG/i.test(x.unit)||pspParts(x.id)));
 return jrg.find(x=>x.id===e.kdrVehicleId)||jrg.find(x=>x.unit===e.kdrUnitName)||jrg.find(x=>x.unit===e.jrg)||jrg[0]||
  teams.find(x=>x.osp&&/\bKSRG\b/i.test(x.unit))||teams.find(x=>x.osp);
}
function ewLog8(e,user,field,before,after){
 const r=e.ewid??={version:0,history:[]};
 (r.history??=[]).push({user,time:Date.now(),game:simClockSeconds,field,before,after});
}
function ewStage8(e,stage,user,note=''){
 const f=e.flow8;
 ewLog8(e,user,'Obieg',ewidStatus(e),ewStates8[stage]+(note?' • '+note:''));
 f.stage=stage;f.note=note;e.ewid.version++;e.ewidDue=simClockSeconds+900;
}
function ewNotice8(e,msg,warning=false){
 const el=document.createElement('span');el.textContent=ewidNumber(e)+' • '+getSafePlace(e)+' • '+msg;
 logToMainRadio('EWID ➔ SKKM Lublin','<button type="button" data-ewid-id="'+Number(e.id)+'" style="border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit;padding:0">'+el.innerHTML+'</button>',warning?'#ff6464':'#81eeb9',true,true);
}
function ewidFinish(e){
 if(!ewEligible8(e)||e.flow8||e.hold8)return;
 e.ewidFinishedAt??=Date.now();
 for(const v of e.vehicles||[])if(v.phase==='ONSITE'||v.arrivedGame!=null||v.onsiteSinceGame!=null)ewArrival8(e,v);
 const who=ewSource8(e),legacy=e.ewid?.data?.partial===false;
 const stage=legacy?'done':!who?'desk':who.osp?'osp':'jrg';
 e.flow8={stage,unit:who?.unit||'SKKM Lublin',vehicle:who?.id,osp:!!who?.osp,finish:simClockSeconds,
  due:simClockSeconds+(who?.osp?300:600+Math.floor(Math.random()*21)*60)};
 if(!legacy&&who&&waitBase83(e)){e.flow8.stage='base';e.flow8.due=null}
 e.ewidDue=simClockSeconds+900;
}
function ewStats8(e){
 const teams=ewTeams8(e);
 return {vehicles:String(teams.length),crew:String(teams.reduce((n,x)=>n+x.crew,0)),
  arrival:ewTime8(teams[0]?.at),finish:ewTime8(e.flow8?.finish),
  gear:teams.map(x=>x.gear).filter(Boolean).join(', '),injured:String(e.people?.injured||0),dead:String(e.people?.dead||0)};
}
function ewDefaults8(e){
 const type=ewidType(e);
 return {...ewStats8(e),size:type==='AF'?'Z instalacji wykrywania':type==='P'?'Mały':'Lokalne',
  object:e.site||e.monitor8?.name||e.subtype||'',area:'',water:'',evacuated:'',rescued:'',measures:'',remarks:'',...ewidValues(e)};
}
function ewProposed8(e){
 const af=ewidType(e)==='AF',fire=!af&&e.type==='P',grass=fire&&grassWork(e),facts=e.phoneFacts||{};
 const area=fire?(e.fireArea?.value!=null?e.fireArea.value+' '+e.fireArea.unit:grass?grassArea(e).value+' arów':String(e.reconReport||e.desc).match(/\d+(?:[,.]\d+)?\s*(?:m²|m2|arów|ha\b)/i)?.[0]||'Do ustalenia'):'';
 const result=af?'Sprawdzono miejsce zgłoszenia. Zagrożenia nie potwierdzono.':grass?'Ugaszono pożar traw. Sprawdzono pogorzelisko.':fire?'Zabezpieczono miejsce pożaru. Zakończono działania gaśnicze.':'Zabezpieczono miejsce zdarzenia. Zakończono działania.';
 const actions=[e.desc,e.correction6||e.finding?.report||e.developmentReport||(typeof e.reconReport==='string'?e.reconReport:''),result,e.handover].filter(Boolean).join(' ').slice(0,2000);
 return {...ewDefaults8(e),...ewStats8(e),partial:false,actions,area,
  cause:ewidCauses[0],owner:facts.owner||'',loss:String(af?0:facts.loss??''),saved:String(af?0:facts.saved??''),
  measures:grass?'Gaszenie i kontrola pogorzeliska':af?'Sprawdzenie zgłoszenia':'Zabezpieczenie miejsca zdarzenia'};
}
function ewCheck8(e,d){
 const errors=[],warnings=[],real=ewStats8(e);
 if(!d.actions?.trim())errors.push('33 • Uzupełnij opis działań.');
 if(!d.cause||!ewidCauses.includes(d.cause))errors.push('8 • Wskaż przyczynę lub „Nie ustalono”.');
 if(!d.size)errors.push('1 • Wybierz wielkość albo rodzaj alarmu.');
 if(ewidType(e)==='P'&&!d.area?.trim())errors.push('18 • Uzupełnij powierzchnię pożaru.');
 if(ewidType(e)==='P'&&d.area==='Do ustalenia')warnings.push('18 • Powierzchnia do weryfikacji.');
 for(const [k,name] of Object.entries({crew:'Ratownicy',vehicles:'Pojazdy',injured:'Ranni',dead:'Ofiary śmiertelne',arrival:'Pierwszy dojazd',finish:'Koniec działań'})){
  if(real[k]!==d[k])errors.push(name+' • Rejestr wskazuje '+(real[k]||'brak czasu')+'. Użyj Aktualizuj.');
 }
 for(const k of ['water','evacuated','rescued','vehicles','crew','injured','dead'])if(d[k]&&!/^\d+$/.test(d[k]))errors.push(ewidLabels[k]+' • Wpisz liczbę całkowitą.');
 for(const k of ['loss','saved'])if(d[k]&&!/^\d{1,10}([.,]\d{1,3})?$/.test(d[k]))errors.push(ewidLabels[k]+' • Sprawdź kwotę.');
 if(!d.loss||!d.saved)warnings.push('29 • Brak pełnej wyceny mienia.');
 if(e.status!=='FINISHED')errors.push('Trwają działania. Możesz zapisać meldunek częściowy.');
 if(ewState8(e)==='base')errors.push('Poczekaj na powrót jednostki do bazy.');
 if(ewState8(e)==='osp')errors.push('Oczekiwanie na meldunek telefoniczny OSP.');
 if(['jrg','fix'].includes(ewState8(e)))errors.push('Oczekiwanie na JRG.');
 return {errors,warnings};
}
function ewCall8(e,outgoing=false,operator){
 const f=e?.flow8;
 if(!f?.osp||f.stage!=='osp'||waitBase83(e))throw Error('Nie oczekujemy na meldunek OSP.');
 const old=swdPhoneCalls.find(c=>c.id===e.id&&c.source==='ewid8'&&c.status!=='ended');
 if(old)return old.key;
 const c=operationalPhone('ewid8',f.unit+' • EWID '+ewidNumber(e),'',e.id,{place:getSafePlace(e),vehicle:f.vehicle});
 f.due=null;
 if(outgoing){c.status='active';c.owner=operator;ewReceive8(e,c);c.logs.push(c.label+': '+c.opening);}
 return c.key;
}
function ewReceive8(e,c){
 const f=e.flow8;
 if(f.stage!=='osp')throw Error('Meldunek został już odebrany.');
 const d=f.received=ewProposed8(e);
 c.opening='Dzwonię z meldunkiem, '+getSafePlace(e)+'. '+d.actions+' '+d.vehicles+' zast., łącznie '+d.crew+' rat. '+(d.area?'Powierzchnia – '+d.area+'. ':'')+(peopleReport(e)||'Bez poszkodowanych.');
 ewStage8(e,'desk',f.unit,'Meldunek telefoniczny odebrany przez '+(c.owner||'SKKM'));
}
function ewAnswer8(c,e,n){
 const r=e?.flow8?.received;if(!r)return 'Nie mam danych z tej akcji.';
 const out=[];
 if(/kto|obsad|ilu|ludzi|zastep|jednost|samoch|sily/.test(n))out.push(ewTeams8(e).map(x=>x.unit+' '+x.id+' – '+x.crew+' os.').join(', ')+'.');
 if(/strat|szkod|mieni|uratow/.test(n))out.push('Straty – '+(r.loss?r.loss+' tys. zł':'nie oszacowano')+'. Mienie uratowane – '+(r.saved?r.saved+' tys. zł':'nie oszacowano')+'.');
 if(/powierzch|arow|hektar/.test(n))out.push(r.area?'Powierzchnia – '+r.area+'.':'Nie dotyczy.');
 if(/rann|poszkod|zgon/.test(n))out.push(peopleReport(e)||'Bez poszkodowanych.');
 if(/godzin|czas|kiedy/.test(n))out.push('Dojazd '+r.arrival+', koniec działań '+r.finish+'.');
 if(/sprzet|wod|zuzy/.test(n))out.push((r.gear||'Brak wykazu dodatkowego sprzętu')+'. '+(r.water?'Zużyto '+r.water+' l wody.':'Nie mam potwierdzonego zużycia wody.'));
 if(/przyczyn|powod/.test(n))out.push('Przyczyna – '+r.cause+'.');
 if(/wlasciciel/.test(n))out.push(r.owner||'Nie ustaliliśmy właściciela.');
 return out.join(' ')||(/dziek/.test(n)?'Przyjąłem, do usłyszenia.':r.actions);
}
function tickEwid(){
 for(const e of events){
  if(e.status!=='FINISHED'||!ewEligible8(e))continue;
  ewidFinish(e);
  const f=e.flow8,now=simClockSeconds;
  if(f.stage==='done'||ewidLocked(e))continue;
  if(['osp','jrg'].includes(f.stage)&&!f.received&&waitBase83(e)){
   f.stage='base';f.due=null;
   for(const c of swdPhoneCalls)if(c.source==='ewid8'&&c.id===e.id&&c.status==='ringing')c.status='ended';
  }
  if(f.stage==='base'){
    if(waitBase83(e))continue;
    ewStage8(e,f.osp?'osp':'jrg',f.unit,'Powrót do bazy');
    f.due=now+(f.osp?300:600+Math.floor(Math.random()*21)*60);
  }
  if(f.stage==='osp'){
   if(f.due==null&&!swdPhoneCalls.some(x=>x.id===e.id&&x.source==='ewid8'&&x.status!=='ended'))f.due=now+300;
   if(f.due!=null&&now>=f.due)ewCall8(e);
   continue;
  }
  if(f.stage==='jrg'||f.stage==='fix'){
   if(now<f.due)continue;
   const fix=f.stage==='fix',proposal=ewProposed8(e),previous=e.ewid?.data;
   const r=e.ewid??={version:0,history:[]};
   if(previous)f.prior={...previous};
   r.data={...proposal,...previous,...ewStats8(e),partial:false};
   for(const k of ['actions','area','object','measures'])if(!r.data[k])r.data[k]=proposal[k];
   r.author=f.unit;
   if(!fix&&Math.random()<.08)r.data.crew=String(+r.data.crew+1);
   if(fix){
    r.data.remarks=('Po weryfikacji przez '+f.unit+': '+f.note+' • '+(previous?.remarks||'')).slice(0,900);
    if(/opis|działań/i.test(f.note))r.data.actions=proposal.actions;
    if(/powierzch/i.test(f.note))r.data.area=proposal.area;
   }
   ewStage8(e,'review',f.unit,fix?'Ponownie po korekcie':'Przekazano meldunek');
   ewNotice8(e,f.unit+' • meldunek do sprawdzenia.');continue;
  }
  if(f.stage==='kw'){
   if(now<f.due)continue;
   
   if(!f.kwAsked&&Math.random()<.10){
    f.kwAsked=true;f.oldReply=e.ewid.data.remarks;
    const note='Proszę zweryfikować '+(ewidType(e)==='P'?'powierzchnię pożaru i opis działań.':'liczbę ratowników i opis działań.');
    ewStage8(e,'change','KW PSP Lublin',note);ewNotice8(e,'KW PSP • '+note,true);
   }else{ewStage8(e,'done','KW PSP Lublin');ewNotice8(e,'Zatwierdzono w KW PSP Lublin.');}
   continue;
  }
  if(now<e.ewidDue)continue;
  e.ewidDue=now+900;e.ewidWarnings=(e.ewidWarnings||0)+1;
  ewNotice8(e,'SKKW • '+(f.stage==='change'?'Oczekiwanie na korektę.':'Brak zatwierdzenia meldunku końcowego.'),true);
 }
}
Object.assign(ewidLabels,{vehicles:'Pojazdy',crew:'Ratownicy',arrival:'Pierwszy dojazd',finish:'Koniec działań',gear:'Sprzęt',injured:'Ranni',dead:'Ofiary śmiertelne',size:'Wielkość / rodzaj AF',object:'Obiekt',area:'Powierzchnia z jednostką',water:'Woda (l)',evacuated:'Ewakuowani',rescued:'Uratowani',measures:'Wykonane czynności',remarks:'Uwagi / odpowiedź dla KW'});
function node8(p,tag,text='',css=''){
 const a=document.createElement(tag);a.textContent=text;a.style.cssText=css;p.append(a);return a;
}
function bar8(p){return node8(p,'div','','display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;align-items:center')}
function pre8(p,text){return node8(p,'pre',text,'white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;background:white;border:1px inset #bbb;padding:8px;font:13px/1.5 Tahoma;color:#111;max-height:42vh;overflow:auto')}
function openEwid(id){
 const prev=document.getElementById('ewid-panel');
 if(prev?.dirty&&!confirm('Porzucić niezapisane zmiany?'))return;
 prev?.remove();
 const d=extraDialog('EWID   |   Informacja ze zdarzenia   •   KM PSP Lublin',960);d.id='ewid-panel';
 const leave=()=>{if(!d.dirty||confirm('Porzucić niezapisane zmiany?'))d.remove()};
 d.oncancel=ev=>{ev.preventDefault();leave()};
 const get=()=>events.find(e=>e.id===id&&ewEligible8(e));
 const e=get(),top=bar8(d);
 if(!e){
  node8(top,'b','Bufor meldunków');
  const filter=node8(top,'select');
  for(const label of ['Do obsługi','Wszystkie','Zatwierdzone'])filter.add(new Option(label));
  extraButton(top,'Wyjście',leave);
  const list=node8(d,'div');let last;
  filter.onchange=d.refreshCards=()=>{
   const entries=events.filter(x=>ewEligible8(x)&&(filter.selectedIndex===1||(['done','kw'].includes(ewState8(x)))===(filter.selectedIndex===2))).reverse();
   const sig=JSON.stringify(entries.map(x=>[ewidLabel(x),x.flow8?.unit]));
   if(sig===last)return;last=sig;list.replaceChildren();
   const t=node8(list,'table','','width:100%;border-collapse:collapse;text-align:left;background:white;color:black;font:12px Tahoma');
   const row=(items,head)=>{const r=node8(t,'tr');for(const s of items)node8(r,head?'th':'td',s,'border:1px solid #bbb;padding:6px');return r};
   row(['Nr meldunku','Adres','Jednostka','Stan',''],true).style.background='#dedbd2';
   for(const x of entries){
    const r=row([ewidNumber(x),getSafePlace(x),x.flow8?.unit||x.jrg||'—',ewidStatus(x),'']);
    r.style.cursor='pointer';r.onclick=()=>openEwid(x.id);
    extraButton(r.cells[4],'Otwórz',r.onclick);
    if(ewidOutstanding(x))r.cells[3].style.color='#9d0000';
   }
   if(!entries.length)node8(list,'p','Brak meldunków w tym widoku.');
  };d.refreshCards();return;
 }
 const version=e.ewid?.version||0,stage=ewState8(e),f=e.flow8,values=ewDefaults8(e);
 const title=ewidLabel(e)+' • '+ewidType(e)+'   '+(f?.unit||e.jrg||'');
 node8(d,'b',title);
 const info=node8(d,'div',f?.note||'','color:#912400;margin:6px 0;white-space:pre-wrap');
 const tabs=bar8(d),body=node8(d,'div','','background:#eee;border:2px inset white;padding:10px;min-height:210px');
 const msg=node8(d,'div','','white-space:pre-wrap;color:#930000;margin-top:8px;user-select:text');
 const groups=[['1–7','Dane zdarzenia','size object owner rescue'],['8–13','Przyczyna, czasy i miejsce','cause arrival finish'],['14–15','Siły i środki','vehicles crew gear'],['16–17','Osoby','injured dead rescued evacuated'],['18–28','Działania','measures area water'],['29–32','Mienie','loss saved'],['33','Opis','actions'],['34','Autor i historia','remarks']];
 const fields={},panels=[],buttons=[];
 const data=()=>Object.fromEntries(Object.entries(fields).map(([k,a])=>[k,a.type==='checkbox'?a.checked:a.value]));
 function show(i){panels.forEach((p,j)=>{p.hidden=i!==j;buttons[j].style.fontWeight=i===j?'bold':'normal'})}
 const location=[getSafePlace(e),e.subtype,e.region,[e.lat,e.lng].filter(Number.isFinite).join(', '),'Zgłoszenie '+e.time,e.desc].filter(Boolean).join(' • ');
 const roster=ewTeams8(e).map(t=>[ewTime8(t.at),t.id,t.unit,t.crew+' os.',...t.names].join(' • ')).join('\n');
 for(const [i,[num,name,keys]] of groups.entries()){
  const p=node8(body,'section');panels.push(p);buttons.push(extraButton(tabs,num+' '+name,()=>show(i)));
  if(i===0)pre8(p,location);
  if(i===1)node8(p,'p',getSafePlace(e)+' • '+(e.time||''));
  if(i===2)pre8(p,roster||'Brak dojazdów');
  for(const k of keys.split(' ')){
   const row=node8(p,'label','','display:grid;grid-template-columns: minmax(125px,25%) 1fr;gap:6px;align-items:center;margin:6px');
   node8(row,'span',ewidLabels[k]);
   const a=fields[k]=node8(row,k==='cause'?'select':['actions','remarks','measures'].includes(k)?'textarea':'input','','width:100%;box-sizing:border-box;font:13px Tahoma;background:white;color:black;padding:5px;user-select:text');
   if(k==='cause')for(const v of ewidCauses)a.add(new Option(v));
   if(k==='rescue'){a.type='checkbox';a.checked=values[k];a.disabled=ewidType(e)!=='MZ'}
   else a.value=values[k]??'';
   if(a.tagName==='TEXTAREA')a.rows=k==='actions'?12:3;
   a.oninput=()=>d.dirty=true;
  }
  if(i===7)pre8(p,'Sporządził: '+(e.ewid?.author||f?.unit||'—')+'\n'+[...(e.ewid?.history||[])].reverse().map(h=>(h.game!=null?ewTime8(h.game):new Date(h.time).toLocaleString('pl'))+'  '+h.user+' • '+h.field+'   '+h.before+' → '+h.after).join('\n'));
 }
 show(0);
 function fill(obj){for(const [k,v] of Object.entries(obj))if(fields[k]&&k!=='rescue')fields[k].value=v;d.dirty=true}
 function check(){const c=ewCheck8(e,data());msg.textContent=[...c.errors,...c.warnings].join('\n')||'Kontrola poprawna.';return !c.errors.length}
 async function send(action){
  if(action==='approve'){
   if(!check())return;
   if(ewCheck8(e,data()).warnings.length&&!confirm(msg.textContent+'\nZatwierdzić mimo ostrzeżeń?'))return;
  }
  const reason=action==='reject'?prompt('Co JRG ma poprawić?'):'';
  if(action==='reject'&&!reason)return;
  if(action==='reject'&&d.dirty&&!confirm('Zwrócić ostatnią zapisaną wersję?'))return;
  try{
   const r=await swdRequest({op:'ewid',action,unlock:action==='unlock',data:data(),id,version,reason});
   if(!d.isConnected)return;
   d.dirty=false;
   if((get()?.ewid?.version||0)<r.version){msg.textContent='Zapisano. Trwa synchronizacja.';return}
   openEwid(id);
  }catch(err){msg.textContent=err.message}
 }
 function preview(print){
  const txt=[title,location,roster,...Object.entries(data()).map(([k,v])=>ewidLabels[k]+': '+(typeof v==='boolean'?(v?'Tak':'Nie'):v))].join('\n');
  if(print){const win=window.open('','_blank');if(!win)return alert('Odblokuj okna wydruku.');node8(win.document.body,'pre',txt,'white-space:pre-wrap;overflow-wrap:anywhere');win.print();return}
  const a=extraDialog('Podgląd EWID',720);pre8(a,txt);extraButton(a,'Zamknij',()=>a.remove());
 }
 extraButton(top,'Bufor',()=>openEwid());
 const locked=ewidLocked(e)||['kw','fix'].includes(stage);
 for(const [label,action] of [['Zapisz','save'],['Częściowy','partial'],['Zatwierdź','approve'],['Odrzuć meldunek','reject']]){
  const b=extraButton(top,label,()=>send(action));
  b.disabled=locked||action==='approve'&&!['review','desk','change'].includes(stage)||action==='reject'&&(!f?.vehicle||f.osp||!['review','change'].includes(stage));
 }
 extraButton(top,'Drukuj',()=>preview(true));extraButton(top,'Podgląd',()=>preview(false));
 extraButton(top,'Aktualizuj',()=>{fill(ewStats8(get()));check()}).disabled=locked;
 extraButton(top,'Kontrola',check);
 extraButton(top,'Szablon',()=>{
  const a=extraDialog('Szablon opisu działań',430),key='ew8.'+ewidType(e);
  extraButton(a,'Zapisz obecny opis',()=>{localStorage.setItem(key,fields.actions.value);a.remove()});
  extraButton(a,'Wstaw opis',()=>{const t=localStorage.getItem(key);if(!t)return alert('Brak szablonu.');fill({actions:t});show(6);a.remove()});
  extraButton(a,'Anuluj',()=>a.remove());
 }).disabled=locked;
 if(ewidLocked(e))extraButton(top,'Odblokuj',()=>send('unlock'));
 if(stage==='osp')extraButton(top,'Połącz z OSP',async()=>{try{openSwdPhone(await opsRequest('ewCall8',{id}))}catch(err){msg.textContent=err.message}});
 if(f?.received)extraButton(top,'Wstaw dane OSP',()=>{if(confirm('Wstawić dane meldunku telefonicznego?')){fill(f.received);show(6)}}).disabled=locked;
 if(locked)for(const a of Object.values(fields))a.disabled=true;
 extraButton(top,'Wczytaj ponownie',()=>openEwid(id));extraButton(top,'Wyjście',leave);
 d.refreshCards=()=>{
  const cur=get();if(!cur||((cur.ewid?.version||0)===version&&ewState8(cur)===stage))return;
  if(!d.dirty&&cur&&!document.querySelector('.phoneDesk[open]'))openEwid(id);else info.textContent='Zmieniono meldunek. Skopiuj swoje poprawki i wczytaj ponownie.';
 };
}

// Karty tej samej zmiany
function addr8(e){
 if(!e?.city||!e.street)return '';
 return (e.city+'|'+e.street).toLowerCase().replace(/\bul(?:ica)?\.?\s+/g,'').replace(/[\s,.-]+/g,'');
}
function matches8(e){return addr8(e)?events.filter(x=>x.id!==e.id&&!x.merged8&&addr8(x)===addr8(e)):[]}
function cardWarning8(){
 const box=document.getElementById('dupCard8');if(!box)return;
 const e={id:activeEditingId,city:document.getElementById('inp-ev-city').value,street:document.getElementById('inp-ev-street').value};
 const all=matches8(e),live=all.filter(x=>['ACTIVE','HOLD'].includes(x.status));
 box.textContent=live.length?'Uwaga • aktywne ID '+live.map(x=>x.id).join(', '):all.length?'Historia adresu ('+all.length+')':'';
 box.hidden=!all.length;box.onclick=()=>history8(e);
}
document.addEventListener('input',ev=>{if(['inp-ev-city','inp-ev-street'].includes(ev.target.id))cardWarning8()});
document.addEventListener('focusin',ev=>{if(['inp-ev-city','inp-ev-street'].includes(ev.target.id))cardWarning8()});
function warning8(e){
 const box=document.getElementById('dup8');if(!box)return;
 const list=matches8(e),live=list.filter(x=>['ACTIVE','HOLD'].includes(x.status));
 box.textContent=live.length?'Uwaga! Ten sam adres • karta '+live.map(x=>x.id).join(', ')+' — sprawdź przed przyjęciem.':list.length?'Historia adresu • '+list.length+' wcześniejszych kart':'';
 box.hidden=!list.length;box.onclick=()=>history8(e);
}
function monitor8(e){
 const hash=Array.from(addr8(e)||String(e.id)).reduce((h,c)=>(h*31+c.charCodeAt(0))%9973,0);
 const desc=e.desc||'',code=desc.match(/\[P-(\d+)\]/)?.[1]||String(hash+100);
 const name=desc.match(/Obiekt:\s*([^\n]+)/i)?.[1]||e.subtype||'Obiekt SSP';
 const zone=Number(desc.match(/Strefa pożarowa:\s*(\d+)/i)?.[1]||1+hash%8);
 const place=/magazyn|logistyczne|produkcyjn/i.test(name)?['hala, rampa rozładunkowa','parter, rozdzielnia','hala, brama dostaw']:/parking/i.test(name)?['poziom 0, wjazd','poziom 1, klatka A','poziom 1, sektor B']:['parter, hol wejściowy','I piętro, korytarz','parter, zaplecze'];
 const company=['Centrala Alfa','Dozór Beta','Monitoring Delta'][hash%3],sensor=10+hash%80;
 return {code:'P-'+code,name,company,zone,sensor,place:place[hash%3],entry:hash%2?'Dojazd od bramy technicznej, klucze w portierni.':'Wejście główne, centrala SSP przy ochronie.'};
}
function monitorText8(m){return m.company+' • '+m.code+' • strefa '+m.zone+', czujka '+m.sensor+', '+m.place}
function prepMonitor8(e){
 const old=events.find(x=>addr8(e)&&addr8(x)===addr8(e)&&x.monitor8);
 if(old){e.monitor8=old.monitor8;e.desc=old.originalSSP8||old.desc;return}
 const m=e.monitor8=monitor8(e);
 e.desc+='\nCzujka '+m.sensor+' • '+m.place+'\n'+m.company+' • '+m.entry;
}
function monitorDial8(e,q){
 if(!e.monitoringAlarm)throw Error('Brak obiektu SSP.');
 const m=e.monitor8||monitor8(e),label=q.company?m.company:'Ochrona • '+m.name;
 const c=operationalPhone('monitoring',label,monitorText8(m)+'. '+(q.company?'Otrzymaliśmy sygnał SSP.':monitoringPhoneReply('czy jest zagrożenie',e)),e.id);
 c.status='active';c.owner=q.operator;c.logs.push(label+': '+c.opening);return c.key;
}
const phases8={PREP:'Alarmowanie',ASSIGN:'Przypisany',TRAVEL:'W drodze',ONSITE:'Na miejscu',RETURN:'Powrót',DONE:'W bazie',CANCEL:'Odwołany',REFUSE:'Odmowa'};
function log8(e,who,msg){
 if(!e)return;const a=e.journal8??=[];a.push([simClockSeconds,who,String(msg).slice(0,900)]);if(a.length>350)a.shift();
}
function verify8(e,manual=false){
 const cars=e.vehicles.filter(v=>!gearKind(v)&&!v.detachedReturn),here=cars.filter(v=>v.phase==='ONSITE'),k=here.find(v=>v.id===e.kdrVehicleId)||here[0];
 if(!k){if(manual)throw Error('Brak zastępu na miejscu.');return}
 const wrong=cars.filter(v=>(v.phase==='ONSITE')!==(v.shown8==='ONSITE'));
 if(!manual&&!wrong.length)return;
 const line='Na miejscu mamy '+here.length+' zast. '+(wrong.length?'Proszę poprawić status '+wrong.map(x=>x.id+' – '+phases8[x.phase]).join(', ')+'.':'Stan zgodny z kartą.');
 incidentUpdate(e,k,line,currentCountyCallsign,true);
 for(const v of wrong)v.verified8=true;
}
function track8(){
 for(const e of events){
  if(!ewEligible8(e)||e.regionalTrip)continue;
  if(e.status==='FINISHED'&&e.trackState8==='FINISHED'&&e.trackDone8)continue;
  if(e.monitoringAlarm&&!e.monitor8)e.monitor8=monitor8(e);
  if(e.trackState8!==e.status){e.trackState8=e.status;log8(e,'Karta',({ACTIVE:'Otwarcie',HOLD:'Do ręcznego zamknięcia',FINISHED:'Zakończono'})[e.status]+' • '+getSafePlace(e)+' • '+e.desc)}
  for(const v of e.vehicles||[]){
   if(gearKind(v))continue;
   const phase=v.refusalReason?'REFUSE':v.cancelledDispatch?'CANCEL':v.awaitAlarm?'ASSIGN':v.phase;
   if(v.actual8!==phase){
    v.actual8=phase;v.verified8=false;
    const stale=phase==='ONSITE'&&v.lost8;
    v.shown8=stale?'TRAVEL':phase;
    if(stale)v.verifyAt8=simClockSeconds+60;
    else log8(e,v.id,(phases8[phase]||phase)+(phase==='ONSITE'?(v.method8==='terminal'?' • terminal':' • radio'):''));
   }
   if(v.terminal8&&!v.terminal8.ack&&simClockSeconds>=v.terminal8.at&&['TRAVEL','PREP','ONSITE'].includes(phase)){
    v.terminal8.ack=true;log8(e,v.id,'Terminal • odczytano: '+v.terminal8.text);
    if(v.terminal8.road)v.access6=v.terminal8.text;
   }
  }
  if(e.contained&&!e.controlBy84&&incidentLead(e)){
   e.controlBy84=incidentLead(e).id;
   log8(e,e.controlBy84,'Sytuacja opanowana • KDR'+(e.controlTablet84?' • tablet':''));
  }
  if(e.status==='ACTIVE'&&e.vehicles.some(v=>v.phase==='ONSITE'&&v.shown8!=='ONSITE'&&!v.verified8&&v.verifyAt8<=simClockSeconds))verify8(e);
  if(e.status==='FINISHED')e.trackDone8=!e.vehicles.some(v=>v.phase==='RETURN');
 }
 for(const c of swdPhoneCalls){
  if(!c.id||c.logged8===c.status)continue;
  const e=events.find(x=>x.id===c.id);if(!e)continue;
  c.logged8=c.status;log8(e,c.owner||'Telefon',c.label+' • '+({active:'odebrano',ended:'zakończono',ringing:'dzwoni',waiting:'łączenie'}[c.status]||c.status)+(c.status==='active'?' • '+(c.opening||''):''));
 }
}
function canJoin8(e){return ewEligible8(e)&&!e.regionalTrip&&e.status==='ACTIVE'}
async function manage8(q,e){
 const who=q.operator||'SKKM';
 if(!ewEligible8(e))throw Error('Brak karty.');
 if(q.action==='close8'){
  if(e.status!=='HOLD')throw Error('Karta nie oczekuje na zamknięcie.');
  e.hold8=false;e.status='FINISHED';ewidFinish(e);log8(e,who,'Ręczne zamknięcie');return;
 }
 if(q.action==='ssp8')return monitorDial8(e,q);
 if(!canJoin8(e))throw Error('Wymagana aktywna karta.');
 if(q.action==='verify8')return verify8(e,true);
 if(q.action==='sync8'){
  for(const v of e.vehicles)if(v.shown8!==v.phase&&!v.awaitAlarm&&!v.refusalReason&&!v.cancelledDispatch){v.shown8=v.phase;v.lost8=false;log8(e,who,'Korekta '+v.id+' • '+phases8[v.phase])}
  return;
 }
 if(q.action==='term8'){
  const text=String(q.text||'').trim();
  if(!text||text.length>1000||/[<>\0]/.test(text))throw Error('Sprawdź treść, limit 1000 znaków.');
  const cars=e.vehicles.filter(v=>(!q.car||q.car===v.id)&&!v.awaitAlarm&&!v.detachedReturn&&['TRAVEL','PREP','ONSITE'].includes(v.phase)&&!gearKind(v));
  if(!cars.length)throw Error('Brak zadysponowanych zastępów.');
  for(const v of cars)v.terminal8={text,road:!!q.road,at:simClockSeconds+24};
  log8(e,who,'Terminal → '+cars.map(x=>x.id).join(', ')+': '+text);return;
 }
 if(q.action==='ungroup8'){delete e.group8;log8(e,who,'Wyłączono z grupy');return}
 const other=events.find(x=>x.id===q.other);
 if(!canJoin8(other)||e===other)throw Error('Wskaż inną aktywną kartę.');
 if(q.action==='group8'){
  const key=e.group8||('G'+e.id+'-'+simClockSeconds);
  for(const x of events)if(x===e||x===other||other.group8&&x.group8===other.group8)x.group8=key;
  log8(e,who,'Grupowanie z ID '+other.id);log8(other,who,'Grupowanie z ID '+e.id);return;
 }
 if(q.action!=='merge8')throw Error('Nieznane działanie.');
 const rev=[e.revision,other.revision],moved=other.vehicles.filter(v=>v.phase!=='DONE');
 const valid=()=>canJoin8(e)&&canJoin8(other)&&e.revision===rev[0]&&other.revision===rev[1]&&!moved.some(v=>e.vehicles.some(t=>t.id===v.id&&t.phase!=='DONE'));
 if(!valid())throw Error('Zastęp już na obu kartach. Sprawdź przydziały.');
 const reroutes=[];
 if(!addr8(e)||addr8(e)!==addr8(other)){
  for(const v of moved){
   if(v.phase==='RETURN')continue;
   if(v.phase==='ONSITE')throw Error('Różne adresy i zastęp na miejscu. Sprawdź adresy albo zgrupuj karty.');
   const home=unitExactLocations[v.unitName],path=v.travelGeometry;
   const start=v.phase==='TRAVEL'?path?.[Math.max(0,Math.min(path.length-1,Math.floor((1-v.travelTime/Math.max(1,v.baseRouteSeconds))*(path.length-1))))]:[home?.lat,home?.lng];
   if(!start||![...start,home?.lat,home?.lng,e.lat,e.lng].every(Number.isFinite))throw Error('Brak pozycji do przeliczenia trasy.');
   const phase=v.phase;
   const [out,back]=await Promise.all([getRoadRouting(...start,e.lat,e.lng,true),getRoadRouting(e.lat,e.lng,home.lat,home.lng,true)]);
   const t=Math.max(5,Math.round(out.durationSec)),r=Math.max(5,Math.round(back.durationSec));
   reroutes.push({v,phase,details:{travelTime:t,baseRouteSeconds:t,travelGeometry:out.coordinates,returnTime:r,returnRouteSeconds:r,returnGeometry:back.coordinates}});
  }
 }
 if(!valid()||reroutes.some(x=>x.phase!==x.v.phase)||other.vehicles.filter(v=>v.phase!=='DONE').some(v=>!moved.includes(v)))throw Error('Stan karty uległ zmianie.');
 for(const x of reroutes){Object.assign(x.v,x.details);delete x.v.delayPlan;delete x.v.toPoint;delete x.v.staged}
 e.vehicles=e.vehicles.filter(t=>!moved.some(v=>v.id===t.id)).concat(moved);other.vehicles=[];
 e.arrivals8={...other.arrivals8,...e.arrivals8};
 for(const item of ospDispatchQuestions.values())if(item.ev===other)item.ev=e;
 for(const v of moved)if(v.phase==='RETURN')v.detachedReturn=true;
 for(const v of moved)if(v.phase==='ONSITE'){ewArrival8(e,v);updateIncidentCommand(e,v);if(!e.firstArrived){e.firstArrived=true;triggerArrivalRadioReport(e,v)}}
 for(const c of swdPhoneCalls)if(c.id===other.id)c.id=e.id;
 for(const r of eremizaRecords)if(r.event===other.id)r.event=e.id;
 e.services??={};for(const [k,v] of Object.entries(other.services||{}))if(v)e.services[k]=true;
 (e.serviceLog??=[]).push(...(other.serviceLog||[]));
 e.flags=[...new Set([...(e.flags||[]),...(other.flags||[])])];
 (e.additionalCPR??=[]).push({id:other.cprRef||'ID '+other.id,city:other.city,street:other.street,desc:other.desc,caller:other.caller||'SKKM'},...(other.additionalCPR||[]));
 (e.radioLogs??=[]).push(...(other.radioLogs||[]));
 (e.journal8??=[]).push(...(other.journal8||[]));e.journal8.sort((a,b)=>a[0]-b[0]);
 if(!e.people&&other.people)e.people=other.people;
 else if(other.people&&e.people&&(other.people.injured!==e.people.injured||other.people.dead!==e.people.dead)){
  log8(e,'Scalanie','Zweryfikuj liczbę osób • druga karta: ranni '+(other.people.injured||0)+', zgony '+(other.people.dead||0));
  for(const key of ['injured','dead'])e.people[key]=Math.max(e.people[key]||0,other.people[key]||0);
 }
 if(!e.monitoringAlarm&&other.monitoringAlarm){e.monitor8=other.monitor8;if(!e.reconReport&&e.type==='P'){e.monitoringAlarm=true;e.falseAlarmCandidate=other.falseAlarmCandidate}}
 for(const x of events)if(x.merged8===other.id)x.merged8=e.id;
 other.status='MERGED';other.merged8=e.id;e.needsReplacement=false;
 for(const x of [e,other])x.revision=(x.revision||0)+1;
 log8(e,who,'Scalono ID '+other.id+' • '+getSafePlace(other)+' • '+other.desc+' • '+(other.notes||''));
}

function history8(e){
 const d=extraDialog('Historia adresu • '+getSafePlace(e),690);
 for(const x of events.filter(x=>addr8(x)&&addr8(x)===addr8(e)).reverse()){
  pre8(d,[x.time,'ID '+x.id,x.type,x.desc,x.merged8?'Scalono z '+x.merged8:ewidStatus(x)].join(' • '));
  if(!x.merged8)extraButton(d,'Otwórz kartę manipulacyjną',()=>desk8(x.id));
 }
 extraButton(d,'Zamknij',()=>d.remove());
}
function catalogue8(){
 const d=extraDialog('Monitoring • obiekty z bieżącej zmiany',760);
 const filter=node8(d,'input','','width:70%;padding:5px');filter.placeholder='Numer SSP, adres, obiekt, firma';
 extraButton(d,'Zamknij',()=>d.remove());
 const list=node8(d,'div');
 filter.oninput=()=>{
  list.replaceChildren();const used=new Set();
  for(const e of [currentCPRData,...events.slice().reverse()]){
   if(!e?.monitoringAlarm||e.merged8||used.has(addr8(e)))continue;
   used.add(addr8(e));
   const m=e.monitor8||monitor8(e),items=events.filter(x=>x.monitoringAlarm&&addr8(x)===addr8(e));
   const text=m.name+' • '+getSafePlace(e)+'\n'+monitorText8(m)+'\n'+m.entry+'\nAlarmy: '+(items.map(x=>x.time+' / ID '+x.id+(x.falseAlarmDetected?' (AF)':'')).join(', ')||'Nowe zgłoszenie');
   if(!normalizeRadioText(text).includes(normalizeRadioText(filter.value)))continue;
   pre8(list,text);
   const active=items.findLast(x=>x.status==='ACTIVE');
   if(active)for(const company of [true,false])extraButton(list,company?'☎ '+m.company:'☎ Ochrona',async()=>{
    try{openSwdPhone(await opsRequest('ssp8',{id:active.id,company}))}catch(err){alert(err.message)}
   });
   extraButton(list,'Historia adresu',()=>history8(e));
  }
  if(!list.children.length)node8(list,'p','Brak pasujących obiektów na tej zmianie.');
 };filter.oninput();
}
function journal8(e){
 const rows=[...(e.journal8||[])];
 const date=rows[0]?.[0]??simClockSeconds;
 for(const html of e.radioLogs||[]){
  const text=String(html).replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').trim();
  const t=text.match(/(\d\d):(\d\d):(\d\d)/);if(!t)continue;
  let time=Math.floor(date/86400)*86400+(+t[1]*3600 + +t[2]*60 + +t[3]);
  if(time<date-43200)time+=86400;
  rows.push([time,'Radio',text.replace(/^\[\d\d:\d\d:\d\d\]/,'')]);
 }
 for(const h of e.ewid?.history||[])if(h.game!=null&&['Zapis','Obieg'].includes(h.field))rows.push([h.game,h.user,'EWID • '+h.after]);
 return rows.sort((a,b)=>a[0]-b[0]).map(([t,u,s])=>ewTime8(t)+'   '+u+'   '+s).join('\n');
}
function desk8(id=selectedEvIdForRadio){
 const d=extraDialog('Karta manipulacyjna   |   Stanowisko kierowania',880);
 const top=bar8(d),pick=node8(top,'select','','max-width:65%;padding:4px');
 extraButton(top,'Monitoring',catalogue8);extraButton(top,'Wyjście',()=>d.remove());
 for(const e of events.filter(ewEligible8).reverse())pick.add(new Option('ID '+e.id+' • '+getSafePlace(e)+' • '+ewidStatus(e),e.id));
 if([...pick.options].some(o=>+o.value===id))pick.value=id;
 const body=node8(d,'div');
 let update=()=>{};
 pick.onchange=()=>{
  body.replaceChildren();id=+pick.value;
  const get=()=>events.find(x=>x.id===id);
  const e=get();if(!e){node8(body,'p','Brak kart.');return}
  const cmd=async(action,obj={})=>{try{await opsRequest(action,{id,...obj});if(d.isConnected){d.remove();desk8(id)}}catch(err){alert(err.message)}};
  node8(body,'b',e.desc);
  const nav=bar8(body);
  extraButton(nav,'Historia adresu',()=>history8(e));
  extraButton(nav,'EWID',()=>openEwid(id));
  if(e.status==='HOLD')extraButton(nav,'Zakończ akcję długotrwałą',()=>cmd('close8'));
  if(canJoin8(e)){
   const second=node8(body,'div'),link=bar8(second),other=node8(link,'select','','max-width:370px');
   for(const x of events.filter(x=>x!==e&&canJoin8(x)))other.add(new Option('ID '+x.id+' • '+getSafePlace(x)+' • '+x.desc,x.id));
   if(other.options.length){
    extraButton(link,'Grupuj',()=>cmd('group8',{other:+other.value}));
    extraButton(link,'Scal do ID '+id,()=>{if(confirm('Przenieść zastępy i zgłoszenia z ID '+other.value+' do ID '+id+'? Zostaną adres i opis karty głównej.'))cmd('merge8',{other:+other.value})});
   }else other.remove();
   if(e.group8)extraButton(link,'Opuść grupę',()=>cmd('ungroup8'));
   extraButton(nav,'Weryfikacja KDR',()=>cmd('verify8'));
   extraButton(nav,'Uzgodnij statusy',()=>cmd('sync8'));
   const r=bar8(body),car=node8(r,'select'),kind=node8(r,'select');
   car.add(new Option('Wszystkie zastępy',''));
   for(const v of e.vehicles)if(!v.awaitAlarm&&!v.detachedReturn&&['TRAVEL','ONSITE','PREP'].includes(v.phase)&&!gearKind(v))car.add(new Option(v.id,v.id));
   kind.add(new Option('Opis zdarzenia'));kind.add(new Option('Wskazówki dojazdu'));
   const text=node8(body,'textarea','','width:98%;height:44px;user-select:text');text.value=e.desc;
   kind.onchange=()=>text.value=kind.selectedIndex?'':get().desc;
   extraButton(r,'Wyślij na terminal',()=>cmd('term8',{car:car.value,text:text.value,road:!!kind.selectedIndex}));
  }
  const status=pre8(body,''),journal=pre8(body,'');journal.style.maxHeight='30vh';
  update=()=>{
   const cur=get();if(!cur)return;
   if(cur.status!==e.status||cur.merged8){d.remove();desk8(cur.merged8||id);return}
   const state=cur.vehicles.map(v=>v.id+' • '+crewStatus84(cur,v)+(v.terminal8?' • '+(v.terminal8.ack?'odczytano':'wysłano')+' — '+v.terminal8.text:'')).join('\n')||'Brak zastępów';
   if(status.textContent!==state)status.textContent=state;
   const content=journal8(cur);
   if(journal.textContent!==content){const follow=journal.scrollTop+journal.clientHeight>=journal.scrollHeight-5;journal.textContent=content;if(follow)journal.scrollTop=journal.scrollHeight}
  };update();
 };pick.onchange();
 const timer=setInterval(()=>d.isConnected?update():clearInterval(timer),1200);
}
const collapsed8=new Set();
function list8(){
 const byGroup=new Map(),out=[];
 for(const e of events.slice().reverse()){
  if(e.merged8)continue;
  if(!e.group8){out.push([e]);continue}
  if(!byGroup.has(e.group8)){const a=[];byGroup.set(e.group8,a);out.push(a)}
  byGroup.get(e.group8).push(e);
 }
 return out.flatMap(a=>a.map((e,i)=>({e,first:!i&&a.length>1,hidden:!!i&&collapsed8.has(e.group8),count:a.length})));
}

function ewidMenu(){
    const menu=document.querySelector('[data-ewid-menu]')||[...document.querySelectorAll('.top-menu .menu-item')].find(x=>x.textContent.trim()==='Ewid');
    if(!menu)return;
    const count=events.filter(ewidOutstanding).length;
    menu.dataset.ewidMenu='1';
    menu.textContent=count?'Ewid ('+count+')':'Ewid';
    menu.style.color=count?'#ab0000':'';
    menu.onclick=()=>openEwid();
    document.getElementById('ewid-panel')?.refreshCards?.();
}
document.addEventListener('click',event=>{
    const recall=event.target.closest?.('[data-recall-event]');if(recall){requestRecall(Number(recall.dataset.recallEvent),recall.dataset.recallVehicle);return;}
    const trigger=event.target.closest?.('[data-ewid-id]');
    if(trigger)openEwid(Number(trigger.dataset.ewidId));
});
document.addEventListener('DOMContentLoaded',ewidMenu);

// Telefon SKKM — lokalny interfejs operatora.
let swdPhoneCalls=[];
let swdPhoneSequence=0;
let swdPhonePanel=null, swdPhoneAudio=null;
function swdPhoneRefresh(){
 if(typeof window==='undefined'||window.swdEngine)return;
 updateLine112();
 const ringing=swdPhoneCalls.some(c=>c.status==='ringing'), active=swdPhoneCalls.some(c=>c.status==='active');
 const icon=document.getElementById('swd-phone-icon');if(icon){icon.textContent=ringing?'☎':active?'☎':'';icon.style.color=ringing?'#c00000':'#008000';icon.style.animation=ringing?'swdPhoneBlink 0.8s steps(2,start) infinite':'';}
 if(ringing&&!swdPhoneAudio){try{const a=new (window.AudioContext||window.webkitAudioContext)();const o=a.createOscillator(),g=a.createGain();o.frequency.value=440;g.gain.value=0;o.connect(g);g.connect(a.destination);o.start();const pulse=()=>{const t=a.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(0.06,t);g.gain.setValueAtTime(0,t+0.35);g.gain.setValueAtTime(0.06,t+0.5);g.gain.setValueAtTime(0,t+0.85);};pulse();swdPhoneAudio={a,o,timer:setInterval(pulse,2500)};}catch(e){}}
 if(!ringing&&swdPhoneAudio){clearInterval(swdPhoneAudio.timer);swdPhoneAudio.a.close();swdPhoneAudio=null;}
 if(swdPhonePanel?.isConnected)swdPhonePanel.refresh();
}
// Wybór karty nie zmienia kanału, na którym dyspozytor nadał wiadomość.
function reportChannel(n,origin){
 if(/na (?:kanale |kanal |radiu |radio )?glown|przez (?:radio |kanal )?glown/.test(n))return 'main';
 if(/na (?:kanale |kanal |radiu |radio )?(?:tego |tym |tamtego |danym )?zdarzeni|kanal\w* (?:tej )?karty/.test(n))return 'radio';
 return origin;
}
function reportTransmit(e,v,channel,body){
 const key=channel==='main'?'main':'event:'+e.id;
 if(channel==='main')logToMainRadio(v.id+' ➔ '+currentCountyCallsign,body,'#ffcc00',true,true);
 else incidentUpdate(e,v,body,currentCountyCallsign,true);
 rememberRadioSender(key,v.id);
}
function reportReady(e,v,c){
 const channel=c.reportChannel;
 const label=radioSpokenCallsign(v.id);
 const code=String(label).replace(/^(?:30)([1-6])\[L\]/,'$1-');
 reportTransmit(e,v,channel,currentCountyCallsign+' dla '+code+', zgłaszam się w sprawie '+(c.forReport?'danych do meldunku':'kontaktu ze stanowiskiem')+' – karta nr '+e.id+'.');
 c.readyAt=Date.now();c.reportUntil=c.readyAt+180000;
}
function swdPhoneRequest(text,id,origin=id==null?'main':'radio',context=null){
 const n=normalizeRadioText(text);
 const phone=/\b(zadzwon\w*|telefonicznie|oddzwon\w*|przedzwon\w*)\b/.test(n);
 const forReport=/dan\w* do (?:meldunk|ewid)|caly meldunek|w sprawie meldunku/.test(n);
 const useRadio=/radiow|przez radio|na radiu|na (?:kanal|glown|zdarzeni)|przez kanal/.test(n);
 const request=/zglos sie|zgloscie sie|odezwij|odezwijcie|wywolaj|zamelduj/.test(n);
 if(!phone&&!(request&&(useRadio||forReport)))return false;
 const explicit=explicitGroupTargets(text);
 if(explicit.length>1)return false;
 const selected=events.find(e=>e.id===id);
 const key=origin==='main'?'main':'event:'+id;
 const last=radioLastSender.get(key);
 const target=explicit[0]?.vehicle.id||resolveRadioTarget(text,origin==='radio'?selected?.vehicles:null,key)?.vehicle.id||
   (last&&Date.now()-last.at<180000?last.id:null)||(context?.until>Date.now()?context.last:null);
 if(!target)return false;
 const cards=events.filter(e=>e.vehicles.some(v=>v.id===target));
 const ev=origin==='radio'?selected:cards.slice().reverse().find(e=>e.status==='ACTIVE'&&e.vehicles.some(v=>v.id===target&&!['DONE','RETURN'].includes(v.phase)))||cards.at(-1);
 const vehicle=ev?.vehicles.find(v=>v.id===target);
 if(!vehicle)return false;
 const channel=reportChannel(n,origin),radioOnly=!phone||useRadio;
 const previous=swdPhoneCalls.find(c=>c.id===ev.id&&c.vehicle===target&&['waiting','ringing','active'].includes(c.status));
 if(previous&&!radioOnly)return true;
 if(radioOnly&&swdPhoneCalls.some(x=>x.radioOnly&&x.id===ev.id&&x.vehicle===target&&x.reportChannel===channel&&x.status==='waiting'))return true;
 const c={key:Date.now()+'-'+(++swdPhoneSequence),id:ev.id,vehicle:target,label:explicit[0]?.alias||radioVehicleLabel(target),status:'waiting',ringAt:Date.now()+5000+Math.random()*10000,logs:[],reportChannel:channel,forReport,radioOnly};
 swdPhoneCalls.unshift(c);
 const ack=radioOnly?'Przyjąłem, zgłoszę się '+(channel==='main'?'na kanale głównym.':'na kanale zdarzenia.'):'Przyjąłem, zaraz przedzwonię do stanowiska.';
 const safe=String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 if(origin==='radio')(ev.radioLogs||=[]).push('<div style="color:#00ffff">['+getSimulationTimeOnly()+'] '+currentCountyCallsign+' ➔ '+radioVehicleLabel(target)+'<br>'+safe+'</div>');
 else logToMainRadio(currentCountyCallsign+' ➔ '+radioVehicleLabel(target),safe,'#00ffff',true,true);
 reportTransmit(ev,vehicle,origin,ack);
 if(swdPhoneCalls.length>100)swdPhoneCalls=swdPhoneCalls.filter(x=>x.status!=='ended'||x.callback112&&!x.sent112||x.reportUntil>Date.now());
 return true;
}
function swdPhoneTick(){
 clearOldFaults7();
 tick112();
 phoneLifecycle();
 for(const c of swdPhoneCalls)if(c.status==='waiting'&&!c.dialAt&&Date.now()>=c.ringAt){
   const e=events.find(e=>e.id===c.id),v=e?.vehicles.find(v=>v.id===c.vehicle);
   c.status=e&&!c.radioOnly?'ringing':'ended';
   if(v&&c.reportChannel)reportReady(e,v,c);
 }
}
function swdPhoneAnswer(c,question,e,v){
 const q=normalizeRadioText(question),p=e.people;
 const response=dispatchFacts(e,v,q);if(response)return response;
 if(/po co|dlaczego|czemu|w jakim celu/.test(q)&&/sis|dodatkow|wsparci|zastep|gba|sil/.test(q))return supportReason(e);
 if(/^(?:(?:no |dobra |ok |okej |na razie |narazie |to |przyjalem |bardzo )*(?:dzieki|dziekuje|dziekujemy|do uslyszenia|do widzenia|na razie|narazie))(?: (?:za (?:info|informacje|pomoc|meldunek)|bardzo|do uslyszenia|na razie|narazie|to wszystko|koniec))*$/.test(q))return 'Nie ma sprawy, do usłyszenia.';
 if(/(?:zadzwon|oddzwon|daj znac|zglos sie)/.test(q)&&/jak (?:cos|bedziesz|bedziecie|beda)|w razie|gdyby|jesli|dzieki|dziekuje/.test(q)&&!question.includes('?'))return 'Przyjąłem, odezwę się w razie potrzeby.';
 const direct=extendedRadioFacts(q,e,v);if(direct)return direct;
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const f=e.phoneFacts||=( {owner:pick(['Marek Kowalski','Piotr Nowak','Anna Wiśniewska','Ewa Zielińska']),patient:pick(['Jan Nowak','Adam Kowalski','Maria Wójcik','Anna Mazur']),age:18+Math.floor(Math.random()*65),loss:e.falseAlarmDetected?0:e.type==='P'?5+Math.floor(Math.random()*96):/poszuk|otwarcie|pomoc|zabezpieczenie/.test(normalizeRadioText(e.desc))?0:1+Math.floor(Math.random()*15),saved:e.type==='P'?100+Math.floor(Math.random()*301):0,injury:p?.critical?'stan ciężki, uraz wielonarządowy':'stan stabilny, przytomna osoba, obrażenia wymagające oceny medycznej'} );
 const report=ewidValues(e);
 if(/wlascici/.test(q)){c.topic='owner';return 'Właściciel: '+(typeof report.owner==='string' && report.owner.trim() && report.owner.trim()!=='0' ? report.owner : f.owner)+'.';}
 if(/strat|szkod|kwot|oszac|szacowan/.test(q))return 'Straty szacujemy na '+(Number(report.loss)>0?report.loss:f.loss)+' tys. zł.';
 if(/uratowan|mieni/.test(q))return 'Uratowane mienie: '+(Number(report.saved)>0?report.saved:f.saved)+' tys. zł.';
 if(/szpital|transport|przekazan|zrm/.test(q))return p?.injured?'Osobę poszkodowaną przekazano ZRM do dalszej oceny.':'Nie było osób wymagających transportu medycznego.';
 if(/dane|nazwisko|imie|wiek|ile lat|ile.*miala|ile.*mial/.test(q)&&!/meldunk|ewid/.test(q)){if(c.topic==='owner')return 'Właściciel: '+(typeof report.owner==='string' && report.owner.trim() && report.owner.trim()!=='0' ? report.owner : f.owner)+'.';return p?.injured||p?.dead?'Dane osoby: '+f.patient+', wiek '+f.age+' lat.':'Nie odnotowano osób poszkodowanych.';}
 if(/stan|obrazen|uraz|przytomn/.test(q)&&p?.injured)return 'Stan poszkodowanego: '+f.injury+'.';
 if(e.status==='FINISHED'&&/przyczyn|powod/.test(q))return report.cause!==ewidCauses[0]?'Przypuszczalna przyczyna: '+report.cause+'.':'Przyczyna nie została jednoznacznie ustalona.';
 if(e.status==='FINISHED'&&/dzialan|zrobiliscie|sprzet/.test(q))return report.actions||e.developmentReport||e.reconReport||'Działania zakończono, miejsce zdarzenia zabezpieczono.';
 if(e.status==='FINISHED'&&/meldunk|ewid|podaj wszystko/.test(q))return `Straty: ${f.loss} tys. zł. Uratowane mienie: ${f.saved} tys. zł. Właściciel: ${f.owner}. ${peopleReport(e)||'Brak poszkodowanych.'}`;

 if(/\b(dziekuje|dzieki|do uslyszenia)\b/.test(q)&&q.split(' ').length<5)return 'Proszę bardzo.';
 if(/\b(dane|nazwisko|imie|pesel|wiek|lat|tozsamosc)\b/.test(q)&&! /meldunk|ewid/.test(q)){
  if(/wlascici/.test(q)||c.topic==='owner')return ewidReply('wlasciciel',e,v);
  return 'Nie mam potwierdzonych danych osobowych ani wieku tej osoby.';
 }
 if(/wlascici/.test(q))c.topic='owner';
 if(/poszkod|rann|ofiar|zgon|ile osob|stan zdrowia|stan osoby|stan pacjent|przytomn|obrazen|uraz|stan (jej|jego)|jaki.*stan|co z nia|co z nim/.test(q)){
  c.topic='people';
  if(e.status!=='FINISHED'&&(!p||(!e.reconReport&&!e.falseAlarmDetected)))return 'Nie mamy jeszcze potwierdzonych informacji o poszkodowanych.';
  if(/stan|przytomn|obrazen|uraz|co z nia|co z nim/.test(q))return !p?.injured?(p?.dead?'Potwierdzono zgon.':'Nie ma osób poszkodowanych.'):p.critical?'Stan ciężki. Szczegóły medyczne nie są jeszcze potwierdzone.':'Nie mam potwierdzonej oceny stanu zdrowia ani szczegółów obrażeń.';
  return peopleReport(e)||'Nie ma osób poszkodowanych.';
 }
 if(/\b(dane do meldunku|caly meldunek|podaj wszystko)\b/.test(q))return [ewidReply('dane do meldunku',e,v),p?(peopleReport(e)||'Nie ma osób poszkodowanych.'):''].filter(Boolean).join(' ');
 if(/powierzch|metry|metrow|hektar|ile sie spalilo/.test(q))return (e.reconReport||'').match(/[^.!?]*(?:m²|m2|metr|hektar)[^.!?]*/i)?.[0]?.trim()||'Nie mamy jeszcze potwierdzonego pomiaru powierzchni.';
 const reply=ewidReply(q,e,v)||situationReply(q,e,v);
 if(reply)return reply.replace(/^(?:Lublin (?:998|98),?\s*tu [^.!]+[.!]\s*)/i,'').replace(/\s*Bez odbioru\.?$/i,'');
 if(/czesc|dzien dobry|witaj/.test(q))return 'Cześć, słucham. Jakich informacji potrzebujesz?';
 return 'Nie mam potwierdzonej informacji na ten temat. Możesz doprecyzować pytanie?';
}
function swdPhoneCommand(q){
 swdPhoneTick();
 if(q.op==='phoneService'){
  const e=events.find(e=>e.id===q.id&&e.status==='ACTIVE');
  if(!e||!Object.hasOwn(serviceTypes,q.service))throw Error('Wybierz aktywną kartę i służbę.');
  if(swdPhoneCalls.some(x=>x.id===e.id&&x.service===q.service&&['active','waiting','ringing'].includes(x.status)))throw Error('Połączenie jest już aktywne.');
  const label=serviceTypes[q.service][0];swdPhoneCalls.unshift({key:Date.now()+'-service-'+(++swdPhoneSequence),id:e.id,source:'service',service:q.service,label,status:'active',logs:[label+': Dzień dobry, słucham.']});swdPhoneCalls=swdPhoneCalls.filter((x,i)=>i<100||x.status!=='ended'||x.callback112&&!x.sent112);return;
 }
 const c=swdPhoneCalls.find(x=>x.key===q.key);
 if(!c)throw Error('Nie znaleziono połączenia.');
 if(c.source==='back112'&&!live112(c)&&q.op!=='phoneEnd')throw Error('Karta CPR nie jest już aktywna.');
 if(c.status==='active')phoneOwner(c,q);
 if(q.op==='phoneCancel813'){
  const e=events.find(a=>a.id===c.id);
  if(c.topic813!=='cancel'||c.status!=='active'||!e||e.status!=='ACTIVE'||e.firstArrived||e.vehicles.some(v=>v.phase==='ONSITE'))throw Error('Nie można odwołać dojazdu po dotarciu zastępu.');
  for(const v of e.vehicles)if(['TRAVEL','PREP'].includes(v.phase)&&!v.detachedReturn)recallVehicle(e,v);
  e.cancelDecision='odwołanie';e.resolution='Odwołane przez zgłaszającego';e.revision=(e.revision||0)+1;
  triggerEventFinishAndReturn(e);
  c.logs.push('SKKM: Odwołano dojazd.');c.status='ended';return;
 }
 if(q.op==='phonePass'||q.op==='phonePad'){
  if(c.status!=='active')throw Error('Rozmowa nieaktywna.');
  if(q.op==='phonePad')return createPadCard(c);
  if(!regional.present?.includes(q.text))throw Error('Dyżurny niedostępny.');
  c.owner=q.text;c.logs.push(getSimulationTimeOnly()+' Przekazano rozmowę → '+q.text);return;
 }
 if(q.op==='phoneAccept'){
  if(c.status!=='ringing')throw Error('Połączenie zostało już obsłużone.');
  phoneOwner(c,q);c.status='active';if(c.source==='ewid8')ewReceive8(events.find(x=>x.id===c.id),c);
  if(c.topic813==='pv'){
   const site=events.find(a=>a.id===c.id);
   if(site)site.ownerPV=true;
  }
  if(c.source==='back112'){
   c.received112=true;
   const event=events.find(x=>x.id===c.id);
   if(event){recordUpdate112(event,c);}
  }
  c.logs.push(c.label+': '+(c.opening|| (c.source==='monitoring'?'Dzień dobry, dzwonię w sprawie alarmu. Sprawdziliśmy obiekt, nie ma oznak pożaru ani innych zagrożeń.':'Słucham, w czym mogę pomóc?')));
 }else if(q.op==='phoneEnd'){
  if(c.source==='line112')end112(c);else if(['ringing','active'].includes(c.status))c.status='ended';
 }else if(q.op==='phoneMessage'){
  if(c.status!=='active')throw Error('Połączenie nie jest aktywne.');
  const text=String(q.text||'').trim();if(!text||text.length>2000)throw Error('Nieprawidłowa wiadomość.');
  const e=events.find(x=>x.id===c.id),v=e?.vehicles.find(x=>x.id===c.vehicle);
  const reply=specialPhoneReply(c,text,e)||(c.source==='station'?stationReply(c,text,e):c.source==='desk'?deskReply(c,text):c.source==='inspection'?inspectionReply(c):c.source==='witness'&&e?witnessReply(e,text):c.source==='incoming'&&e?incomingReply(c,text,e):c.source==='service'&&e?servicePhoneReply(text,e,c.service):c.source==='monitoring'&&e?monitoringPhoneReply(text,e):e&&v?swdPhoneAnswer(c,text,e,v):'Nie mam już dostępu do danych tego zdarzenia.');
  c.logs.push(getSimulationTimeOnly()+' SKKM: '+text,c.label+': '+reply);if(c.logs.length>100)c.logs.splice(1,2);
 }
}
function swdPhoneAction(op,c,text){
 return swdRequest({op,key:c.key,text}).catch(e=>alert(e.message));
}
function openSwdPhone(preferredKey){
 if(swdPhonePanel?.isConnected)swdPhonePanel.remove();const d=extraDialog('Połączenia telefoniczne – SKKM Lublin',840);swdPhonePanel=d;d.classList.add('phoneDesk');
 const list=document.createElement('div'),chat=document.createElement('pre'),input=document.createElement('input');chat.style.cssText='white-space:pre-wrap;background:#111;color:#ddd;padding:10px;height:220px;overflow:auto';input.style.width='75%';input.placeholder='Wpisz pytanie do zastępu';let key=preferredKey||swdPhoneCalls.find(c=>!c.radioOnly)?.key;
 const selected=()=>swdPhoneCalls.find(c=>c.key===key);
 const serviceSelect=document.createElement('select'),eventSelect=document.createElement('select');
 for(const [k,v] of Object.entries(serviceTypes))serviceSelect.add(new Option(v[0],k));
 function updateChoices(){
   const options=events.filter(e=>e.status==='ACTIVE').map(e=>[e.id,'ID '+e.id+' – '+getSafePlace(e)]);
   const snapshot=JSON.stringify(options);
   if(snapshot===eventSelect.snapshot)return;
   const before=eventSelect.value;eventSelect.snapshot=snapshot;eventSelect.replaceChildren();
   for(const [id,title] of options)eventSelect.add(new Option(title,id));
   if(options.some(([id])=>String(id)===before))eventSelect.value=before;
 }
 updateChoices();d.append(serviceSelect,eventSelect);extraButton(d,'Zadzwoń do służby',async()=>{if(!eventSelect.value)return alert('Brak aktywnych kart.');try{await swdRequest({op:'phoneService',id:Number(eventSelect.value),service:serviceSelect.value});history=false;search.value='';key=swdPhoneCalls.find(c=>c.id===Number(eventSelect.value)&&c.service===serviceSelect.value&&['active','waiting'].includes(c.status))?.key||key;d.refresh();}catch(e){alert(e.message);}});
 extraButton(d,'Oddzwoń do zgłaszającego',()=>callFromCard(Number(eventSelect.value)));
 const drafts=new Map();
 let history=!!preferredKey&&selected()?.status==='ended',shown;
 if(!preferredKey)key=null;
 function choose(k){key=k;history=selected()?.status==='ended';search.value='';d.refresh();}
 const controls=phoneControls(d,eventSelect,choose);
 const box=(parent,cls)=>{const x=document.createElement('div');x.className=cls;parent.append(x);return x;};
 const grid=box(d,'phoneGrid'),side=box(grid,'phoneSide'),tabs=box(side,'phoneTabs');
 function switchTab(old){history=old;key=null;search.value='';d.refresh();}
 const live=extraButton(tabs,'Bieżące',()=>switchTab(false)),past=extraButton(tabs,'Historia',()=>switchTab(true));
 const search=document.createElement('input');search.placeholder='Szukaj po adresie, nazwie lub ID';search.type='search';side.append(search);
 search.oninput=()=>{key=null;d.refresh();};
 const rows=box(side,'phoneRows'),panel=box(grid,'phonePanel'),title=box(panel,'phoneTitle');
 input.placeholder='Wpisz wiadomość';panel.append(list,chat,input);
 const send=extraButton(panel,'Wyślij',()=>{const c=selected(),q=input.value.trim();if(!c||c.status!=='active'||!q)return;input.value='';swdPhoneAction('phoneMessage',c,q);});
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send.click();}};
 extraButton(d,'Minimalizuj',()=>d.remove());
 const info=x=>{
  const event=x.id!=null&&events.find(e=>e.id===x.id);
  return [x.id!=null?'ID '+x.id:'',x.place||(event?getSafePlace(event):''),x.owner].filter(Boolean).join(' • ');
 };
 const priority={ringing:0,active:1,waiting:2,ended:3};
 d.refresh=()=>{
  updateChoices();
  const all=swdPhoneCalls.filter(x=>!x.radioOnly),old=all.filter(x=>x.status==='ended'),current=all.filter(x=>x.status!=='ended').sort((a,b)=>priority[a.status]-priority[b.status]);
  const ringing=current.filter(x=>x.status==='ringing').length;
  live.textContent='Bieżące ('+current.length+')'+(ringing?' • Dzwoni '+ringing:'');
  live.style.color=ringing?'#af1306':'#082565';past.textContent='Historia ('+old.length+')';
  live.disabled=!history&&!search.value;past.disabled=history&&!search.value;
  const query=normalizeRadioText(search.value);
  const items=(history?old:current).filter(x=>!query||normalizeRadioText([x.label,x.time,info(x)].join(' ')).includes(query));
  if(!items.includes(selected()))key=items[0]?.key;
  const c=selected();
  if(shown!==key){
    if(shown)drafts.set(shown,input.value);
    shown=key;input.value=drafts.get(key)||'';
  }
  const pos=rows.scrollTop;rows.replaceChildren();list.replaceChildren();
  if(!items.length)rows.textContent=query?'Brak wyników.':history?'Historia jest pusta.':'Brak bieżących połączeń.';
  for(const x of items){
   const b=extraButton(rows,'',()=>{key=x.key;d.refresh();});
   b.dataset.state=x.status;b.setAttribute('aria-pressed',String(x===c));
   const status=x.missed?'Nieodebrane':{waiting:'Łączenie',ringing:'Dzwoni',active:'Rozmowa',ended:'Zakończono'}[x.status];
   box(b,'phoneMeta').textContent=[x.time,status].filter(Boolean).join(' • ');
   box(b,'phoneName').textContent=x.label;box(b,'phoneInfo').textContent=info(x);
  }
  rows.scrollTop=pos;
  title.textContent=c?[c.label,info(c)].filter(Boolean).join(' | '):'Telefon SKKM';
  if(c?.id!=null&&Array.from(eventSelect.options).some(o=>o.value===String(c.id))&&d.lastCall!==key)eventSelect.value=c.id;
  d.lastCall=key;
  if(c?.topic==='kw')extraButton(list,'Inspekcja JRG',kwPanel);
  if(c?.source==='inspection')extraButton(list,'Digitex • Inspekcje',inspectionPanel);
  if(c?.status==='ringing')extraButton(list,'Odbierz',()=>swdPhoneAction('phoneAccept',c));
  if(c&&['ringing','active'].includes(c.status))extraButton(list,c.status==='ringing'?'Odrzuć połączenie':'Zakończ rozmowę',()=>swdPhoneAction('phoneEnd',c));
  if(c?.source==='line112'&&currentCPRData?.id===c.ref112)extraButton(list,'Odrzuć zgłoszenie',()=>{if(currentCPRData?.id===c.ref112)closeCPR(false);});
  controls(list,c);phoneExtras(list,c);refreshLog(chat,c?.logs.join('\n')|| (c?.status==='ringing'?'Połączenie przychodzące.':'Brak rozmowy.'));
  input.disabled=send.disabled=c?.status!=='active';
 };d.refresh();
}


const EVENT_FLAGS=["Do wiadomości KG", "Do wiadomości KW", "Doskonalenie kierowców", "Działania międzynarodowe", "Epizootie", "Ewakuacja osób", "GIOŚ / WIOŚ", "HNS", "IZRM", "Koronawirus", "Koronawirus-szczepienia-dowóz", "Koronawirus-szczepienia-informowanie", "Koronawirus-szczepienia-pomoc", "Kwarantanna", "LPR_169.000", "LPR_KSWL", "Nieprzejezdność DK/A", "Obiekt gospodarczy", "Obiekt mieszkalny", "Obiekty sakralne / Zabytki", "Ofiara śmiertelna", "Osoba ranna", "Osunięcie gruntu", "Placówka dyplomatyczna", "Plama oleju", "Pomoc innym służbom", "Pomoc Policji", "Pomoc PRM", "Pompowanie wody", "Pożar lasu", "Pożar pól", "Pożar trawy", "Pożar wysypisk śmieci", "Przybory wód", "Silne wiatry", "Substancja biologiczna", "Substancja chemiczna", "Substancja radiologiczna (materiał promieniotwórczy)", "Tlenek węgla", "Udział dronów", "Udział psów ratowniczych", "Udział śmigłowców / samolotów", "Umacnianie wałów", "Usuwanie owadów", "Usuwanie sopli, nawisów śnieżnych", "Uszkodzony dach", "VIP/SOP", "Wiatrołomy", "Wycięcie drzewa lub krzewu", "Wyjazd poza granice kraju", "Wyjazd poza powiat", "Wyjazd poza województwo", "Wypadek pojazdu OSP", "Wypadek pojazdu PSP", "Wypadek ratownika", "Zabezpieczenie imprezy masowej", "Zabezpieczenie lądowania", "Zdarzenie charakterystyczne", "Zdarzenia długotrwałe", "ZDR / ZZR", "Zerwany dach", "Pomoc - Ukraina", "Działania ODRA", "Szczepimy Się z OSP", "Rozpoznanie obiektu", "Lodowisko", "Wspólne patrole", "Wypoczynek", "IE2023", "KSWSiA", "MARSZ ŻYWYCH"];
function validatedEventFlags(flags){return EVENT_FLAGS.filter(f=>Array.isArray(flags)&&flags.includes(f));}
function setEventFlags(flags){
 const root=document.getElementById('event-flags');if(!root)return;
 if(!root.children.length)for(const flag of EVENT_FLAGS){const label=document.createElement('label'), box=document.createElement('input');box.type='checkbox';box.value=flag;label.append(box,document.createTextNode(' '+flag));root.append(label);}
 const set=new Set(validatedEventFlags(flags));for(const box of root.querySelectorAll('input'))box.checked=set.has(box.value);root.scrollTop=0;
}
function readEventFlags(){return validatedEventFlags([...document.querySelectorAll('#event-flags input:checked')].map(b=>b.value));}
function setupJrgMapLayer(){
 if(currentCountyId!=='lubelski')return;
 const names=COUNTY_PROFILES.lubelski.jrgList;
 const colors=['#27f48d','#28d6e0','#a3d666','#a314e0','#28d6e0','#a3d666'];
 const attribution='<a href="https://abakus.net.pl/oferta/serwer-abakusosm" target="_blank" rel="noopener">AbakusOSM</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>';
 const bounds=[[50.75,21.95],[51.48,23.05]], cityBounds=[[51.1,22.4],[51.34,22.72]];
 const large=L.imageOverlay('jrg-map-county.png?v=8.10.5',bounds,{attribution});
 const cut=L.imageOverlay('jrg-map-county-cut.png?v=8.10.5',bounds,{attribution});
 const city=L.imageOverlay('jrg-map-city.png?v=8.10.5',cityBounds,{attribution});
 const layer=L.layerGroup([large]);
 const detail=()=>{const high=leafletMap.getZoom()>=12;if(high===layer.hasLayer(city))return;layer.clearLayers();if(high){layer.addLayer(cut);layer.addLayer(city);}else layer.addLayer(large);};
 leafletMap.on('zoomend',detail);detail();
 const legend=L.control({position:'bottomleft'});
 let status;
 legend.onAdd=()=>{const el=L.DomUtil.create('div','jrg-map-legend');L.DomEvent.disableClickPropagation(el);const title=document.createElement('b');title.textContent='Rejony JRG – AbakusOSM';el.append(title);
 for(const [i,name] of names.entries()){const row=document.createElement('div'),square=document.createElement('span');square.style.cssText='display:inline-block;width:11px;height:11px;margin-right:5px;background:'+colors[i]+';border:1px solid #777';row.append(square,name);el.append(row);}
 const source=document.createElement('small');source.textContent='AbakusOSM, stan 18.12.2026. Granice rastrowe.';el.append(source);
 status=document.createElement('small');status.setAttribute('role','status');el.append(status);
 const fit=document.createElement('button');fit.type='button';fit.textContent='Pokaż cały powiat';fit.onclick=()=>leafletMap.fitBounds([[50.75,21.95],[51.48,23.05]],{padding:[15,15]});el.append(fit);
 return el;};
 installView(layer);
 for(const image of [large,cut,city])image.on('error',()=>{if(status)status.textContent='Brak lokalnego obrazu rejonów. Sprawdź pliki aktualizacji.';});
 leafletMap.on('overlayadd',e=>{if(e.layer===layer)legend.addTo(leafletMap);});
 leafletMap.on('overlayremove',e=>{if(e.layer===layer)legend.remove();});
 legend.addTo(leafletMap);layer.addTo(leafletMap);
}
function recallVehicle(ev,v,channel=null,order=null){
 if(v?.run90){const m=v.run90;const path=m.back?m.path.slice(Math.floor((m.path.length-1)*(1-m.left/m.total))):m.fill?ev.flow90.path.slice().reverse():m.path.slice(0,1+Math.floor((m.path.length-1)*(1-m.left/m.total))).reverse();v.returnGeometry=path.concat(v.returnGeometry||[]);v.returnTime=v.returnRouteSeconds=(v.returnRouteSeconds||1)+(m.back?m.left:m.fill?ev.flow90.sec:m.total-m.left);v.travelGeometry=v.returnGeometry.slice().reverse();v.baseRouteSeconds=v.returnRouteSeconds;delete v.run90}
 if(!ev||!v||!['PREP','TRAVEL','ONSITE'].includes(v.phase)||v.detachedReturn)return false;
 const base=[...unitsPSP,...unitsOSP].find(u=>u.name===v.unitName)?.vehicles.find(x=>x.id===v.id);
 const pzr=getActivePzrForVehicle(v.id), home=unitExactLocations[v.unitName];
 const target=v.recalledReturnTarget||((pzr&&pzr!==ev)?{lat:pzr.lat,lng:pzr.lng,label:'PZR '+pzr.city}:home);
 if(order!==false&&v.phase==='TRAVEL')v.recall6=true;
 if(v.phase==='PREP'){
   delete v.wait88;delete v.check88;cancelAlert83(v);if(v.alert83)v.alert83.cancelled=true;
   if(ospDispatchQuestions.get(v.unitName)?.v===v)ospDispatchQuestions.delete(v.unitName);
   v.phase='DONE';v.returnTime=0;v.prepTime=0;v.cancelledDispatch=true;if(base&&!withdrawn(base))base.status=pzr&&pzr!==ev?'yellow':'green';
   finishEremiza(ev,v,false);
   for(const r of eremizaRecords)if(r.event===ev.id&&r.vehicle===v.id&&r.status==='Brak wyjazdu')r.status='Odwołano alarmowanie';
   persistEremiza();
 }else{
   const path=v.travelGeometry||[], progress=Math.max(0,Math.min(1,1-(Number(v.travelTime)||0)/Math.max(1,Number(v.baseRouteSeconds)||1)));
   const at=v.phase==='ONSITE'?1:progress, index=at*Math.max(0,path.length-1), n=Math.floor(index);
   const p=path[n], next=path[Math.min(n+1,path.length-1)], held=v.delayPlan?.rail&&v.delayPlan.sent&&!v.delayPlan.cleared?v.delayPlan.point:null;
   const point=x=>Array.isArray(x)?x:[x?.lat,x?.lng];
   const origin=held||(p&&next?p.map((x,i)=>x+(next[i]-x)*(index-n)):v.phase==='ONSITE'?destination22(ev,v):ev.road822?current22(ev,v):point(v.travelOrigin||target||home));
   if(!origin.every(Number.isFinite)||!target||![target.lat,target.lng].every(Number.isFinite))throw Error('Brak pozycji zastępu lub bazy.');
   pass88(ev,v);v.phase='RETURN';v.detachedReturn=true;v.returnOrigin=origin;v.recalledReturnTarget=target;v.returnDestinationLabel=target.label||'jednostki '+v.unitName;
   const startsAtTarget=path.length>1&&haversineKm(...path[0],target.lat,target.lng)<.1;
   if(path.length>1&&!held){v.recallOutboundTail=[origin,...path.slice(n+1)];v.recallFullRoute=startsAtTarget?[...path]:v.returnGeometry?.length>1?[...v.returnGeometry].reverse():[];v.recallOriginalSeconds=startsAtTarget?v.baseRouteSeconds:v.returnRouteSeconds;}
   v.returnGeometry=startsAtTarget&&!held?[origin,...path.slice(0,n+1).reverse()]:[origin];
   if(v.returnGeometry.length===1&&haversineKm(...origin,target.lat,target.lng)<.015)v.returnGeometry.push(origin);
   v.returnRouteSeconds=v.returnTime=Math.max(1,Math.ceil((v.baseRouteSeconds||1)*at));
   delete v.delayPlan;v.travelTime=0;
   if(base&&!withdrawn(base))base.status='orange';stampEremiza(ev,v,'finish');
 }
 ev.revision=(ev.revision||0)+1;
 cancelAlert83(v);if(order===false||v.awaitAlarm)return true;
 const command=order||(v.phase==='RETURN'?'Odwołuję dyspozycję, zawracajcie do jednostki lub na PZR.':'Odwołuję alarm, pozostańcie w jednostce.');
 const reply=v.phase==='RETURN'?'Przyjąłem, zawracamy.':isOspVehicleEntry(v)?'Przyjąłem odwołanie, zastęp zostaje w remizie.':'Przyjąłem, pozostajemy w jednostce.';
 if(channel){
   (channel.radioLogs ||= []).push('<div style="color:#00ffff">['+getSimulationTimeOnly()+'] '+currentCountyCallsign+' ➔ '+v.id+'<br>'+command.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</div>');
   channel.radioLogs.push('<div style="color:#ffcc00">['+getSimulationTimeOnly()+'] '+v.id+' ➔ '+currentCountyCallsign+'<br>'+reply+'</div>');
   audioMotorola.play().catch(()=>{});
 }else{
   logToMainRadio(currentCountyCallsign+' ➔ '+v.id,command,'#00ffff',false);
   logToMainRadio(v.id+' ➔ '+currentCountyCallsign,reply,'#ffcc00',true);
 }
 return true;
}
async function requestRecall(eventId,vehicleId){
 if(!confirm('Odwołać zastęp '+vehicleId+'?'))return;
 try{await swdRequest({op:'recall',id:eventId,vehicle:vehicleId});}catch(e){alert(e.message);}
}
function initDevicesMenu(){
 const root=document.getElementById('menu-devices'),toggle=document.getElementById('menu-devices-toggle'),menu=document.getElementById('devices-popup'),dsp=document.getElementById('menu-dsp');
 if(!root||!toggle||!menu||!dsp)return;
 root.onclick=null;
 const close=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false');};
 toggle.onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden));};
 dsp.onclick=e=>{e.stopPropagation();close();openDspPanel();};
 for(const [id,n] of [['panel90',0],['desk90',1]])document.getElementById(id).onclick=e=>{e.stopPropagation();close();desk90(n)};
 document.addEventListener('click',e=>{if(!root.contains(e.target))close();});
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){close();toggle.focus();}});
}
function openDspPanel(){
 if(document.getElementById('dsp-panel'))return;
 const d=extraDialog('DSP – test alarmowania OSP',650);d.id='dsp-panel';
 const info=document.createElement('div');info.textContent='Wybierz jednostki do testu. Każdy selekt jest odtwarzany lokalnie, bez alarmowania jednostek.';d.append(info);
 const input=document.createElement('input');input.placeholder='Szukaj jednostki OSP…';input.className='dsp-search';d.append(input);
 const units=sortedOspUnits(unitsOSP),selected=new Set();
 const controls=document.createElement('div');controls.className='dsp-controls';d.append(controls);
 const list=document.createElement('div');list.className='dsp-list';
 const count=document.createElement('span');count.className='dsp-count';
 const status=document.createElement('div');status.className='dsp-status';status.setAttribute('role','status');
 let testAudio=null,runId=0;
 const stop=()=>{runId++;if(testAudio){testAudio.onended=null;testAudio.onerror=null;testAudio.pause();testAudio.currentTime=0;testAudio=null;}status.textContent='Test zatrzymany.';};
 d.stopTest=stop;d.addEventListener('cancel',stop);d.addEventListener('close',stop);
 const sync=()=>{count.textContent='Zaznaczono: '+selected.size+' / '+units.length;play.disabled=!selected.size;};
 const render=()=>{
  list.replaceChildren();
  for(const u of units){
   if(!normalizeRadioText(u.name).includes(normalizeRadioText(input.value)))continue;
   const label=document.createElement('label');label.className='dsp-unit';
   const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(u.name);cb.value=u.name;
   cb.onchange=()=>{if(cb.checked)selected.add(u.name);else selected.delete(u.name);sync();};
   label.append(cb,document.createTextNode(u.name));list.append(label);
  }
  sync();
 };
 extraButton(controls,'Zaznacz wszystkie',()=>{for(const u of units)selected.add(u.name);render();});
 extraButton(controls,'Odznacz wszystkie',()=>{selected.clear();render();});controls.append(count);
 d.append(list,status);
 const actions=document.createElement('div');actions.className='dsp-controls';d.append(actions);
 const play=extraButton(actions,'Uruchom test',()=>{
  stop();
  const queue=units.filter(u=>selected.has(u.name)),id=runId;
  let index=0;
  const next=()=>{
   if(id!==runId||!d.isConnected)return;
   if(index===queue.length){testAudio=null;status.textContent='Zakończono test: '+queue.length+' jednostek.';return;}
   const u=queue[index++],src=ospSelectFile(u);
   status.textContent='Odtwarzanie '+index+' / '+queue.length+': '+u.name;
   const clip=new Audio(src);testAudio=clip;
   clip.onended=()=>{if(id===runId&&testAudio===clip)next();};
   const failed=()=>{if(id===runId){stop();status.textContent='Nie udało się odtworzyć dźwięku: '+u.name;}};
   clip.onerror=failed;
   clip.play().catch(failed);
  };
  next();
 });
 extraButton(actions,'Stop',stop);extraButton(actions,'Zamknij',()=>{stop();d.remove();});
 input.oninput=render;render();
}
let communicatorLogs=[], communicatorPanel=null;
function communicatorAdd(sender,recipient,text){
 communicatorLogs.push({sender,recipient,text,time:getSimulationTimeOnly()});if(communicatorLogs.length>200)communicatorLogs.splice(0,communicatorLogs.length-200);
}
function openCommunicator(){
 if(communicatorPanel?.isConnected)communicatorPanel.remove();
 const d=extraDialog('Komunikator służbowy – symulator',700);communicatorPanel=d;
 const recipient=document.createElement('select');for(const name of ['Dyspozytorzy','SKKW',...unitsPSP.filter(u=>/^JRG/.test(u.name)).map(u=>u.name)])recipient.add(new Option(name,name));d.append(recipient);
 const logs=document.createElement('pre');logs.style.cssText='height:260px;overflow:auto;white-space:pre-wrap;background:white;border:1px solid #aaa;padding:8px';d.append(logs);
 const hint=document.createElement('div');hint.textContent='Dyspozycja do PA: „wyjazd 302-21 do karty 12” lub „zawróć 302-21”. Podaj dokładny kryptonim i ID zapisanej karty.';d.append(hint);
 const input=document.createElement('input');input.placeholder='Wpisz wiadomość';input.maxLength=1000;input.style.width='78%';d.append(input);
 const send=extraButton(d,'Wyślij',async()=>{const value=input.value.trim();if(!value)return;send.disabled=true;try{await swdRequest({op:'communicator',recipient:recipient.value,text:value});input.value='';}catch(e){alert(e.message);}finally{send.disabled=false;}});
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send.click();}};
 extraButton(d,'Zamknij',()=>d.remove());d.refresh=()=>{const wasBottom=logs.scrollHeight-logs.scrollTop-logs.clientHeight<25;refreshLog(logs,communicatorLogs.map(m=>'['+m.time+'] '+m.sender+' → '+m.recipient+'\n'+m.text).join('\n\n'),false,wasBottom);};d.refresh();
}
function monitoringCall(e){
 return !!e.monitoringAlarm||/\bmonitoring\w*|\bssp\b/.test(normalizeRadioText(e.desc+' '+e.subtype));
}
function isLandingCall(e){
 return !monitoringCall(e)&&landing([e.desc,e.subtype].join(' '));
}
function firstEnRouteQuestion(ev,v){
 if(v.check88||v.address6||v.depart6&&Date.now()-v.depart6<6000||ev.enRouteQuestionChecked||ev.firstArrived||ev.plannedOuting||ev.regionalTrip||ev.type==='PZR'||v.detachedReturn||v.travelTime<10)return;
 ev.enRouteQuestionChecked=true;if(Math.random()>.35)return;
 const variants=monitoringCall(ev)?['Czy obsługa obiektu potwierdziła zagrożenie?','Która strefa jest w alarmie?','Czy trwa ewakuacja obiektu?']:isLandingCall(ev)?['Potwierdź, chodzi tylko o zabezpieczenie lądowiska dla LPR?','Czy jest już ustalone miejsce lądowania śmigłowca?']:['Czy są jakieś dodatkowe informacje do zgłoszenia?','Czy zgłaszający wspominał o osobach zagrożonych?','Czy wpłynęło coś nowego od CPR?'];
 const flat=apartment83(ev);
 const askFlat=flat!==''||/blok|wielorodzinn|kamienic|mieszkaniu/.test(normalizeRadioText(ev.desc));
 const topic88=/zadym|dym/i.test(ev.desc)?'zadymieniu':/koliz|wypad|zderz/i.test(ev.desc)?'wypadku':/pożar|pali się/i.test(ev.desc)?'pożarze':'zgłoszeniu';
 if(!monitoringCall(ev)&&!isLandingCall(ev))variants.push('Coś więcej wiadomo o tym '+topic88+'?','Masz coś jeszcze o tym '+topic88+'?');
 const question=askFlat&&!monitoringCall(ev)&&!isLandingCall(ev)&&(!flat.includes('lokal')||!/piętro|parter/.test(flat))?(!flat.includes('lokal')?'Masz numer mieszkania? Jeśli nie, ustal chociaż piętro.':'Ustaliliście, na którym piętrze jest ten lokal?'):variants[Math.floor(Math.random()*variants.length)];
 ev.enRouteQuestion={vehicleId:v.id,askedAt:Date.now(),question,flat83:/piętro|piętrze/.test(question)};
 logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,sk88(label88(v))+question,'#ffcc00',true,true);
}
function startOverhaul(ev){
 if(ev.finding||ev.overhaul||ev.type!=='P'||ev.falseAlarmDetected||ev.monitoringAlarm||ev.plannedOuting||!/budyn|mieszkan|hal[aię]|magazyn|las|stod|poddasz|kamienic|dach|gospodarcz/i.test(ev.desc+' '+ev.subtype))return false;
 let v=ev.vehicles.find(v=>v.phase==='ONSITE'&&v.id===ev.kdrVehicleId)||ev.vehicles.find(v=>v.phase==='ONSITE');if(!v)return false;
 if(ev.reinforcement){
    if(/Nadal|czekamy/.test(reinforcementStatus(ev)))incidentUpdate(ev,v,'Sytuacja opanowana, wycofuję prośbę o dodatkowe wsparcie.',currentCountyCallsign,true);
    delete ev.reinforcement;ev.developmentReport='Pożar zlokalizowany, trwa dogaszanie.';
 }
 if(ev.second89==='active')ev.second89='out';
 ev.overhaul=true;
 releaseSurplus(ev);
 const guard=guardCrew(atScene(ev));
 if(!ev.releasedStage&&guard&&!ev.people?.critical&&atScene(ev).length>1&&Math.random()<.35)leaveGuard(ev,guard,'Pożar zlokalizowany. Dogaszanie przejmuje OSP.');
 v=incidentLead(ev)||v;
 ev.remainingSeconds=45+Math.floor(Math.random()*76);incidentUpdate(ev,v,'Pożar zlokalizowany. Przechodzimy do dogaszania i kontroli pogorzeliska.',currentCountyCallsign,true);return true;
}
function monitoringCallback(ev){
 if(!ev.monitoringAlarm||ev.monitoringCallbackChecked||ev.status!=='ACTIVE')return;
 if(!ev.falseAlarmCandidate){
   ev.monitoringCallbackChecked=true;
   const call=operationalPhone('monitoring','Obsługa obiektu – '+ev.city,monitorText8(ev.monitor8||monitor8(ev))+'. Alarm również z czujki '+((ev.monitor8||monitor8(ev)).sensor+1)+'. Widać dym.',ev.id);
   call.status='waiting';call.ringAt=Date.now()+15000;return;
 }
 ev.monitoringCallbackChecked=true;if(Math.random()>.55)return;
 swdPhoneCalls.unshift({key:Date.now()+'-monitor-'+ev.id,id:ev.id,source:'monitoring',label:'Obsługa obiektu – '+ev.city,status:'waiting',ringAt:Date.now()+10000+Math.random()*20000,logs:[]});
}
function renderPlannedMapMarkers(put){
 for(const p of plannedOutings){
 if(!['departed','returning'].includes(p.state)||p.arrived&&p.state==='departed'&&p.kind!=='zajęcia sportowe'||p.geometry?.length<2)continue;
 const returning=p.state==='returning', path=returning?[...p.geometry].reverse():p.geometry;
 const t=Math.max(0,Math.min(1,(simClockSeconds-(returning?p.endGame:p.departGame))/Math.max(1,p.routeTicks*12))), at=t*(path.length-1), i=Math.floor(at), a=path[i], b=path[Math.min(i+1,path.length-1)];
 const pos=a.map((n,j)=>n+(b[j]-n)*(at-i));
 const marker=L.marker(pos,{icon:L.divIcon({className:'',html:'<div style="transform:translate(-50%,-50%);background:#20844a;color:#000000;text-shadow:-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff;border:2px solid #155724;border-radius:12px;padding:2px 8px;white-space:nowrap;font-weight:bold;font-size:11px">🚒 '+(p.callSign||p.vehicleId)+' ('+(returning?'Powrót':p.kind)+')</div>',iconSize:[0,0],iconAnchor:[0,0]})});
 put('planned:'+p.id,marker);
 }
}


function monitoringPhoneReply(text,ev){
 const m=ev.monitor8||monitor8(ev);
 if(/stref|czuj|kondygn|pietr|lokaliza|firma|wjazd|ktoredy/.test(normalizeRadioText(text)))return monitorText8(m)+'. '+m.entry+(ev.falseAlarmCandidate?'':' Alarm również z czujki '+(m.sensor+1)+'.');
 if(!ev.falseAlarmCandidate)return 'Kolejne czujki zgłaszają alarm. Widać dym, '+getSafePlace(ev)+'.';
 const q=normalizeRadioText(text);
 if(/adres|gdzie|obiekt/.test(q))return 'Chodzi o obiekt pod adresem '+getSafePlace(ev)+'.';
 if(/przycz|czuj|dlaczego/.test(q))return 'Nie znamy jeszcze przyczyny zadziałania czujki. Brak widocznych oznak zagrożenia.';
 if(/osob|rann|ewaku/.test(q))return 'Nie ma osób poszkodowanych ani potrzeby ewakuacji.';
 if(/dziek|przyjal/.test(q))return 'Dziękuję za przyjęcie zgłoszenia.';
 return 'Potwierdzam, obsługa sprawdziła obiekt. Nie obserwujemy zagrożenia; pozostajemy na miejscu do przyjazdu PSP.';
}
async function createPspOuting(){
 if(planningBusy||plannedOutings.some(p=>p.unit.startsWith('JRG')&&['scheduled','departed','returning'].includes(p.state)))return;
 planningBusy=true;
 try{
 const pickup=Math.random()<.25;
 const kind=pickup?'odbiór sprzętu':'tankowanie pojazdu';
 const pool=unitsPSP.filter(u=>staffLimit(u)&&unitExactLocations[u.name]&&
    (pickup||staffFree(u.name)>=5)).flatMap(u=>u.vehicles.filter(v=>
    !withdrawn(v)&&!gearKind(v)&&v.status==='green'&&
    (pickup?pickupCallsign(v):/^G(?:C|L)?BA/i.test(v.name))&&
    staffCrew(v)<=staffFree(u.name)&&!isVehicleInCombatAction(v.id)&&!getReturningVehicleState(v.id)
 ).map(v=>({u,v})));
 if(!pool.length)return;
 const {u,v}=pool[Math.floor(Math.random()*pool.length)],loc=unitExactLocations[u.name];
 const callSign=pickup?pickupCallsign(v):'';
 const site=localOutingSite(u,pickup);
 if(!site)return;
 const {city,street,venue,lat,lng}=site;
 const route=await getRoadRouting(loc.lat,loc.lng,lat,lng,true);
 if(route.coordinates?.length<2||!route.coordinates?.length||v.status!=='green'||isVehicleInCombatAction(v.id)||staffCrew(v)>staffFree(u.name))return;
 const ticks=Math.max(2,Math.round(route.durationSec)),depart=simClockSeconds+24,arrive=depart+ticks*12;
 plannedOutings.push({id:'plan-'+simClockSeconds+'-'+v.id,kind,callSign,city,street,venue,unit:u.name,vehicleId:v.id,lat,lng,departGame:depart,arriveGame:arrive,endGame:arrive+600,routeTicks:ticks,geometry:route.coordinates,state:'scheduled'});
 }finally{planningBusy=false;}
}


let routineRadioAt=0, routineShift=null;
function routineRadioTick(){
 if(currentCountyId==="opolski")return;
 const shift=Math.floor((simClockSeconds-28800)/86400);
 if(routineShift===null)routineShift=shift;
 else if(routineShift!==shift){routineShift=shift;logToMainRadio('SKKM','Godzina 08:00, przekazanie służby. Zmiana '+['I','II','III'][staffShift()]+'. Trwające dyspozycje pozostają w mocy.','#ffcc00',false);}
 const now=Date.now();
 if(!routineRadioAt){routineRadioAt=now+(12+Math.random()*12)*60000;return;}
 if(now<routineRadioAt)return;
 routineRadioAt=now+(12+Math.random()*12)*60000;
 const choices=unitsPSP.filter(u=>/^JRG/.test(u.name)&&u.vehicles.some(v=>!withdrawn(v)&&v.status==='green'&&!gearKind(v)));
 if(!choices.length)return;const u=choices[Math.floor(Math.random()*choices.length)],v=u.vehicles.find(v=>!withdrawn(v)&&v.status==='green'&&!gearKind(v));
 logToMainRadio(v.id+' ➔ '+currentCountyCallsign,'Próba łączności ze stanowiskiem, jak mnie odbieracie?','#ffcc00',true);
}


function servicePhoneReply(text,e,k){
 const info=serviceInfo(text,e,k);if(info)return info;
 const q=normalizeRadioText(text), log=e.serviceLog?.find(r=>r.key===k&&!r.end);
 if(/powiadom|dysponuj|prosze o przyjazd|potrzebujemy|wyslij/.test(q)){ if(e.status!=='ACTIVE')return 'Zdarzenie jest już zakończone.';e.services={...e.services,[k]:true};updateServices(e);e.revision=(e.revision||0)+1;return 'Przyjąłem zgłoszenie dotyczące '+getSafePlace(e)+'. Przekazuję dyspozycję.'; }
 if(/dojazd|kiedy|ile|gdzie|status|jestescie/.test(q))return e.serviceArrivals?.[k]?'Jesteśmy już na miejscu.':log?'Jesteśmy zadysponowani, dojazd w toku.':'Nie otrzymaliśmy jeszcze dyspozycji do tej karty.';
 if(/adres|miejsce/.test(q))return 'Karta nr '+e.id+', '+getSafePlace(e)+'.';
 if(/dziek|przyjal/.test(q))return 'Przyjąłem, dziękuję.';
 return 'Potwierdzam kontakt w sprawie karty '+e.id+'. Proszę o szczegóły.';
}
let lastCrewOwnReport=0;
function returningCrewReport(ev,v){
 if(v.roadStop||gearKind(v)||v.ownReportChecked||v.returnTime<10||v.returnTime>v.returnRouteSeconds*.65||ev.plannedOuting||ev.regionalTrip)return;
 v.ownReportChecked=true;if(Math.random()>.015||Date.now()-lastCrewOwnReport<15*60000||v.returnGeometry?.length<2)return;
 const p=getVehicleCurrentCoords(v.id,v.unitName);
 if(!p)return;
 const near=Object.keys(gpsCoords).map(city=>({city,d:haversineKm(...p,...gpsCoords[city])})).sort((a,b)=>a.d-b.d).slice(0,5);
 if(!near.some(x=>x.city==='Lublin')&&haversineKm(...p,51.2465,22.5684)<12)near.push({city:'Lublin'});
 let closest=null;for(const {city} of near)for(const row of PRG_ADDRESS_DATA[city]||[]){const d=haversineKm(...p,row[2],row[3]);if(d<.12&&(!closest||d<closest.d))closest={city,row,d};}
 if(!closest)return;
 lastCrewOwnReport=Date.now();
 const place={city:closest.city,street:prgAddress(closest.row)};
 const cases=[
   ['Złamany konar leży w poprzek prawego pasa.','Ruch odbywa się wahadłowo.','Potrzebujemy piły.'],
   ['Na jezdni leżą deski, prawdopodobnie spadły z przyczepy.','Jeden pas jest zajęty.','Poradzimy sobie własnymi siłami.'],
   ['Drzewo przewróciło się na drogę.','Oba pasy są zablokowane.','Prosimy o drugi zastęp z piłami i Policję do organizacji ruchu.'],
   ['Na zakręcie rozsypał się żwir.','Samochody zwalniają, przejazd jest utrudniony.','Prosimy o powiadomienie zarządcy drogi.']
 ];
 const [detail,traffic,need]=cases[Math.floor(Math.random()*cases.length)];
 v.roadStop={point:p,place:formatEventListPlace(place),detail,traffic,need};
 logToMainRadio(v.id+' ➔ '+currentCountyCallsign,'Przerwaliśmy powrót w rejonie '+v.roadStop.place+'. '+detail+' Zabezpieczamy miejsce. Prosimy o kartę i dyspozycję.','#ffcc00',true,true);
}
function roadStopAnswer(v,q,question){
 const r=v.roadStop;
 if(!r)return;
 if(!question&&!/\b(nie|czy|mozna|mozemy|jak|kiedy|gdzie)\b/.test(q)&&/\b(wracajcie|wracaj|wroccie|wroc|powrot do (?:bazy|koszar|jednostki|remizy)|kontynuujcie powrot|jedzcie dalej|mozecie wracac|wznowcie powrot)\b/.test(q)){
   delete v.roadStop;
   return 'Przyjąłem, wznawiamy powrót.';
 }
 if(isCrewRadioQuestion(q))return crewRadioReply(v);
 if(/gdzie|adres|lokaliz|pozycj/.test(q))return 'Stoimy w rejonie '+r.place+'. '+r.detail;
 if(/poszkod|rann|ucierp|osob/.test(q))return 'Nie widzimy osób poszkodowanych ani uszkodzonych pojazdów.';
 if(/potrzeb|pomoc|wspar|doslac|sily|wystarcz/.test(q))return r.need;
 if(/przejezd|przejazd|ruch|zablok/.test(q))return r.traffic;
 if(/czekaj|pozostan|zostancie|zabezpiecz|zostaj|zaczekaj/.test(q))return 'Przyjąłem, pozostajemy na miejscu i zabezpieczamy drogę.';
 if(/kart|dyspon/.test(q))return 'Stoimy przy przeszkodzie. Czekamy na przypisanie do karty.';
 return r.detail+' '+r.traffic+' Nie widzimy poszkodowanych. '+r.need;
}

// SiS na karcie, bez odwołanych pojazdów i sprzętu przewożonego przez zastęp.
function radioFacts(q,e,v){
 const details=extendedRadioFacts(q,e,v);if(details)return details;
 const active=(e.vehicles||[]).filter(x=>!x.awaitAlarm&&!x.detachedReturn&&!x.cancelledDispatch&&!x.refusalReason&&!gearKind(x)&&['ONSITE','TRAVEL','PREP'].includes(x.phase));
 const onsite=active.filter(x=>x.phase==='ONSITE'), travel=active.filter(x=>x.phase==='TRAVEL'), prep=active.filter(x=>x.phase==='PREP');
 if(/ile.{0,30}zastep.{0,30}(?:potrzeb|doslac|dodyspon|wyslac)|ile.{0,30}(?:potrzeb|doslac|dodyspon|wyslac).{0,30}zastep/.test(q))return !e.reconReport?'Po rozpoznaniu potwierdzę zapotrzebowanie.':e.falseAlarmDetected?'Nie potrzeba dodatkowych zastępów.':radioNeeds(e);
 if(/czy.{0,30}(?:ogien|pozar).{0,25}(?:opanowan|ugaszon|zlokalizowan)|czy.{0,25}(?:opanowal|ugasili)|jak.*dogasz|czy.*dogasz/.test(q)){
  if(e.falseAlarmDetected)return 'Nie potwierdziliśmy pożaru.';
  if(v.phase!=='ONSITE'||!e.reconReport)return 'Potwierdzę po rozpoznaniu.';
  if(e.overhaul)return 'Pożar zlokalizowany, trwa dogaszanie.';
  return 'Działania w toku, opanowania jeszcze nie potwierdzam.';
 }
 if(/czy (?:mozna |moge |mozecie )?(?:zakonczyc|zamknac|konczyc)|czy koniec dzialan|czy juz po wszystkim/.test(q))return e.status==='FINISHED'?'Działania zakończone.':e.falseAlarmDetected?'Zagrożenia nie potwierdziliśmy. Zgłosimy zakończenie.':'Jeszcze prowadzimy działania. Zakończenie zamelduję.';
 if(/(?:daj|dajcie) znac|zameld(?:uj|ujcie)|zglos(?:cie)? (?:dojazd|zakonczenie|jak)/.test(q)&&!q.includes('ile'))return 'Przyjąłem, zamelduję.';

 if(/\b(?:ile|ilu|liczba|ilosc|jak duzo)\b.{0,45}\b(?:zastep\w*|woz\w*|pojazd\w*|samochod\w*|jednostek)\b/.test(q)){
  if(/w drodze|jedzie|dojezdza/.test(q))return 'W drodze '+travel.length+' zast.'+(prep.length?' W przygotowaniu '+prep.length+'.':'');
  if(/na miejscu|dziala|pracuje/.test(q))return 'Na miejscu '+onsite.length+' zast.';
  return 'Na miejscu '+onsite.length+', w drodze '+travel.length+(prep.length?', przygotowuje wyjazd '+prep.length:'')+'. Łącznie '+active.length+' zast.';
 }
 if(/kto (?:jest|dziala|pracuje) na miejscu|jakie (?:zastepy|jednostki) (?:sa )?na miejscu/.test(q))return onsite.length?'Na miejscu: '+onsite.map(x=>movementRadioLabel(x)).join(', ')+'.':'Jeszcze żaden zastęp nie dojechał.';
 if(/kto jedzie|kto jeszcze jedzie|kto dojezdza|jakie zastepy.*w drodze/.test(q))return travel.length?'W drodze: '+travel.map(x=>movementRadioLabel(x)).join(', ')+'.':'Żaden zastęp nie jest obecnie w drodze.';
 if(/ile.{0,30}(?:ratownik|strazak|osob.{0,12}obsad)|ilu.{0,30}(?:ratownik|strazak)|jaka obsada|ile was jest/.test(q)){
  if(/was|obsada/.test(q)&&!(/na miejscu|lacznie/.test(q)))return 'Obsada naszego zastępu: '+(Number(v.obsada)||'niepotwierdzona')+'.';
  const known=onsite.filter(x=>Number(x.obsada)>0),sum=known.reduce((a,x)=>a+Number(x.obsada),0);
  return 'Na miejscu '+(known.length===onsite.length?sum+' ratowników':sum+' ratowników z potwierdzoną obsadą; pozostałych ustalamy')+'.';
 }
 if(/kto dowodzi|kto jest kdr|kto kieruje|kto przejal dowodzenie/.test(q)){const k=onsite.find(x=>x.id===e.kdrVehicleId);return k?'KDR: '+movementRadioLabel(k)+', '+k.unitName+'.':'Dowódca nie został jeszcze wyznaczony na miejscu.';}
 if(/czy (?:jestescie|jestes) na miejscu|jaki (?:macie )?status|gdzie (?:jestescie|jestes)|jak daleko|ile dojazdu/.test(q))return v.phase==='ONSITE'?'Jesteśmy na miejscu.':v.phase==='TRAVEL'?'W drodze, dojazd za '+driveETA(v)+'.':'Przygotowujemy wyjazd.';
 if(/czy.*(?:podmian|zmian.{0,10}obsad)|kiedy.*podmian/.test(q)){if(v.phase!=='ONSITE')return 'Jeszcze nie jesteśmy na miejscu.';const left=Math.max(0,(/OSP/.test(v.unitName)?9*3600:(v.reliefAfter||28800))-(simClockSeconds-(v.onsiteSinceGame??simClockSeconds)));return left?'Do planowanej podmiany około '+Math.ceil(left/60)+' minut czasu służby.':'Czas na podmianę, proszę o świeży zastęp.';}
 return '';
}
function crewReliefTick(e){
 if(e.status!=='ACTIVE'||e.type==='PZR'||e.plannedOuting||e.falseAlarmDetected)return;
 const present=e.vehicles.filter(v=>v.phase==='ONSITE'&&!v.detachedReturn&&!gearKind(v)&&!v.reliefFor);
 for(const v of present){
   const u=unitsOSP.find(x=>x.name===v.unitName);
   if(!u)continue;
   v.onsiteSinceGame??=simClockSeconds;
   v.reliefAfter=32400;
   if(simClockSeconds-v.onsiteSinceGame<=32400)continue;
   const pending=e.vehicles.find(x=>x.reliefFor===v.id&&['TRAVEL','ONSITE'].includes(x.phase));
   if(pending)continue;
   const car=u.vehicles.find(x=>/bus/i.test(x.name)&&ospExtraAvailable(x)&&!e.vehicles.some(y=>y.id===x.id&&y.phase!=='DONE'));
   const reason=car?getOspTurnoutRefusal(u,v):'brak dostępnego busa';
   const leader=incidentLead(e)||v;
   if(car&&!reason&&dispatchDutyVehicle(e,{u,car},v)){
     incidentUpdate(e,leader,'Ponad 9 godzin działań. Proszę o podmianę '+v.id+'. Nowa obsada jedzie '+car.id+'.',currentCountyCallsign,true);
   }else{
     incidentUpdate(e,v,'Nie zrealizujemy podmiany na miejscu – '+(reason||'brak transportu')+'.',currentCountyCallsign,true);
     incidentUpdate(e,leader,'Odsyłam '+v.id+' do koszar po ponad 9 godzinach. SKKM, zadysponujcie nową jednostkę na podmianę.',currentCountyCallsign,true);
     releaseCrew(e,v);e.needsReplacement=true;
   }
 }
 if(e.closure)return;
 const on=present.filter(v=>!unitsOSP.some(u=>u.name===v.unitName));
 for(const v of on)v.onsiteSinceGame??=simClockSeconds;
 for(const v of on)v.reliefAfter??=21600+Math.floor(Math.random()*601)*12;
 const due=on.filter(v=>!v.reliefRequested&&simClockSeconds-v.onsiteSinceGame>=v.reliefAfter);
 if(!due.length)return;
 const leader=on.find(v=>v.id===e.kdrVehicleId)||on[0];
 for(const v of due)v.reliefRequested=true;
 incidentUpdate(e,leader,'Czas działań '+formatGameTime(simClockSeconds-due[0].onsiteSinceGame)+'. Proszę o podmianę zastępów: '+due.map(v=>movementRadioLabel(v)).join(', ')+'. Pozostajemy do przekazania działań.',currentCountyCallsign,true);
}
function recalledRoute(state,pos,lat,lng){
 const {event:e,vehicleEntry:v}=state;
 if(haversineKm(e.lat,e.lng,lat,lng)>.03||!v.recallOutboundTail?.length||!(v.returnGeometry?.length>1))return null;
 const progress=Math.max(0,Math.min(1,1-v.returnTime/Math.max(1,v.returnRouteSeconds)));
 const index=Math.floor(progress*(v.returnGeometry.length-1));
 const points=[pos,...v.returnGeometry.slice(0,index+1).reverse(),...v.recallOutboundTail];
 const sec=Math.max(5,Math.round((v.recallOriginalSeconds||60)+(v.returnRouteSeconds||1)*progress-(v.returnRouteSeconds||0)));
 return {coordinates:points,durationSec:sec,homeGeometry:[...(v.recallFullRoute||[])].reverse()};
}

// Dodatkowe odpowiedzi oparte na stałych danych scenariusza i aktualnym stanie karty.
function spillLengthReply(q,e,v){
 const source=[e.developmentReport,e.reconReport,e.desc].filter(Boolean).join('. ');
 if(!/plam|olej|ropopochod|rozlan|wyciek paliw/.test(normalizeRadioText(source+' '+e.subtype)))return '';
 if(!/(?:ile|ilu|jakiej|jaka|jak dlug|podaj|na jakim).{0,35}(?:\bkm\b|\bm\b|metr|kilometr|dlug|odcink|plam)|dlugosc plamy|jak dluga/.test(q))return '';
 if(/dojazd|do miejsca|do zdarzenia|zostalo do|do bazy|szerok|powierzch/.test(q))return '';
 if(e.falseAlarmDetected)return 'Nie potwierdziliśmy plamy na miejscu.';
 if(v.phase!=='ONSITE'&&e.status!=='FINISHED')return 'Długość plamy sprawdzimy po dojeździe.';
 if(!e.reconReport&&e.status!=='FINISHED')return 'Sprawdzamy jeszcze długość plamy.';
 const m=source.match(/(?:długości|dlugosci|odcinku|ciągnie się|plam\w*|ślad|rozlan\w*)[^.!?\d]{0,65}(?:ok\.\s*)?(\d+(?:[.,]\d+)?)\s*(km|kilometr\w*|metr\w*|m)\b(?!²)/iu);
 if(!m)return 'Długość plamy nie została jeszcze potwierdzona.';
 const metres=Number(m[1].replace(',','.'))*(/^(km|kilometr)/i.test(m[2])?1000:1);
 return 'Plama ma około '+String(+metres.toFixed(2)).replace('.',',')+' m, czyli '+String(+(metres/1000).toFixed(5)).replace('.',',')+' km.';
}
function extendedRadioFacts(q,e,v){
 const live=liveReply(e,v,q);if(live)return live;
 const reason=officerReason(e,q);if(reason)return reason;
 if(/po co|dlaczego|czemu|w jakim celu/.test(q)&&/sis|dodatkow|wsparci|zastep|gba|sil/.test(q))return supportReason(e);
 if(!e||!v)return '';
 const remembered=conversationFact(e,v,q);if(remembered)return remembered;
 const spill=spillLengthReply(q,e,v);if(spill)return spill;
 const equipment=gearQuestion(q,e);if(equipment)return equipment;
 if(/wystarcz|starczy|dacie rade/.test(q)&&!['replace','recall'].includes(supportIntent(q))&&!/zrm|policj|wody|piany|paliw|powietrz|ratownikow/.test(q)){
   if(e.falseAlarmDetected||e.overhaul||e.status==='FINISHED')return 'Tak, dodatkowe wsparcie nie jest już potrzebne.';
   if(!e.reconReport)return 'Potwierdzę po rozpoznaniu.';
   const reply=radioNeeds(e), vehicles=activeSupportVehicles(e);
   const moving=vehicles.filter(x=>x.phase!=='ONSITE').length;
   const pending=reinforcementStatus(e);
   const need=pending?pending.includes('Nadal potrzebne'):!evaluateTacticalForces({...e,vehicles}).sufficient;
   const missing=need||/Proszę o (?:kontener|przyczepę|zastęp z łodzią|SGR)/.test(reply);
   const summary=moving?' Liczę już '+moving+' zast. w drodze lub w przygotowaniu.':'';
   return (missing?'Nie.':'Tak.')+summary+' '+reply;
 }
 if(/(?:co|czego|jakich sil|jakiego wsparcia|ile jeszcze) (?:wam |jeszcze |dokladnie |konkretnie )*(?:potrzeb|brakuj)|co (?:jeszcze )?(?:doslac|podslac|wyslac|dysponowac)|jakie (?:jeszcze )?zastepy|ile (?:jeszcze )?zastepow (?:wystarcz|brakuj)/.test(q)){
   if(e.status==='FINISHED'||e.falseAlarmDetected||e.overhaul)return 'Dodatkowe wsparcie nie jest już potrzebne.';
   if(!e.reconReport)return 'Zapotrzebowanie potwierdzę po rozpoznaniu.';
   return radioNeeds(e);
 }
 if(/dodatkow.*(?:sil|srod|zastep)|wsparci|wystarcz|sil[yau]? i srodk|\bsis\b/.test(q)&&e.reconReport&&!/kto|ile.*na miejscu|ile.*w drodze/.test(q))return radioNeeds(e);
 const burning=/co (?:dokladnie |jest )?(?:objete|objal|sie pali|plonie|pali sie)|co.*pozarem|co gasicie|zakres pozaru|co spalone/.test(q);
 const evacuation=/ewaku/.test(q);
 const dim=/wymiar|jak duza.*hal|jak wielka.*hal|dlugosc|szerokosc|jak (?:duzy|wielki) (?:jest )?(?:budynek|obiekt)|dlugosc.*budyn|szerokosc.*budyn/.test(q), floors=/kondygnac|ile pieter|ilu pieter|ile.*pietr|wysokosc|jak wysok|ile metrow wysok/.test(q), area=/powierzchni|ile.*(?:metrow kwadrat|arow|hektar)|jak duzy.*pozar/.test(q), construction=/konstrukcj|z czego.*budyn|murowan|drewnian/.test(q), spread=/rozprzestrzen|zagrozon.*(?:budyn|obiekt)|czy.*przenosi/.test(q);
 if(!(burning||evacuation||dim||floors||area||construction||spread))return '';
 if(v.phase!=='ONSITE')return 'Szczegóły podam po dojeździe na miejsce.';
 if(e.falseAlarmDetected)return 'Po rozpoznaniu nie potwierdziliśmy zagrożenia.';
 if(!e.reconReport)return 'Trwa rozpoznanie, szczegóły podam po sprawdzeniu obiektu.';
 const desc=[e.desc,e.subtype,e.site,e.reconReport].filter(Boolean).join(' ');
 const norm=normalizeRadioText(desc),building=/budyn|mieszka|domu|dom |hal[aeiouy]|magazyn|stod ol|stodol|gospodarcz|kamienic|bloku|poddasz|dach|komin/.test(norm);
 const explicit=desc.match(/(\d+)\s*(?:m\s*)?(?:[x×]|na)\s*(\d+)\s*(?:m\b|metr|$)/i);
 const floor=desc.match(/(\d+)\.\s*piętr/i);
 // Stały, deterministyczny profil fikcyjnego obiektu, bez ponownego losowania.
 const seed=Array.from(String(e.id)+'|'+String(e.city)+'|'+String(e.street)).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,7);
 const large=/hal[aeiouy]|magazyn/.test(norm),block=/bloku|kamienic|wielorodz/.test(norm);
 const length=explicit?Number(explicit[1]):large?30+5*(seed%9):block?20+5*(seed%5):10+5*(seed%3);
 const width=explicit?Number(explicit[2]):large?15+5*(seed%5):10+5*(seed%2);
 const levels=Math.max(floor?Number(floor[1])+1:1,large?1:block?4+seed%5:1+seed%2);
 const replies=[];
 if(burning){
   const part=String(e.reconReport||'').match(/(?:pali się|płonie|ogniem objęt\S*|pożar obejmuje|ogień w )[^.!?]{2,130}/i);
   replies.push(e.type!=='P'?'Nie potwierdzamy pożaru.':e.overhaul?'Ogień opanowany, trwa dogaszanie.':part?part[0]+'.':/dach/.test(norm)?'Ogień obejmuje dach budynku.':large?'Pożarem objęta jest część hali.':/traw/.test(norm)?'Pali się trawa.':String(e.desc||'Trwa ustalanie zakresu pożaru.').split('.')[0]+'.');
 }
 if(evacuation)replies.push(desc.match(/[^.!?]*ewaku[^.!?]*/i)?.[0]?.trim()||'Nie mamy potwierdzonej liczby ewakuowanych.');
 if(dim)replies.push(building?'Budynek około '+length+' na '+width+' metrów.':'Zdarzenie nie dotyczy budynku, nie podaję jego wymiarów.');
 if(floors)replies.push(building?'Wysokość około '+(large?7+seed%5:levels*3+1)+' m. Liczba kondygnacji – '+levels+'.':'Brak budynku w miejscu działań.');
 if(construction)replies.push(building?(/drewnian/.test(norm)?'Konstrukcja drewniana.':/murowan/.test(norm)?'Konstrukcja murowana.':'Rodzaj konstrukcji jeszcze sprawdzamy.'):'Nie dotyczy obiektu budowlanego.');
 if(area){const m=desc.match(/\d+\s*(?:m²|m2|arów|ha|hektarów)/i);replies.push(e.type!=='P'?'Nie prowadzimy działań gaśniczych.':m?'Według zgłoszenia powierzchnia około '+m[0]+'.':building?'Szacowana powierzchnia pożaru to około '+Math.round(length*width*(e.developmentReport?.includes('rozprzestrzenia')?0.6:0.25))+' m².':'Dokładną powierzchnię pożaru jeszcze ustalamy.');}
 if(spread)replies.push(e.type!=='P'?'Nie potwierdzamy pożaru.':e.overhaul?'Pożar zlokalizowany, trwa dogaszanie.':e.developmentReport?e.developmentReport.split('.')[0]+'.':'Kontrolujemy możliwość rozprzestrzenienia, dalsze ustalenia zamelduję.');
 return replies.join(' ');
}

// Plan jest częścią stanu JRG, wspólną dla wszystkich dyspozytorów.
const sportRoutes=new WeakSet();
function sportsTick(){
 const day=Math.floor(simClockSeconds/86400), noon=day*86400+43200, end=noon+7200;
 if(currentCountyId!=='lubelski'||simClockSeconds<noon||simClockSeconds>=end)return;
 for(const u of unitsPSP.filter(x=>staffLimit(x))){
  if(u.sports?.day!==day)u.sports={day,done:Math.random()>=.5,at:noon+Math.floor(Math.random()*3600)};
  const slot=u.sports;
  if(slot.done||simClockSeconds<slot.at||sportRoutes.has(slot))continue;
  const [city,street]=massVenues[/Bełżyce/.test(u.name)?4:/Bychawa/.test(u.name)?5:0];
  const dest=prgExact(city,street),base=unitExactLocations[u.name];
  if(!dest||!base)continue;
  sportRoutes.add(slot);
  getRoadRouting(base.lat,base.lng,dest.lat,dest.lng,true).then(route=>{
   if(!unitsPSP.includes(u)||u.sports!==slot||simClockSeconds>=end||simClockSeconds<noon)return;
   slot.done=true;
   if(!route?.coordinates?.length){slot.done=false;slot.at=simClockSeconds+600;return;}
   const depart=simClockSeconds+12,ticks=Math.max(2,Math.round(route.durationSec||1)),arrive=depart+12*ticks;
   if(arrive+300>end)return;
   let free=staffFree(u.name);
   const pool=u.vehicles.filter(v=>/\](21|22|25|26|43)$/.test(v.id)&&!withdrawn(v)&&ospExtraAvailable(v)&&!plannedOutings.some(p=>p.vehicleId===v.id&&p.state==='scheduled'));
   const endGame=Math.min(end,arrive+1800+Math.floor(Math.random()*3601));
   for(let left=Math.random()<.65?2:1;left>0;){
    const v=outingPick(pool.filter(x=>staffCrew(x)<=free));
    if(!v)break;
    pool.splice(pool.indexOf(v),1);free-=staffCrew(v);left--;
    plannedOutings.push({id:'sport-'+day+'-'+v.id,kind:'zajęcia sportowe',city,street,venue:city==='Lublin'?'Arena Lublin':'Stadion Miejski',unit:u.name,vehicleId:v.id,lat:dest.lat,lng:dest.lng,departGame:depart,arriveGame:arrive,endGame,routeTicks:ticks,geometry:route.coordinates,state:'scheduled'});
   }
  }).catch(console.warn).finally(()=>sportRoutes.delete(slot));
 }
}
function extraOspTick(e){
 for(const v of e.vehicles){
  if(!/^OSP /.test(v.unitName)||!['TRAVEL','ONSITE'].includes(v.phase)||v.detachedReturn)continue;
  const unit=unitsOSP.find(u=>u.name===v.unitName);
  if(!unit||e.vehicles.some(x=>x!==v&&x.unitName===v.unitName&&['PREP','TRAVEL','ONSITE'].includes(x.phase)))continue;
  if(v.extraAt==null)v.extraAt=Math.random()<.35?simClockSeconds+360+Math.floor(Math.random()*481):-1;
  if(v.extraAt<0||simClockSeconds<v.extraAt)continue;
  v.extraAt=-1;
  const q={ev:e,v,unit};
  const car=ospExtraCandidates(q).find(x=>Number(x.obsada)>=3&&ospExtraCrew(q,x));
  if(!car)continue;
  v.secondOffer={id:car.id,until:simClockSeconds+1800};
  if(Math.random()<.30)operationalPhone('station','Naczelnik • '+unit.name,'Mamy jeszcze obsadę na '+car.id+'. Wysłać drugi zastęp? Chodzi o '+getSafePlace(e)+'.',e.id);
  else ospDispatchSay(q,'Lublin 998, '+ospRadioName(unit)+'. Mamy obsadę na drugi samochód. Wysłać drugi zastęp?');
 }
}
function secondOspOffers(){
 const offers=[];
 for(const ev of events.filter(e=>e.status==='ACTIVE'))for(const v of ev.vehicles){
  if(!v.secondOffer||v.secondOffer.until<simClockSeconds||!['TRAVEL','ONSITE'].includes(v.phase))continue;
  const unit=unitsOSP.find(x=>x.name===v.unitName),offer=unit?.vehicles.find(x=>x.id===v.secondOffer.id);
  if(!offer||!ospExtraAvailable(offer)||ev.vehicles.some(x=>x!==v&&x.unitName===v.unitName&&['PREP','TRAVEL','ONSITE'].includes(x.phase)))continue;
  offers.push({ev,v,unit,stage:'offer',offer,late:true,crewChecks:new Map([[offer.id,true]])});
 }
 return offers;
}
function waterValue(v){
 if(/cyster/i.test(v.gear?.name||v.name)||v.id==='302[L]82')return 4;
 return /^GCBA/i.test(v.name)?2:/^GBA/i.test(v.name)?1:0;
}
function waterGap(e,includeMoving=false){
 if(grassWork(e))return false;
 const w=e.waterSupply;
 if(!w||e.overhaul||e.status==='FINISHED')return 0;
 return Math.max(0,w.need-activeSupportVehicles(e).filter(x=>!w.before.includes(x.id)&&(includeMoving||x.phase==='ONSITE')).reduce((n,x)=>n+waterValue(x),0));
}
function waterRequest(e){
 const gap=waterGap(e);
 if(e.flow90)return e.flow90.info;if(!gap)return 'Zaopatrzenie wodne wystarcza.';
 return gap>2?'Potrzebna cysterna albo dwa ciężkie do dowożenia wody.':'Podeślij ciężki gaśniczy albo dwa średnie OSP do dowożenia wody.';
}
function waterReply(e,q){
 if(!e?.waterSupply||/kontener.*(?:aparat|aodo|wezow)|podmian|zawroc/.test(q))return '';
 const w=e.waterSupply;
 const code=q.match(/\b(?:30)?([1-6]) (?:l )?(\d\d)\b/);
 const id=code&&'30'+code[1]+'[L]'+code[2];
 const car=id&&unitsPSP.flatMap(u=>u.vehicles).find(x=>x.id===id&&!withdrawn(x));
 const ask=/\bwod(?:a|y|e|ne|nego|nym|na|zie)?\b|hydrant|cystern|ciezk|dowoze|zaopatrzen|^a? ?(dwa|dwie|2|jeden|jedna) (zastep|osp)|osp.*wystarcz|zastep.*osp|moge.*osp/.test(q)||code&&/wystarcz|starczy|podes|wyslac/.test(q);
 if(!ask&&!(/^(?:a |to )?(?:wystarczy|starczy|aktualne|nadal aktualne|podslac go|wyslac go)$/.test(q)&&w.offer))return '';
 if(!waterGap(e)||!waterGap(e,true))return waterRequest(e);
 if(!ask&&simClockSeconds-w.offer.at>1800)return waterRequest(e);
 if(!ask)return w.offer.value>=waterGap(e,true)?'Tak, potwierdzam. Podeślij wsparcie do dowożenia wody.':waterRequest(e);
 if(/ile|jak z |jak tam|czy macie|jak wyglada/.test(q))return waterRequest(e);
 if(car&&activeSupportVehicles(e).some(v=>v.id===id))return 'Ten samochód jest już na karcie. '+waterRequest(e);
 const count=/\b(dwa|dwie|dwoma|2)\b/.test(q.replace(/\b2 (?:l )?\d\d\b/g,''))?2:1;
 const value=car?waterValue(car):/cystern/.test(q)?4:/ciezk|gcba/.test(q)?2*count:/\bosp\b|sredni/.test(q)?count:0;
 if(!value)return waterRequest(e);
 w.offer={value,id,at:simClockSeconds};
 if(value<waterGap(e,true))return 'To za mało. '+waterRequest(e);
 return car?.id==='302[L]82'||/cystern/.test(q)?'Tak, wystarczy. Niech podjedzie do punktu zaopatrzenia wodnego.':'Tak, wystarczy. Niech organizują dowożenie wody.';
}
function sceneChanges(e,v){
 const d=normalizeRadioText(e.desc+' '+e.subtype);
 e.workStart??=simClockSeconds;
 const elapsed=simClockSeconds-e.workStart;
 const on=activeSupportVehicles(e).filter(x=>x.phase==='ONSITE');
 if(!e.casualtyChecked&&elapsed>=360&&buildingFire(e)&&!e.contained){
  e.casualtyChecked=true;
  if(Math.random()<.16){
   const people=assessPeople(e);people.injured=(people.injured||0)+1;
   e.extraPatient=true;
   const update='Podczas przeszukania odnaleźliśmy osobę poszkodowaną. '+peopleReport(e);
   e.reconReport=e.reconReport.replace(/(?:Nie ma osób poszkodowanych|Brak poszkodowanych|Brak osób poszkodowanych)\./gi,'')+' '+update;
   updateBalance(e);e.remainingSeconds+=45;
   incidentUpdate(e,v,update+(e.serviceArrivals?.prm?' Przekazujemy ją ZRM.':e.services?.prm?' Czekamy na ZRM.':' Proszę o ZRM.'),currentCountyCallsign,true);
  }
 }
 if(e.type!=='P'||e.contained)return;
 const large=/hal[aię]|magazyn|zaklad|rozleg|wielkopow|lasu|stod|gospodarcz/.test(d);
 const engines=on.filter(x=>/^G(C|L)?BA/i.test(x.name)).length;
 const shortage=grassWork(e)?!grassStaff(e,on).sufficient:engines<(large?3:2);
 if(!grassWork(e)&&!e.waterChecked&&elapsed>=180&&(large||/domu|budyn|dach|kamienic|poddasz|mieszkan|las |stog/.test(d))){
  e.waterChecked=true;
  if(Math.random()<(large?.50:.22)&&!on.some(x=>waterValue(x)>=4)){
   e.waterSupply={need:large?4:2,before:on.map(x=>x.id)};
   incidentUpdate(e,v,'Za słabe ciśnienie na hydrantach. Proponuję dowożenie wody. '+waterRequest(e),currentCountyCallsign,true);
  }
 }
 if(e.waterSupply&&!e.flow90&&!e.waterSupply.resolved&&!waterGap(e)){
  e.waterSupply.resolved=true;
  incidentUpdate(e,v,'Mamy już wystarczające zaopatrzenie wodne, dziękuję.',currentCountyCallsign,true);
 }
 if(!e.fireCheckAt)e.fireCheckAt=simClockSeconds+480;
 if(simClockSeconds<e.fireCheckAt)return;
 e.fireCheckAt+=480;
 if(!shortage&&!waterGap(e)){
  if(e.fireStage&&!e.contained){e.contained=true;e.developmentReport='Rozprzestrzenianie ognia zatrzymane.';incidentUpdate(e,v,e.developmentReport);}
  return;
 }
 if((e.fireStage||0)>=2||Math.random()>(e.preArrivalGrowth?.8:.45))return;
 e.contained=false;
 e.fireStage=(e.fireStage||0)+1;
 e.remainingSeconds+=90;
 e.developmentReport=e.fireStage===1?'Ogień wychodzi poza pierwotny obszar.':'Pożar nadal się rozwija, bronimy sąsiedniego terenu.';
 const estimate=e.reconReport.match(/(\d+)\s*(arów|m²|ha\b)/i);
 if(estimate&&/traw|nieuzytk|lasu/.test(d)){
   e.fireArea={value:Math.ceil((e.fireArea?.value||Number(estimate[1]))*1.25),unit:estimate[2]};
   e.developmentReport+=' Szacowana powierzchnia – '+e.fireArea.value+' '+e.fireArea.unit+'.';
 }
 if(shortage&&!grassWork(e)){
  const high=/poddasz|dach|pietr|blok/.test(d)&&!on.some(x=>/^S[HD]/i.test(x.name));
  e.reinforcement={before:on.map(x=>x.id),kinds:high?['ciężki samochód gaśniczy','drabina']:['zastęp gaśniczy']};
 }
 const need=[shortage?(grassWork(e)?grassStaff(e).reason:reinforcementStatus(e)):'',waterGap(e)?waterRequest(e):''].filter(Boolean).join(' ');
 e.reconReport+=' '+e.developmentReport;
 incidentUpdate(e,v,e.developmentReport+' '+need,currentCountyCallsign,true);
}
function operationalCalls(e){
 const a=activeSupportVehicles(e),on=a.filter(v=>v.phase==='ONSITE');
 e.alertStart??=simClockSeconds;
 const age=simClockSeconds-e.alertStart;
 const flags=e.incomingChecked||={};
 const busy=()=>swdPhoneCalls.some(c=>c.id===e.id&&['ringing','waiting','active'].includes(c.status));
 const call=(kind,label,msg,prob)=>{
  if(flags[kind]||busy())return;
  flags[kind]=true;
  if(Math.random()>=prob)return;
  swdPhoneCalls.unshift({key:Date.now()+'-in-'+(++swdPhoneSequence),id:e.id,source:'incoming',kind,label,status:'ringing',logs:[],opening:msg+' Adres zdarzenia – '+getSafePlace(e)+'.'});
  swdPhoneCalls=swdPhoneCalls.filter((x,i)=>i<100||x.status!=='ended'||x.callback112&&!x.sent112);
  swdPhoneRefresh();
 };
 if(!e.firstArrived&&!on.length&&age>=900)call('resident','Mieszkaniec','Dzwoniłem już na 112. Ile jeszcze mamy czekać na straż?',.15);
 if(on.length>=6&&e.reconReport&&!majorFire(e)&&!e.people?.dead)call('skkw','SKKW Lublin','Proszę o aktualną sytuację, liczbę zastępów i informację o potrzebnym wsparciu.',1);
 if(age<240)return;
 const questions={police:'Czy na miejscu trzeba zamknąć drogę?',prm:'Ile osób potrzebuje pomocy medycznej?',energy:'Czy nadal potrzebne jest odłączenie zasilania?',gas:'Czy potwierdzono zagrożenie gazowe?'};
 for(const k of Object.keys(questions))if(e.services?.[k]&&!serviceDone(e,k)&&!e.serviceArrivals?.[k])call(k,serviceTypes[k][0],questions[k],.45);
}
function incomingReply(c,text,e){
 const q=normalizeRadioText(text);
 if(/dziek|do widzenia|do uslyszenia/.test(q))return 'Dziękuję, do usłyszenia.';
 if(/adres|gdzie|lokaliz/.test(q))return getSafePlace(e)+'.';
 if(c.kind==='resident')return /jada|drodze|wyjech|minut|chwil|doje/.test(q)?'Dobrze, czekamy na miejscu. Dziękuję za informację.':'Czy ktoś już do nas jedzie?';
 if(c.kind==='skkw'){
  if(/powtorz|co podac|jakie dane/.test(q))return 'Potrzebuję meldunku o sytuacji, siłach na miejscu i ewentualnych potrzebach.';
  e.skkwReport=text;return 'Przyjąłem meldunek. Przy istotnej zmianie sytuacji proszę o aktualizację.';
 }
 if(/ile|kiedy|dojazd|jestescie|status/.test(q))return servicePhoneReply(text,e,c.kind);
 return /nie trzeba|odwol|nie potrzeb/.test(q)?'Przyjąłem informację. Proszę potwierdzić odwołanie w karcie.':'Przyjąłem informację, przekażę załodze.';
}

function attachRelated(data){
 const e=events.find(x=>x.id===data.relatedId&&x.status==='ACTIVE');
 if(!e)return false;
 const reports=e.additionalCPR||=[];
 if(!reports.some(x=>x.id===data.id)){
  const line=swdPhoneCalls.find(c=>c.source==='line112'&&c.ref112===data.id);
  if(line)line.id=e.id;
  reports.push({id:data.id,caller:data.caller,desc:data.desc,detail:line?.detail,place:getSafePlace(data),time:getSimulationTimeOnly()});
  const safe=data.desc.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  (e.radioLogs||=[]).push('<div style="color:#ffcb60">['+getSimulationTimeOnly()+'] CPR ➔ SKKM<br>'+safe+'</div>');
  logToMainRadio('CPR ➔ SKKM','Kolejne zgłoszenie przypisano do karty '+e.id+'.','#ffcb60',false);
 }
 return true;
}
function reignitionTick(){
 if(currentCPRData||cprBusy)return;
 const e=events.find(x=>x.status==='FINISHED'&&x.reigniteAt!=null&&simClockSeconds>=x.reigniteAt);
 if(!e)return;
 delete e.reigniteAt;
 if(events.some(x=>x.status==='ACTIVE'&&x.city===e.city&&x.street===e.street))return;
 currentCPRData={id:'WCPR-2026-'+cprCounter++,city:e.city,street:e.street,lat:e.lat,lng:e.lng,type:'P',subtype:e.subtype,caller:generateRandomPolishCaller(),jrg:e.jrg||getJRGForCoordinates(e.lat,e.lng),desc:'Ponowne rozpalenie pożaru po zakończeniu działań z karty '+e.id+'. Zgłaszający ponownie widzi dym i płomienie.',approximate:false};
 shiftStats.cprTotalGenerated++;
 for(const k of ['id','city','street','caller','desc'])safeSetElementText('cpr-'+k,currentCPRData[k]);
 document.getElementById('cpr-modal').style.display='flex';
 startCprFormatkaAlarm();updateMapMarkers();
}
function conversationFact(e,v,q){
 if(/po co|dlaczego|czemu|w jakim celu/.test(q)&&/sis|dodatkow|wsparci|zastep|gba|sil/.test(q))return supportReason(e);
 if(!e||!v)return '';
 const trapped=trappedAnswer(e,q);if(trapped)return trapped;
 if(e.closure&&/jak tam|sytuac|koniec|czekacie|co robicie|zakoncz/.test(q))return e.closure.stage==='inquiry'?inquiryStatus(e):e.closure.stage==='light'?'Oświetlamy miejsce wypadku.':e.closure.stage==='guard'?'Dozorujemy pogorzelisko.':'Pozostajemy do przekazania miejsca '+(transferOptions[e.closure.key]||['Policji'])[0]+'.';
 if(e.point&&/pk(sis)?\b|punkt.*koncentrac/.test(q)){
   const held=e.vehicles.filter(v=>v.phase==='TRAVEL'&&v.staged);
   return held.length?'W punkcie koncentracji czekają '+held.map(x=>x.id).join(', ')+'.':'Punkt koncentracji jest obecnie pusty.';
 }
 if(/co (?:ci |wam )?(?:mowilem|przekazalem|odpowiedzialem)|jaka byla odpowiedz/.test(q)){
  const a=e.answers?.filter(x=>x.answer).at(-1);if(a)return 'Na pytanie „'+a.question+'” przekazałeś: '+a.answer;
 }
 if(/co (?:bylo|mowil|przekaz|pisal)|ostatni (?:meldunek|komunikat)|o czym (?:mowil|rozmawial)|powtorz ostatni/.test(q)){
  const prior=v.dialogue?.at(-1);
  if(prior)return 'Ostatnia odpowiedź na „'+prior.question+'” – '+prior.reply;
  if(e.enRouteInfo)return 'Przekazana informacja – '+e.enRouteInfo;
 }
 if(/nowe|nowego|kolejn|ostatn|dodatkow/.test(q)&&/cpr|zgloszen|112|informac/.test(q)&&e.additionalCPR?.length)return e.additionalCPR.at(-1).desc;
 if(/podmian|zmiennik/.test(q)&&e.vehicles.some(x=>x.reliefRequested&&x.phase==='ONSITE'))return 'Do podmiany pozostają '+e.vehicles.filter(x=>x.reliefRequested&&x.phase==='ONSITE').map(x=>x.id).join(', ')+'.';
 if(e.extraPatient&&/poszkod|rann|ilu osob/.test(q))return peopleReport(e);
 if(v.trafficSeen&&/utrudn|korek|objazd|stoicie/.test(q)){
  const r=regional.roads?.find(x=>v.trafficSeen[x.id+'T']&&x.until>simClockSeconds);
  if(r)return trafficKinds[r.kind][0]+'. Przewidywany koniec około '+formatGameTime(r.until)+'.';
 }
 if(v.obstruction?.sent&&/utrudn|korek|objazd|stoicie/.test(q))return v.obstruction.done?'Utrudnienia minęły.':'Nadal mamy utrudnienia – '+v.obstruction.why+'.';
 return waterReply(e,q);
}

// Plan inspekcji należy do zmiany i przechodzi razem z nią przez zapis multiplayer.
function inspectionSchedule(day){
 const plan={day,rows:[]};
 if(Math.random()>=.30)return plan;
 const first=Math.random()<.5;
 const candidates=unitsOSP.map(u=>({unit:u.name,ksrg:/\bKSRG\b/.test(u.name),district:ospDistrict(unitExactLocations[u.name]?.town)}))
  .filter(x=>x.district?.startsWith('gm. '));
 for(const ksrg of [first,!first]){
  const item=outingPick(candidates.filter(x=>x.ksrg===ksrg&&!plan.rows.some(r=>r.district===x.district)));
  if(!item)continue;
  const start=day*86400+(8+plan.rows.length*3)*3600+Math.floor(Math.random()*2700);
  plan.rows.push({...item,key:'igo-'+day+'-'+plan.rows.length,start,state:'plan',duration:(45+Math.floor(Math.random()*46))*60});
 }
 return plan;
}
function operationalPhone(source,label,opening,id,extra={}){
 const call={key:'ops-'+simClockSeconds+'-'+(++swdPhoneSequence)+'-'+Date.now(),source,id,label,opening,status:'ringing',logs:[],...extra};
 swdPhoneCalls.unshift(call);
 swdPhoneCalls=swdPhoneCalls.filter((x,i)=>i<100||x.status!=='ended'||x.callback112&&!x.sent112);
 return call;
}
function finishInspection(r,result){
 r.state='end';r.result=result;r.finish=simClockSeconds;delete r.dialog;
 for(const c of swdPhoneCalls)if(c.inspection===r.key&&c.status==='ringing')c.status='ended';
 logToMainRadio('KM PSP ➔ SKKM','Inspekcja '+r.unit+' – '+result+(r.depart?' • czas reakcji '+formatMMSS(r.depart-r.alarm)+' • '+r.crew+' os.':''),'#ffcc00',true,true);
 returnTeam(r);
}
function inspectionBusy(r){
 return events.some(e=>e.status==='ACTIVE'&&e.type!=='PZR'&&activeSupportVehicles(e).some(v=>v.unitName===r.unit))||
 plannedOutings.some(p=>p.unit===r.unit&&['departed','returning'].includes(p.state));
}
function inspectionTick(){
 if(currentCountyId!=='lubelski')return;
 const day=Math.floor((simClockSeconds-28800)/86400);
 if(regional.inspections?.day!==day)regional.inspections=inspectionSchedule(day);
 const team=regional.team;
 if(team){
  if(team.mode==='home'&&team.arrive<=simClockSeconds)endTeam(team);
  else if(team.mode!=='home'&&!regional.inspections.rows.some(x=>x.key===team.key&&x.state!=='end'))returnTeam({key:team.key});
  else routeInspection(team);
 }
 for(const r of regional.inspections.rows){
  if(r.state==='end'||simClockSeconds<r.start)continue;
  const close=day*86400+50400;
  if(r.state==='plan'&&simClockSeconds+600+r.duration>close){r.state='end';r.result='Nie przeprowadzono';continue;}
  if(inspectionBusy(r)){finishInspection(r,'Przerwano – jednostka zadysponowana');continue;}
  if(r.state==='plan'){
   if(!regional.team)sendTeam(r);
   continue;
  }
  if(r.state==='travel'&&simClockSeconds+r.duration>close){finishInspection(r,'Brak czasu na kontrolę');continue;}
  if(r.state==='travel'&&!regional.team){sendTeam(r);continue;}
  if(r.state==='travel'&&regional.team?.key===r.key&&regional.team.arrive<=simClockSeconds){
   regional.team.mode='site';
   const inspector=inspectionCar(regional.team);
   if(inspector){inspector.status='red';inspector.inspectionLabel=inspectionLabel(regional.team);}
   r.state='ready';
   for(const c of swdPhoneCalls)if(c.inspection===r.key&&c.status==='ringing')c.status='ended';
   operationalPhone('inspection','KM PSP – Digitex','Jesteśmy pod remizą '+r.unit+'. Uruchom selekt w zakładce Inspekcje.',null,{inspection:r.key});
  }
  if(r.state==='ready'&&simClockSeconds+r.duration>close)finishInspection(r,'Nie uruchomiono selektu w terminie');
  if(r.state==='alarm'&&simClockSeconds>=r.due){
   const u=unitsOSP.find(u=>u.name===r.unit),car=u?.vehicles.find(v=>v.id===r.car&&!withdrawn(v));
   if(!car||!ospExtraAvailable(car)){finishInspection(r,'Przerwano – pojazd niedostępny');continue;}
   const refusal=getOspTurnoutRefusal(u,car);
   r.driver=!/kierow/.test(refusal||'');r.commander=!/dowód/.test(refusal||'');
   r.crew=refusal&&r.driver&&r.commander?2:Number(car.obsada)||0;
   r.reason=refusal||(r.crew<3?'niepełna obsada':'');
   if(!r.reason)r.depart=simClockSeconds;
   r.dialog='call';r.nextCall=simClockSeconds+480;
   logToMainRadio(r.car+' ➔ '+currentCountyCallsign,ospCall(u)+'.','#ffcc00',true,true);
   r.state='check';
  }
  if(r.state==='check'&&r.dialog==='call'&&simClockSeconds>=r.nextCall&&simClockSeconds<r.end){
   r.nextCall=simClockSeconds+600;
   logToMainRadio(r.car+' ➔ '+currentCountyCallsign,ospCall({name:r.unit})+'.','#ffcc00',true,true);
  }
  if(r.state==='check'&&simClockSeconds>=r.end)finishInspection(r,r.reason?'Negatywny – '+r.reason:'Pozytywny');
 }
}
function inspectCommand(q){
 const r=regional.inspections?.rows.find(x=>x.key===q.key);
 if(!r||!['travel','ready','alarm','check'].includes(r.state))throw Error('Inspekcja nie jest aktywna.');
 if(q.action==='interrupt'){finishInspection(r,'Przerwano na polecenie SKKM');return;}
 if(r.state!=='ready'||inspectionBusy(r)||simClockSeconds+r.duration>regional.inspections.day*86400+50400)throw Error('Alarmowanie niedostępne.');
 const u=unitsOSP.find(u=>u.name===r.unit),car=u?.vehicles.find(v=>v.id===q.vehicle&&ospExtraAvailable(v));
 if(!car)throw Error('Wybierz dostępny pojazd.');
 r.car=car.id;r.state='alarm';r.alarm=simClockSeconds;r.end=r.alarm+r.duration;
 r.due=r.alarm+12*generateDeparturePrepSeconds(u.name);
 playOspAlarmRepeated([{...car,unitName:u.name}]);
}
function inspectionReply(c){
 const r=regional.inspections?.rows.find(x=>x.key===c.inspection);
 if(!r)return 'Inspekcja zakończona.';
 return r.unit+', '+r.district+'. '+({travel:'Jesteśmy w drodze.',ready:'Możesz już uruchomić selekt.',alarm:'Czekamy na wyjazd.',check:'Inspekcja w toku.',end:r.result}[r.state]||'');
}
function trappedAnswer(e,q,caller=false){
 if(!/zakleszcz|uwiez|ktorym (?:aucie|pojezdzie|samochodzie)|gdzie (?:siedzi|jest poszkod)|kierowca czy pasazer/.test(q))return '';
 const n=normalizeRadioText([e.desc,e.reconReport].join(' '));
 if(!caller&&!e.reconReport)return 'Jeszcze ustalamy, potwierdzę po rozpoznaniu.';
 if(e.freed||/uwolniono|osob[ay] uwolnion|bez zakleszcz|brak (?:osob )?zakleszcz|nikt nie jest zakleszcz/.test(n))return 'Obecnie nikt nie jest zakleszczony.';
 if(!/zakleszcz|uwiez|przygniecion/.test(n))return 'Nie mam potwierdzenia, że ktoś jest zakleszczony.';
 if(!e.trappedLocation){
  const types=[['ciezar|ciagnik siodl','w kabinie ciężarówki'],['dostaw|busie|busa','w samochodzie dostawczym'],['osobow','w samochodzie osobowym']];
  const match=types.filter(([re])=>new RegExp(re).test(n));
  const explicit=match.find(([re])=>new RegExp('(?:zakleszcz|uwiez)\\w* (?:w |jest w )(?:kabinie |samochodzie )?(?:'+re+')|kierowca (?:'+re+')').test(n));
  const place=/drugim (?:pojezdzie|aucie|samochodzie)/.test(n)?'w drugim pojeździe':/pierwszym (?:pojezdzie|aucie|samochodzie)/.test(n)?'w pierwszym pojeździe':(explicit||match[0])?.[1]||(/dwa|dwoch|kilku|zderzen/.test(n)?'w pierwszym pojeździe':'w zgłoszonym pojeździe');
  e.trappedLocation='Osoba zakleszczona jest '+place+(/pasazer/.test(n)?', na miejscu pasażera':/kierow/.test(n)?', na miejscu kierowcy':'')+'.';
 }
 return e.trappedLocation;
}
function witnessProfile(e){
 return e.witness??={mood:Math.random(),uncertain:Math.random()<.10,car:outingPick(['srebrny','ciemny','biały','czerwony']),repeat:Math.random()<.20};
}
function witnessOpening(e){
 const p=witnessProfile(e),tone=p.mood<.45?'Dzień dobry, dzwonię ponownie.':p.mood<.75?'Proszę się pospieszyć!':p.mood<.90?'Boże, proszę szybko przyjechać!':'Ile jeszcze mamy czekać?!';
 const more=e.preArrivalGrowth?'Coraz więcej dymu.':e.type==='P'?'Widzę dym od strony drogi.':isRoadCall(e)?'Kolejne samochody zatrzymują się na drodze.':'Jestem na miejscu, mogę wskazać dojazd.';
 return tone+' '+more+' '+(p.uncertain?'To okolice '+e.city+', nie widzę numeru.':getSafePlace(e)+'.');
}
function witnessReply(e,text){
 if(e.tasks90?.callBack)return answer90({kind90:'caller'},e,normalizeRadioText(text));
 if(e.story&&/ile|ilu|swiad|pasazer|osob|ludzi|samochod|pojazd|w srodku/.test(normalizeRadioText(text)))return e.story.reports[0];
 if(e.search&&!e.search.fixed&&/adres|gdzie|miejsc|dojaz|ulic|numer|doklad|lokaliz|widac|kierun|wezel|kilometr|trafic|znak|sprawdz|pomy[lł]/.test(normalizeRadioText(text))){
  e.search.verified=true;
  return e.search.hint+' '+e.search.street+'. '+(getSimulationClockParts().phase==='Noc'?'Wyjdę z latarką do drogi.':'Wyślę dokładny punkt na mapie.');
 }
 const n=normalizeRadioText(text),p=witnessProfile(e),d=normalizeRadioText(e.desc);
 const trapped=trappedAnswer(e,n,true);if(trapped)return trapped;
 if(/adres|gdzie|numer|dojazd|ulic|dokladn/.test(n)){
  if(p.uncertain&&!p.asked){p.asked=true;return 'Jestem w okolicy '+e.city+'. Chwileczkę, sprawdzę numer.';}
  p.uncertain=false;return 'Już widzę, to '+getSafePlace(e)+'. Mogę wyjść do drogi.';
 }
 if(/kolor|mark|auto|pojazd|samochod/.test(n)&&isRoadCall(e)){
  const color=d.match(/\b(bial|czarn|srebrn|czerwon|niebiesk|szar)\w*/)?.[1];
  return 'Widzę '+(color?color.replace('bial','biał').replace(/[ae]$/,'y'):p.car)+' samochód'+(/ciezar/.test(d)?' ciężarowy':/dostaw/.test(d)?' dostawczy':/osobow/.test(d)?' osobowy':'')+'.';
 }
 if(/ludz|osob|rann|poszkod|srodku|ktos/.test(n))return e.people?peopleReport(e)||'Nie widzę osób poszkodowanych.':/uwiez|zakleszcz|rann|poszkod/.test(d)?'Ktoś może potrzebować pomocy, nie wiem dokładnie ile osób.':'Nie wiem, czy wszyscy wyszli.';
 if(/nadal|dalej|zagrozen|pali|dym/.test(n))return e.overhaul||e.falseAlarmDetected?'Nie widzę już bezpośredniego zagrożenia.':e.type==='P'?'Nadal widzę dym.':'Sytuacja nadal wygląda tak jak w zgłoszeniu.';
 if(/dziek|koniec/.test(n))return 'Dziękuję, do widzenia.';
 return witnessClarify(e,p);
}
function witnessTick(e){
 if(e.firstArrived||e.monitoringAlarm||!e.vehicles.some(x=>x.phase==='TRAVEL'))return;
 const p=witnessProfile(e);
 p.due??=simClockSeconds+240;
 if(!p.repeat||p.called||simClockSeconds<p.due||swdPhoneCalls.some(x=>x.id===e.id&&['ringing','active'].includes(x.status)))return;
 p.called=true;
 operationalPhone('witness','Świadek – '+e.city,witnessOpening(e),e.id);
}
function callWitness(e){
 if(e.monitoringAlarm)throw Error('To alarm z monitoringu.');
 if(swdPhoneCalls.some(x=>x.source==='witness'&&x.id===e.id&&['active','ringing','waiting'].includes(x.status)))throw Error('Połączenie ze świadkiem już trwa.');
 const c=operationalPhone('witness','Zgłaszający – '+e.city,'',e.id);
 c.status=Math.random()<.15?'ended':'active';
 c.logs.push(c.status==='ended'?'Brak odpowiedzi.':c.label+': '+witnessOpening(e));
 return c.key;
}
function atScene(e){return activeSupportVehicles(e).filter(x=>x.phase==='ONSITE'&&!x.run90);}
function incidentLead(e){return atScene(e).find(x=>x.id===e.kdrVehicleId)||atScene(e).find(v=>!cargo87(v));}
function actionReport(e,text,who=incidentLead(e)){
 if(who)incidentUpdate(e,who,text,currentCountyCallsign,true);
}
function commandTick(e){
 if(e.status!=='ACTIVE')return;
 if(e.awaitingProvince||e.type==='PZR'||e.regionalTrip||e.plannedOuting||e.falseAlarmDetected)return;
 const active=activeSupportVehicles(e).filter(x=>!x.reliefFor);
 const leader=incidentLead(e);
 if(!e.awaitingProvince&&!e.closure&&!e.officerAsked&&!active.some(v=>v.dutyOfficer||v.id==='300[L]95')){
   if(active.length>=15){
     const officer=officerUnit();
     if(officer){e.officerReason=officerTrigger(e);dispatchDutyVehicle(e,officer);}
   }else if(officerEligible(e)&&leader&&e.reconReport&&!e.officerRequested&&(e.people?.injured>=4||e.fireStage>=2||new Set(active.map(x=>x.specialistKind).filter(Boolean)).size>=2)){
     e.officerRequested=true;e.officerReason=officerTrigger(e);
     actionReport(e,'Proszę o zadysponowanie oficera operacyjnego KM PSP. Potrzebuję wsparcia w dowodzeniu.');
   }
 }
 if(e.finding)return;
 witnessTick(e);
 if(!leader||!e.reconReport||e.closure||e.overhaul)return;
 closeKnown861(e);
 if(e.questionEnabled==null)e.questionEnabled=Math.random()<.35;
 if(!e.questionEnabled)return;
 e.answers||=[];
 if(e.kdrQuestion&&simClockSeconds-e.kdrQuestion.time>=3600){e.answers.push(e.kdrQuestion);delete e.kdrQuestion;}
 if(e.answers.length>=3||e.kdrQuestion||e.enRouteQuestion&&Date.now()-e.enRouteQuestion.askedAt<180000)return;
 e.questionAt??=simClockSeconds+180;
 if(simClockSeconds<e.questionAt)return;
 const coming=incoming861(e);
 const unknown=coming.filter(v=>v.reported861!==e.id&&!known861(e,v));
 const ospUnknown=unknown.filter(ospOnCard861);
 const options=[
 ...['police','prm'].map(k=>[k,(k==='prm'?e.people?.injured>0:isRoadCall(e))&&!e.services?.[k]&&!serviceDone(e,k)&&!e.serviceArrivals?.[k],'Potwierdź, czy '+(k==='prm'?'ZRM został już powiadomiony?':'Policja została już powiadomiona?')]),
 ['lift',unknown.some(v=>/^S[HD]/i.test(v.name)),unknown.some(v=>/^SH/i.test(v.name))?'Za ile dojedzie podnośnik?':'Za ile dojedzie drabina?'],
 ['osp',ospUnknown.length&&unknown.length===coming.length&&!e.answers.some(a=>a.key==='count'&&a.answer&&a.fleet===coming.map(v=>v.id).sort().join()),'Która OSP do nas jedzie?'],
 ['energy',!e.currentOff&&e.services?.energy&&!serviceDone(e,'energy'),'Masz już informację o odłączeniu prądu?'],
 ['count',unknown.length&&unknown.length===coming.length&&!e.answers.some(a=>a.key==='osp'&&a.answer&&a.fleet===coming.map(v=>v.id).sort().join()),'Ile zastępów jeszcze do mnie jedzie?'],
 ['water',waterGap(e),'Jak wygląda organizacja dowożenia wody?'],
 ['cpr',e.additionalCPR?.length,'Co wynika z kolejnych zgłoszeń CPR?'],
 ...['prm','lpr','police','gas'].map(k=>[k,e.services?.[k]&&!serviceDone(e,k)&&!e.serviceArrivals?.[k],'Czy wiadomo, kiedy dotrze '+serviceTypes[k][0]+'?'])
 ].filter(([key,ok])=>ok&&!e.answers.some(x=>x.key===key));
 if(!options.length)return;
 const [key,,question]=outingPick(options);
 e.kdrQuestion={key,question,time:simClockSeconds,vehicle:leader.id};
 actionReport(e,question);
}
function deskReadback(e,v,text){
 const n=normalizeRadioText(text);
 if(!v||v.awaitAlarm||e.plannedOuting||e.type==='PZR')return '';
 if(/powtorz (?:co|moja|dyspozyc|instrukcj)|co (?:ci |wam )?(?:pisalem|przekazalem|kazalem|mowilem)|jaki byl rozkaz/.test(n)&&v.deskNote5)return 'Od stanowiska mam: '+v.deskNote5;
 if(text.includes('?')||/\b(?:czy|kiedy|ile|jakie|ktora|ktore|jaka|gdzie|kto|zawroc|wracaj|odwolaj|przedysponuj|wyslij|zadysponuj|zmiana dyspozycji)\b/.test(n))return '';
 let reply='';
 const access=text.match(/(?:wjazd|dojazd|wje(?:dź|dz)(?:cie)?|podjed(?:ź|z)(?:cie)?)\s+((?:tylko |jest )?(?:od|przez|bram[aą]|ulic[aą])\s+.{2,100})/iu);
 if(access&&v.phase==='TRAVEL'){e.enRouteInfo=text.slice(0,200);reply='Przyjąłem, dojazd '+access[1].replace(/[.!]+$/,'')+'.';}
 else if(/(?:daj(?:cie)? znac|zglos(?:cie)?|melduj(?:cie)?|zameld[u]?j(?:cie)?).*(?:dojed|dojaz|na miejscu|dotrz)/.test(n))reply=v.phase==='ONSITE'?'Jesteśmy już na miejscu.':'Przyjąłem, zgłoszę dojazd.';
 else if(/(?:daj(?:cie)? znac|zglos(?:cie)?|melduj(?:cie)?|zameld[u]?j(?:cie)?).*rozpozn/.test(n))reply=v.phase==='ONSITE'&&e.reconReport?String(e.reconReport):'Przyjąłem, podam meldunek po rozpoznaniu.';
 else if(/(?:nie mam|nie bedzie|brak|nie wysle).*(?:zastep|wsparc|woln|nikogo|dodatkow)|nikt (?:wiecej )?nie jedzie/.test(n))reply='Przyjąłem, bez dodatkowego wsparcia ze stanowiska.';
 else if(/(?:jedzie|jada|w drodze|dojedzie|bedzie za|wyslalem|wysylam|dysponuje)/.test(n)&&/\b(?:osp|jrg|gba|gcba|zrm|lpr|policja|patrol|karetka|podnosnik|drabina|zastep\w*)\b/.test(n)){
   const service=[['ZRM',/zrm|karet/],['Policję',/polic|patrol/],['LPR',/lpr/],['podnośnik',/podnosnik/],['drabinę',/drabin/]].find(([,re])=>re.test(n));
   const eta=n.match(/\bza (\d+) (?:min\w*|m)\b/);
   const name=unitsOSP.map(ospRadioName).filter(x=>x.length>4&&(' '+n+' ').includes(' '+normalizeRadioText(x.slice(4))+' ')).sort((a,b)=>b.length-a.length)[0];
   reply='Przyjąłem, czekamy na '+(service?.[0]||name||'wsparcie')+(eta?' – za '+eta[1]+' min':'')+'.';
 }
 if(reply&&v.phase==='ONSITE'&&/jedzie|jada|wyslalem|wysylam|w drodze|dojedzie/.test(n)){
  const name=mentioned861(e,n);
  if(name)for(const car of incoming861(e))if(car.unitName===name)car.notified861=e.id;
  closeKnown861(e);
 }
 if(reply)v.deskNote5=text.slice(0,200);
 return reply;
}
function crewFacts5(e,v,n){
 if(!e||!v||e.plannedOuting||e.type==='PZR'||v.awaitAlarm||!['TRAVEL','PREP','ONSITE'].includes(v.phase)||/odwol|zawro|przedyspon|wyslij|zadysponuj|wracaj|zamiast|po co|dlaczego/.test(n))return '';
 const parts=[],fleet=activeSupportVehicles(e),here=v.phase==='ONSITE',known=here&&e.reconReport;
 const services=[['prm','ZRM',/\bzrm\b|karetk|ambulans/],['police','Patrol',/policj|patrol/],['lpr','LPR',/\blpr\b|smiglow/],['energy','Pogotowie energetyczne',/energet/],['gas','Pogotowie gazowe',/gazow/]];
 if(/za ile|kiedy|dotarl|dojecha|sa juz|juz sa|jest juz|juz jest|co z |jak z |macie juz|na miejscu|gdzie (?:jest|sa)/.test(n)&&!/potrzeb|wezw|odlacz|dysponuj|wylacz/.test(n)){
   for(const [k,label,re] of services){
    if(!re.test(n))continue;
    const row=e.serviceLog?.find(r=>r.key===k&&!r.end);
    const remaining=row?Math.ceil(serviceLeft(row)):0;
    const state=row?.arrival||e.serviceArrivals?.[k]?'na miejscu':
     !row&&serviceDone(e,k)?'już po działaniach':
     !row&&!e.services?.[k]?'brak potwierdzenia dyspozycji':
     k==='lpr'&&nightLanding(e)&&!e.landingReady?'czeka na zabezpieczenie lądowiska':
     remaining?'dojazd za '+formatMMSS(remaining):'czekamy na potwierdzenie dojazdu';
    parts.push(label+' – '+state+'.');
   }
 }
 const support=/kto.*(?:dojedzie|w drodze|jedzie do was)|(?:ktora|jaka|jakie|ktore|ile).*osp.*(?:jedzie|jedziecie|jada|drodze|dojedzie)|(?:kto|ile).*jeszcze.*(?:jedzie|jada|drodze|leci)|(?:kogo|co) (?:macie|masz) w drodze|za ile.*(?:wsparcie|pozostali|reszta)/.test(n);
 if(support){
  const others=fleet.filter(x=>x.id!==v.id&&!x.toPoint&&(!/\bosp\b/.test(n)||/OSP/i.test(x.unitName)));
  const moving=others.filter(x=>x.phase==='TRAVEL'),prep=others.filter(x=>x.phase==='PREP');
  e.focus={topic:'units',ids:moving.map(x=>x.id)};
  parts.push(moving.length?'W drodze '+moving.length+' zast. – '+moving.map(x=>movementRadioLabel(x)+' za '+driveETA(x)).join(', ')+'.':/\bosp\b/.test(n)?'Żadna kolejna OSP nie jest w drodze.':'Nikt więcej nie jedzie.');
  if(prep.length)parts.push('Wyjazd przygotowują: '+prep.map(movementRadioLabel).join(', ')+'.');
 }
 if(/(?:gdzie (?:wy |teraz )?(?:jestescie|utkneliscie|jestes)|daleko (?:macie|jeszcze)|ile (?:wam |ci )?(?:jeszcze )?(?:zostalo|brakuje) do (?:miejsca|dojazdu)|za ile (?:wy |tam )?(?:bedziecie|dojedziecie|dotrzecie|bedziesz|dojedziesz)|dojechaliscie|jestescie juz na miejscu|^za ile$)/.test(n)&&!/(?:zrm|polic|podnos|drabin|lpr|gcba|wsparcie)/.test(n)){
   parts.push(here?'Jesteśmy na miejscu.':v.staged?'Czekamy w punkcie koncentracji.':v.phase==='TRAVEL'?(liveReply(e,v,'gdzie jestescie')||'W drodze, dojazd za '+driveETA(v)+'.'):'Jeszcze nie wyjechaliśmy.');
 }
 if(/(?:czy |juz |^)(?:opanowane|ugaszone|opanowany|ugaszony|opanowaliscie)|(?:pozar|ogien|sytuacja).*(?:opanowan|ugaszon|pod kontrola)|(?:pali sie jeszcze|jeszcze sie pali|jak z ogniem)/.test(n)){
   parts.push(!known?'Potwierdzę po rozpoznaniu.':e.falseAlarmDetected?'Nie potwierdziliśmy pożaru.':e.overhaul?'Pożar zlokalizowany, dogaszamy.':e.contained?'Sytuacja opanowana, działania trwają.':e.type==='P'?'Nie potwierdzam jeszcze opanowania pożaru.':'Nie mam potwierdzenia pożaru.');
 }
 if(/kto (?:u was |tam |teraz )?(?:dowodzi|kieruje dzialaniami|jest kdr)|kogo (?:mam|mamy) na kdr/.test(n)){
   const lead=atScene(e).find(x=>x.id===e.kdrVehicleId);
   parts.push(lead?'Dowodzi '+movementRadioLabel(lead)+', '+lead.unitName+'.':'KDR jeszcze niepotwierdzony.');
 }
 const people=/ilu (?:macie |jest )?(?:rannych|poszkodowanych)|sa (?:jacys |tam )?(?:ranni|poszkodowani)|co z (?:rannymi|poszkodowanymi)|ktos (?:ranny|ucierpial)|ile (?:osob|rannych|poszkodowanych)/.test(n);
 const need=/potrzebuj(?:esz|ecie) (?:czegos|wsparcia|jeszcze kogos|pomocy)|cos (?:jeszcze )?(?:doslac|podeslac)|dacie (?:sobie )?rade|starczy wam|sil.*wystarcz/.test(n)&&!/polic|zrm|lpr/.test(n);
 if(!parts.length&&!/sa (?:jacys |tam )?(?:ranni|poszkodowani)|ktos (?:ranny|ucierpial)|cos (?:jeszcze )?(?:doslac|podeslac)|potrzebuj(?:esz|ecie) (?:czegos|jeszcze kogos)/.test(n))return '';
 if(people){e.focus={topic:'people'};parts.push(!known?'Liczbę poszkodowanych ustalimy po rozpoznaniu.':peopleReport(e)||'Nie potwierdziliśmy poszkodowanych.');}
 if(need)parts.push(!known?'Siły ocenię po rozpoznaniu.':e.contained||e.overhaul||e.falseAlarmDetected?'Dodatkowych zastępów nie potrzebuję.':radioNeeds(e));
 if(/przejezd|droga wolna|co z droga/.test(n))parts.push(e.roadFlow?.text||'Przejezdność jeszcze niepotwierdzona.');
 return [...new Set(parts)].join(' ');
}

function answerKdr(e,text){
 if(!e||e.status!=='ACTIVE'||e.closure||e.overhaul||!e.kdrQuestion||text.includes('?'))return;
 const q=e.kdrQuestion,n=normalizeRadioText(text),lead=incidentLead(e);
 if(/^(przyjalem|zrozumialem|ok|dobra|przyjeto)$/.test(n))return;
 if(!lead||/\b(?:ile|ilu|kto|kiedy|gdzie|czy|jak|ktora|ktore|co|czemu|dlaczego|powtorz|podaj|odwol|wracaj|zawroc|zadysponuj|przedysponuj|dajcie|daj|melduj|zglos|potrzebujecie)\b/.test(n))return;
 if(/^(?:dla |wywoluje |test |zglaszam |zmiana dyspozycji|(?:30)?[1-6] \d\d )/.test(n))return;
 if(/(?:juz jest|jest juz|sa juz|juz sa|macie juz|dotarl|dojecha|co z |jak z )/.test(n))return;
 const eta=/\b(?:za )?\d+(?: \d+)?(?: min\w*| sek\w*)?$|zaraz|za chwile|za moment|dojezdza/.test(n);
 const pending=/nie wiem|ustalam|sprawdzam|czekam na|nie mam informacji|brak informacji/.test(n);
 const none=/nikogo|nikt|brak wsparcia|brak wolnych|nie mam wolnych|nie jedzie|nie wysle/.test(n);
 const named=()=>unitsOSP.some(u=>(' '+n+' ').includes(' '+normalizeRadioText(ospRadioName(u).slice(4))+' '));
 const topics={osp:()=>/\bosp\b/.test(n)||named(),count:()=>/\bzastep|\bdwa\b|\btrzy\b|\bjeden\b|^\d+$|\d+ (?:jedzie|jada)/.test(n),
 lift:()=>/drabin|podnos|^sh |^sd /.test(n),energy:()=>/prad|odlacz|wylacz|zasilan|napieci|^tak$|^nie$/.test(n),
 water:()=>/wod|cystern|gcba|hydrant/.test(n),cpr:()=>/cpr|swiad|zglos|dym|ogien|osob/.test(n),
 prm:()=>/karet|zrm|prm/.test(n),lpr:()=>/lpr|smiglo|ratownik/.test(n),police:()=>/polic|patrol/.test(n),gas:()=>/gaz/.test(n)};
 if(['prm','police'].includes(q.key)&&q.question?.includes('powiadomion')&&/tak|nie$|powiadom|wyslan|w drodze|juz jed|zadyspon|zgloszon|jeszcze nie/.test(n)){
  q.answer=text;(e.answers??=[]).push(q);delete e.kdrQuestion;e.questionAt=simClockSeconds+480;
  return {lead,reply:/^nie|jeszcze nie|nie powiadom/.test(n)?'Przyjąłem. Proszę o powiadomienie '+(q.key==='police'?'Policji.':'ZRM.'):'Przyjąłem, '+serviceTypes[q.key][0]+' – '+serviceAnswer83(e,q.key)+'.'};
 }
 const timed=['lift','prm','lpr','police','gas'].includes(q.key);
 if(!pending&&!topics[q.key]?.()&&!(none&&['osp','count','lift'].includes(q.key))&&!(timed&&eta&&!/zrm|polic|lpr|gaz|drabin|podnos|osp|karet/.test(n)))return;
 if(pending){q.time=simClockSeconds;q.reminded=false;return {lead,reply:'Przyjąłem, czekam na potwierdzenie.'};}
 q.fleet=activeSupportVehicles(e).filter(x=>x.phase==='TRAVEL'&&!x.toPoint).map(x=>x.id).sort().join();
 q.answer=text;(e.answers||=[]).push(q);delete e.kdrQuestion;e.questionAt=simClockSeconds+480;
 const reply=none?'Przyjąłem, bez dalszego wsparcia.':(q.key==='osp'&&contact861(e,lead,n))||deskReadback(e,lead,text)||
  (timed?'Przyjąłem, czekamy na '+(q.key==='lift'?'sprzęt wysokościowy':serviceTypes[q.key][0])+'.':
   q.key==='energy'?'Przyjąłem informację o zasilaniu.':q.key==='count'?'Przyjąłem, czekamy na dojazd.':q.key==='osp'?'Przyjąłem, czekamy na wsparcie.':'Przyjąłem.');
 lead.deskNote5=text.slice(0,200);
 return {lead,reply};
}
function officerUnit(){
 const officer=dutyOfficer();
 if(events.some(e=>e.vehicles.some(v=>(v.dutyOfficer||v.id==='300[L]95')&&v.phase!=='DONE')))return null;
 const home=unitsPSP.find(u=>u.vehicles.some(v=>v.id.startsWith('30'+officer.j+'[L]')));
 const city=unitsPSP.find(u=>/^KM PSP/.test(u.name));
 for(const u of [home,city]){
  if(!u||!unitExactLocations[u.name])continue;
  const cars=u.vehicles.filter(v=>/^SLOp\b/i.test(v.name)&&ospExtraAvailable(v)&&
    !plannedOutings.some(p=>p.vehicleId===v.id&&p.state==='scheduled')&&(!staffLimit(u)||staffFree(u.name)>=staffCrew(v)));
  const car=cars.find(v=>v.id==='300[L]95')||cars[0];
  if(car)return {u,car,officer};
 }
 return null;
}
function releaseCrew(e,v){
 if(!unitExactLocations[v.unitName]||v.detachedReturn)return;
 const was=v.phase;
 if(!recallVehicle(e,v,null,false))return;
 if(was==='ONSITE'&&v.returnGeometry?.length===1)v.returnOrigin=destination22(e,v);
 v.sector=null;
}
function leaveGuard(e,keep,why){
 const on=atScene(e);
 if(!incidentLead(e)||!keep||!on.includes(keep)||on.some(v=>v.specialistKind))return;
 const leader=incidentLead(e);
 actionReport(e,sk88(commanderForVehicle(leader.id)||label88(leader))+(e.closure?.stage==='guard'?'dogaszanie zakończone. Do dozoru pozostaje '+label88(keep)+'.':why+' Pozostaje '+label88(keep)+'.')+(on.length>1?' Pozostali wracają do jednostek.':''));
 for(const v of on)if(v!==keep&&v!==leader)releaseCrew(e,v);
 if(leader!==keep)releaseCrew(e,leader);
 updateIncidentCommand(e,keep);
}
function releaseEnRoute(e){
 if(e.enRouteReleaseChecked||e.overhaul||e.closure||e.people?.critical||e.reinforcement||waterGap(e)||e.developmentReport||suggestedGroup(e))return;
 const on=atScene(e);
 const spare=activeSupportVehicles(e).find(v=>v.phase==='TRAVEL'&&!v.toPoint&&!v.staged&&!v.specialistKind&&!v.gear&&/^G(?:L|C)?BA/.test(v.name)&&on.some(x=>x.name.slice(0,3)===v.name.slice(0,3)));
 if(!spare||!evaluateTacticalForces({...e,vehicles:on}).sufficient)return;
 e.enRouteReleaseChecked=true;
 if(Math.random()>=.15)return;
 actionReport(e,known861(e,spare)?'Siły na miejscu wystarczą. Zawracam '+label88(spare)+' do jednostki.':'Siły na miejscu wystarczą. Jeżeli wysłałeś dodatkowy gaśniczy, możesz go zawrócić.');
 releaseCrew(e,spare);
}
const transferOptions={
 police:['Policji',5,30],road:['zarządcy drogi',15,60],owner:['właścicielowi',10,60],manager:['zarządcy obiektu',10,60],commune:['przedstawicielowi gminy',10,60],
 energy:['pogotowiu energetycznemu',10,50],tow:['pomocy drogowej',15,60],building:['nadzorowi budowlanemu',30,120]
};
function closureStep(e){
 if(e.falseAlarmDetected||e.regionalTrip||e.plannedOuting||!e.reconReport)return false;
 const on=atScene(e),osp=guardCrew(on);
 if(!on.length)return false;
 if(e.inquiry){
  if(!e.inquiry.team){e.remainingSeconds=1;return true;}
  if(holdForInquiry(e,on,osp))return true;
  if(e.closure?.stage==='inquiry')delete e.closure;
  e.lightChecked=true;
  if(isRoadCall(e))return false;
 }
 if(e.closure?.stage==='light'){
  roadEnd83(e);
  actionReport(e,'Policja zakończyła czynności. '+(e.closure.car||incidentLead(e)?.id)+' zwija oświetlenie i wraca do bazy.');delete e.closure;return false;
 }
 if(!e.closure&&!e.lightChecked&&getSimulationClockParts().phase==='Noc'&&isRoadCall(e)&&e.serviceArrivals?.police){
   e.lightChecked=true;
   if(Math.random()<.4&&!on.some(x=>x.specialistKind)){
    e.remainingSeconds=(30+Math.floor(Math.random()*91))*5;
    e.closure={stage:'light',car:(osp||incidentLead(e)).id,until:simClockSeconds+12*e.remainingSeconds};
    leaveGuard(e,osp||incidentLead(e),'Na prośbę Policji oświetlamy miejsce wypadku.');return true;
   }
 }
 if(e.closure?.stage==='guard'){
  if(e.closure.flare){
   e.closure=null;e.overhaul=false;e.contained=false;e.fireStage=1;e.waterChecked=false;delete e.waterSupply;
   e.remainingSeconds=150;e.developmentReport='Ponowny rozwój pożaru podczas dozoru.';
   e.reinforcement={before:on.map(v=>v.id),kinds:['zastęp gaśniczy']};
   actionReport(e,e.developmentReport+' Proszę o dodatkowy zastęp gaśniczy.');return true;
  }
  actionReport(e,'Dozór zakończony, nie stwierdziliśmy ponownego zarzewia ognia.');
  delete e.closure;
 }
 if(!e.inquiry&&!e.closure&&!e.guardChecked&&e.overhaul&&osp&&!e.people?.critical&&!on.some(x=>x.specialistKind)){
  e.guardChecked=true;
  if(e.releasedStage||Math.random()<.2){
   e.closure={stage:'guard',flare:Math.random()<.03};
   e.remainingSeconds=(30+Math.floor(Math.random()*91))*5;
   leaveGuard(e,osp,'Dogaszanie zakończone. Rozpoczynamy dozór pogorzeliska.');return true;
  }
 }
 if(e.closure?.stage==='wait'){
  const k=e.closure.key;
  if(k!=='owner'&&!e.serviceArrivals?.[k]&&!serviceDone(e,k)&&e.services?.[k]){
   const log=e.serviceLog?.find(row=>row.key===k&&!row.end);
   if(log&&serviceLeft(log)>0){e.remainingSeconds=1;return true;}
  }
  if(k==='police'&&isRoadCall(e)&&e.serviceArrivals?.police){roadEnd83(e);return false;}
  const recipient=transferOptions[k][0];
  e.handover='Miejsce zdarzenia przekazano '+recipient+' o '+getSimulationTimeOnly()+'.';
  if(e.ewid?.data){
   const before=e.ewid.data.actions||'';
   e.ewid.data.actions=[before,e.handover].filter(Boolean).join(' ');
   (e.ewid.history||=[]).push({time:Date.now(),user:'SWD',field:ewidLabels.actions,before,after:e.ewid.data.actions});
   e.ewid.version=(e.ewid.version||0)+1;
  }
  actionReport(e,e.handover);return false;
 }
 if(e.serviceLog?.some(r=>r.key==='police'&&!r.end)&&e.services?.police&&isRoadCall(e)&&isSimulationNight()&&!serviceDone(e,'police')&&!e.serviceArrivals?.police){e.remainingSeconds=1;return true;}
 const keys=Object.keys(transferOptions).filter(k=>k!=='owner'&&e.services?.[k]&&!serviceDone(e,k));
 if(/budyn|mieszkan|domu|dach|gospodar|magazyn|hal[ai]|posesj|szkol|gmin|blok|kamienic/.test(normalizeRadioText(e.desc)))keys.unshift(/blok|kamienic|magazyn|hali|wielorodz/.test(normalizeRadioText(e.desc))?'manager':/gmin|szkol|publiczn/.test(normalizeRadioText(e.desc))?'commune':'owner');
 const key=keys[0];if(!key)return false;
 const [name,min,max]=transferOptions[key];
 e.closure={stage:'wait',key};
 const service=e.serviceLog?.find(x=>x.key===key&&!x.end&&!x.arrival);
 e.remainingSeconds=e.serviceArrivals?.[key]?1:(min+Math.floor(Math.random()*(max-min+1)))*5;
 if(service)e.remainingSeconds=Math.min(e.remainingSeconds,Math.max(1,Math.ceil(serviceLeft(service)/12)));
 const why='Działania ratownicze zakończone, pozostajemy do przekazania miejsca '+name+'.';
 if(on.length>1&&!on.some(v=>v.specialistKind))leaveGuard(e,osp||incidentLead(e),why);
 else actionReport(e,why);
 return true;
}
const commandSectors=['I – działania gaśnicze','II – obrona','III – zaopatrzenie wodne','IV – ewakuacja','V – zabezpieczenie medyczne'];
function sectorLeader(e,sector){
 const members=atScene(e).filter(v=>v.sector===sector);
 return members.find(v=>v.id===e.sectorHeads?.[sector])||members[0];
}
function moveOrigin(e,v){
 if(v.phase==='PREP'){const b=unitExactLocations[v.unitName];return [b.lat,b.lng];}
 const path=v.travelGeometry;
 if(!path?.length)throw Error('Oczekiwanie na trasę.');
 return path[Math.round(Math.min(1,Math.max(0,1-v.travelTime/Math.max(1,v.baseRouteSeconds)))*(path.length-1))];
}
async function operationsCommand(q,e){
 if(q.action==='desk90')return operate90(q,e);
 if(q.action==='tablet83')throw Error('Status przekazuje zastęp.');
 if(q.action==='ewCall8')return ewCall8(e,true,q.operator);
 if(['ssp8','close8','term8','verify8','sync8','group8','ungroup8','merge8'].includes(q.action))return manage8(q,e);
 if(['kwStop','kwAlarm'].includes(q.action))return kwOrder(q);
 if(q.action==='inspect'||q.action==='interrupt')return inspectCommand(q);
 if(!e||e.status!=='ACTIVE'||e.type==='PZR'||e.plannedOuting||e.regionalTrip)throw Error('Wybierz aktywną kartę zdarzenia.');
 if(q.action==='change87'){changeLead87(e);e.revision=(e.revision||0)+1;return;}
 if(q.action==='cargo87'){
   const pair=pickCargo87(e);
   if(!pair||!incidentLead(e)||e.closure||e.cargoDelivered87||activeSupportVehicles(e).some(cargo87))throw Error('Brak możliwości wysłania samochodu kwatermistrzowskiego.');
   dispatchDutyVehicle(e,{...pair,cargo:true});return;
 }
 if(q.action==='report6')return dialReport6(e,e.additionalCPR?.find(r=>r.id===q.ref),q);
 if(q.action==='witness'){const key=callWitness(e);dialDelay(swdPhoneCalls.find(c=>c.key===key),q);return key;}
 if(['correct','gate','manual'].includes(q.action))return changeTarget(e,q);
 const active=activeSupportVehicles(e),v=active.find(x=>x.id===q.vehicle);
 const bump=()=>{e.revision=(e.revision||0)+1;};
 if(q.action==='officer'){
  const pair=officerUnit();
  if(!pair||active.some(x=>x.id==='300[L]95')||e.closure)throw Error('Oficer niedostępny.');
  if(!dispatchDutyVehicle(e,pair))throw Error('Oficer niedostępny.');return;
 }
 if(q.action==='point'){
  if(!Number.isFinite(q.lat)||!Number.isFinite(q.lng)||!Number.isFinite(e.lat)||!Number.isFinite(e.lng)||haversineKm(e.lat,e.lng,q.lat,q.lng)>15||Math.abs(q.lat)>90||Math.abs(q.lng)>180)throw Error('Wybierz punkt do 15 km od zdarzenia.');
  if(active.some(x=>x.toPoint||x.staged))throw Error('Najpierw zwolnij zastępy z punktu.');
  e.point=[q.lat,q.lng];bump();return;
 }
 if(!v)throw Error('Zastęp niedostępny.');
 if(q.action==='stage'||q.action==='advance'){
  const stage=q.action==='stage';
  if(!e.point||!['PREP','TRAVEL'].includes(v.phase)||stage&&v.toPoint||!stage&&!v.toPoint||v.delayPlan?.wait>0)throw Error('Nie można teraz zmienić trasy.');
  const origin=moveOrigin(e,v),target=stage?e.point:[e.lat,e.lng],oldPhase=v.phase,point=e.point;
  const route=await getRoadRouting(...origin,...target,true);
  if(e.status!=='ACTIVE'||!e.vehicles.includes(v)||oldPhase!==v.phase||e.point!==point||!route.coordinates?.length)throw Error('Brak aktualnej trasy. Spróbuj ponownie.');
  v.toPoint=stage;v.staged=false;v.travelOrigin=origin;v.travelGeometry=route.coordinates;
  v.travelTime=v.baseRouteSeconds=Math.max(1,Math.round(route.durationSec));
  delete v.delayPlan;delete v.railStops;delete v.obstruction;
  bump();return;
 }
 if(q.action==='sector'){
  const i=q.sector;
  if((active.length<8&&!e.sectors)||!Number.isInteger(i)||i<0||i>5||v.phase!=='ONSITE')throw Error('Odcinki dostępne od 8 zastępów.');
  e.sectors=true;v.sector=i;e.sectorHeads||={};
  if(i&&(!sectorLeader(e,i)||q.leader||!e.sectorHeads[i]))e.sectorHeads[i]=v.id;
  bump();return;
 }
 if(q.action==='report'&&v.sector&&v.phase==='ONSITE'){
  const lead=sectorLeader(e,v.sector),cars=atScene(e).filter(x=>x.sector===v.sector);
  actionReport(e,'OB '+commandSectors[v.sector-1]+'. Działają '+cars.map(x=>x.id).join(', ')+'. '+(v.sector===3?waterRequest(e):v.sector===5?peopleReport(e)||'Brak zgłoszonych poszkodowanych.':e.developmentReport||e.reconReport||'Trwa rozpoznanie.'),lead);return;
 }
 throw Error('Nieprawidłowe polecenie.');
}
function opsLine(parent,text){
 const row=document.createElement('div');row.style.cssText='padding:7px;background:white;border-bottom:1px solid #ccc;line-height:1.6';row.textContent=text;parent.append(row);return row;
}
function opsRequest(action,data={}){return swdRequest({op:'operations',action,...data});}
function inspectionPanel(){
 const d=extraDialog('Digitex • Inspekcje OSP i JRG',610);
 extraButton(d,'Inspekcja JRG • KW PSP',kwPanel);
 const list=document.createElement('div');d.append(list);
 let stamp;
 function draw(){
  if(!d.isConnected)return;
  const rows=(regional.inspections?.rows||[]).filter(r=>r.state!=='plan');
  const next=JSON.stringify(rows);
  if(stamp!==next){
   stamp=next;list.replaceChildren();
   if(!rows.length)opsLine(list,'Brak zgłoszonych inspekcji na tej służbie.');
   for(const r of rows){
    const row=opsLine(list,(r.teamId?r.teamId+' • ':'')+r.unit+' • '+r.district+' • '+({travel:'KM PSP w drodze',ready:'Oczekiwanie na selekt',alarm:'Zbieranie obsady',check:'Trwa kontrola',end:r.result}[r.state]));
    if(r.alarm!=null)opsLine(row,r.car+' • alarm '+formatGameTime(r.alarm)+(r.depart?' • wyjazd '+formatGameTime(r.depart)+' • czas reakcji '+formatMMSS(r.depart-r.alarm):'')+(r.crew!=null?' • '+r.crew+' os. • kierowca '+(r.driver?'tak':'nie')+' • dowódca '+(r.commander?'tak':'nie'):'')+' • koniec '+formatGameTime(r.finish||r.end));
    const send=(action,vehicle)=>opsRequest(action,{key:r.key,vehicle}).catch(e=>alert(e.message));
    if(r.state==='ready'){
     const choice=document.createElement('select');
     for(const v of unitsOSP.find(u=>u.name===r.unit)?.vehicles||[])if(ospExtraAvailable(v))choice.add(new Option(v.id+' '+v.name,v.id));
     row.append(document.createElement('br'),choice);
     extraButton(row,'Digitex – uruchom selekt',()=>send('inspect',choice.value)).disabled=!choice.length;
    }
    if(['travel','ready','alarm','check'].includes(r.state))extraButton(row,'Przerwij inspekcję',()=>send('interrupt'));
   }
  }
  setTimeout(draw,1000);
 }
 draw();extraButton(d,'Zamknij',()=>d.remove());
}
async function callFromCard(id=selectedEvIdForRadio){
 try{const key=await opsRequest('witness',{id});openSwdPhone(key);}catch(e){alert(e.message);}
}
let stopPointPick;
function pickCommandPoint(id,action='point'){
 stopPointPick?.();focusEventOnMap(id);
 setTimeout(()=>{
  if(!leafletMap)return alert('Mapa nie została załadowana.');
  const b=extraButton(document.body,'Wskaż punkt na mapie • Anuluj',()=>cancel());
  b.style.cssText='position:fixed;top:80px;left:35%;z-index:100000;background:#ffe59c;padding:8px';
  const cancel=()=>{b.remove();leafletMap.off('click',choose);stopPointPick=null;};
  const choose=async x=>{
   cancel();
   try{await opsRequest(action,{id,lat:x.latlng.lat,lng:x.latlng.lng});openOperations(id);}catch(e){alert(e.message);}
  };
  stopPointPick=cancel;leafletMap.once('click',choose);
 },500);
}
function openOperations(id=selectedEvIdForRadio){
 const e=events.find(x=>x.id===id&&x.status==='ACTIVE'&&!x.plannedOuting&&x.type!=='PZR'&&!x.regionalTrip);
 if(!e)return alert('Wybierz aktywną kartę zdarzenia.');
 const d=extraDialog('Dowodzenie • '+getSafePlace(e),740);
 const run=async(action,rest={})=>{
  try{await opsRequest(action,{id,...rest});d.remove();openOperations(id);}catch(err){alert(err.message);}
 };
 const active=activeSupportVehicles(e);
 opsLine(d,'KDR – '+(e.kdrVehicleId||'oczekiwanie na dojazd')+' • '+active.length+' zastępów'+(e.closure?' • '+(e.closure.stage==='inquiry'?'Oględziny':e.closure.stage==='guard'?'Dozór':'Przekazanie miejsca'):''));
 if(e.leadDesk)opsLine(d,'Stanowisko prowadzące – '+e.leadDesk);
 if(e.chain)opsLine(d,'Powiązane z kartą '+e.chain);
 if(e.cancelDecision)opsLine(d,'Decyzja po odwołaniu zgłoszenia • '+e.cancelDecision);
 if(e.cprUpdate)opsLine(d,'Uzupełnienie CPR • '+e.cprUpdate);
 if(e.lodged)opsLine(d,'Zamówione miejsca noclegowe – '+e.lodged);
 if(e.mealAt)opsLine(d,'Wyżywienie • '+e.portions+' porcji • '+(e.field813?.fed?'dostarczono':formatGameTime(e.mealAt)));
 if(e.search&&!e.search.fixed){
   opsLine(d,e.search.verified?'Zgłaszający potwierdził punkt • '+e.search.street:'Lokalizacja niepewna. Oddzwoń do zgłaszającego.');
   extraButton(d,'Oddzwoń',()=>{d.remove();callFromCard(id)});
   if(e.search.verified)extraButton(d,'Potwierdź lokalizację i przelicz trasy',()=>run('correct'));
   extraButton(d,'Korekta na mapie',()=>{d.remove();pickCommandPoint(id,'manual')});
 }
 if(e.gate&&!e.gate.sent)extraButton(d,'Przekaż nowy wjazd • '+e.gate.street,()=>run('gate'));
 if(e.province)opsLine(d,reportDue(e)?'Wymagany telefoniczny meldunek do SKKW':'Meldunek SKKW przyjęty o '+e.province.time);
 if(reportDue(e))extraButton(d,'Zadzwoń do SKKW',()=>{d.remove();openProvince(e)});
 if(e.inquiry)opsLine(d,inquiryStatus(e));
 if(e.story)opsLine(d,e.story.result||'Rozbieżne relacje • '+e.story.reports.join(' / '));
 if(e.roadFlow)opsLine(d,e.roadFlow.text);
 if(e.confirmedAccess)opsLine(d,'Potwierdzony dojazd • '+e.confirmedAccess);
 const availableOfficer=officerUnit();
 const kw87=pickCargo87(e);
 extraButton(d,'Kwatermistrzowski • '+(kw87?.car.id||'niedostępny'),()=>run('cargo87')).disabled=!kw87||!incidentLead(e)||!!e.closure||!!e.cargoDelivered87||activeSupportVehicles(e).some(cargo87);
 extraButton(d,'Podmiana KDR (6 h)',()=>run('change87')).disabled=!candidate87(e)||!e.reconReport||!!e.closure||simClockSeconds-(e.commandStart87??simClockSeconds)<21600;
 extraButton(d,'Oficer operacyjny • '+(availableOfficer?.car.id||'niedostępny'),()=>run('officer')).disabled=!availableOfficer||!!e.closure;
 extraButton(d,e.point?'Zmień PKSiŚ':'Wyznacz PKSiŚ na mapie',()=>{d.remove();pickCommandPoint(id);});
 extraButton(d,'Odśwież',()=>{d.remove();openOperations(id);});
 if(e.point)opsLine(d,'PKSiŚ • '+e.point.map(n=>n.toFixed(5)).join(', '));
 if(!e.sectors&&active.length<8)opsLine(d,'Odcinki bojowe dostępne od 8 zastępów.');
 for(const v of active){
  const row=opsLine(d,v.id+' • '+v.unitName+' • '+(v.staged?'W punkcie koncentracji':v.toPoint?'Do PKSiŚ':v.phase==='PREP'?'Alarmowanie':v.phase==='TRAVEL'?'W drodze':'Na miejscu')+' ');
  const vehicle=v.id;
  if(e.point&&v.phase!=='ONSITE')extraButton(row,v.toPoint?'Do działań':'Do PKSiŚ',()=>run(v.toPoint?'advance':'stage',{vehicle}));
  if(v.phase==='ONSITE'&&(active.length>=8||e.sectors)){
   const s=document.createElement('select');s.add(new Option('Bez odcinka','0'));
   commandSectors.forEach((name,i)=>s.add(new Option('OB '+name,i+1)));
   s.value=String(v.sector||0);row.append(s);
   s.onchange=()=>run('sector',{vehicle,sector:Number(s.value)});
   if(v.sector){
    if(sectorLeader(e,v.sector)===v)extraButton(row,'Dowódca OB • Meldunek',()=>run('report',{vehicle}));
    else extraButton(row,'Ustaw dowódcę',()=>run('sector',{vehicle,sector:v.sector,leader:true}));
   }
  }
 }
 extraButton(d,'Zamknij',()=>d.remove());
}

// Jedna załoga kontroli na zmianę. Trasa i stan są zapisywane przez silnik.
const inspectionRoutes=new WeakSet();
function inspectionPoint(team){
 const path=team.path;
 if(!path?.length)return team.origin;
 const t=Math.min(1,Math.max(0,(simClockSeconds-team.start)/Math.max(1,team.arrive-team.start)));
 const pos=t*(path.length-1),i=Math.floor(pos),a=path[i],b=path[Math.min(i+1,path.length-1)];
 return a.map((n,k)=>n+(b[k]-n)*(pos-i));
}
function inspectionCar(team){
 return unitsPSP.find(u=>u.name===team.base)?.vehicles.find(x=>x.id===team.id&&!withdrawn(x));
}
function inspectionLabel(team){
 if(team.mode==='home')return 'Powrót do komendy';
 if(team.mode==='site')return 'Inspekcja '+team.unit;
 return 'W drodze na inspekcję – '+team.unit;
}
function drawInspection(put){
 const t=regional.team;
 if(!t)return;
 const pos=inspectionPoint(t);
 if(!pos)return;
 const label=t.id+' • '+inspectionLabel(t)+(t.mode!=='site'&&!t.path?' • ustalanie trasy':'');
 const html='<div style="transform:translate(-50%,-115%);background:#193965;color:#000000;text-shadow:-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff;border:2px solid white;padding:4px 7px;border-radius:10px;font:bold 11px Tahoma;white-space:nowrap">'+label+'</div>';
 put('igo:'+t.id,L.marker(pos,{zIndexOffset:1400,icon:L.divIcon({className:'',html,iconSize:[0,0],iconAnchor:[0,0]})}));
}
function endTeam(t){
 if(t!==regional.team)return;
 const car=inspectionCar(t);
 if(car){car.status='green';delete car.inspectionLabel;}
 delete regional.team;
 logToMainRadio(t.id+' ➔ '+currentCountyCallsign,'Powrót po inspekcji, jesteśmy w komendzie.','#7CFC00',true,true);
}
function routeInspection(t){
 if(t.path||t.mode==='site'||inspectionRoutes.has(t)||t.retry>simClockSeconds)return;
 const dest=unitExactLocations[t.mode==='home'?t.base:t.unit];
 if(!dest)return;
 inspectionRoutes.add(t);
 getRoadRouting(...t.origin,dest.lat,dest.lng,true).then(route=>{
  if(regional.team!==t)return;
  if(!route?.coordinates?.length){
   if(t.mode==='home'&&t.back?.length)route={coordinates:t.back,durationSec:t.backSec};
   else{t.retry=simClockSeconds+180;return;}
  }
  t.path=route.coordinates;t.start=simClockSeconds;
  // Router zwraca czas skrócony do 40% dla przejazdów alarmowych.
  t.arrive=t.start+Math.max(12,Math.ceil(route.durationSec/0.4/12)*12);
  delete t.back;delete t.retry;
  const r=regional.inspections?.rows.find(x=>x.key===t.key);
  if(r&&t.mode==='out')r.due=t.arrive;
 }).catch(()=>{t.retry=simClockSeconds+180;}).finally(()=>inspectionRoutes.delete(t));
}
function sendTeam(r,previous=null){
 const base=previous?unitsPSP.find(u=>u.name===previous.base):unitsPSP.find(u=>/^KM PSP/.test(u.name));
 const car=previous?inspectionCar(previous):base?.vehicles.filter(v=>/^SLOp\b/i.test(v.name)&&ospExtraAvailable(v)&&!plannedOutings.some(p=>p.vehicleId===v.id&&p.state==='scheduled')).sort((a,b)=>Number(a.id==='300[L]95')-Number(b.id==='300[L]95'))[0];
 const loc=base&&unitExactLocations[base.name];
 if(!car||!loc||!unitExactLocations[r.unit])return;
 const t=regional.team={mode:'out',id:car.id,base:base.name,origin:previous?inspectionPoint(previous):[loc.lat,loc.lng],unit:r.unit,key:r.key};
 r.state='travel';r.teamId=car.id;delete r.due;
 car.status='orange';car.inspectionLabel=inspectionLabel(t);
 logToMainRadio(t.id+' ➔ '+currentCountyCallsign,'Wyjazd na inspekcję do '+r.unit+'.','#ffcc00',true,true);
 operationalPhone('inspection','KM PSP – inspekcja','Jedziemy na inspekcję '+r.unit+' ('+r.district+'). Dam znać, kiedy uruchomić selekt.',null,{inspection:r.key});
 routeInspection(t);
}
function returnTeam(r){
 const t=regional.team;
 if(!t||t.key!==r.key||t.mode==='home')return;
 const next=regional.inspections.rows.find(x=>x.state==='plan'&&x.start<=simClockSeconds+1800&&!inspectionBusy(x));
 if(next&&t.mode==='site'){sendTeam(next,t);if(regional.team!==t)return;}
 const origin=inspectionPoint(t),base=unitExactLocations[t.base];
 if(haversineKm(...origin,base.lat,base.lng)<.015){endTeam(t);return;}
 const back=t.path&&haversineKm(...t.path[0],base.lat,base.lng)<.3?[origin,...t.path.slice(0,Math.floor((t.path.length-1)*Math.min(1,(simClockSeconds-t.start)/(t.arrive-t.start)))+1).reverse()]:null;
 const home=regional.team={id:t.id,base:t.base,mode:'home',origin,back,backSec:Math.max(5,(Math.min(t.arrive,simClockSeconds)-t.start)*.4)};
 const car=inspectionCar(home);if(car){car.status='orange';car.inspectionLabel=inspectionLabel(home);}
 logToMainRadio(t.id+' ➔ '+currentCountyCallsign,'Wracamy do komendy.','#ffcc00',true,true);
 routeInspection(home);
}
function inspectionExchange(text){
 const n=normalizeRadioText(text),last=radioLastSender.get('main');
 const rows=regional.inspections?.rows.filter(x=>x.state==='check'&&x.dialog);
 if(!rows?.length)return false;
 const target=findExplicitlyCalledOspUnit(text);
 const r=rows.find(x=>target?target.name===x.unit:last?.id===x.car||(!last&&rows.length===1));
 if(!r)return false;
 const ack=/zglaszam|slucham|nadaj|nadawaj|odbior|mow|przyjal|zrozumial|prawidlow|inspekcj|kontrol|pozostan|pozostaj|dyspozycj|^ok$/.test(n);
 if(!ack)return false;
 logToMainRadio(currentCountyCallsign+' ➔ '+r.car,text,'#00ffff',true,true);
 if(r.dialog==='call'){
  const crew=['','jednego','dwóch','trzech','czterech','pięciu','sześciu','siedmiu','ośmiu','dziewięciu'][r.crew]||r.crew;
  const msg=r.reason?'Nie wyjedziemy, '+r.reason+'.':outingPick(['Zgłaszam wyjazd alarmowy w obsadzie '+crew+' ratowników.','Wyjeżdżamy alarmowo, '+r.crew+' osób.','Zgłaszamy wyjazd, obsada '+r.crew+' osób.']);
  logToMainRadio(r.car+' ➔ '+currentCountyCallsign,msg,'#ffcc00',true,true);
  r.dialog='confirm';
 }else{
  logToMainRadio(r.car+' ➔ '+currentCountyCallsign,outingPick(['Przyjąłem.','Zrozumiałem.','Przyjąłem, dziękuję.']),'#ffcc00',true,true);
  delete r.dialog;
 }
 return true;
}
function refuseExtra(n){
 return /(?:^| )(?:nie(?: |$)|niepotrzeb\w*|bez drug\w*|tylko (?:jeden|jednym|sredni\w*|ciezk\w*)|sam[aoy]? (?:sredni\w*|ciezk\w*|lekk\w*)|wystarczy (?:jeden|jeden zast[eę]p|sredni\w*|ciezk\w*)|(?:jeden|sredni\w*|ciezk\w*) wystarczy|drugi zostaje|zostancie)/.test(n);
}
async function offerExchange(text){
 const n=normalizeRadioText(text);
 if(text.includes('?')||!(refuseExtra(n)||/\b(tak|zgoda|jedzcie|wyslij|podeslij|wyjezdzajcie|dysponuj|mozecie|ruszajcie|bierzcie|wyjedzcie)\b/.test(n)))return false;
 const offers=secondOspOffers().concat([...ospDispatchQuestions.values()].filter(q=>q.stage==='offer'&&q.ev.status==='ACTIVE'&&q.v.phase==='PREP'));
 if(!offers.length)return false;
 const named=findExplicitlyCalledOspUnit(text),last=radioLastSender.get('main');
 const hit=offers.find(q=>named?q.unit===named:q.v.id===last?.id)||(!last&&!named&&offers.length===1?offers[0]:null);
 if(!hit)return false;
 return handleOspDispatchReply(text,hit.unit);
}
function dispatchDutyVehicle(e,pair,reliefFor=null){
 const {u,car}=pair,base=unitExactLocations[u.name];
 if(!base||!ospExtraAvailable(car)||activeSupportVehicles(e).some(v=>v.id===car.id))return;
 const sec=Math.max(1,Math.round(haversineKm(base.lat,base.lng,e.lat,e.lng)*20)||1);
 const v={...car,unitName:u.name,phase:'TRAVEL',prepTime:0,travelTime:sec,baseRouteSeconds:sec,travelOrigin:[base.lat,base.lng],travelGeometry:[],returnTime:sec,returnRouteSeconds:sec,returnGeometry:[]};
 if(pair.cargo){v.cargo87=true;v.load87=cargoLoad87(e);e.load87=v.load87;}else if(reliefFor){v.reliefFor=reliefFor.id;v.obsada=reliefFor.obsada;v.confirmedOspCrew=true;}
 else {e.officerAsked=true;v.dutyOfficer=pair.officer||dutyOfficer();v.staffCommander=v.dutyOfficer.name;}
 e.vehicles=e.vehicles.filter(old=>old.id!==v.id||old.phase!=='DONE');
 e.vehicles.push(v);car.status='orange';e.revision=(e.revision||0)+1;
 if(v.cargo87)actionReport(e,'Lublin 998, '+movementRadioLabel(v).replace('[L]','-')+', wyjazd do '+getSafePlace(e)+'. Wieziemy '+v.load87+'.',v);
 else actionReport(e,(v.dutyOfficer?'Oficer operacyjny, '+v.dutyOfficer.name+'. ':'')+'Zgłaszam wyjazd do karty '+e.id+', '+getSafePlace(e)+'.',v);
 ensureMovingRoad(e,v,false);
 return v;
}

// Obsługa wyjazdów planowych i pytań o wsparcie.
function securityDuty(e){
 const s=normalizeRadioText([e.subtype,e.desc].join(' '));
 return e.type!=='P'&&e.type!=='PZR'&&/zabezpieczen\w* (?:medyczne |przeciwpozarowe )?(?:imprez|koncert|mecz|festyn|zawod|wydarzen|dozyn)|imprez\w* masow/.test(s)&&
 !/pozar |zadym|wypadek|zaslab|interwencja|poszkodowan|resuscyt|wyciek/.test(normalizeRadioText(e.desc));
}
function syncDuty(e){
 if(securityDuty(e)){
  if(e.plannedOuting!=='zabezpieczenie imprezy'){
   e.plannedOuting='zabezpieczenie imprezy';e.dutyAuto=true;
   e.kdrVehicleId=e.kdrCallsign=e.kdrUnitName=null;
   e.recognitionPending=false;e.reconReport='';e.aiFollowups=[];delete e.reinforcement;delete e.steps;delete e.crewTalk;delete e.kdrQuestion;delete e.enRouteQuestion;
  }
 }else if(e.plannedOuting==='zabezpieczenie imprezy'&&(e.dutyAuto||e.type==='P'||/zadym|wypadek|zaslab|interwencja|poszkodowan|resuscyt|wyciek/.test(normalizeRadioText(e.desc)))){
  delete e.plannedOuting;delete e.dutyAuto;e.recognitionReported=false;e.recognitionDueAt=null;e.aiFollowupsInitialized=false;
  const lead=incidentLead(e);
  if(lead){updateIncidentCommand(e,lead);triggerArrivalRadioReport(e,lead);}
 }
}
function accessJob(e){
 const text=normalizeRadioText([e.desc,e.subtype].join(' '));
 return e.type==='MZ'&&/otwar\w* (?:drzwi|mieszkan|lokal)|dostep\w* do (?:mieszkan|lokal)|brak kontaktu z lokator|nie otwiera drzwi/.test(text)&&!/zadym|pozar|ulatnia|wyciek|zawal|zakleszcz|zagrozenie wybuchem/.test(text);
}
function supportReason(e){
 if(grassWork(e))return reinforcementStatus(e)||grassStaff(e).reason;
 if(e.finding)return findingReport(e);
 if(e.plannedOuting||e.falseAlarmDetected||e.overhaul||e.status==='FINISHED')return 'Nie potrzebujemy dodatkowych zastępów.';
 const cars=activeSupportVehicles(e);
 if(waterGap(e))return 'Za mało wody do prowadzenia działań. '+waterRequest(e);
 if(e.reinforcement&&/Nadal potrzebne/.test(reinforcementStatus(e)))return (e.developmentReport||'Sytuacja na miejscu się zmieniła.')+' '+reinforcementStatus(e);
 const gear=gearAnswer(e,requestedGear(e),false);
 if(gear)return (requestedGear(e)==='air'?'Potrzebujemy zapasu aparatów do dalszej pracy. ':'Potrzebujemy sprzętu specjalistycznego. ')+gear;
 if(accessJob(e)&&cars.length)return 'Do otwarcia mieszkania wystarczymy sami. Wycofuję prośbę o dodatkowy zastęp.';
 if(evaluateTacticalForces({...e,vehicles:cars}).sufficient)return 'Obecne siły wystarczą. Nie dosyłaj kolejnych zastępów.';
 const n=normalizeRadioText(e.desc);
 const why=/zderzen|wypad|zakleszcz/.test(n)?'Potrzebujemy wsparcia przy wykonaniu dostępu i zabezpieczeniu drogi.':/poszukiwan|zaginion/.test(n)?'Musimy przeszukać większy obszar.':e.type==='P'?'Brakuje nam obsady do równoczesnego gaszenia i zabezpieczenia miejsca.':'Nie mamy wystarczającej obsady do zabezpieczenia miejsca.';
 return why+' '+detailedSupport(e,cars);
}
function witnessClarify(e,p){
 const location=p.uncertain?'Jestem w okolicy '+e.city+'. Spróbuję odczytać numer.':'Jestem pod adresem '+getSafePlace(e)+'.';
 const topic=e.falseAlarmDetected||e.overhaul?'Nie widzę już bezpośredniego zagrożenia.':isRoadCall(e)?'Chodzi o zdarzenie na drodze. Inne samochody też się zatrzymują.':e.type==='P'?'Dzwonię w sprawie pożaru. Widzę dym od strony drogi.':'Chcę uzupełnić wcześniejsze zgłoszenie.';
 const answers=[topic+' '+location,'Chciałem przekazać, co widzę na miejscu. '+(p.uncertain?'Sprawdzam dokładny adres.':'Mogę wskazać dojazd.'),'Czy straż już jedzie? '+location];
 p.turn=((p.turn||0)+1);
 return answers[(p.turn-1)%answers.length];
}
function stageList(e){
 if(['crisis','search','bridge'].includes(e.road822?.mode))return [];
 if(wxCases87[e.issue87])return wxCases87[e.issue87].slice(2);
 if(case86(e))return [case86(e).first,case86(e).last];
 const n=normalizeRadioText(e.desc+' '+e.subtype);
 if(accessJob(e))return ['Sprawdzamy możliwość wejścia do mieszkania.','Uzyskaliśmy dostęp do lokalu.','Kończymy sprawdzanie mieszkania.'];
 if(e.type==='P'){
  const building=/mieszkan|dach|budyn|kamienic|hal[ai]|magazyn|poddasz|domu/.test(n);
  return building?['Rozpoczęliśmy działania gaśnicze.',...(/ewakuac|osoby wewnatrz|ludzie wewnatrz/.test(n)?['Pomagamy mieszkańcom opuścić zagrożoną część budynku.']:[]),'Przeszukujemy dostępne pomieszczenia.','Sprawdzamy sąsiednie pomieszczenia pod kątem zadymienia.','Kontrolujemy miejsca ukrytego zarzewia ognia.']:['Zabezpieczyliśmy teren wokół pożaru.','Trwają działania gaśnicze.','Sprawdzamy, czy ogień nie przeniósł się dalej.'];
 }
 if(isRoadCall(e)){
  const msgs=['Zabezpieczyliśmy miejsce zdarzenia.'];
  if(/zakleszcz|uwiez/.test(n)&&!/bez zakleszcz|brak zakleszcz/.test(n))msgs.push('Rozpoczynamy wykonywanie dostępu do poszkodowanego.','Wykonaliśmy dostęp do poszkodowanego.','Osoba uwolniona z pojazdu.');
  if(/olej|wyciek|paliw/.test(n))msgs.push('Przystępujemy do neutralizacji wycieku.');
  msgs.push('Usuwamy pozostałości zdarzenia z jezdni.');return msgs;
 }
 if(/zalani|podtop/.test(n))return ['Rozstawiamy pompy.','Trwa odpompowywanie wody.','Kontrolujemy poziom wody.'];
 if(/drzew|konar/.test(n))return ['Zabezpieczyliśmy teren wokół drzewa.','Usuwamy uszkodzone fragmenty drzewa.','Porządkujemy teren.'];
 return ['Zabezpieczyliśmy miejsce działań.','Sprawdzamy, czy zagrożenie zostało usunięte.'];
}
function patientWaiting(e){
 if(e.issue87==='human')return (e.steps?.next||0)<2;
 if([11,12,13,19,21,24,28,35].includes(e.case86))return (e.steps?.next||0)<2;
 const n=normalizeRadioText(e.desc);
 return (accessJob(e)&&!e.accessMade)||(isRoadCall(e)&&/zakleszcz|uwiez/.test(n)&&!/brak zakleszcz|bez zakleszcz/.test(n)&&!e.freed);
}
function fieldMessages(e){
 if(e.second89==='active'||pauseRadio89('event:'+e.id))return;
 if(e.plannedOuting||e.regionalTrip||!['P','MZ'].includes(e.type)||e.falseAlarmDetected||e.closure||e.overhaul||!e.reconReport||e.recognitionPending)return;
 const lead=incidentLead(e);if(!lead)return;
 const plan=e.steps??={lines:stageList(e),next:0,initial:Math.max(1,e.remainingSeconds),last:simClockSeconds};
 if(allDispatchedUnitsArrived(e)&&plan.next<plan.lines.length&&e.remainingSeconds<=plan.initial*(1-(plan.next+1)/(plan.lines.length+1))){
  const msg=plan.lines[plan.next++];
  if(msg.startsWith('Osoba uwolniona'))e.freed=true;
  if(msg.startsWith('Uzyskaliśmy dostęp'))e.accessMade=true;
  actionReport(e,msg);plan.last=simClockSeconds;return;
 }
 if(!e.patientSent&&e.people?.injured&&e.serviceArrivals?.prm&&!patientWaiting(e)&&simClockSeconds-plan.last>=120){
  e.patientSent=true;actionReport(e,medicalUpdate(e)||(e.people.injured===1?'Poszkodowany przekazany ZRM.':'Poszkodowani przekazani ZRM.'));return;
 }
 const peers=activeSupportVehicles(e).filter(x=>x!==lead&&['TRAVEL','ONSITE'].includes(x.phase)&&!x.toPoint);
 if(pauseRadio89('event:'+e.id)||!peers.length||e.peer883||e.nextPeer883>simClockSeconds||e.kdrQuestion||e.enRouteQuestion&&Date.now()-e.enRouteQuestion.askedAt<180000)return;
 const talk=e.crewTalk??={enabled:Math.random()<(peers.length>=5?.7:.4),used:[],at:simClockSeconds+180};
 if(!talk.enabled||talk.used.length>=4||simClockSeconds<talk.at)return;
 const choices=[];
 for(const x of peers){
  if(x.phase==='TRAVEL'){
    if(!known861(e,x)&&x.travelTime>0)choices.push([x,'eta','Za ile będziecie na miejscu?','Dojazd za '+eta861(x)+'.']);
   }
  else{
   if(e.type==='P'&&!e.contained&&!e.overhaul&&!e.talk883?.water&&/^G(C|L)?BA/.test(x.name))choices.push([x,'hose','Przygotujcie dodatkową linię gaśniczą.','Przyjąłem, przygotowujemy linię.']);
   if(isRoadCall(e))choices.push([x,'road','Zabezpieczcie dojazd od waszej strony.','Przyjąłem, zabezpieczamy dojazd.']);
   if(!windStop87(e)&&/^S[HD]/i.test(x.name))choices.push([x,'lift','Potwierdź możliwość rozstawienia sprzętu.','Sprawdzamy miejsce do rozstawienia.']);
   if(x.gear)choices.push([x,'gear','Potwierdź dostarczenie sprzętu.','Na miejscu, mamy '+x.gear.name+'.']);

  }
 }
 const pair=outingPick(choices.filter(x=>!talk.used.includes(x[1])));if(!pair)return;
 const [x,key,msg,answer]=pair;talk.used.push(key);talk.at=simClockSeconds+(peers.length>=5?420:720);
 incidentUpdate(e,lead,msg,radioVehicleLabel(x.id),true);
 incidentUpdate(e,x,answer,radioVehicleLabel(lead.id),true);
}


function deskCall(topic,opening,extra={}){
 return operationalPhone('desk',topic==='kw'?'KW PSP • inspekcja':'SKKW Lublin',opening,null,{topic,...extra});
}
function deskReply(c,text){
 if(c.topic==='aid87')return c.zone87+' • Punkt działa. Na miejscu zapewniamy ogrzane pomieszczenie i napoje. Proszę przekazać liczbę osób wymagających pomocy.';
 const n=normalizeRadioText(text);
 if(/powtor|jeszcze raz|slucham|o co chodzi/.test(n))return c.opening;
 if(c.aid)return c.opening+' Wskaż skład i potwierdź wyjazd lub odmów.';
 if(c.topic==='incident'){
   const event=events.find(e=>e.id===c.id);
   if(!event||event.status==='FINISHED')return 'Przyjąłem zakończenie działań.';
   if(/poprzedni|ostatni|co mowilem/.test(n))return event.deskNote?'Ostatni meldunek: '+event.deskNote:'Nie mam wcześniejszego meldunku telefonicznego.';
   event.deskNote=text.slice(0,320);
   return event.people?.injured&&!/poszkod|zrm|rann|zabr|szpital/.test(n)?'Przyjąłem. A co z poszkodowanymi?':'Przyjąłem meldunek, dziękuję.';
 }
 if(c.topic==='kw')return kwLabel(regional.kw)+' Alarm próbny uruchom w zakładce Inspekcje OSP / JRG → Inspekcja JRG.';
 if(c.topic==='group'){
  c.answer=text;
  return /brak|nie (?:ma|dam|gotow|wyje|jest)|niedostep|zajet/.test(n)?'Przyjąłem brak gotowości. Przy dyspozycji podaj możliwy czas wyjazdu.':'Przyjąłem informację o grupie. Zaczekaj na dyspozycję SKKW.';
 }
 if(c.topic==='summary'&&/ile|stan|podsum|zestaw/.test(n)){
  const s=duty();return 'Według kart od początku pomiaru – '+s.events.length+' zdarzeń, '+s.runs.length+' wyjazdów.';
 }
 return 'Przyjąłem, dziękuję za informację.';
}
function operationsTick(){
 if(!window.swdEngine)return;
 const now=simClockSeconds,day=Math.floor((now-28800)/86400),base=day*86400;
 if(regional.office?.day!==day){
  const at=(p,h,span)=>Math.random()<p?base+3600*h+Math.round(Math.random()*span*3600):null;
  regional.office={day,summary:at(.2,17,5),ready:at(.12,10,8)};
  const start=at(.15,8.5,3.5);
  const u=outingPick(unitsPSP.filter(x=>staffLimit(x)&&unitExactLocations[x.name]));
  regional.kw=start&&u?{day,unit:u.name,start,state:'plan',duration:(60+Math.floor(Math.random()*61))*60}:null;
 }
 const o=regional.office;
 if(o.summary&&now>=o.summary){deskCall('summary','Proszę o podsumowanie służby – liczba zdarzeń i wyjazdów PSP oraz OSP.');o.summary=null;}
 if(o.ready&&now>=o.ready){deskCall('ready','Proszę sprawdzić gotowość odwodów i potwierdzić możliwość wzmocnienia obsady.');o.ready=null;}
 const gap=currentCountyId==="opolski"?Infinity:regional.nextAt-Date.now();
 if(!regional.notice&&!regional.advanceKind&&gap>0&&gap<=60000){
  regional.nextAid??=Math.random()<.10;
  if(!regional.nextAid){
    const kind=regional.advanceKind=outingPick(Object.keys(localGroups));
    deskCall('group','Możliwy wyjazd poza powiat. Czy '+localGroups[kind].name+' jest gotowa do wyjazdu?',{kind});
  }
 }
 if(regional.roads?.length)regional.roads=regional.roads.filter(x=>x.until>now);
 kwTick();dutyTick();
}
function kwLabel(t){
 if(!t||t.state==='plan')return 'Brak zgłoszonej inspekcji JRG.';
 return t.unit+' • '+({out:'KW w drodze',ready:'oczekiwanie na alarm próbny',alarm:'mobilizacja załóg',drill:'zadanie praktyczne',home:t.result,end:t.result}[t.state])+(t.until?' • do '+formatGameTime(t.until):'')+'.';
}
function kwLog(t,msg){logToMainRadio('KW PSP ➔ SKKM',t.unit+' – '+msg,'#fcd054',true,true);}
function kwEnd(t,msg){
 t.result=msg;t.finish=simClockSeconds;kwLog(t,msg);
 for(const c of swdPhoneCalls)if(c.topic==='kw'&&c.status==='ringing')c.status='ended';
 if(t.path&&t.state!=='out'){
  t.state='home';t.path.reverse();t.start=simClockSeconds;t.arrive=t.start+t.travel;
 }else t.state='end';
}
const kwPending=new WeakSet();
function kwTick(){
 const t=regional.kw,now=simClockSeconds;
 if(!t||t.state==='end'||now<t.start)return;
 if(t.state==='home'){if(now>=t.arrive)t.state='end';return;}
 const u=unitsPSP.find(u=>u.name===t.unit),loc=unitExactLocations[t.unit];
 if(!u||!loc)return kwEnd(t,'Brak danych jednostki');
 if(events.some(e=>e.status==='ACTIVE'&&!e.plannedOuting&&e.vehicles.some(v=>v.unitName===t.unit&&['PREP','TRAVEL','ONSITE'].includes(v.phase))))return kwEnd(t,'Inspekcja przerwana – dysponowanie do zdarzenia.');
 const close=t.day*86400+54000;
 if(t.state==='plan'){
  if(now+t.duration>close){t.state='end';return;}
  t.state='out';t.origin=[51.2465,22.5684];
  deskCall('kw','Jedziemy na kontrolę do '+t.unit+'. Po naszym dojeździe proszę uruchomić alarm próbny dla 1–3 pojazdów w zakładce Inspekcje OSP / JRG.');
 }
 if(t.state==='out'){
  if(now+t.duration>close)return kwEnd(t,'Odwołano – koniec okna kontroli.');
  if(!t.path){
   if(kwPending.has(t)||t.retry>now)return;
   kwPending.add(t);
   getRoadRouting(...t.origin,loc.lat,loc.lng,true).then(r=>{
    if(t.state!=='out'||!r?.coordinates?.length)return;
    t.path=r.coordinates;t.start=simClockSeconds;t.travel=Math.max(60,Math.ceil(r.durationSec/.4));t.arrive=t.start+t.travel;
   }).catch(()=>{}).finally(()=>{kwPending.delete(t);t.retry=simClockSeconds+180;});return;
  }
  if(now<t.arrive)return;
  t.state='ready';t.until=now+t.duration;kwLog(t,'Na miejscu. Proszę o alarm próbny w zakładce Inspekcje OSP / JRG.');
 }
 if(now>=t.until)return kwEnd(t,t.state==='drill'?'Kontrola zakończona. '+t.task+' – wykonano. '+kwResult(t):'Zakończono bez pełnej próby alarmowej.');
 if(t.state==='alarm'||t.state==='drill'){
  if(t.cars.some(a=>!u.vehicles.some(v=>v.id===a.id&&ospExtraAvailable(v)))||t.total>staffFree(t.unit))return kwEnd(t,'Przerwano – zmiana dostępności załogi.');
  if(t.state==='alarm'&&now>=t.depart){
   t.state='drill';kwLog(t,kwResult(t)+' Zadanie na placu – '+t.task+'.');
  }
 }
}
function kwResult(t){return (t.cars||[]).map(x=>x.id+' • '+x.crew+' os. • '+formatMMSS(x.time)).join(', ');}
function kwOrder(q){
 const t=regional.kw;
 if(!t||q.day!==t.day||!['out','ready','alarm','drill'].includes(t.state))throw Error('Inspekcja nieaktywna.');
 if(q.action==='kwStop')return kwEnd(t,'Przerwano na polecenie SKKM.');
 const u=unitsPSP.find(x=>x.name===t.unit);
 if(t.state!=='ready'||!Array.isArray(q.vehicles)||q.vehicles.length<1||q.vehicles.length>3)throw Error('Wybierz 1–3 pojazdy po przyjeździe KW.');
 const a=u.vehicles.filter(v=>q.vehicles.includes(v.id)&&ospExtraAvailable(v)&&!gearKind(v));
 const total=a.reduce((s,v)=>s+staffCrew(v),0);
 if(a.length!==q.vehicles.length||total>staffFree(t.unit))throw Error('Sprawdź dostępność i obsadę pojazdów.');
 t.cars=a.map(v=>({id:v.id,crew:staffCrew(v),time:12*generateDeparturePrepSeconds(t.unit)}));
 t.total=total;t.state='alarm';t.alarm=simClockSeconds;t.depart=t.alarm+Math.max(...t.cars.map(x=>x.time));
 t.task=a.some(v=>/^G(C|L)?BA/.test(v.name))?'rozwinięcie linii gaśniczej':'przygotowanie sprzętu do działań';
 kwLog(t,'Alarm próbny – '+a.map(v=>v.id).join(', ')+'.');
}
function kwPanel(){
 const d=extraDialog('KW PSP • Inspekcja JRG',520),box=document.createElement('div');d.append(box);
 extraButton(d,'Zamknij',()=>d.remove());let last;
 function draw(){
  if(!d.isConnected)return;
  const t=regional.kw,u=unitsPSP.find(x=>x.name===t?.unit),state=kwLabel(t)+kwResult(t||{});
  if(state!==last){
   last=state;box.replaceChildren();opsLine(box,kwLabel(t));
   const send=action=>opsRequest(action,{day:t.day,vehicles:[...box.querySelectorAll('input:checked')].map(b=>b.value)}).catch(e=>alert(e.message));
   if(t?.state==='ready'&&u){
    opsLine(box,'Wybierz 1–3 pojazdy. Wolna obsada – '+staffFree(u.name)+' os.');
    for(const v of u.vehicles.filter(v=>ospExtraAvailable(v)&&!gearKind(v))){
     const l=document.createElement('label'),b=document.createElement('input');b.type='checkbox';b.value=v.id;l.append(b,v.id+' '+v.name+' • '+staffCrew(v)+' os.');box.append(l,document.createElement('br'));
    }
    extraButton(box,'Alarm próbny',()=>send('kwAlarm'));
   }
   if(t?.cars&&simClockSeconds>=t.depart)opsLine(box,kwResult(t)+' • '+t.task);
   if(['out','ready','alarm','drill'].includes(t?.state))extraButton(box,'Przerwij',()=>send('kwStop'));
  }
  setTimeout(draw,1000);
 }draw();
}
function drawKw(put){
 const t=regional.kw;
 if(!t||['plan','end'].includes(t.state))return;
 const label='KW PSP • '+(t.state==='home'?'powrót':t.state==='out'?'do '+t.unit:'inspekcja '+t.unit);
 put('igo:kw',L.marker(inspectionPoint(t),{icon:L.divIcon({className:'',iconSize:[0,0],html:'<div style="background:#352767;color:#000000;text-shadow:-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff;padding:5px;border:2px solid white;transform:translate(-50%,-100%)">'+label+'</div>'})}));
}


// Zapisujemy tylko czynności faktycznie zaobserwowane na zmianie.
function duty(){
 const day=Math.floor((simClockSeconds-28800)/86400);
 if(shiftStats.duty?.day!==day){
  const archive=shiftStats.archive||[];
  if(shiftStats.duty)archive.unshift(shiftStats.duty);
  shiftStats.archive=archive.slice(0,14);
  const date=new Date(simClockBaseDate+'T12:00:00');date.setDate(date.getDate()+day);
  shiftStats.duty={day,date:date.toLocaleDateString('pl-PL'),start:simClockSeconds,events:[],runs:[],staff:[],visits:[],plans:[],refusals:0};
 }
 return shiftStats.duty;
}
function dutyMember(nick){
 const d=duty();let p=d.staff.find(x=>x.nick===nick);
 if(!p){p={nick,online:0,accept:0,new:0,orders:0,phone:0,ewid:0};d.staff.push(p);}
 return p;
}
let dutyLast=0;
function dutyOnline(nicks){
 regional.present=nicks;
 const now=Date.now(),sec=Math.floor((now-dutyLast)/1000);
 if(sec<1)return;
 dutyLast=now-(now-dutyLast)%1000;
 for(const n of new Set(nicks))dutyMember(n).online+=sec<=5?sec:0;
}
function dutySnapshot(){
 return new Set(events.flatMap(e=>e.vehicles.filter(v=>!['DONE','RETURN'].includes(v.phase)).map(v=>e.id+'|'+v.id)));
}
function dutyCommand(nick,q,before){
 const site=q.id==null&&q.op==='save'?events.at(-1):events.find(x=>x.id===(q.attach6||q.id));
 const action=({save:'Zapis karty',finish:'Polecenie zakończenia',recall:'Zawrócenie',alarm:'Alarmowanie OSP',group:'Grupa specjalistyczna',accept:'Dołączenie zgłoszenia'})[q.op];
 if(site&&action)log8(site,nick,action+' • '+(q.vehicle||site.desc));
 const p=dutyMember(nick);
 if(q.op==='accept')p.accept++;
 if(q.op==='save'&&q.id===null)p.new++;
 if(q.op==='phoneAccept'||q.op==='phoneDial'||q.op==='phoneService'||q.action==='witness')p.phone++;
 if(q.op==='ewid')p.ewid++;
 for(const k of dutySnapshot())if(!before.has(k))p.orders++;
 dutyTick();
}
function dutyTick(){
 const d=duty(),now=simClockSeconds;
 for(const e of events){
  if(e.plannedOuting&&e.status==='ACTIVE'){
   for(const v of e.vehicles)if(!v.plannedId&&['TRAVEL','ONSITE'].includes(v.phase)){
    const id='plan-'+e.id+'-'+v.id;
    if(!d.plans.some(p=>p.id===id))d.plans.push({id,kind:e.plannedOuting,unit:v.unitName,car:v.id});
   }
  }
  if(e.type==='PZR'||e.plannedOuting)continue;
  let row=d.events.find(x=>x.id===e.id);
  if(!row){
   if(e.status!=='ACTIVE')continue;
   row={id:e.id,place:getSafePlace(e)};d.events.push(row);
  }
  row.type=e.falseAlarmDetected?'AF':e.type;row.hurt=e.people?.injured||0;row.dead=e.people?.dead||0;
  for(const v of e.vehicles){
   if(!v.awaitAlarm&&!v.dutyStart&&v.phase==='PREP')v.dutyStart=now;
   if(v.phase==='TRAVEL'&&!v.dutyDeparture)v.dutyDeparture=now;
   if(!v.dutyDeparture||v.dutyDeparture<d.start)continue;
   let run=d.runs.find(x=>x.event===e.id&&x.id===v.id&&x.at===v.dutyDeparture);
   if(!run){run={event:e.id,id:v.id,unit:v.unitName,at:v.dutyDeparture,prep:v.dutyStart!=null?v.dutyDeparture-v.dutyStart:null};d.runs.push(run);}
   if(v.phase==='ONSITE'&&run.travel==null)run.travel=now-run.at;
   if(!run.closed){run.time=now-run.at;run.closed=v.phase==='DONE';}
  }
 }
 for(const p of plannedOutings)if(p.departGame>=d.start&&['departed','returning','linked','done','redirected'].includes(p.state)&&!d.plans.some(x=>x.id===p.id))d.plans.push({id:p.id,kind:p.kind,unit:p.unit,car:p.vehicleId});
 for(const r of [...(regional.inspections?.rows||[]),regional.kw]){
  if(!r||r.state==='plan'||r.result==='Nie przeprowadzono')continue;
  const key=r.key||'KW'+r.day;
  let v=d.visits.find(x=>x.key===key);
  if(!v){v={key,unit:r.unit};d.visits.push(v);}
  v.result=r.result||'W toku';v.info=r.cars?(r.depart<=now?kwResult(r):''):r.depart?formatMMSS(r.depart-r.alarm)+' • '+r.crew+' os.':'';
 }
}
function dutyPanel(){
 document.getElementById('dutySheet')?.remove();
 const root=document.createElement('section');root.id='dutySheet';document.body.append(root);
 const nav=document.createElement('nav'),pick=document.createElement('select'),doc=document.createElement('article');
 root.append(nav,doc);nav.append(pick);
 const reports=[shiftStats.duty,...(shiftStats.archive||[])].filter(Boolean);
 reports.forEach((s,i)=>pick.add(new Option(s.date+(i?' • archiwum':' • bieżąca'),i)));
 extraButton(nav,'Drukuj / Zapisz jako PDF',()=>window.print());extraButton(nav,'Zamknij',()=>root.remove());
 function add(parent,tag,text){const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;}
 function table(title,heads,rows){
  add(doc,'h3',title);
  if(!rows.length){add(doc,'p','Brak wpisów.');return;}
  const t=add(doc,'table',''),head=t.createTHead().insertRow(),body=t.createTBody();
  for(const h of heads)add(head,'th',h);
  for(const data of rows){const row=body.insertRow();for(const x of data)add(row,'td',x??'—');}
 }
 const duration=n=>n==null?'—':[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
 const sum=(a,k)=>a.reduce((s,x)=>s+(x[k]||0),0);
 const avg=(a,k)=>{const b=a.filter(x=>x[k]!=null);return b.length?duration(Math.round(sum(b,k)/b.length)):'—';};
 function draw(){
  doc.replaceChildren();const d=reports[pick.selectedIndex];
  if(!d)return add(doc,'p','Oczekiwanie na pierwsze dane ze służby.');
  add(doc,'h2',(currentCountyId==='opolski'?'SKKP Opole Lubelskie':'SKKM Lublin')+' • raport ze służby • '+d.date);
  add(doc,'p','Służba 08:00–08:00 • pomiar od '+formatGameTime(d.start)+' • czas gry w formacie gg:mm:ss');
  const es=d.events,osp=d.runs.filter(r=>/OSP/.test(r.unit)).length;
  table('Zdarzenia i wyjazdy',['Karty','P','MZ','AF','Ranni','Zgony','PSP','OSP','Odmowy OSP'],[[es.length,...['P','MZ','AF'].map(k=>es.filter(e=>e.type===k).length),sum(es,'hurt'),sum(es,'dead'),d.runs.length-osp,osp,d.refusals]]);
  table('Dyspozytorzy',['Nick','Online (czas realny)','Przyjęte CPR','Nowe karty','Dysponowane pojazdy','Telefony','EWID'],d.staff.map(p=>[p.nick,duration(p.online),p.accept,p.new,p.orders,p.phone,p.ewid]));
  for(const k of ['unit','id']){
   const label=k==='unit'?'Jednostka':'Pojazd';
   table(k==='unit'?'Jednostki':'Pojazdy',[label,'Wyjazdy','Śr. alarm → wyjazd','Śr. dojazd','Łącznie poza bazą'],[...new Set(d.runs.map(r=>r[k]))].sort().map(name=>{
    const a=d.runs.filter(r=>r[k]===name);return [name,a.length,avg(a,'prep'),avg(a,'travel'),duration(sum(a,'time'))];
   }));
  }
  table('Inspekcje',['Jednostka','Wynik','Czas reakcji i obsada'],d.visits.map(v=>[v.unit,v.result,v.info]));
  table('Wyjazdy planowe • '+d.plans.length,['Jednostka','Pojazd','Cel'],d.plans.map(v=>[v.unit,v.car,v.kind]));
  table('Wykaz zdarzeń',['ID','Typ','Miejsce','Ranni','Zgony'],es.map(e=>[e.id,e.type,e.place,e.hurt,e.dead]));
 }
 pick.onchange=draw;draw();
}


const trafficKinds=[
 ['Droga nieprzejezdna','#cc1624'],['Utrudnienia w ruchu','#f0770b'],['Remont lub korek','#ffda00'],['Zamknięcie odcinka',null]
];
function roadNear(a,b,p){
 const x=(b[1]-a[1])*.63,y=b[0]-a[0],u=(p[1]-a[1])*.63,v=p[0]-a[0];
 const f=Math.max(0,Math.min(1,(x*u+y*v)/(x*x+y*y||1)));
 return Math.hypot(u-x*f,v-y*f)<.00014;
}
function roadHits(path,r){
 return path?.some((p,i)=>i&&roadNear(path[i-1],p,r.point));
}
function clearRoute(route){
 if(!route?.detour||!regional.roads?.length)return route;
 const closed=regional.roads.filter(r=>[0,3].includes(r.kind)&&r.until>simClockSeconds);
 if(closed.some(r=>roadHits(route.coordinates,r))&&!closed.some(r=>roadHits(route.detour.points,r))){
  return {...route,coordinates:route.detour.points,durationSec:route.detour.sec,distanceKm:route.detour.km||route.distanceKm,detour:null,diverted:true};
 }
 return route;
}
function trafficWait(e,v,back=false){
 if(!regional.roads?.length)return false;
 const path=back?v.returnGeometry:v.travelGeometry;
 if(!path||path.length<2)return false;
 const time=back?v.returnTime:v.travelTime,base=back?v.returnRouteSeconds:v.baseRouteSeconds;
 const idx=k=>Math.min(path.length-1,Math.max(0,(path.length-1)*(1-k/Math.max(1,base||time))));
 const point=n=>path[Math.floor(n)].map((x,i)=>x+(n%1)*((path[Math.ceil(n)]?.[i]??x)-x));
 const a=point(idx(time)),b=point(idx(time-1));
 for(const r of regional.roads){
  if(r.until<=simClockSeconds||!roadNear(a,b,r.point))continue;
  const key=r.id+(back?'R':'T'),seen=v.trafficSeen??={};
  if(!seen[key]){
   seen[key]=true;
   const msg=trafficKinds[r.kind][0]+'. '+([0,3].includes(r.kind)?'Czekamy na otwarcie drogi.':'Przejazd opóźniony.');
   if(back)logToMainRadio(v.id+' ➔ '+currentCountyCallsign,msg,'#ffcc00',true);
   else incidentUpdate(e,v,msg,currentCountyCallsign,true);
  }
  if(!back&&[0,3].includes(r.kind))v.trafficUntil=r.until;
  if([0,3].includes(r.kind)||Math.floor(simClockSeconds/12)%2===0)return true;
 }
 return false;
}
function roadObstruction(e,v){
 if(e.type==='PZR'||e.plannedOuting||v.delayPlan?.wait>0)return false;
 if(v.obstruction===undefined){
  v.obstruction=null;
  if(v.travelTime>=35&&Math.random()<.10){
   const kind=Math.floor(Math.random()*4);
   v.obstruction={kind,why:trafficKinds[kind][0],at:Math.floor(v.travelTime*.65),left:8+Math.floor(Math.random()*18)};
  }
 }
 const d=v.obstruction;
 if(d&&!d.done&&v.travelTime<=d.at){
  d.kind??=1;d.why=trafficKinds[d.kind][0];
  const path=v.travelGeometry;
  if(!d.sent&&path?.length>1){
   const x=Math.min(path.length-1,Math.max(0,(path.length-1)*(1-v.travelTime/Math.max(v.travelTime,v.baseRouteSeconds||v.travelTime))));
   const i=Math.floor(x),a=path[i],b=path[Math.min(i+1,path.length-1)];
   const point=a.map((n,j)=>n+(b[j]-n)*(x-i));
   if(!(regional.roads||=[]).some(r=>roadNear(point,point,r.point))){
    regional.roads.push({id:e.id+'-'+v.id+'-'+simClockSeconds,kind:d.kind,name:v.unitName+' → '+getSafePlace(e),point,path:path.slice(Math.max(0,i-2),i+4),until:simClockSeconds+12*d.left});
   }
   d.done=true;d.sent=true;
  }else{
   if(!d.sent){d.sent=true;incidentUpdate(e,v,d.why+'. Dojazd się wydłuży.',currentCountyCallsign,true);}
   if(d.left-->0)return true;d.done=true;
  }
 }
 return trafficWait(e,v);
}
const viewFlags={PSP:true,OSP:true,Pojazdy:true,Zdarzenia:true,'PKSiŚ':true,Utrudnienia:true};
let roadsMain,roadStamp;
function visibleKey(key){
 return viewFlags[key.startsWith('event:')||key==='cpr'?'Zdarzenia':key.startsWith('point:')?'PKSiŚ':'Pojazdy'];
}
function installView(regions){
 const layers={'Rejony JRG':regions};
 for(const k of Object.keys(viewFlags)){
  const g=layers[k]=L.layerGroup();if(viewFlags[k])g.addTo(leafletMap);
  g.on('add remove',ev=>{viewFlags[k]=ev.type==='add';stationStamp=null;updateMapMarkers();});
 }
 L.control.layers({},layers,{collapsed:true,position:'topleft'}).addTo(leafletMap);
 roadsMain=L.layerGroup().addTo(leafletMap);
 roadStamp=null;
}
function refreshView(){
 if(!roadsMain)return;
 const roads=viewFlags.Utrudnienia?regional.roads||[]:[];
 const stamp=roads.map(r=>r.id).join('|');
 if(stamp===roadStamp)return;
 roadStamp=stamp;
 roadsMain.clearLayers();
 for(const r of roads){
  const [label,color]=trafficKinds[r.kind];
  const m=color?L.polyline(r.path,{color,weight:6,opacity:1}):L.marker(r.point,{icon:L.divIcon({className:'',iconSize:[24,24],html:'<span style="font-size:20px">🚧</span>'})});
  m.addTo(roadsMain).bindTooltip(label+' • do '+formatGameTime(r.until));
 }
}

// Telefony między stanowiskami. Tylko silnik zmiany tworzy i rozstrzyga wezwania.
function neighborCities(){
 if(currentCountyId==='opolski')return regionalCities.filter(([city])=>['Kraśnik','Puławy'].includes(city));
 return regionalCities.filter(([city])=>['Świdnik','Lubartów','Łęczna','Kraśnik','Opole Lubelskie','Puławy'].includes(city));
}
function phoneStations(){
 return ['SKKW Lublin','Gmina • logistyka',...localContacts(),...neighborCities().map(([city])=>'SKKP '+city),...unitsPSP.filter(staffLimit).map(u=>'PA '+u.name)];
}
function newNeighborCall(){
 const [city,county,lat,lng]=outingPick(neighborCities());
 const kind=outingPick(['GCBA','GCBA','GBA','SD/SH',...Object.keys(localGroups)]);
 const spec=localGroups[kind];
 const need=spec?.name||kind;
 const desc=spec?.desc||(kind==='SD/SH'?'Pożar poddasza budynku wielorodzinnego.':'Rozwinięty pożar budynku gospodarczego.');
 return deskCall('aid','SKKW Lublin. '+city+', powiat '+county+'. '+desc+' Potrzebujemy '+need+'. Możecie pomóc?',{aid:{city,county,lat,lng,kind,need,desc}});
}
function aidVehicles(a){
 const spec=localGroups[a.kind];
 return [...unitsPSP,...unitsOSP].flatMap(u=>u.vehicles.filter(v=>{
   if(!ospExtraAvailable(v)||!unitExactLocations[u.name])return false;
   if(spec)return spec.codes.some(code=>v.id==='30'+spec.jrg+'[L]'+code);
   return a.kind==='SD/SH'?/^(SD|SH)/i.test(v.name):v.name.toUpperCase().startsWith(a.kind);
 }).map(car=>({u,car})));
}
function stationReply(c,text,e){
 const q=normalizeRadioText(text);
 if(/operacyjn|oficer/.test(q))return dutyOfficer().label;
 const unit=unitsPSP.find(u=>'PA '+u.name===c.label);
 if(unit&&/dowod|kierown|zastepc/.test(q)&&!q.includes('zmian'))return unitLeadership(unitsPSP.filter(staffLimit).indexOf(unit)+1);
 if(unit&&/woln|obsad|dostep|stan|gotow/.test(q)){
   const cars=unit.vehicles.filter(v=>ospExtraAvailable(v)&&staffCrew(v)<=staffFree(unit.name));
   return 'Wolna obsada: '+staffFree(unit.name)+'. Dostępne pojazdy: '+(cars.map(x=>x.id).join(', ')||'brak')+'.';
 }
 if(/wspar|pomoc|prosze o|potrzeb|podesl|wyslij|zadyspon/.test(q)){
   if(c.label!=='SKKW Lublin')return unit?'Podaj dyspozycję na radiu PA lub wybierz zastęp w karcie.':'Pomoc sąsiedzką koordynuje SKKW Lublin.';
   if(!e||e.status!=='ACTIVE'||e.regionalTrip||e.type==='PZR'||e.plannedOuting)return 'Wybierz aktywną kartę z naszego rejonu.';
   const kind=/chem/.test(q)?'chem':/wod|nur/.test(q)?'water':/wys/.test(q)?'height':/tech|sgrt/.test(q)?'tech':/gcba/.test(q)?'gcba':/gba/.test(q)?'gba':'';
   if(!kind)return 'Jakich sił potrzebujesz? Podaj GBA, GCBA lub rodzaj grupy specjalistycznej.';
   e.outsideGroups||={};
   if(e.outsideGroups[kind])return 'Wsparcie już zadysponowane. '+(e.outsideGroups[kind].left?'Jest w drodze.':'Jest na miejscu.');
   const city=outingPick(neighborCities())[0];
   e.outsideGroups[kind]={left:120+Math.floor(Math.random()*121),city};
   const msg='Dysponuję '+(specialistGroups[kind]||kind.toUpperCase())+' do karty '+e.id+'. Rejon wsparcia – '+city+'.';
   groupLog(e,msg);return msg;
 }
 if(/ile|liczb|podsum/.test(q))return 'Aktywne karty: '+events.filter(x=>x.status==='ACTIVE'&&x.type!=='PZR').length+'.';
 if(e&&c.label==='SKKW Lublin'&&/poprzedni|ostatni|co mowilem/.test(q))return e.deskNote?'Ostatni meldunek: '+e.deskNote:'Nie mam wcześniejszego meldunku telefonicznego.';
 if(e)return 'Karta '+e.id+', '+getSafePlace(e)+'. '+(e.status==='FINISHED'?'Działania zakończone.':(e.reconReport||e.desc)+' Na miejscu: '+atScene(e).length+'. W dyspozycji: '+activeSupportVehicles(e).length+'.');
 return 'Podaj kartę przy wybieraniu numeru lub zapytaj o liczbę interwencji albo oficera operacyjnego.';
}
function callStation(q){
 const previous=q.key&&swdPhoneCalls.find(x=>x.key===q.key&&!x.radioOnly&&x.status==='ended');
 if(q.key&&!previous)throw Error('To połączenie nie jest dostępne.');
 const label=previous?.label||q.label;
 if(!previous&&!phoneStations().includes(label))throw Error('Nieznane stanowisko.');
 if(swdPhoneCalls.some(x=>x.label===label&&['active','ringing','waiting'].includes(x.status)))throw Error('Odbierz lub zakończ poprzednie połączenie z tym stanowiskiem.');
 if(previous?.source==='report6'){
   const site=events.find(e=>e.id===previous.id&&e.status==='ACTIVE');
   return dialReport6(site,site?.additionalCPR?.find(r=>r.id===previous.report6),{});
 }
 if(previous?.source==='line112')throw Error('Rozmowa CPR zakończona. Oczekuj na uzupełnienie lub zadzwoń z karty.');
 if(previous?.source==='back112'||previous?.source==='field813'){
   previous.status='active';delete previous.owner;previous.logs.push(label+': '+previous.opening);return previous.key;
 }
 if(previous?.aid&&!previous.decision){
   previous.status='active';previous.logs.push(label+': '+previous.opening);return previous.key;
 }
 const id=previous?.id??q.id;
 const source=previous&&['secondWitness','chief','hospital','service','witness','incoming','inspection','monitoring'].includes(previous.source)?previous.source:previous?.vehicle?previous.source:'station';
 const c=operationalPhone(source,label,'',id,{kind:previous?.kind,pad:previous?.pad,issued:previous?.issued,opening:previous?.opening||'',service:previous?.service,vehicle:previous?.vehicle,inspection:previous?.inspection,topic:previous?.topic});
 c.status='active';c.logs.push(label+': '+(previous?.opening||'Słucham, w czym mogę pomóc?'));return c.key;
}
function phoneControls(d,eventSelect,select){
 const contacts=document.createElement('select');
 contacts.style.maxWidth='260px';
 const filter=document.createElement('input');filter.placeholder='Szukaj w książce…';
 const choicesList=phoneStations();
 filter.oninput=()=>{contacts.replaceChildren();for(const name of choicesList)if(normalizeRadioText(name).includes(normalizeRadioText(filter.value)))contacts.add(new Option(name,name));};
 filter.oninput();d.append(filter);
 d.append(document.createElement('br'),contacts);
 const dial=async key=>{
   try{select(await swdRequest({op:'phoneDial',label:contacts.value,id:Number(eventSelect.value)||null,key}));}catch(e){alert(e.message);}
 };
 extraButton(d,'Zadzwoń do stanowiska',()=>dial());
 const choices=new Map();
 return (list,c)=>{
   if(c?.status==='ended'&&c.source!=='line112'&&!c.pad?.done)extraButton(list,'Oddzwoń',()=>dial(c.key));
   if(!c?.aid||c.decision||c.status!=='active')return;
   const box=document.createElement('fieldset'),title=document.createElement('legend');
   title.textContent=c.aid.city+' • '+c.aid.need+' – wybierz skład';box.append(title);list.append(box);
   const ids=choices.get(c.key)||new Set();choices.set(c.key,ids);
   const rows=aidVehicles(c.aid);
   if(!rows.length)box.append('Brak dostępnych pojazdów.');
   for(const {u,car} of rows){
     const l=document.createElement('label'),b=document.createElement('input');b.type='checkbox';b.checked=ids.has(car.id);
     b.onchange=()=>b.checked?ids.add(car.id):ids.delete(car.id);
     l.style.display='block';l.append(b,u.name+' • '+car.id+' '+car.name);box.append(l);
   }
   const decide=accept=>swdRequest({op:'phoneAid',key:c.key,accept,ids:rows.filter(x=>ids.has(x.car.id)).map(x=>x.car.id)}).catch(e=>alert(e.message));
   extraButton(box,'Przyjmij i dysponuj',()=>decide(true));
   extraButton(box,'Odmów – brak sił',()=>decide(false));
 };
}

function officerStatus(){
 const car=events.flatMap(e=>e.vehicles).find(v=>v.dutyOfficer&&v.phase!=='DONE');
 return car?car.id+' • '+({TRAVEL:'W drodze',ONSITE:'Na miejscu',RETURN:'W powrocie'}[car.phase]||'W dyspozycji'):'Dostępny pojazd – '+(officerUnit()?.car.id||'brak');
}
function guardCrew(on){
 const time=v=>v.arrivedGame??v.onsiteSinceGame??Infinity;
 const [first,second]=on.filter(v=>/^OSP/.test(v.unitName)&&/^G(?:L|C)?BA/i.test(v.name)&&!v.reliefFor&&!v.detachedReturn)
  .sort((a,b)=>time(a)-time(b));
 return second&&!/KSRG/.test(first.unitName)&&/KSRG/.test(second.unitName)?second:first;
}
function outingAnswer(id,q){
 if(!/gdzie|dokad|jedzie|jedziesz|cel wyjazdu|co robicie|dokond|status|w jakim celu|co tam|ile jeszcze/.test(q))return '';
 const p=plannedOutings.find(x=>x.vehicleId===id&&['departed','returning'].includes(x.state));
 if(!p)return '';
 const place=[p.city,p.street?.startsWith(p.city+' ')?p.street.slice(p.city.length+1):p.street,p.venue].filter(Boolean).join(', ');
 if(p.state==='returning')return 'Wracamy do jednostki. Wyjazd – '+p.kind+', '+place+'.';
 return (p.arrived?'Jesteśmy na miejscu':'Jedziemy')+' – '+p.kind+', '+place+'.'+(/ile jeszcze/.test(q)?' Planowany koniec około '+formatGameTime(p.endGame)+'.':'');
}
const fuelAddresses=[
 ['Lublin','Aleja Kraśnicka 116A'],['Lublin','Krochmalna 51'],['Lublin','Władysława Kunickiego 105'],
 ['Lublin','Mełgiewska 2E'],['Lublin','Mełgiewska 40B'],['Lublin','Aleja Spółdzielczości Pracy 30'],
 ['Lublin','Północna 30'],['Bełżyce','Kazimierska 33'],['Bychawa','11 Listopada 15']
];
function localOutingSite(u,pickup){
 const base=unitExactLocations[u.name];
 const sites=pickup?unitsOSP.map(x=>{
    const loc=unitExactLocations[x.name];
    if(!loc?.town||!loc.address)return null;
    return {city:loc.town,street:loc.address.split(',')[0],lat:loc.lat,lng:loc.lng,venue:x.name};
 }):fuelAddresses.map(([city,street])=>({city,street,venue:'stacja paliw',...prgExact(city,street)}));
 const distance=x=>haversineKm(base.lat,base.lng,x.lat,x.lng);
 const eligible=sites.filter(x=>x&&Number.isFinite(x.lat)&&getJRGForCoordinates(x.lat,x.lng)===u.name).sort((a,b)=>distance(a)-distance(b));
 return outingPick(eligible.slice(0,pickup?4:2));
}
function ceremonyTick(){
 if(currentCountyId==="opolski")return;
 if(!window.swdEngine)return;
 const day=serviceDay(),date=getSimulationClockParts().date;
 if(getSimulationClockParts().hour<8)return;
 if(regional.ceremony?.day!==day){
   const weekend=[0,6].includes(date.getDay());
   const start=Math.floor(simClockSeconds/86400)*86400+36000+Math.floor(Math.random()*21600);
   regional.ceremony={day,start,state:Math.random()<(weekend?.10:.03)?'waiting':'none'};
 }
 const plan=regional.ceremony;
 if(plan.state!=='waiting'||simClockSeconds<plan.start||planningBusy)return;
 plan.state='attempted';
 scheduleCeremony(plan).catch(console.warn);
}
async function scheduleCeremony(plan){
 planningBusy=true;
 try{
 const free=u=>unitExactLocations[u.name]&&!plannedOutings.some(p=>p.unit===u.name&&['scheduled','departed','returning'].includes(p.state));
 const candidates=[...unitsPSP.filter(staffLimit),...unitsOSP].filter(free).map(u=>{
   const cars=u.vehicles.filter(v=>ospExtraAvailable(v)&&(!staffLimit(u)||staffCrew(v)<=staffFree(u.name)));
   return {u,v:cars.find(v=>/^SL(?:Op|Bus|Rr)/i.test(v.name))||cars.find(v=>/^G(?:C|L)?BA/.test(v.name))};
 }).filter(x=>x.v);
 const pick=outingPick(candidates);
 if(!pick)return;
 const {u,v}=pick,base=unitExactLocations[u.name];
 const hosts=unitsOSP.filter(x=>x!==u&&unitExactLocations[x.name]?.address).filter(x=>{
   const h=unitExactLocations[x.name];
   return staffLimit(u)?getJRGForCoordinates(h.lat,h.lng)===u.name:ospDistrict(h.town)===ospDistrict(base.town)&&ospDistrict(h.town);
 });
 const host=outingPick(hosts);if(!host)return;
 const h=unitExactLocations[host.name];
 const venue=outingPick(['zbiórka delegacji na pogrzeb','jubileusz jednostki','przekazanie samochodu','Dzień Strażaka','poświęcenie remizy'])+' – '+host.name;
 const route=await getRoadRouting(base.lat,base.lng,h.lat,h.lng,true);
 if(!route?.coordinates?.length||route.coordinates.length<2||!free(u)||!ospExtraAvailable(v)||regional.ceremony!==plan)return;
 const ticks=Math.max(2,Math.round(route.durationSec||2)),depart=simClockSeconds+60,arrive=depart+12*ticks;
 plannedOutings.push({id:'ceremony-'+plan.day+'-'+v.id,kind:'uroczystość',unit:u.name,vehicleId:v.id,city:h.town,street:h.address.split(',')[0],venue,lat:h.lat,lng:h.lng,geometry:route.coordinates,routeTicks:ticks,departGame:depart,arriveGame:arrive,endGame:arrive+3600,state:'scheduled'});
 plan.state='scheduled';
 logToMainRadio('SKKM','Delegacja '+u.name+' – '+v.id+', '+venue+'. Wyjazd '+formatGameTime(depart)+'.','#ffb347',false);
 }finally{planningBusy=false;}
}

// Wynik zostaje na karcie przez całą akcję. Klasyfikację zmienia dyspozytor.
function alternateFinding(e){
 if(e.recon814||e.findingChecked||['train','river','generator','lake','ecall','blackout','mains','pv','ev'].includes(e.dispatchKind))return e.finding;
 e.findingChecked=true;
 if(e.plannedOuting||e.regionalTrip||e.falseAlarmCandidate||monitoringCall(e)||landing(e.desc)||e.people?.injured||e.people?.dead||e.preArrivalGrowth)return;
 const d=normalizeRadioText(e.desc);
 if(/uwiez|zakleszcz|poszkod|rann|czlowiek|osob.*w srodku|plomien|rozwiniet|wybuch|wyciek|dachowal/.test(d))return;
 let result;
 if(e.type==='P'){
   if(object813(e)){
      if(/sklep|market|lokal handlow/.test(d)&&/dym|zadym/.test(d))result=['Inne MZ','W sklepie stwierdziliśmy awarię instalacji elektrycznej na zapleczu. Pożaru nie potwierdzamy.'];
   }
   else if(/transportu drogowego|pojazdy/.test(normalizeRadioText(e.subtype))&&/samoch|pojazd|osobowk/.test(d)&&!/budyn|wyposazeni|magazyn|lokal|elektrycz/.test(d))result=['MZ - Drogowe','To para z uszkodzonej chłodnicy. Pożaru nie potwierdzamy.'];
   else if(/lasu|w lesie/.test(d))result=['P - Inne pożary','Pali się stos gałęzi na skraju lasu. Ogień nie przeszedł na las.'];
   else if(/zadym|dym/.test(d)&&/klat|korytarz|budyn|blok/.test(d))result=['Inne MZ','Źródłem zadymienia jest awaria instalacji elektrycznej. Nie stwierdzamy pożaru.'];
   else if(/mieszkan|kuchni/.test(d))result=['Inne MZ','Przypalona potrawa w kuchni. Nie ma pożaru, wietrzymy mieszkanie.'];
   else if(/budyn|domu/.test(d)&&!/hal[ai]|magazyn|gospodarcz/.test(d))result=['P - Inne pożary','Pali się sadza w kominie. Ogień nie przeszedł na konstrukcję budynku.'];
 }else if(e.type==='MZ'&&/wypadek|zderzenie/.test(d)&&!/motocykl|pieszy|rower|potrac/.test(d))result=['MZ - Kolizja','Potwierdzam kolizję. Nikt nie wymaga pomocy medycznej.'];
 if(!result||e.smokeSeen&&result[0]==='MZ - Drogowe'||Math.random()>=.15)return;
 const [subtype,report]=result;
 e.finding={subtype,type:subtype.startsWith('P -')?'P':'MZ',report,initial:e.desc};
 e.remainingSeconds=Math.min(e.remainingSeconds||120,150);
 return e.finding;
}
function findingReport(e){
 const f=e.finding;
 if(f.review)return 'Sprawdzamy źródło zadymienia w kuchni.';
 return f.report+(e.subtype===f.subtype?'':' Proszę o zmianę klasyfikacji na '+f.subtype+'.')+' Siły wystarczające.';
}
function liveReply(e,v,q){
 const field=fieldReply813(e,q);if(field)return field;
 if(e&&/za ile|kiedy|czas dojazdu/.test(q)){
   const service=[['police',/polic|patrol/],['prm',/zrm|karetk/],['lpr',/lpr|ratownik 7/],['energy',/energet/],['gas',/gazow/],['road',/zarzadc/]].find(([,re])=>re.test(q));
   if(service)return serviceTypes[service[0]][0]+' – '+serviceInfo('za ile',e,service[0]);
   const match=/podnos|drabin/.test(q)?/^S[HD]/i:/gcba/.test(q)?/^GCBA/i:null;
   if(match){
    const target=activeSupportVehicles(e).find(x=>match.test(x.name)&&x.phase==='TRAVEL')||activeSupportVehicles(e).find(x=>match.test(x.name));
    return target?target.id+' – '+driveETA(target)+'.':'Nie ma takiego zastępu w dyspozycji.';
   }
 }

 if(v?.awaitAlarm)return 'Jeszcze nie otrzymaliśmy alarmu.';
 if(e?.search&&!e.search.fixed&&e.search.asked)return 'Czekamy na potwierdzenie lokalizacji.';
 if(v?.phase==='TRAVEL'&&/za ile|czas dojazdu|kiedy (bedz|dojedz)/.test(q))return 'Dojazd za '+driveETA(v)+'.';
 
 if(!e||!v)return '';
 if(e.plannedOuting&&/gdzie|dokad|jedzie|jedziesz|cel wyjazdu|co robicie/.test(q))return (v.phase==='ONSITE'?'Jesteśmy na miejscu':'Jesteśmy w drodze')+' – '+e.plannedOuting+', '+getSafePlace(e)+'.';
 if(v.phase==='TRAVEL'&&/gdzie jestescie|gdzie jedziesz|dokad jedzie|ile dojazdu/.test(q)){
   const path=v.travelGeometry;
   let current='';
   if(path?.length>1&&v.baseRouteSeconds>0){
     const idx=Math.max(0,Math.min(path.length-1,Math.floor((1-v.travelTime/v.baseRouteSeconds)*(path.length-1))));
     const [a,b]=path[idx],town=getNearestCountyLocality(a,b),point=gpsCoords[town];
     if(point&&haversineKm(a,b,...point)<1.5)current='Okolice miejscowości '+getTownBaseName(town)+'. ';
   }
   return current+'W drodze do '+getSafePlace(e)+', dojazd za '+driveETA(v)+'.';
 }
 if(v.phase!=='ONSITE')return '';
 if(e.finding&&/rozpozn|meldunek|co (?:tam|macie|zastal)|sytuac|rodzaj|kwalifik|co sie pali|co robicie|potwierdz|pozar|ogarnie|wystarcz/.test(q))return findingReport(e);
 if(!e.reconReport)return /ogarniecie|duzo tego|co z ludzmi|ile .*postoi/.test(q)?'Jeszcze rozpoznajemy, za chwilę dam znać.':'';
 if(e.falseAlarmDetected)return '';
 if(e.closure&&/jak tam|ile jeszcze|jak idzie|co tam|co robicie/.test(q))return e.closure.stage==='inquiry'?inquiryStatus(e):e.closure.stage==='light'?'Oświetlamy miejsce wypadku.':e.closure.stage==='guard'?'Dozorujemy pogorzelisko.':'Czekamy na przekazanie miejsca działań.';
 if(e.steps?.next&&/co tam|jak tam|jak idzie|co robicie/.test(q)){
   if(e.overhaul)return 'Trwa dogaszanie i kontrola pogorzeliska.';
   return [e.developmentReport,e.steps.lines[e.steps.next-1],waterGap(e)?waterRequest(e):''].filter(Boolean).join(' ');
 }
 if(/drabin|podnosnik/.test(q)&&/potrzeb|wyslac|podslac|dysponowac/.test(q)){
   const lift=activeSupportVehicles(e).find(x=>/^S[HD]/i.test(x.name));
   if(lift)return lift.id+(lift.phase==='ONSITE'?' jest na miejscu.':' już jedzie, drugiego nie trzeba.');
   return /drabin|podnośnik/.test(radioNeeds(e))?'Tak, podeślij drabinę albo podnośnik.':'Na tę chwilę nie potrzebuję sprzętu wysokościowego.';
 }
 const active=activeSupportVehicles(e),on=atScene(e),waiting=active.filter(x=>x.phase!=='ONSITE');
 const style=[...(v.staffCommander||e.kdrPerson||v.id||'')].reduce((s,c)=>s+c.charCodeAt(0),0)%3;
 if(/co z ludzmi|co z osobami|jak poszkodowani|co z rannymi/.test(q)){
   const report=peopleReport(e);
   if(!report)return 'Na tę chwilę nie mamy potwierdzonych poszkodowanych.';
   return report+(e.serviceArrivals?.prm?' ZRM jest na miejscu.':serviceDone(e,'prm')?' ZRM zakończył działania.':e.services?.prm?' Czekamy na ZRM.':' Potrzebny ZRM.');
 }
 if(/ile (?:tam |wam |wy )?jeszcze|jak dlugo (?:tam |wam )?(?:zejdzie|postoicie|potrwa)/.test(q)&&!/drog|jedzie|zastep|ludzi|osob|si[lł]|dojazd/.test(q)){
   if(waiting.length||waterGap(e))return 'Czekamy na wsparcie. Czas zakończenia podam później.';
   const minutes=Math.max(5,Math.ceil(e.remainingSeconds/25)*5);
   return Number.isFinite(minutes)?['Około ','Liczymy jeszcze jakieś ','Jeśli nic się nie zmieni, jeszcze '][style]+minutes+' min.':'Nie potrafię jeszcze określić czasu.';
 }
 if(/ogarniecie|dacie sobie rade|wystarczycie|poradzicie sobie/.test(q)){
   if(e.overhaul||e.contained&&!waterGap(e))return 'Tak, na tę chwilę wystarczymy.';
   const need=radioNeeds(e);
   if(need!=='Siły wystarczające.')return need;
   return ['Tak, wystarczymy.','Tak, mamy tu '+on.length+' zastępów.','Poradzimy sobie, więcej nie dosyłaj.'][style];
 }
 if(/moge.*(?:zabrac|sciagnac|odeslac)|oddasz mi|masz cos do oddania/.test(q)){
   const free=on.find(x=>x.id!==e.kdrVehicleId&&!x.gear&&!x.specialistKind&&!x.dutyOfficer&&!waterGap(e)&&!e.reinforcement&&!e.people?.critical&&evaluateTacticalForces({...e,vehicles:on.filter(a=>a!==x)}).sufficient);
   return free?'Możesz zabrać '+free.id+' z '+free.unitName+'. Pozostałe zostaw na miejscu.':'Jeszcze nie, potrzebuję wszystkich na miejscu.';
 }
 if(/duzo tego|jaki obszar|ile (?:arow|hektarow)|jak duzy/.test(q)){
   const area=(e.developmentReport||e.reconReport).match(/\d+(?:[,.]\d+)?\s*(?:arów|ary|ha\b|hektar\S*|m²)/i);
   if(e.contained||e.overhaul)return 'Ogień się już nie rozprzestrzenia.'+(area?' Powierzchnia około '+area[0]+'.':'');
   if(e.developmentReport)return e.developmentReport;
   return area?'Szacujemy na około '+area[0]+'.':'Powierzchnię jeszcze ustalamy.';
 }
 if(/co z droga|jak z przejazdem|droga przejezdna/.test(q)){
   const known=[e.developmentReport,e.reconReport].filter(Boolean).join(' ').split(/[.!?]/).find(t=>/wahadłowo|całkowicie zablokowana|droga przejezdna/i.test(t));
   return known?known.trim()+'.':'Nie mam potwierdzenia przejezdności, sprawdzę.';
 }
 if(/co ustalilismy|co ci ostatnio|co ci przekazalem/.test(q)&&e.lastDirection)return 'Ostatnio przekazałeś: '+e.lastDirection.text;
 return '';
}
function incidentProgress(e){
 if(e.status!=='ACTIVE'||e.type==='PZR'||e.regionalTrip||e.plannedOuting||!e.reconReport||e.falseAlarmDetected||e.finding||e.closure)return;
 const lead=incidentLead(e);if(!lead)return;
 const on=atScene(e),p=e.people;
 e.reportStart??=simClockSeconds;
 const elapsed=simClockSeconds-e.reportStart;
 if(!e.accessReview&&elapsed>=120&&buildingFire(e)&&!e.overhaul&&/bram|ogrodz|zamkni|utrudnion|wask/.test(normalizeRadioText(e.desc))){
   e.accessReview=true;
   e.remainingSeconds+=30;
   actionReport(e,'Mamy utrudniony dostęp do obiektu. Spróbuj nawiązać kontakt z właścicielem.');
 }
 if(!e.medicalReview&&p?.injured&&!p.critical&&!p.dead&&elapsed>=600&&!e.patientSent&&e.services?.prm&&!e.serviceArrivals?.prm&&!serviceDone(e,'prm')){
   e.medicalReview=true;
   if(Math.random()<.08){
     medical89(e,lead);
   }
 }
 if(!e.province&&!e.skkwProgress&&elapsed>=900&&on.length>=8&&!e.overhaul&&!isStormWeather()){
   e.skkwProgress=true;
   deskCall('incident','Co z działaniami w '+getSafePlace(e)+'? '+(p?.injured?'Wcześniej zgłoszono '+p.injured+' poszkodowanych. Jaki jest ich stan?':'Podaj aktualną sytuację i zapotrzebowanie na wsparcie.'),{id:e.id});
 }
 if(e.type==='P'&&!e.overhaul&&!e.contained&&!e.reinforcement&&!waterGap(e)&&e.remainingSeconds<=45&&allDispatchedUnitsArrived(e)){
   e.contained=true;if(e.second89==='active'){e.second89='out';e.steps={lines:[],next:0,initial:e.remainingSeconds,last:simClockSeconds};}e.developmentReport='Pożar zlokalizowany, ogień się nie rozprzestrzenia.';
   if(Math.random()<.5)actionReport(e,sk88(label88(incidentLead(e)))+vary88('contained',['sytuacja opanowana.','pożar zlokalizowany.','ogień się nie rozprzestrzenia.']));else e.controlTablet84=true;
 }
 if(!e.reinforcement||e.overhaul||waterGap(e))return;
 const state=reinforcementStatus(e);
 if(/Nadal potrzebne|czekamy/.test(state)||!state)return;
 if(e.lastReinforcement===state)return;
 e.lastReinforcement=state;
 incidentUpdate(e,lead,state+' '+(evaluateTacticalForces({...e,vehicles:on}).sufficient?'Na tę chwilę więcej nie potrzebujemy.':'Sprawdzam, czy siły wystarczą.'),currentCountyCallsign,true);
}

// Zasady scenariuszy wspólne dla silnika i klienta.
function seasonFits(item,season,weather){
 const n=normalizeRadioText([item.desc,item.site,item.subtype].join(' ')),w=normalizeRadioText(weather||'');
 const cold=season==='Zima',summer=season==='Lato';
 if((cold||!summer&&/deszcz|wiatr|mgl/.test(w))&&/kajak|zaglow|windsurf|rower wodn|wypoczyn.*wod|grill|biwak|plaz|kapiel|koszeni|kosiark/.test(n))return false;
 if(!summer&&/zniw|kombajn|sciernisk|pras[ay] (?:rolnicz|do slomy)|upal|kapielisk|podczas kapieli|plazowicz|skuter wodn|susz[aey]|udar slonecz/.test(n))return false;
 if(/os\b.*gniazd|gniazd.*\b(os|szerszen|pszcz)|roj pszcz|szerszen|uzadlen/.test(n)&&(!summer||/deszcz|burz|grad/.test(w)))return false;
 if(/upal|udar slonecz/.test(n)&&!/upal/.test(w))return false;
 if(/snieg|sniezn|sniezy|sopl|zamiec|lawin|kulig|sanki/.test(n)&&(!cold||!/snie|marzn/.test(w)))return false;
 if(/przer[eę]bl|kruch.*lod|zalama.*lod|zamarz|mroz|lyzw|na lodzie/.test(n)&&!cold)return false;
 if(/traw|nieuzyt|torfow|trzcin|sciernisk|poszyci|mlodnik|sciolk|pozar las|lesn.*pozar|zboz|pozar pola/.test(n)&&/^P/.test(item.subtype||item.type||'P')&&(cold||/deszcz|snie|burz|grad|mgl|marzn|ulew/.test(w)))return false;
 return true;
}
function nearAddress(e,different=false){
 const rows=PRG_ADDRESS_DATA[e.city]||[],hits=[];
 const street=prgAddressNorm(e.street);
 for(const row of rows){
  if(Math.abs(row[2]-e.lat)>.008||Math.abs(row[3]-e.lng)>.012||different&&!row[0])continue;
  if(different&&street.startsWith(prgAddressNorm(row[0])+' '))continue;
  const km=haversineKm(e.lat,e.lng,row[2],row[3]);
  if(km>(different ? .055 : .16)&&km<(different ? .32 : .8))hits.push(row);
  if(hits.length>=30)break;
 }
 if(!hits.length)return null;
 const a=outingPick(hits);
 return {street:prgAddress(a),lat:a[2],lng:a[3]};
}
function prepareLocation(c,approach){
 if(c?.wx87)return;
 if(c.case86)return;
 if(landing(c.desc)||/punkt dojazdu do terenu|monitoring|alarm z monitor|policja prosi/i.test(c.desc)||!c.street)return;
 const roll=Math.random();
 if(roll>=(c.isExpressway ? .35 : .13))return;
 let point,kind=roll<.10?'unknown':'wrong',hint='Pomyliłem numer, już widzę tabliczkę.';
 if(c.isExpressway)return;
 if(c.isExpressway){
   const road=c.road;
   const node=road==='S19'?(c.lat<51.22?'Lublin Południe':'Lublin Węglin'):c.lng<22.49?'Lublin Zachód':c.lng<22.61?'Lublin Czechów':'Lublin Tatary';
   const direction=c.direction||(road==='S19'?'Kraśnik':road==='S12'?'Chełm':'Zamość');
   c.direction=direction;kind='road';hint='Sprawdziłem pozycję w telefonie. Kierunek '+direction+', rejon '+c.city+'.';
   point={street:road+' • za węzłem '+node+', kierunek '+direction,lat:approach?.[0]??c.lat,lng:approach?.[1]??c.lng};
   c.street=road+' – rejon '+c.city+', kierunek '+direction;
   c.desc+=' Ostatni mijany węzeł '+node+', kierunek '+direction+'. Nie znam kilometrażu.';
 }else{
   if(!/\d/.test(c.street)||terrainKind(c))return;
   point=nearAddress(c);if(!point)return;
   if(kind==='unknown'){
     const vicinity=point.street.replace(/\s*\d+[a-z]?(?:\/\d+)?$/i,'').trim();
     point.street='Brak dokładnego adresu • '+(vicinity?'rejon ul. '+vicinity:'GPS '+point.lat.toFixed(5)+', '+point.lng.toFixed(5));
     c.desc+=' Zgłaszający nie zna numeru. Przy drodze stoi biały samochód z włączonymi światłami awaryjnymi.';
     hint='Teraz widzę numer przy wjeździe.';
   }
 }
 if(!getJRGForCoordinates(point.lat,point.lng)||!cprPointFresh(point.city||c.city,point.street,point.lat,point.lng))return;
 rememberCprPoint({...c,...point});
 c.search={street:c.street,lat:c.lat,lng:c.lng,kind,hint};
 Object.assign(c,point);
 c.jrg=getJRGForCoordinates(c.lat,c.lng)||c.jrg;
}
async function changeTarget(e,q){
 const gate=q.action==='gate',manual=q.action==='manual',p=gate?e.gate:e.search;
 if(!p||p.sent||p.fixed||!gate&&!manual&&!p.verified)throw Error('Brak potwierdzonej korekty.');
 const {lat,lng}=manual?q:p;
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||haversineKm(e.lat,e.lng,lat,lng)>5)throw Error('Wskaż punkt do 5 km od zgłoszenia.');
 const revision=e.revision,plans=[];
 for(const v of e.vehicles){
  if(!['PREP','TRAVEL','ONSITE'].includes(v.phase)||v.staged||v.toPoint||v.detachedReturn||gate&&v.phase==='ONSITE')continue;
  const from=v.phase==='ONSITE'?[e.lat,e.lng]:moveOrigin(e,v);
  const home=v.recalledReturnTarget||unitExactLocations[v.unitName];
  const base=Array.isArray(home)?home:[home.lat,home.lng];
  const phase=v.phase;
  const route=await getRoadRouting(...from,lat,lng,true);
  const back=v.phase==='PREP'?null:await getRoadRouting(lat,lng,...base,true);
  if(!route?.coordinates?.length||back&&!back.coordinates?.length)throw Error('Nie udało się przeliczyć trasy. Spróbuj ponownie.');
  plans.push({v,route,from,phase,back});
 }
 if(e.status!=='ACTIVE'||revision!==e.revision||plans.some(x=>x.phase!==x.v.phase||!e.vehicles.includes(x.v)))throw Error('Sytuacja zmieniła się. Ponów korektę.');
 for(const {v,route,from,phase,back} of plans){
  Object.assign(v,{travelOrigin:from,travelGeometry:route.coordinates,travelTime:Math.max(1,Math.round(route.durationSec)),returnGeometry:back?.coordinates||[...route.coordinates].reverse(),returnTime:Math.max(1,Math.round(back?.durationSec||route.durationSec))});
  v.baseRouteSeconds=v.travelTime;v.returnRouteSeconds=v.returnTime;
  for(const key of ['delayPlan','obstruction','railStops','trafficUntil','arrivedGame','onsiteSinceGame'])delete v[key];
  if(phase==='ONSITE')v.phase='TRAVEL';
 }
 e.lat=lat;e.lng=lng;e.revision=(e.revision||0)+1;
 if(gate){p.sent=true;e.entry=p.street;}
 else{
  p.fixed=true;e.street=manual?'Punkt wskazany na mapie':p.street;e.firstArrived=false;e.kdrVehicleId=null;e.kdrRank=0;
  e.recognitionPending=false;
 }
 const msg=gate?'Wjazd od strony '+p.street:'Korekta lokalizacji – '+e.street;
 if(plans.some(x=>!x.v.awaitAlarm)){
  const line=msg.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  (e.radioLogs||=[]).push('<div style="color:#00ffff">['+getSimulationTimeOnly()+'] '+currentCountyCallsign+' ➔ WSZYSCY<br>'+line+'.</div>');
 }
}
function servicePlan(e,k,min,max,start){
 const range={police:[5,20,10,40],prm:[4,15,8,30],energy:[15,45,25,70],gas:[10,35,20,60],road:[20,60,30,90]}[k];
 const i=e.city==='Lublin'?0:2;
 const seconds=range?(range[i]+Math.floor(Math.random()*(range[i+1]-range[i]+1)))*60:(min+Math.floor(Math.random()*(max-min+1)))*12;
 const delay=range&&Math.random()<.1?300+Math.floor(Math.random()*601):0;
 return {key:k,start,etaGame:simClockSeconds+seconds+delay,delay};
}
function serviceLeft(r){return Math.max(0,r.etaGame!=null?r.etaGame-simClockSeconds:((r.due||Date.now())-Date.now())*.012)}
function serviceInfo(text,e,k){
 const n=normalizeRadioText(text),r=e.serviceLog?.find(t=>t.key===k&&!t.end);
 if(!/kiedy|ile|dojaz|czas|gdzie|patrol|status|jak tam|ponagl|szybc|pospiesz|piln|odlacz/.test(n)||/wyslij|powiadom|dysponuj/.test(n))return '';
 if(e.currentOff&&k==='energy'&&/odlacz|prad|napie/.test(n))return 'Potwierdzamy odłączenie zasilania.';
 if(!r)return serviceDone(e,k)?'Zakończyliśmy działania.':'Brak dyspozycji do tej karty.';
 if(r.arrival)return k==='energy'&&/odlacz/.test(n)?'Jesteśmy na miejscu. '+(e.currentOff?'Potwierdzamy odłączenie.':'Nie mamy jeszcze potwierdzenia odłączenia.'):'Jesteśmy na miejscu.';
 let msg='';
 if(/ponagl|szybc|pospiesz|piln/.test(n)){
   if(!r.urged){
     r.urged=true;
     if(r.etaGame&&serviceLeft(r)>120&&Math.random()<.55){r.etaGame-=Math.floor(serviceLeft(r)*.15);r.hurried=true;}
   }
   msg=r.hurried?'Przekazałem ponaglenie. ':'Nie mamy bliższego zespołu. ';
 }
 return msg+(serviceLeft(r)?'Przewidywany dojazd za '+formatMMSS(serviceLeft(r))+'.':'Czekamy na potwierdzenie przybycia.');
}
function bottlesComing(e){
 return activeSupportVehicles(e).some(v=>/aodo|butl|spr[eę]żark|ochrony dr[oó]g oddech/i.test(v.name+' '+(v.gear?.name||'')));
}
function releaseSurplus(e){
 const on=atScene(e),leader=incidentLead(e),guard=guardCrew(on);
 if(on.length<4||e.people?.critical||e.people?.dead||e.reinforcement||waterGap(e)||e.field813?.stuck&&!e.field813.free)return;
 const engine=on.filter(v=>v!==leader&&/^G/.test(v.name)).sort((a,b)=>waterValue(b)-waterValue(a))[0];
 const keep=new Set([leader,guard,engine].filter(Boolean));
 const spare=order88(e,on).filter(v=>!keep.has(v)&&!v.specialistKind&&!v.gear).slice(0,Math.floor(on.length/2));
 if(!spare.length)return;
 e.releasedStage=true;
 actionReport(e,'Pożar opanowany. Do koszar odsyłam '+list88(spare)+'. Pozostali do dogaszania.');
 for(const x of spare)releaseCrew(e,x);
}
function incidentExtras(e){
 if(e.type==='PZR'||e.regionalTrip||e.plannedOuting||e.falseAlarmDetected)return;
 for(const r of e.serviceLog||[]){
  if(r.delay&&!r.notified&&!r.arrival&&!r.end&&serviceLeft(r)<=r.delay+180){
   r.notified=true;operationalPhone('service',serviceTypes[r.key][0],'Mamy opóźnienie do '+getSafePlace(e)+'. '+serviceInfo('za ile',e,r.key),e.id,{service:r.key});
  }
 }
 if(!e.reconReport||e.overhaul||e.closure||e.finding||e.awaitingProvince)return;
 if(e.serviceArrivals?.energy&&!e.currentOff&&simClockSeconds>=(e.offAt??=simClockSeconds+180)){
   e.currentOff=true;operationalPhone('service',serviceTypes.energy[0],'Potwierdzamy odłączenie zasilania przy '+getSafePlace(e)+'.',e.id,{service:'energy'});
 }
 if(e.serviceArrivals?.road&&!e.grit&&/gololed|oblodz|slisk|snieg/.test(normalizeRadioText(currentWeather?.condition))){
   e.grit=true;operationalPhone('service',serviceTypes.road[0],'Wysłaliśmy piaskarkę w rejon '+getSafePlace(e)+'.',e.id,{service:'road'});
 }
 if(e.people?.critical&&e.serviceArrivals?.prm&&!e.lprChecked&&!e.services?.lpr&&!landing(e.desc)){
   e.lprChecked=true;
   if(Math.random()<.2)operationalPhone('service','ZRM','Prosimy o wsparcie LPR. Dodajcie śmigłowiec w karcie '+e.id+'.',e.id,{service:'prm'});
 }
 const on=atScene(e),age=simClockSeconds-(e.extrasSince??=simClockSeconds);
 if(!e.commandCall&&age>=600&&(on.length>=8||e.people?.injured>=4)){
   e.commandCall=true;operationalPhone('chief','Komendant miejski','Dyżurny, co się dzieje pod adresem '+getSafePlace(e)+'? Podaj sytuację, poszkodowanych i zaangażowane siły.',e.id);
 }
 if(!e.gateChecked&&/hal[aię]|magazyn|zakład|fabryk|centrum logist/i.test(e.desc)&&on.length&&e.vehicles.some(v=>v.phase==='TRAVEL')){
   e.gateChecked=true;
   if(Math.random()<.4&&(e.gate=nearAddress(e,true)))actionReport(e,'Wjazd dla kolejnych zastępów od strony '+e.gate.street+'. Przekażcie zmianę dojazdu przez Dowodzenie.');
 }
 if(e.type==='P'&&!e.contained&&on.length>=4&&buildingFire(e)&&!e.bottleRequest&&!bottlesComing(e)){
   if(age>=(e.airDue??=2700+Math.floor(Math.random()*2701))){
     e.bottleRequest=true;actionReport(e,'Kończy się zapas butli do aparatów. Proszę o dowiezienie zapasu samochodem ze sprzętem.');
   }
 }
}
// Pozycje lądowisk wg ewidencji ULC z 10.02.2026. Zdarzenia są fikcyjne.
const hospitalPads=[
 ['WSS im. Wyszyńskiego','al. Kraśnicka',51.239778,22.502083],
 ['Szpital MSWiA','Grenadierów',51.226322,22.616131],
 ['Uniwersytecki Szpital Dziecięcy','prof. Antoniego Gębali',51.258944,22.560611],
 ['USK nr 1','Staszica',51.251222,22.563861]
];
function hospitalTick(){
 if(currentCountyId==="opolski")return;
 const day=Math.floor(simClockSeconds/86400);
 if(regional.padDay!==day){
  regional.padDay=day;
  regional.padAt=Math.random()<.08?simClockSeconds+600+Math.floor(Math.random()*36000):null;
 }
 if(!regional.padAt||simClockSeconds<regional.padAt||events.filter(e=>e.status==='ACTIVE').length>=3)return;
 regional.padAt=null;
 const [label,street,lat,lng]=outingPick(hospitalPads);
 const desc='Pilne zabezpieczenie lądowania LPR – Ratownik 7. '+label+', '+street+'. '+outingPick(['Problem techniczny na lądowisku.','Potrzebna pomoc w zabezpieczeniu dostępu do lądowiska.']);
 operationalPhone('hospital',label,desc+' Prosimy o zastęp.',null,{pad:{label,street:street+' – lądowisko',lat,lng,desc}});
}
function createPadCard(c){
 if(c.source!=='hospital'||!c.pad||c.pad.done||c.issued||currentCPRData||cprBusy)throw Error('Sprawdź bieżącą formatkę CPR.');
 const h=c.pad;
 c.issued=true;c.pad.done=true;
 currentCPRData={id:'WCPR-2026-'+cprCounter++,city:'Lublin',street:h.street,type:'MZ',subtype:'MZ - Pomoc PRM',caller:h.label,hospital:h.label,desc:h.desc,lat:h.lat,lng:h.lng,jrg:getJRGForCoordinates(h.lat,h.lng),approximate:false};
 shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();
 c.logs.push('Przygotowano formatkę – '+getSimulationTimeOnly());
}
function phoneExtras(box,c){
 if(c?.status!=='active')return;
 if(c.source==='ewid8')extraButton(box,'Otwórz EWID',()=>openEwid(c.id));
 if(c.topic813==='cancel'){
  extraButton(box,'Sprawdzić na miejscu',()=>swdPhoneAction('phoneMessage',c,'Kontynuujemy dojazd w celu sprawdzenia.'));
  extraButton(box,'Odwołaj dojazd',()=>swdPhoneAction('phoneCancel813',c));
 }
 if(c.topic813==='border'){
  extraButton(box,'Prowadzi SKKM',()=>swdPhoneAction('phoneMessage',c,'Przejmujemy'));
  extraButton(box,'Prowadzi SKKP',()=>swdPhoneAction('phoneMessage',c,'Wy przejmijcie'));
 }
 if(c.pad&&!c.pad.done&&!c.issued)extraButton(box,'Utwórz formatkę LPR',()=>swdPhoneAction('phonePad',c));
 if(c.owner)box.append(' • '+c.owner+' ');
 for(const nick of regional.present||[])if(nick!==c.owner)extraButton(box,'Przekaż → '+nick,()=>swdPhoneAction('phonePass',c,nick));
 const e=events.find(x=>x.id===c.id);
 if(reportDue(e)&&c.label==='SKKW Lublin'&&!c.aid)extraButton(box,'Wstaw meldunek do edycji',()=>{
    const input=swdPhonePanel.querySelector('input[placeholder="Wpisz wiadomość"]');
    input.value=provinceSummary(e);input.focus();
 });
 if(c.kind90==='platoon'||c.kind90==='go')extraButton(box,'Otwórz pluton',()=>{swdPhonePanel.remove();desk90(4)});
 if(c.kind90==='water')extraButton(box,'Zamów cysternę i kontener',()=>swdPhoneAction('phoneMessage',c,'Proszę zabezpieczyć oba punkty.'));
 if(c.kind90==='tank')extraButton(box,'Zamów cysternę',()=>swdPhoneAction('phoneMessage',c,'Proszę podstawić cysternę zastępczą.'));
 if(e?.search&&!e.search.fixed)extraButton(box,'Korekta w Dowodzeniu',()=>{swdPhonePanel.remove();openOperations(e.id)});
}
function phoneLifecycle(){
 const now=Date.now();
 for(const c of swdPhoneCalls){
  if(c.status==='ended')continue;
  c.time??=getSimulationTimeOnly();
  if(c.dialAt){
    if(now>=c.dialAt){
      delete c.dialAt;
      if(c.busy){c.status='ended';c.logs=['Linia zajęta. Spróbuj ponownie.'];}
      else{c.status='active';c.logs=[c.greeting];}
    }
    continue;
  }
  if(c.status==='ringing'&&!c.aid&&!c.inspection&&!c.radioOnly){
    c.timeout??=now+90000;
    if(now>=c.timeout){c.status='ended';c.missed=true;c.logs.push('Nieodebrane • '+getSimulationTimeOnly());}
  }
 }
}
function phoneOwner(c,q){
 if(!c||!q.operator)return;
 if(c.owner&&c.owner!==q.operator&&regional.present?.includes(c.owner))throw Error('Rozmowę prowadzi '+c.owner+'.');
 c.owner=q.operator;
}
function dialDelay(c,q){
 if(!c||!q.operator||c.status!=='active'||c.aid)return;
 c.owner=q.operator;c.time=getSimulationTimeOnly();
 c.greeting=c.logs.pop()||c.label+': Słucham.';
 c.status='waiting';c.dialAt=Date.now()+1500+Math.random()*3500;c.ringAt=c.dialAt;
 c.busy=Math.random()<.05;c.logs.push('Łączenie…');
}
function specialPhoneReply(c,text,e){
 if(c.kind90)return answer90(c,e,normalizeRadioText(text));
 if(c.topic==='cancel89')return 'Potwierdzam odwołanie imprezy. '+c.venue89+'. Nie potrzebujemy zastępów.';
 if(e&&c.service==='energy'&&e.power89&&(c.power89||/slup|numer|stacj|\d{4}/.test(normalizeRadioText(text))))return powerPhone89(e,text);
 if(e&&c.service==='prm'&&e.worse89&&!e.patientSent&&!e.serviceArrivals?.prm&&/pogorsz|piln|ponagl|przyspiesz|traci przytom/.test(normalizeRadioText(text))){
  e.prmNotified89=true;return 'Przekazuję informację zespołowi. '+serviceInfo('ponagl',e,'prm');
 }
 if(e&&['witness','incoming','back112','line112'].includes(c.source)&&/lokal|mieszkan|pietr|kondygn/.test(normalizeRadioText(text))){
  const info=apartment83(e,c.source!=='back112');
  if(info)return info;
  if(c.source==='back112')return 'Nie mamy tych danych. Spróbuj oddzwonić do zgłaszającego.';
 }
 const n=normalizeRadioText(text);
 if(c.source==='ewid8')return ewAnswer8(c,e,n);
 const field=reply813(c,e,n);if(field)return field;
 if(c.source==='secondWitness'&&e?.story){
    if(/gdzie|adres|lokaliz/.test(n))return getSafePlace(e)+'. '+e.story.reports[1];
    if(/pewn|na pewno|potwierdz/.test(n))return 'Mówię tylko, co widziałem. Nie mam pewności.';
    return e.story.reports[1];
 }
 if(e?.province&&c.label==='SKKW Lublin'&&!c.aid){
   const reply=provinceReply(e,text,n);if(reply)return reply;
 }
 if(e?.inquiry&&(c.service==='police'||c.kind==='police')&&/prokurat|sledcz|dochodzen|ogledzin|grup|jeszcze|za ile|kiedy/.test(n))return inquiryStatus(e);
 if(c.source==='hospital')return /gdzie|adres|ktory/.test(n)?c.pad.street:c.pad.desc;
 if(c.source==='chief'&&e){
  if(/poprzedni|ostatni|co mowilem/.test(n)&&e.chiefReport)return 'Ostatni meldunek: '+e.chiefReport;
  if(/powtorz|o co/.test(n))return c.opening;
  e.chiefReport=text;
  return 'Przyjąłem meldunek. '+(e.people?.injured&&!/rann|poszkod|osob/.test(n)?'Co z poszkodowanymi?':'Dajcie znać po opanowaniu sytuacji.');
 }
 if(c.label==='Oficer operacyjny')return dutyOfficer().label+'. '+(e?stationReply(c,text,e):'Podaj numer karty.');
 if(c.label.startsWith('Naczelnik • ')){
   const u=unitsOSP.find(u=>c.label==='Naczelnik • '+u.name);
   if(!u)return 'Brak kontaktu z jednostką.';
   const offer=secondOspOffers().find(x=>x.unit.name===u.name&&x.ev.id===c.id);
   if(offer&&/drugi|dodatkow|jaki|ilu|obsad/.test(n))return 'Mamy '+offer.offer.id+', obsada '+offer.offer.obsada+' os. Czekamy na alarm.';

   const cars=u.vehicles.filter(x=>ospExtraAvailable(x)&&!withdrawn(x)&&!gearKind(x));
   return cars.length?'Dostępne samochody: '+cars.map(x=>x.id).join(', ')+'. Wyjazd po alarmowaniu.':'Nie mamy wolnego samochodu.';
 }
 if(c.label.startsWith('Urząd • '))return e?'Przyjąłem adres '+getSafePlace(e)+'. '+(e.closure?.key==='commune'?'Przedstawiciel będzie za '+formatMMSS(e.remainingSeconds*12)+'.':'Proszę podać zakres pomocy.'):'Której miejscowości dotyczy zgłoszenie?';
 return '';
}
function localContacts(){
 const names=new Set(Object.values(locationsDatabase).map(x=>String(x).match(/(?:gmina|gm\.)\s+([^,;]+)/i)?.[1]).filter(Boolean));
 return ['Oficer operacyjny',...Array.from(names).sort().map(x=>'Urząd • '+x),...unitsOSP.map(u=>'Naczelnik • '+u.name).sort()];
}
// Po wznowieniu starszej zmiany usuń jedynie automatyczne blokady i niezakończone telefony o nich.
const clearedFaults7=new WeakSet();
function clearOldFaults7(){
 if(!regional||clearedFaults7.has(regional))return;
 clearedFaults7.add(regional);
 delete regional.nextChief;delete regional.chiefCheck;
 for(const u of unitsOSP){
  delete u.backAt;delete u.phoneIssue;
  for(const v of u.vehicles)delete v.phoneFault;
 }
 swdPhoneCalls=swdPhoneCalls.filter(c=>c.status==='ended'||c.source!=='station'||!c.label?.startsWith('Naczelnik • ')||
  !/^(?:Zgłaszam czasowe wycofanie |Przywracamy gotowość, samochód dostępny)/.test(c.opening||''));
}

function seasonalScenario(season,weather,type){
 if(season==='Lato'||Math.random()>.19)return;
 const w=normalizeRadioText(weather);
 let pool=[];
 if(type==='P'){
   if(season==='Zima'||season==='Jesień')pool.push(['P - Obiekty mieszkalne','Z komina domu wydobywają się iskry. Wewnątrz słychać głośny szum.'],['P - Obiekty mieszkalne','Dym w kotłowni budynku mieszkalnego. Domownicy wyszli na zewnątrz.']);
 }else{
   if(season==='Zima'||season==='Jesień')pool.push(['MZ - Inne','W mieszkaniu włączyła się czujka tlenku węgla. Lokator zgłasza ból głowy.']);
   if(/snie|marzn/.test(w)&&season==='Zima')pool.push(['MZ - Atmosferyczne','Z dachu nad wejściem do budynku zwisa ciężki nawis śniegu.']);
   if(/gololed|snie|marzn|mgl/.test(w))pool.push(['MZ - Wypadek','Samochód osobowy wypadł z jezdni. Kierowca nie może sam opuścić auta.']);
   if(/wiatr/.test(w))pool.push(['MZ - Atmosferyczne','Konar zawisł nad wejściem do budynku. Mieszkańcy nie mogą wyjść.']);
   if(/ulew|deszcz/.test(w)&&!/marzn|snie/.test(w))pool.push(['MZ - Atmosferyczne','Woda wpływa do piwnicy przez okna. Zagrożona kotłownia.']);
 }
 if(pool.length){const [subtype,desc]=outingPick(pool);return {desc,subtype,type};}
}

// Stan współdzielony przez radio, telefony i kartę. Czasy w sekundach zegara gry.
function officerEligible(e){
 return e.status==='ACTIVE'&&!e.closure&&!e.overhaul&&!e.contained&&!e.falseAlarmDetected&&!e.finding&&
   activeSupportVehicles(e).filter(x=>!x.dutyOfficer&&!cargo87(x)).length>=11;
}
function majorFire(e){
 return e.type==='P'&&!e.falseAlarmDetected&&!e.finding&&
   (activeSupportVehicles(e).length>=8||/\b(?:duzy|bardzo duzy) pozar\b|\bpozar (?:duzy|bardzo duzy)\b/.test(normalizeRadioText(e.desc)));
}
function notifyProvince(e){
 const dead=e.people?.dead||0;
 if(!e.reconReport||e.falseAlarmDetected||e.regionalTrip||e.plannedOuting||e.type==='PZR'||(!dead&&!majorFire(e)))return;
 const prev=e.province;
 if(prev&&prev.dead===dead)return;
 e.province={dead,requested:simClockSeconds,previous:prev?.report||prev?.previous||''};
 e.revision=(e.revision||0)+1;
 logToMainRadio('SKKW ➔ SKKM','Karta '+e.id+' • '+(dead?'Potwierdzony zgon':'Duży pożar')+'. Proszę o telefoniczny meldunek '+(prev?'uzupełniający.':'wstępny.'),'#ffbc47',true);
}
function reportDue(e){return !!e?.province&&!e.province.report}
function provinceSummary(e){
 return 'Karta '+e.id+', '+getSafePlace(e)+'. '+(e.type==='P'?'Pożar':e.type==='MZ'?'Miejscowe zagrożenie':e.type)+
  '. '+(e.contained||e.overhaul?'Sytuacja opanowana. ':e.developmentReport||e.desc)+' Na miejscu '+atScene(e).length+
  ' zastępów, w drodze '+activeSupportVehicles(e).filter(v=>v.phase==='TRAVEL').length+'. Ranni '+(e.people?.injured||0)+', zgony '+(e.people?.dead||0)+'.';
}
function provinceReply(e,text,n){
 const p=e.province;
 if(/ostatni meld|poprzedni|co mowilem/.test(n))return p.report||p.parts?.join(' ')||p.previous||'Nie otrzymaliśmy jeszcze meldunku.';
 if(/prosze o wspar|zadyspon|wyslij|potrzebuje.*(?:gba|grup)/.test(n))return '';
 if(p.report&&!/korekt|uzupeln|aktualiz|zmiana sytuac/.test(n))return 'Meldunek do karty '+e.id+' już przyjęty o '+p.time+'.';
 n=n.replace(/\b(?:plai|palii|paila|palli)\b/g,'pali').replace(/\b(?:pzoar|pozra|porzar)\b/g,'pozar').replace(/\b(?:zatep|zasetp|zstep|zastpe)/g,'zastep').replace(/\b(?:poszkdo|poszkodwo|poszkow)/g,'poszkod');
 const facts=p.facts??={};
 const ask=()=>{
  const missing=[];
  if(!facts.scene)missing.push('co się dzieje na miejscu');
  if(!facts.forces)missing.push('ile zastępów działa');
  if(!facts.people)missing.push(p.dead?'ile jest ofiar śmiertelnych':'czy są poszkodowani');
  return missing.length?'Podaj '+missing.join(' i ')+'.':'';
 };
 if(/powtorz|co podac|co jeszcze/.test(n))return ask()||'Mam komplet informacji.';
 let recognized=false;
 const set=(k)=>{facts[k]=true;recognized=true};
 if(/pozar|pal[ia] (?:sie|nam)|sie pal|plonie|plona|ogien|zadym|dym|wybuch|wyciek|zalan|gasim|dogasz|dzialamy|opanowan|ugasz|wypad|zderz|dachow|rozbil|otwar|zagrozen|koliz|potrac|ulatnia|odnale|zatrzyman|rko|ewakuu|wywroc|uwiez|spadlo|powalon|poszukiwa|resuscyt|rozpoznal/.test(n))set('scene');
 if(/\b(?:zastep\w*|zast|woz\w*|samochod\w*|sil\w*|gba|gcba|jrg|osp|sis)\b/.test(n)&&/\d|jeden|dwa|trzy|czter|piec|szesc|siedem|osiem|dziewiec|dziesiec|wystarcz|na miejscu/.test(n)||facts.scene&&!facts.forces&&/^\d{1,2}$/.test(n))set('forces');
 const death=n.match(/\b(?:zgony?|zgonow) (\d+)\b/)?.[1]??n.match(/\b(\d+) (?:zgon|ofiar\w* smiert|osob\w* nie zyj)/)?.[1];
 const no=/brak (?:osob )?(?:rann|poszkod|ofiar)|bez (?:osob )?(?:rann|poszkod|ofiar)|nikt nie|nie ma (?:osob )?(?:rann|poszkod|ofiar)|zero poszkod/.test(n);
 if(no&&(e.people?.injured||p.dead)||death!=null&&+death!==p.dead||p.dead&&/brak zgon|bez ofiar|nie ma zgon/.test(n)){
  delete facts.people;return 'Bilans nie zgadza się z meldunkiem KDR. Sprawdź liczbę rannych i zgonów.';
 }
 if(no||/poszkod|rann|ofiar|zgon|nie zyj|smierteln|zmar|nikomu nic/.test(n)||facts.forces&&facts.scene&&/^(?:nie|brak|zero|0)$/.test(n)){
  if(!p.dead||/zgon|nie zyj|smierteln|zmar/.test(n))set('people');
 }
 if(recognized)p.parts=[...(p.parts||[]),text.slice(0,600)].slice(-20);
 const missing=ask();
 if(missing)return (recognized?'Przyjąłem. ':'')+missing;
 p.report=p.parts.join(' ');p.time=getSimulationTimeOnly();e.deskNote=p.report;
 return 'Przyjąłem meldunek do karty '+e.id+' o '+p.time+'. Zgłoś istotne zmiany.';
}
function apartment83(e,fromCaller=false){
 if(!e||monitoringCall(e)||!/\b(?:blok\w*|mieszkan(?:iu|ie|ia|iowy|iowym)|kamienic\w*|wiezow\w*|wielorodzinn\w*|klatce schodowej)\b/.test(normalizeRadioText(e.desc+' '+e.subtype)))return '';
 const n=normalizeRadioText([e.desc,e.cprUpdate,e.originalBrief,e.street,...(e.additionalCPR||[]).map(x=>x.desc)].filter(Boolean).join(' '));
 const flat=n.match(/\b(?:mieszkan(?:ia|ie|iu)|lokal(?:u)?|m) (?:nr |numer )?(\d+[a-z]?)\b/)?.[1]||e.street?.match(/\/(\d+[a-z]?)$/i)?.[1];
 const floor=n.match(/\b(\d+|pierwszym|drugim|trzecim|czwartym|piatym|szostym|siodmym|osmym|dziewiatym|dziesiatym) piet/)?.[1]||n.match(/pietro (\d+)/)?.[1];
 const level=/parter/.test(n)?'parter':floor?(['','pierwszym','drugim','trzecim','czwartym','piatym','szostym','siodmym','osmym','dziewiatym','dziesiatym'].indexOf(floor)>0?['','pierwszym','drugim','trzecim','czwartym','piatym','szostym','siodmym','osmym','dziewiatym','dziesiatym'].indexOf(floor):floor)+'. piętro':'';
 if(!fromCaller)return [flat&&'lokal '+flat,level].filter(Boolean).join(', ');
 if(!e.apartment83){
  const knows=Math.random()<.7,number=flat||(knows?String(1+Math.floor(Math.random()*24)):'');
  e.apartment83=[number&&'lokal '+number,level||(!flat&&number?(+number<=4?'parter':Math.floor((+number-1)/4)+'. piętro'):'')].filter(Boolean).join(', ')||'Nie znam numeru ani piętra, widzę budynek z zewnątrz';
 }
 return e.apartment83+'.';
}
function serviceAnswer83(e,k){
 const row=e.serviceLog?.find(x=>x.key===k&&!x.end);
 if(e.serviceArrivals?.[k]||row?.arrival)return 'jest już na miejscu';
 if(serviceDone(e,k))return 'zakończyła już interwencję';
 if(!e.services?.[k])return 'brak potwierdzenia powiadomienia';
 return row?'w drodze, dojazd za '+formatMMSS(serviceLeft(row)):'powiadomienie zapisane w karcie';
}
function extraScene83(e){
 if(!canJoin8(e)||e.falseAlarmDetected||e.finding||e.closure||e.overhaul)return;
 const desc=normalizeRadioText(e.desc+' '+e.subtype),cars=activeSupportVehicles(e);
 if(!e.found83&&/poszukiwan\w* (?:osob|zagin|dzieck|mezczyzn|kobiet)|zagin(?:al|el|ion)/.test(desc)&&!e.story&&!/pod woda|uton|pozaru|wypadek/.test(desc)){
  const rolling=cars.filter(x=>x.phase==='TRAVEL');
  if(rolling.length&&e.findAt83==null)e.findAt83=Math.random()<.32?simClockSeconds+Math.max(12,Math.floor(Math.max(...rolling.map(x=>x.travelTime||1))*.45)*12):-1;
  if(rolling.length&&e.findAt83>0&&simClockSeconds>=e.findAt83){
   e.found83=true;e.findAt83=-1;
   const body='Policja potwierdza odnalezienie osoby. '+getSafePlace(e)+'. Dalsze poszukiwania zbędne. Proszę o decyzję w sprawie zastępów w drodze.';
   logToMainRadio('Policja ➔ '+currentCountyCallsign,body,'#ffcc00',true,true);log8(e,'Policja',body);
   for(const v of rolling)v.found83=true;
   e.recognitionPending=false;e.recognitionDueAt=null;e.recognitionReported=true;
   e.reconReport='Policja potwierdziła odnalezienie osoby. Dalsze poszukiwania zbędne.';
   if(incidentLead(e))e.remainingSeconds=Math.min(e.remainingSeconds,12);
  }
 }
 if(!e.reconReport||!incidentLead(e))return;
 if(e.type==='P'&&!e.contained&&!grassWork(e)&&!e.intake83&&/budyn|stod|hal[ai]|magazyn|domu|mieszkan|dach|gospodar|stog|zaklad|poddasz|kamienic|lasu/.test(desc)){
  if(!e.waterChecked&&!e.waterSupply&&!/lasu/.test(desc)&&e.remainingSeconds>60)return;
  const remote=e.waterSupply&&!e.waterSupply.resolved||/lasu/.test(desc);
  e.intake83=remote?'Ustalam punkt czerpania wody przy sprawnym hydrancie na dojeździe od strony jednostki. Kolejne wozy kierować tam po wodę.':'Sprawdziliśmy hydrant przy wjeździe na posesję, wydajność wystarczająca. Kolejny zastęp do zasilania pierwszego wozu.';
  actionReport(e,e.intake83);log8(e,'KDR',e.intake83);
  for(const car of cars)if(car.phase==='TRAVEL'&&waterValue(car))car.waterNote83=e.intake83;
 }
}
function roadEnd83(e,finishing=false){
 if(e.road822?.kind==="mop")return;
 if(!finishing&&e.road822?.s22?.order?.length)return;
 if(finishing&&e.closed83&&!e.roadEnd83&&!e.falseAlarmDetected&&!e.serviceArrivals?.police&&!e.inquiry?.arrival&&e.closure?.stage!=='light'){
  e.roadEnd83=true;
  const note='Kończymy działania, droga nadal zamknięta. Proszę potwierdzić, kiedy Policja przejmie zabezpieczenie.';
  e.handover=[e.handover,note].filter(Boolean).join(' ');
  if(incidentLead(e))actionReport(e,note);log8(e,'KDR',note);return;
 }
 if(!e.reconReport||!isRoadCall(e)||e.falseAlarmDetected||e.roadEnd83||!e.serviceArrivals?.police&&!e.inquiry?.arrival&&e.closure?.stage!=='light')return;
 e.roadEnd83=true;
 const text='Miejsce wypadku przekazano Policji o '+getSimulationTimeOnly()+'.'+(e.closed83?' Droga pozostaje zamknięta po zakończeniu naszych działań. Ruchem kieruje Policja.':'');
 e.handover=[e.handover,text].filter(Boolean).join(' ');
 if(incidentLead(e))actionReport(e,text);log8(e,'KDR',text);
}

function openProvince(e){
 const call=swdPhoneCalls.find(c=>c.id===e.id&&c.label==='SKKW Lublin'&&['waiting','active','ringing'].includes(c.status));
 if(call)return openSwdPhone(call.key);
 swdRequest({op:'phoneDial',label:'SKKW Lublin',id:e.id}).then(key=>openSwdPhone(key)).catch(err=>alert(err.message));
}
function updateBalance(e){
 const p=e.people;
 if(!p)return;
 if(p.dead)e.flags=[...new Set([...(e.flags||[]),'Ofiara śmiertelna'])];
 if(e.reconReport){
   e.reconReport=e.reconReport.replace(/(?:Mamy (?:jedną osobę poszkodowaną|\d+ os(?:oby poszkodowane|ób poszkodowanych))|Potwierdzono (?:jeden zgon|\d+ zgon(?:y|ów))|Nie ma osób poszkodowanych|Brak (?:osób )?poszkodowanych)\./gi,'').trim()+' '+peopleReport(e);
 }
 e.revision=(e.revision||0)+1;
}
function beginInvestigation(e){
 if(!e.people?.dead||e.inquiry)return;
 updateBalance(e);
 e.services??={};e.services.police=true;
 if(serviceDone(e,'police')&&!e.serviceArrivals?.police){
   e.inquiryRecall=true;
 }
 const prosecutor=Math.random()<.7;
 e.inquiry={support:Math.random()<.65,prosecutor,work:3600+Math.floor(Math.random()*7201)};
 actionReport(e,'Na miejscu potwierdzono zgon. '+(e.serviceArrivals?.police?'Policja jest na miejscu.':'Potrzebujemy patrolu.')); 
}
function inquiryStatus(e){
 const f=e.inquiry;
 if(!f)return '';
 if(f.done)return 'Oględziny zakończone. Dziękujemy za pomoc.';
 if(!f.team)return 'Czekamy na patrol. Dyżurny ustala czas przyjazdu grupy.';
 const eta=(label,t)=>label+(t<=simClockSeconds?' na miejscu.':' za '+formatMMSS(t-simClockSeconds)+'.');
 return eta('Grupa dochodzeniowo-śledcza',f.team)+' '+(f.prosecutor?eta('Prokurator',f.arrival):'Nie mamy zgłoszonego przyjazdu prokuratora.')+
  (f.end?' Do końca oględzin około '+formatMMSS(Math.max(0,f.end-simClockSeconds))+'.':'')+
  (f.support?' Potrzebny jeden zastęp do zabezpieczenia miejsca.':'Nie potrzebujemy dalszej pomocy straży.');
}
function inquiryTick(e){
 const f=e.inquiry;
 if(!f||f.done)return;
 if(!f.team&&e.serviceArrivals?.police){
   f.team=simClockSeconds+60*(10+Math.floor(Math.random()*31));
   if(f.prosecutor)f.arrival=simClockSeconds+60*(20+Math.floor(Math.random()*41));
   operationalPhone('service','Policja',getSafePlace(e)+'. '+inquiryStatus(e),e.id,{service:'police',investigation:true});
 }
 if(!f.team)return;
 for(const [key,name] of [['team','Grupa dochodzeniowo-śledcza'],['arrival','Prokurator']]){
   if(f[key]&&simClockSeconds>=f[key]&&!f[key+'Here']){
    f[key+'Here']=true;actionReport(e,name+' na miejscu.');
   }
 }
 if(!f.end&&f.teamHere&&(!f.prosecutor||f.arrivalHere))f.end=simClockSeconds+f.work;
 if(f.end&&simClockSeconds>=f.end){
   f.done=true;actionReport(e,'Policja zakończyła oględziny. Nasza pomoc nie jest już potrzebna.');
   if(e.closure?.stage==='inquiry')e.remainingSeconds=0;
 }
}
function holdForInquiry(e,on,osp){
 const f=e.inquiry;
 if(!f||!f.support||f.done)return false;
 if(e.closure?.stage!=='inquiry'){
   e.closure={stage:'inquiry'};
   const keep=osp||incidentLead(e);
   actionReport(e,'Na prośbę Policji do oględzin pozostaje '+keep.id+'. Pozostałe zastępy zwalniam.');
   for(const v of on)if(v!==keep)releaseCrew(e,v);
   updateIncidentCommand(e,keep);
 }
 const until=f.end||Math.max(f.team||simClockSeconds,f.arrival||0)+f.work;
 e.remainingSeconds=Math.max(1,Math.ceil((until-simClockSeconds)/12));return true;
}
function witnessStory(e){
 if(e.storyChecked)return;
 e.storyChecked=true;
 const road=isRoadCall(e)&&/samoch|osobow|auto |dachowa|pojazd|radiowoz|ambulans|pasazer/.test(normalizeRadioText(e.desc));
 const house=buildingFire(e);
 if(!road&&!house)return;
 const explicit=/brakuj.*(?:pasazer|osob)|oddalil.*(?:wypad|pojazd)|wiecej osob|brakuje.*pasazer/.test(normalizeRadioText(e.desc));
 if(!explicit&&Math.random()>.18)return;
 const kind=road&&(explicit||Math.random()<.6)?'missing':road?'cars':'house';
 const known=Math.max(1,(e.people.injured||0)+(e.people.dead||0));
 const reports=kind==='missing'?
  ['Widziałem przy aucie '+known+' os. Nie wiem, czy ktoś jeszcze jechał.','Widziałem jeszcze jednego pasażera. Poszedł w stronę pobocza.']:
  kind==='cars'?['Widziałem dwa auta po zderzeniu.','Według mnie były trzy samochody. Jeden stoi dalej na poboczu.']:
  ['Widziałem, że mieszkańcy wyszli. Nie wiem, czy wszyscy.','Chyba ktoś jeszcze jest w środku. Widziałam ruch w oknie.'];
 e.story={kind,reports,known,verifyAt:simClockSeconds+240+Math.floor(Math.random()*361),roll:Math.random()};
 e.casualtyChecked=true;
 operationalPhone('secondWitness','Drugi świadek • '+e.city,reports[1]+' '+getSafePlace(e)+'.',e.id);
 actionReport(e,kind==='missing'?'Relacje o liczbie pasażerów są różne. Sprawdzamy pobocze i teren obok drogi.':kind==='house'?'Nie wiemy, czy wszyscy wyszli. Przeszukujemy budynek.':'Sprawdzamy, czy trzeci pojazd brał udział w zderzeniu.');
}
function verifyWitness(e){
 const t=e.story;
 if(!t||t.result||simClockSeconds<t.verifyAt)return;
 const missing=t.kind==='missing';
 if(t.kind==='cars')t.result=t.roll<.5?'Trzeci pojazd również brał udział w zderzeniu.':'Potwierdzamy dwa pojazdy. Trzeci to samochód świadka.';
 else if(t.roll<.4)t.result=missing?'Wszyscy uczestnicy ustaleni. Osoba na poboczu była świadkiem.':'Przeszukanie zakończone, nikogo więcej nie znaleźliśmy.';
 else if(t.roll<.65)t.result=missing?'Odnaleźliśmy pasażera. Nie zgłasza obrażeń.':'Z budynku wyprowadzono jeszcze jedną osobę bez obrażeń.';
 else{
   e.people.injured++;e.extraPatient=true;e.remainingSeconds+=45;
   updateBalance(e);
   t.result=(missing?'Odnaleziono rannego pasażera.':'W kolejnym pomieszczeniu znaleźliśmy ranną osobę.')+' '+peopleReport(e)+
    (e.serviceArrivals?.prm?' Przekazujemy osobę ZRM.':e.services?.prm?' Czekamy na ZRM.':' Proszę o ZRM.');
 }
 actionReport(e,t.result);
}
function sceneAnswer(e,n){
 if(!e?.reconReport)return '';
 if(e.inquiry&&/prokurat|ogledzin|dochodzen|sledcz/.test(n))return inquiryStatus(e);
 if(e.story&&/swiad|pasazer|brakuj|poszuk|przeszuk|znalezl|odnale|ile aut|ile pojazd|ilu uczest/.test(n))
   return e.story.result||'Trwa weryfikacja. '+e.story.reports.join(' / ')+' To relacje świadków.';
 if(e.province&&/meldun.*skkw|skkw.*meldun/.test(n))return reportDue(e)?'Czekamy na meldunek telefoniczny do SKKW.':'Meldunek przyjęty o '+e.province.time+'.';
 if(e.people&&/zgon|smierteln/.test(n)&&!e.people.dead)return 'Nie potwierdziliśmy zgonu. '+peopleReport(e);
 if(e.people&&/rko|resuscyt|zgon|smierteln|ilu rann|ile poszkod|bilans/.test(n))
   return (e.people.critical&&e.rko?'Trwa resuscytacja. ':'')+(peopleReport(e)||'Nie potwierdziliśmy osób poszkodowanych.');
 return '';
}
function incidentIntelligence(e){
 if(!e.reconReport||e.falseAlarmDetected||e.regionalTrip||e.plannedOuting||e.type==='PZR'||e.finding||landing(e.desc))return;
 const p=assessPeople(e);
 if(!e.overhaul&&!e.closure&&!e.awaitingProvince){
  witnessStory(e);
  if(p.critical&&!e.rko&&/rko|resuscyt|zatrzymanie krazenia/.test(normalizeRadioText(e.desc))){
    e.rko=true;actionReport(e,'Prowadzimy resuscytację.'+(e.serviceArrivals?.prm?' ZRM na miejscu.':e.services?.prm?' Czekamy na ZRM.':' Proszę o ZRM.'));
  }
 }
 verifyWitness(e);beginInvestigation(e);inquiryTick(e);notifyProvince(e);
}

// Aktualizowane fakty zamiast odtwarzania starej odpowiedzi z historii.
function dispatchFacts(e,v,n){
 if(e&&v?.phase==='ONSITE'&&e.power89&&/slup|transformator|numer stacj|oznaczenie stacj/.test(n))return 'Numer '+e.power89.object+' to '+e.power89.code+'.';
 if(e?.worse89&&!e.patientSent&&/stan.*(?:osob|pacjent|poszkod)|co z (?:osob|poszkod|pacjent)/.test(n))return e.serviceArrivals?.prm?'ZRM już na miejscu.':'Stan jednej osoby pogorszył się. Czekamy na ZRM.';
 if(e?.second89==='active'&&/sytuac|ognisk|pozar|dogasz/.test(n))return e.developmentReport;
 if(e?.road822?.s22?.lanes&&/pas ruchu|ktory pas|ktorym pasie|jezdni|przejezd/.test(n))return laneText22(e.road822.s22);
 if(e?.lane89&&/pas ruchu|ktory pas|ktorym pasie|jezdni|kilometr|pikietaz/.test(n))return e.street+', '+(/^[12] |^awaryjny/.test(e.lane89)?'pas ':'')+e.lane89+(e.road822?.corrected?' • po korekcie km '+e.kmMark:'')+'.';
 if(e&&windStop87(e)&&/drabin|podnos|rozstaw|wysokosc/.test(n)&&!/za ile|czas dojazdu/.test(n))return 'Przy tych porywach nie możemy rozstawić sprzętu. Zabezpieczamy teren z dołu.';
 n=n.replace(/\bposzkdo/g,'poszkod').replace(/\bprzejeznda/g,'przejezdna').replace(/\bzasetp/g,'zastep');
 if(e&&v&&v.phase==='TRAVEL'&&e.intake83&&/hydrant|punkt czerpania/.test(n))return e.intake83;
 if(v?.access6&&/wjazd|dojazd od|ktoredy|jaka bram|jak wjech/.test(n)&&!/za ile|czas dojazdu/.test(n))return 'Przyjąłem, '+v.access6+'.';
 if(e?.flatNote83&&/lokal|mieszkan|pietr|klatk/.test(n)&&/numer|powtorz|jakie|ktore|ktorym/.test(n))return 'Przekazano nam: '+e.flatNote83+'.';
 if(e?.fireArea&&v?.phase==='ONSITE'&&/powierzchn|ile arow|ile hektar/.test(n))return 'Około '+e.fireArea.value+' '+e.fireArea.unit+'.';
 if(e?.correction6&&/korekt|co popraw|co zmien/.test(n))return e.correction6;
 const answer=crewFacts5(e,v,n);if(answer)return answer;
 if(!e||!v||e.plannedOuting||e.type==='PZR'||v.awaitAlarm)return '';
 if(v.phase==='ONSITE'&&incidentLead(e)===v&&/^(?:(?:30)?[1-6] (?:l )?\d\d )?(?:i |no |a |jak tam |jak )?(?:co u was|co tam|co macie|jak sytuacja|jak tam sytuacja|jak wyglada sytuacja|sytuacja|co na miejscu|jak to wyglada|co teraz|co sie dzieje|co z pozarem)$/.test(n)){
   if(!e.reconReport)return 'Jesteśmy na miejscu, trwa rozpoznanie.';
   if(e.falseAlarmDetected)return 'Zagrożenia nie potwierdziliśmy.';
   const step=e.steps?.lines?.[(e.steps?.next||0)-1];
   if(e.contained||e.overhaul)return 'Sytuacja opanowana.'+(e.overhaul?' Trwa dogaszanie.':'');
   if(grassWork(e))return (e.fireStage?'Ogień nadal się rozprzestrzenia. ':'Pali się trawa. ')+'Około '+grassArea(e).value+' arów. '+grassStaff(e).reason;
   return step||e.developmentReport||e.recon814||e.reconReport;
 }
 if(/powtorz.*(?:adres|lokalizac)|jaki adres|dokad jedzie/.test(n)&&e.confirmedAccess)return 'Przyjąłem dojazd. '+e.confirmedAccess;
 if(e.story&&/drug.*swiad/.test(n))return e.story.reports[1]+' '+(e.story.result||'Sprawdzamy informację.');
 if(v.phase==='TRAVEL'&&e.smokeSeen&&/widac|zadym|widzicie|dym/.test(n))return 'Widzimy dym z dojazdu. Źródło ustalimy na miejscu.';
 if(v.phase!=='ONSITE'||!e.reconReport)return '';
 if(asksEndTime(n))return estimate813(e);
 if(/(?:a |co |z |tym |ta |ten |o |jak |tam )*drug(?:i|a|im|iego|iej)\b/.test(n)&&!/wyslij|odwol|wracaj|zawroc|dysponuj/.test(n)){
   const memory=e.focus;
   if(/pasazer|rann|osob|poszkod/.test(n)||memory?.topic==='people'){
     if(e.story?.kind==='missing')return e.story.result||'Sprawdzamy informację o dodatkowym pasażerze.';
     if((e.people?.injured||0)+(e.people?.dead||0)<2)return 'Drugiej osoby jeszcze nie potwierdziliśmy.';
     return 'Nie mam osobnego meldunku o drugiej osobie. '+peopleReport(e);
   }
   if(memory?.topic==='units'&&memory.ids[1]){
    const x=e.vehicles.find(a=>a.id===memory.ids[1]);
    return !x?'Drugi zastęp został odpięty.':x.id+' • '+(x.phase==='TRAVEL'?'dojazd za '+driveETA(x):x.phase==='ONSITE'?'jest na miejscu':x.phase==='PREP'?'jeszcze nie wyjechał':'już zwolniony')+'.';
   }
   if(memory?.topic==='witness'&&e.story)return e.story.reports[1]+' '+(e.story.result||'Sprawdzamy tę relację.');
   if(!/zastep|auto|woz|samoch|pojazd/.test(n))return 'Doprecyzuj, chodzi o drugą osobę czy drugi zastęp?';
 }
 const answers=[];
 if(/(?:jak sytuacja|co macie|jak tam u was|co na miejscu|jak to wyglada)/.test(n)&&/poszkod|rann|ile osob|przejezd|sily|wsparc|co z droga/.test(n)){
   const stage=e.steps?.lines?.[(e.steps?.next||0)-1];
   const state=e.contained?'Sytuacja opanowana.':stage||e.developmentReport||e.recon814;
   if(state)answers.push(state);
 }
 if(e.intake83&&/hydrant|czerpania/.test(n))answers.push(e.intake83);
 if(/powiadom|jedzie|wezwa|co z |kiedy|za ile/.test(n))for(const [k,re] of [['police',/polic|patrol/],['prm',/karet|zrm|pogotowie ratunk/]])if(re.test(n))answers.push(serviceTypes[k][0]+' – '+serviceAnswer83(e,k)+'.');
 const people=/ile (?:jest |macie |tam )?(?:osob|ludzi|poszkod|rann|ofiar)|ilu (?:rann|poszkod)|bilans/.test(n);
 const forces=/jak(?:ie|ich) (?:jeszcze |dodatkowych )?(?:sil|wspar|zastep)|(?:sil|sis).*wystar|wystarcz.*sil|czego (?:wam )?potrzeb|jakiego wspar/.test(n);
 const road=/przejezd|droga (?:wolna|otwarta|zamknieta|zablokowana)|co z droga|jak (?:z )?(?:ruchem|przejazdem)|czy (?:jest )?przejazd/.test(n);
 const units=/kto (?:jeszcze )?jedzie|jakie (?:osp|jednostki|zastepy).*jed|ktore (?:zastepy|osp).*dro|ktor[ae] osp.*jed|ile (?:jeszcze )?zastepow.*(?:jed|drodze)|kto (?:jeszcze )?(?:do was |do ciebie )?(?:dojezdza|jedzie)/.test(n);
 if(people){
   e.focus={topic:'people'};
   answers.push(peopleReport(e)||'Nie potwierdziliśmy poszkodowanych.');
 }
 if(forces)answers.push(e.contained||e.closure?'Siły na miejscu wystarczą.':reinforcementStatus(e)||supportReason(e));
 if(road)answers.push(e.roadFlow?.text||'Nie mamy jeszcze potwierdzenia przejezdności.');
 if(units){
   const cars=incoming861(e).filter(x=>!n.includes('osp')||ospOnCard861(x));
   for(const car of cars)car.reported861=e.id;
   e.focus={topic:'units',ids:cars.map(x=>x.id)};
   answers.push(cars.length?(n.includes('ile ')?'W drodze '+cars.length+'. ':'')+cars.map(x=>(ospOnCard861(x)?ospRadioName({name:x.unitName}):x.id.replace('[L]','-'))+' za '+driveETA(x)).join(', ')+'.':'Nikt więcej nie jedzie.');
 }
 if(/swiad|relacj/.test(n)&&e.story)e.focus={topic:'witness'};
 const detail=sceneAnswer(e,n);
 if(detail&&(!people||/pasazer|swiad|poszuk|ogledzin/.test(n)))answers.push(detail);
 if(answers.length){
   if(/co z pradem|odlacz.*prad/.test(n))answers.push(e.currentOff?'Zasilanie odłączone.':'Odłączenie zasilania niepotwierdzone.');
   for(const [key,re] of [['police',/polic|patrol/],['prm',/zrm|karetk/],['lpr',/lpr|smiglow/]]){
     if(!answers.some(a=>a.startsWith(serviceTypes[key][0]+' –'))&&re.test(n)&&/kiedy|za ile|juz|co z/.test(n))answers.push(serviceTypes[key][0]+' – '+serviceInfo('za ile',e,key));
   }
   return [...new Set(answers)].join(' ');
 }
 if(/co (?:im |wam )?(?:przekazalem|mowilem)|ostatni[aey]? (?:informacja|ustalenie)/.test(n)&&e.answers?.length){
   const a=e.answers.filter(x=>x.answer).at(-1);if(a)return 'Ostatnio podałeś: '+a.answer.replace(/[.!]+$/,'')+'.';
 }
 return '';
}
function roadProgress(e){
 if(e.road822?.s22?.lanes)return;
 if(e.road822?.kind==='mop')return;
 if(!isRoadCall(e)||!e.reconReport||!incidentLead(e)||e.plannedOuting||e.falseAlarmDetected||e.regionalTrip||e.finding)return;
 const d=normalizeRadioText(e.desc+' '+e.reconReport);
 const flow=e.roadFlow??={initial:Math.max(1,e.remainingSeconds),stage:-1,
  closed:/nieprzejezd|calkowicie|zamkniet|oba pasy|zakleszcz|czolow|dachowal/.test(d)&&!/wahadlow|przejezdna w obu/.test(d)};
 const fraction=e.remainingSeconds/flow.initial;
 const held=e.tasks90?.until>simClockSeconds||e.job90==='tank'&&e.tasks90?.wait||e.inquiry&&!e.inquiry.done||e.story&&!e.story.result||patientWaiting(e);
 const stage=(!held&&(fraction<=.06||e.closure?.stage==='inquiry'&&e.inquiry?.done))?2:
    flow.closed&&(fraction>.5||patientWaiting(e))?0:1;
 if(e.closed83==null)e.closed83=!!(flow.closed&&(e.people?.dead||/zniszczon.*jezdn|zerwany most|uszkodz.*nawierzch|cysterna/.test(d)||Math.random()<.2));
 if(e.closed83){if(flow.stage!==0){flow.stage=0;flow.text='Droga zamknięta do czasu zakończenia czynności Policji.';actionReport(e,flow.text)}return}
 if(stage<=flow.stage)return;
 flow.stage=stage;
 flow.text=stage===0?'Droga całkowicie zablokowana.':stage===1?(e.highway?'Ruch jednym pasem.':'Ruch wahadłowy, jeden pas wolny.'):'Droga przejezdna, ruch przywrócony.';
 actionReport(e,flow.text);
}
function radioProgress(e){
 if(e.awaitingProvince||e.type==='PZR'||e.regionalTrip||e.plannedOuting||e.falseAlarmDetected)return;
 if(e.finding?.review&&simClockSeconds>=e.finding.review&&incidentLead(e)){
  delete e.finding.review;
  e.reconReport='Korekta po sprawdzeniu lokalu. '+findingReport(e);actionReport(e,e.reconReport);
 }
 if(e.finding)return;
 roadProgress(e);
 if(!e.reconReport||e.closure||e.overhaul||e.contained||!incidentLead(e))return;
 closeKnown861(e);
 const q=e.kdrQuestion;
 if(q&&!q.reminded&&simClockSeconds-q.time>=480){
  const rolling=activeSupportVehicles(e).filter(v=>v.phase==='TRAVEL');
  const stale=q.key==='energy'&&e.currentOff||e.serviceArrivals?.[q.key]||serviceDone(e,q.key)||
    q.key==='water'&&!waterGap(e)||q.key==='lift'&&!rolling.some(v=>/^S[HD]/.test(v.name))||
    q.key==='osp'&&!rolling.some(v=>/^OSP/.test(v.unitName))||q.key==='count'&&!rolling.length;
  if(stale)delete e.kdrQuestion;
  else{q.reminded=true;actionReport(e,'Ponawiam pytanie. '+q.question);return;}
 }
 const pending=reinforcementStatus(e);
 if(!pending.includes('Nadal potrzebne')){delete e.repeatSupport;return;}
 const wait=e.repeatSupport??={time:simClockSeconds};
 if(!wait.reminded&&simClockSeconds-wait.time>=600){
  wait.reminded=true;actionReport(e,'Nie otrzymałem potwierdzenia. '+pending);
 }
}
function enRouteFacts(e,v){
 if(e.plannedOuting||e.regionalTrip||e.type==='PZR'||v.toPoint||v.staged||v.detachedReturn||v.travelTime<3)return;
 if(!e.firstArrived&&e.type==='P'&&!e.falseAlarmCandidate&&!e.falseAlarmDetected&&!e.smokeChecked&&!monitoringCall(e)&&!e.search&&
    v.travelTime<=Math.min(90,.45*v.baseRouteSeconds)&&/pozar|ogien|plomien|pali sie|gesty dym/.test(normalizeRadioText(e.desc))){
   e.smokeChecked=true;
   if(e.preArrivalGrowth||Math.random()<.45){
    e.smokeSeen=true;
    actionReport(e,sk88(label88(v))+(e.preArrivalGrowth?'już z daleka widać duże zadymienie.':vary88('smoke883',['na dojeździe widzimy dym.','widać zadymienie, więcej po rozpoznaniu.'])),v);
   }
 }
 if(!/^OSP/.test(v.unitName)||v.addressChecked||v.travelTime<12||e.enRouteQuestion||e.locationAsked||e.kdrQuestion)return;
 v.addressChecked=true;
 const home=unitExactLocations[v.unitName]?.town;
 const a=home&&ospDistrict(home),b=ospDistrict(e.city);
 if(!a||!b||a===b||Math.random()>.16)return;
 e.locationAsked=true;e.enRouteQuestionChecked=true;
 const question='Potwierdź mi jeszcze adres zdarzenia.';
 e.enRouteQuestion={vehicleId:v.id,askedAt:Date.now(),question,location:true};
 actionReport(e,question,v);
}

// 8.13 • rozmowy CPR i rozwój sytuacji. Terminy połączeń w ms, zdarzenia w sekundach gry.
function brief112(c){
 if(case86(c))return "/Rozmowa trwa/ "+case86(c).brief;
 // Oddziel fakty bez rozcinania nazw ulic, numerów pięter, inicjałów ani wartości dziesiętnych.
 const raw=String(c.desc||'').replace(/^\s*\/rozmowa trwa\/\s*/i,'').trim();
 const parts=raw.replace(/(?<![\p{L}\d])((?:ul|al|pl|os|gm|dr|prof|św|ks|gen|im|mjr|nr|ok|godz|woj|pow|m|np|tj|km|tys)|[A-ZĄĆĘŁŃÓŚŹŻ]|\d+(?=\.\s*(?:piętr|pietr|kondygn)))\.(?=\s+\S)/giu,'$1\uE000')
  .split(/[,](?!\d)|[;!?\n]+|\.(?=\s|$)/u)
  .map(s=>s.replace(/\uE000/g,'.').trim()).filter(Boolean);
 const primary=parts.shift()||'Zgłoszono zagrożenie';
 let headline=c.brief814?.replace(/[.!?]+$/,'')||fireHeadline112(primary,c.type);
 if(!headline)headline=primary;
 const priority=s=>{
  const n=normalizeRadioText(s);
  if(/nieprzytom|bez przytom|nie oddycha|reanim|resuscyt|\brko\b|zakleszcz|uwiez|odciet.*wyjsc|nie moze wyjsc|nie daje oznak/.test(n))return 4;
  if(/poszkod|rann|poparz|zatruc|zawroty|brak kontaktu|wewnatrz|w srodku|ewaku|przytomn|osob.*(?:pojazd|budyn|mieszkan)|osoby w wodzie/.test(n))return 3;
  if(/wyciek|rozszczeln|gaz|paliw|zagroz|rozprzestrzen|zablokow|nieprzejezd|napieci|przewod|plomien|odciet/.test(n))return 2;
  if(/pozar|dym|pali sie|uderz|zderz|potrac|wypad|dachow|spadl|wpadl|zalew/.test(n))return 1;
  return 0;
 };
 const facts=parts.filter(s=>priority(s)>(c.brief814?1:0)&&!normalizeRadioText(headline).includes(normalizeRadioText(s)))
  .sort((a,b)=>priority(b)-priority(a));
 if(facts.length){
  const detail=facts[0].replace(/^[A-ZĄĆĘŁŃÓŚŹŻ](?=[a-ząćęłńóśźż ])/,x=>x.toLowerCase());
  headline+=', '+detail;
 }
 return '/Rozmowa trwa/ '+headline.replace(/[.,!?;\s]+$/,'')+'.';
}
function cancel112(ref){
 if(!ref)return;
 swdPhoneCalls=swdPhoneCalls.filter(c=>c.ref112!==ref);
 swdPhoneRefresh();
}
async function cancelCardDraft(){
 const draft=pendingCprPoint;
 if(activeEditingId==null&&draft?.openLine){
  if(typeof swdRequest==='function'){
   try{await swdRequest({op:'discard112',id:draft.id});}
   catch(err){alert(err.message);return;}
  }else cancel112(draft.id);
  if(pendingCprPoint!==draft)return;
  pendingCprPoint=null;
 }
 closeModal('modal-event');
}
function fireHeadline112(first,type){
 const n=normalizeRadioText(first);
 if(type==='P'&&!/^(?:widac |zgloszono |silne |geste |gesty |czarny |wyczuwalny )?(?:dym|zadym|zapach|podejrze|mozliw|prawdopodob|cos sie|brak|nie )/.test(n)){
  const fire=n.replace(/^(?:(?:zgloszono|zgloszenie|widoczny|rozwiniety|duzy|maly) )*(?:pozar(?:u)?|pali sie|pala sie|plonie|plona) /,'');
  if(fire!==n){
   const match=[
    [/^wyposazeni.*magazyn.*sklep/,'Pali się wyposażenie w magazynie sklepu'],
    [/^wyposazeni.*sklep/,'Pali się wyposażenie w sklepie'],
    [/^(?:drewnian\w+ )?altan\w* smietnik/,'Pali się altana śmietnikowa'],
    [/^(?:drewnian\w+ )?altan/,'Pali się altana'],
    [/^(?:such\w+ )?traw/,'Pali się trawa'],
    [/^las(?:u| |$)/,'Pali się las'],
    [/^mieszkan/,'Pali się mieszkanie'],
    [/^dom(?:u| |$)/,'Pali się dom'],
    [/^dach(?:u| |$)/,'Pali się dach'],
    [/^stod[oa]l/,'Pali się stodoła'],
    [/^sklep/,'Pali się sklep'],
    [/^samochod\w* elektrycz/,'Pali się samochód elektryczny'],
    [/^(?:samochod|auta\b|auto\b)/,'Pali się samochód'],
    [/^sadzy w/,'Pali się sadza w kominie'],
    [/^kontenerow/,'Palą się kontenery'],
    [/^smietnik/,'Pali się śmietnik']
   ].find(([re])=>re.test(fire));
   if(match&&!/nieprzytom|uwiez|zakleszcz|poszkod|rann|wyciek|zagroz|wewnatrz|w srodku|przy ul |na ul |przy al |na al /.test(n))return match[1];
  }
 }
 return first;
}
function open112(c){
 const desc=c.desc,place=c.city+', '+c.street;
 c.desc=brief112(c);c.scenario=true;c.openLine=true;
 const phone=operationalPhone('line112','Zgłaszający • '+c.id,'',null,{
  status:'active',ref112:c.id,detail:desc,place,until112:Date.now()+45000,update112:Date.now()+18000,
  fire112:c.type==='P',logs:['CPR • '+place+' • '+c.desc,'Możesz zadawać pytania zgłaszającemu.']
 });
 return phone;
}
function end112(c,now=Date.now()){
 if(c.ended112!=null)return;
 c.status='ended';c.ended112=now;c.callback112=now+10000+Math.floor(Math.random()*9001);
 c.logs.push('Rozmowa zakończona. CPR oddzwoni tylko do zapisanej, aktywnej karty.');
}
function live112(c){
 return c.id!=null && events.find(e=>e.id===c.id && (e.cprRef===c.ref112||e.additionalCPR?.some(r=>r.id===c.ref112)) && e.status==='ACTIVE');
}
function tick112(now=Date.now()){
 for(const c of swdPhoneCalls.slice()){
  if(c.source!=='line112'&&c.source!=='back112')continue;
  const e=live112(c);
  if(!e&&(c.id!=null||c.source==='back112')){
   c.status='ended';c.sent112=true;
   continue;
  }
  if(c.source!=='line112'||c.sent112)continue;
  if(c.status==='active'&&now>=c.until112)end112(c,c.until112);
  if(!e)continue;
  if(c.status==='active'&&now>=c.update112&&!c.progress112&&e.firstArrived){
   c.progress112='Widzę już straż na miejscu.';
   c.logs.push('Zgłaszający: '+c.progress112);
  }
  if(c.callback112==null||now<c.callback112)continue;
  c.sent112=true;
  const details=c.detail+(c.progress112?' '+c.progress112:'');
  operationalPhone('back112','CPR • '+c.ref112,'Uzupełnienie zgłoszenia, '+c.place+'. '+details,c.id,
    {ref112:c.ref112,place:c.place,detail:details});
 }
}
function recordUpdate112(e,c){
 if(e.cprUpdate===c.detail)return;
 e.cprUpdate=c.detail;
 e.radioLogs??=[];
 e.radioLogs.push('<div style="color:#76dcff">'+getSimulationTimeOnly()+' CPR • '+c.detail.replace(/[<>&]/g,' ')+'</div>');
}
function bindDispatch(e,p){
 if(p.road822&&p.dispatchKind!=='patrol89'){e.road822={...p.road822};e.kmMark=p.kmMark;e.highway=p.road;e.highwayArea=p.area;e.highwayDirection=p.direction;}
 if(p.dispatchKind==='venue822'){e.people={injured:0,dead:0};e.storyChecked=true;e.falseAlarmCandidate=false}
 if(p.job90&&p.city===e.city&&p.type===e.type){e.job90=p.job90;e.storyChecked=true;e.people={injured:p.job90==='silo'?1:0,dead:0};e.remainingSeconds=150;e.falseAlarmCandidate=false;}
 if(p.dispatchKind==='patrol89'){
   if(p.road822){e.road822={...p.road822};e.parent822=p.parent822;e.people={injured:p.road822.injured,critical:p.road822.critical,dead:0};e.falseAlarmCandidate=false;}
   e.lane89=p.lane;e.highway=p.road;e.highwayArea=p.area;e.highwayDirection=p.direction;e.kmMark=e.kmMark||p.kmMark;e.roadNo=e.roadNo||p.roadNo;e.storyChecked=true;
 }
 if(p.dispatchKind==='smoke89'){e.people={injured:0,critical:false,dead:0};e.storyChecked=true;}
 if(p.wx87)e.wx87=p.wx87;
 if(p.issue87){
  e.issue87=p.issue87;e.storyChecked=true;
  e.people={injured:p.issue87==='human'?1:0,critical:p.issue87==='human',dead:0};
 }
 if((p.issue87==='power'||p.dispatchKind==='blackout')&&['Jesień','Zima'].includes(getSeasonNameForDate(getSimulationClockParts().date))&&Math.random()<.55){
   const x={zones:[gmina87(e.city)],id:e.wx87||0,used87:[e.city+'|'+e.street]};
   const next=wxCard87(x,'mroz','heater',e.city);
   if(next)wxQueue87(next,simClockSeconds+1800+Math.floor(Math.random()*3600));
 }
 if(case86(p)){
  if(p.city===e.city&&prgAddressNorm(p.street)===prgAddressNorm(e.street)&&p.type===e.type){
   const row=case86(p);
   e.case86=row.id;e.recon814=row.recon;e.storyChecked=true;
   e.people={injured:row.patients,dead:0,critical:row.id===21};
   e.remainingSeconds=90*row.count+Math.floor(Math.random()*60);
  }
 }else if(p.recon814)e.recon814=p.recon814;
 e.cprRef=p.id;e.dispatchKind=p.dispatchKind;e.chain=p.chain;e.repeatNo=p.repeatNo;
 if(e.road822)start22(e);
 if(p.repeatNo){e.monitoringAlarm=true;e.falseAlarmCandidate=true;}
 if(p.openLine){
  for(const c of swdPhoneCalls.filter(c=>c.ref112===p.id)){
   c.id=e.id;
   if(c.source==='line112')e.originalBrief=p.desc;
   if(c.source==='back112'&&c.received112){recordUpdate112(e,c);}
  }
 }
}
function phoneLineAnswer(c,e,n){
 if(/gdzie|dojaz|ulic|adres|lokaliz|numer/.test(n))return c.place;
 if(/poszkod|osob|rann|ludz|ilu/.test(n)){
  if(e?.reconReport&&e.people)return peopleReport(e);
  if(!/rann|osob|poszkod|uwi[eę]z|ludz/i.test(c.detail))return 'Liczba osób nie została potwierdzona.';
 }
 if(/jedzie|kiedy|za ile|juz sa/.test(n)&&e){
  const first=activeSupportVehicles(e).filter(v=>v.phase==='TRAVEL').sort((a,b)=>a.travelTime-b.travelTime)[0];
  return e.firstArrived?'Zastęp już na miejscu.':first?'Pierwszy zastęp w drodze, czas dojazdu '+driveETA(first)+'.':'Nie mam potwierdzenia wyjazdu.';
 }
 if(/dym|ogien|plomien/.test(n)&&c.progress112)return c.progress112;
 if(/co teraz|zmian|dalej|sytuac/.test(n)&&c.progress112)return c.progress112;
 return c.detail;
}
function followDesk(e,kind,label,msg,extra={}){
 return operationalPhone('field813',label,msg+' '+getSafePlace(e)+'.',e.id,{topic813:kind,...extra});
}
function reply813(c,e,n){
 if(c.source==='report6')return phoneLineAnswer(c,null,n);
 if(['back112','line112'].includes(c.source))return phoneLineAnswer(c,e,n);
 if(!e)return '';
 if(c.label.startsWith('Urząd • ')||c.label==='Gmina • logistyka'){
  if(/posilk|zywn|jedzen|wyzyw|prowiant|kanapk|cieplych dan/.test(n)){
   if(e.status!=='ACTIVE')return 'Działania już zakończone.';
   e.mealAt??=simClockSeconds+1800;
   e.portions??=Number(n.match(/\b\d{1,3}\b/)?.[0])||rescuers813(e);
   return 'Zamówienie dla '+e.portions+' osób. Dostawa około '+formatGameTime(e.mealAt)+'.';
  }
  if(/agregat|zasilan/.test(n))return request813(e,'generator');
  if(/work|piask/.test(n))return request813(e,'bags');
 }
 if(c.source!=='field813')return '';
 if(c.topic813==='rail'&&/adres|lokaliz|miejsce|odcinek|turystycz|potwierdz/.test(n)){
   e.railConfirmed=true;
   return 'Przyjąłem lokalizację – '+getSafePlace(e)+'. Oddzwonię po uzgodnieniu z dyżurnym odcinka.';
 }
 if(c.topic813==='railEnd')return 'Potwierdzam wstrzymanie ruchu na odcinku przy '+getSafePlace(e)+'.';
 if(/gdzie|adres|lokalizac/.test(n))return getSafePlace(e);
 switch(c.topic813){
 case 'kdr':return asksEndTime(n)||/koniec|zakonczen/.test(n)?estimate813(e):/poszkod|ofiar|zgon/.test(n)?peopleReport(e):e.reconReport;
 case 'lodging':{
  const count=n.match(/\b(\d{1,3})\b/);
  if(count||/potwierdz|zorganiz|prosze|tak|nocleg/.test(n)){
   e.lodged=count?Number(count[1]):e.displaced;
   return 'Przyjęto zapotrzebowanie na '+e.lodged+' miejsc noclegowych. Koordynator skontaktuje się z KDR.';
  }return 'Według KDR zakwaterowania wymaga '+e.displaced+' osób. Potwierdzasz liczbę?';
 }
 case 'border':
  if(e.leadDesk)return 'Ustalone stanowisko prowadzące – '+e.leadDesk+'.';
  if(/przejmij|wy prowadz|po waszej|oddaj|przekazuj|wy przejm/.test(n))e.leadDesk=c.label;
  else if(/przejmujem|my prowadz|lublin|po naszej|po nasz/.test(n))e.leadDesk='SKKM Lublin';
  if(e.leadDesk){e.lead=e.leadDesk;e.revision=(e.revision||0)+1;actionReport(e,'Przyjąłem, prowadzi '+e.leadDesk+'.');return 'Potwierdzam. Prowadzi '+e.leadDesk+'. Uzgodnienia na wspólnym kanale.';}
  return 'Ustalmy prowadzącego. Czy przejmujecie zdarzenie?';
 case 'cancel':
  if(/sprawdz|kontynu|jada|dojada/.test(n)){e.cancelDecision='kontrola';return 'Rozumiem, poczekam na straż.';}
  if(/odwoluj|zawrac/.test(n)){e.cancelDecision='odwołanie';return 'Rozumiem, dziękuję za informację.';}
  return 'Proszę odwołać zgłoszenie, według mnie już nic się nie dzieje. Decyzję zostawiam wam.';
 case 'rail':
  if(/tor|ruch|odcinek|potwierdz|zamkn|turystycz|miejsce|adres/.test(n)){
   e.railConfirmed=true;
   return 'Przyjąłem lokalizację. Przekazuję zgłoszenie obsłudze odcinka. Potwierdzenie przekażę telefonicznie.';
  }
  return 'Proszę podać miejsce zdarzenia na linii kolejowej.';
 case 'pv':e.ownerPV=true;return 'To moja instalacja. Będę na miejscu około '+formatGameTime(e.ownerDue)+'.';
 default:return c.opening;
 }
}
function request813(e,key){
 if(e.status!=='ACTIVE')return 'Karta jest zamknięta.';
 e.services??={};e.services[key]=true;updateServices(e);e.revision=(e.revision||0)+1;
 return 'Przyjęte. '+serviceTypes[key][0]+' – '+getSafePlace(e)+'.';
}
function originalMonitor(e){
 const card=events.find(a=>a.id===e.chain)||e;
 return {city:card.city,street:card.street,lat:card.lat,lng:card.lng,
    subtype:card.subtype,desc:card.desc,monitoringAlarm:true,type:'P'};
}
function queue813(e,kind,delay,desc,subtype,caller,point=e){
 const queue=regional.follow813??=[];
 if(queue.length>=12||!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng))return;
 const city=point.city||e.city;
 if(!getJRGForCoordinates(point.lat,point.lng))return;
 queue.push({due:simClockSeconds+delay,expires:simClockSeconds+delay+10800,day:Math.floor(simClockSeconds/86400),
  data:{city,street:point.street,lat:point.lat,lng:point.lng,type:kind==='monitor'||subtype.startsWith('P -')?'P':'MZ',subtype,desc,caller,dispatchKind:kind,
   ...(kind==='after'&&e.wx87?{wx87:e.wx87}:{}),scenario:true,chain:e.chain||e.id,repeatNo:kind==='monitor'?(e.repeatNo||0)+1:0}});
}
function runQueue813(){
 if(!regional.follow813?.length)return;
 regional.follow813=regional.follow813.filter(x=>x.expires>=simClockSeconds&&(x.data.dispatchKind!=='smoke89'||events.some(s=>s.id===x.data.chain&&s.status==='ACTIVE'&&!s.falseAlarmDetected))&&(x.data.dispatchKind!=='monitor'||x.day===Math.floor(simClockSeconds/86400)));
 if(cprBusy||currentCPRData||events.filter(e=>e.status==='ACTIVE'&&e.type!=='PZR').length>=3)return;
 const i=regional.follow813.findIndex(x=>x.due<=simClockSeconds&&!off90(x.data)&&!events.some(e=>e.status==='ACTIVE'&&e.city===x.data.city&&e.street===x.data.street));
 if(i<0)return;
 const p=regional.follow813.splice(i,1)[0].data;
 if(p.dispatchKind==='monitor'){
  const source=events.find(e=>e.id===p.chain);
  if(source)Object.assign(p,originalMonitor(source));
 }
 currentCPRData={...p,id:'WCPR-2026-'+cprCounter++,jrg:getJRGForCoordinates(p.lat,p.lng),approximate:false};
 shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();
 if(!window.swdEngine){
  for(const k of ['id','city','street','caller','desc'])safeSetElementText('cpr-'+k,currentCPRData[k]);
  document.getElementById('cpr-modal').style.display='flex';
 }
}
function calendar813(date,urban){
 const m=date.getMonth()+1,d=date.getDate();
 if(m===12&&d===31||m===1&&d===1)return ['P - Inne pożary','Pożar kosza po odpaleniu fajerwerków.'];
 if(m===11&&d===1)return ['P - Inne pożary','Od znicza zapaliły się wiązanki przy cmentarzu.'];
 if(m===5&&urban&&d>=10&&d<=25)return ['Inne MZ','Juwenalia. Zabezpieczenie uszkodzonej bariery przy wejściu na teren imprezy.'];
 if(!urban&&[7,8].includes(m)&&!isStormWeather()&&!/deszcz|burz/.test(currentWeather?.condition||''))return ['P - Środki transportu drogowego','Podczas żniw zapalił się kombajn przy wyjeździe z pola.'];
 if([10,11,12,1,2,3].includes(m))return ['P - Obiekty mieszkalne','Pożar sadzy w przewodzie kominowym, dym na poddaszu.'];
}
function variant813(c,kind,subtype,desc,caller,street){
 if(street){
  const pt=prgExact('Lublin',street);if(!pt||!getJRGForCoordinates(pt.lat,pt.lng))return false;
  Object.assign(c,pt,{street,city:'Lublin',jrg:getJRGForCoordinates(pt.lat,pt.lng)});
 }
 Object.assign(c,dispatchLocation({desc,subtype},desc,'',''),{scenario:true,dispatchKind:kind,type:subtype.startsWith('P -')?'P':'MZ',subtype,desc,caller:caller||generateRandomPolishCaller()});
 return true;
}
function enrich813(c){
 if(c.isExpressway||landing(c.desc)||monitoringCall(c)||c.relatedId||c.hospital)return;
 const urban=c.city==='Lublin',clock=getSimulationClockParts(),s=getSeasonNameForDate(clock.date);
 const wet=isStormWeather()||/deszcz|burz|ulew/.test(currentWeather?.condition||'');
 const r=Math.random(),normal=!terrainKind(c)&&!c.roadNo;
 if(wet&&urban&&r<.12){
  const by=Math.random()<.5;
  variant813(c,'river','MZ - Wodne','Wzrasta poziom rzeki '+(by?'Bystrzyca':'Czechówka')+'. Kontrola stanu wody przy zabudowaniach. Adres wskazuje dojazd.','Zarządzanie kryzysowe',by?'Rusałka 5':'Północna 5');
 }else if(wet&&urban&&r<.24&&normal){
  variant813(c,'blackout','Inne MZ','Awaria energetyczna na osiedlu. Ludzie w zatrzymanej windzie.','Administrator');
 }else if(!isStormWeather()&&urban&&s!=='Zima'&&r<.055){
  const desc=clock.phase==='Noc'?'Po zmroku nie wrócił wędkarz. Poszukiwania przy brzegu.':outingPick(['Przewrócona żaglówka, załoga w wodzie.','Dryfuje pusty kajak, nie widać kajakarza.']);
  variant813(c,'lake','MZ - Wodne','Zalew Zemborzycki. '+desc+' Punkt dojazdu od ul. Krężnickiej.','Świadek nad wodą','Krężnicka 3');
 }else if(!isStormWeather()&&urban&&r>=.055&&r<.095){
  const msg=outingPick(['Przeszkoda na torach.','Podejrzenie potrącenia osoby przez pociąg.',...(wet||s==='Zima'?[]:['Pożar nasypu przy torach.'])]);
  variant813(c,'train',msg.startsWith('Pożar')?'P - Inne pożary':'MZ - Kolejowe',msg+' Maszynista wskazuje dojazd od ulicy Turystycznej.','Maszynista','Turystyczna 25');
 }else if(normal&&!isStormWeather()){
  const cal=calendar813(clock.date,urban);
  if(r>=.095&&r<.21&&cal)variant813(c,'calendar',...cal);
  else if(r>=.21&&r<.25)variant813(c,'ecall','MZ - Drogowe','eCall – automatyczny sygnał z pojazdu. Brak kontaktu z kierowcą. Liczba osób nieustalona. GPS '+c.lat.toFixed(5)+', '+c.lng.toFixed(5)+'.','CPR • eCall');
  else if(r>=.25&&r<.285)variant813(c,'ev','P - Środki transportu drogowego','Pożar samochodu elektrycznego. Dym spod obudowy baterii.');
  else if(r>=.285&&r<.32)variant813(c,'pv','P - Obiekty mieszkalne','Pożar instalacji fotowoltaicznej na dachu domu.');
  else if(r>=.32&&r<.35)variant813(c,'generator','Inne MZ',urban?'Brak zasilania w DPS. Potrzebny agregat do czasu naprawy.':'Gospodarstwo bez zasilania, potrzebny agregat prądotwórczy.');
  else if(urban&&r>=.35&&r<.37)variant813(c,'mains','Inne MZ','Awaria magistrali wodociągowej. Woda zalewa ulicę, spadek ciśnienia w okolicy.','Pogotowie wodociągowe');
 }
 if(!c.dispatchKind&&/kolej|pociag|na torach/.test(normalizeRadioText(c.desc))){c.dispatchKind='train';c.caller='Maszynista';}
 if(!c.dispatchKind&&normal&&!isRoadCall(c)&&!trafficScene(c)){
  if(!c.monitoringAlarm&&!c.search&&!c.chain&&!isStormWeather()&&!activeWeatherEpisode&&Math.random()<.24&&choose86(c,clock))return;
  if(Math.random()<.38)chooseLocal814(c,s,clock);
 }
}
function startMains813(e){
 regional.mains813={lat:e.lat,lng:e.lng,until:simClockSeconds+10800};
 operationalPhone('field813','Pogotowie wodociągowe','Awaria w rejonie '+getSafePlace(e)+'. Ograniczona wydajność hydrantów w promieniu 2 km. Przewidywany koniec naprawy '+formatGameTime(regional.mains813.until)+'.',e.id);
}
function init813(e){
 const n=normalizeRadioText(e.desc);
 const x=e.field813={start:simClockSeconds};
 if(e.dispatchKind==='blackout'){
  const p=nearAddress(e),q=nearAddress(e,true);
  queue813(e,'generator',360,'Awaria zasilania, osoba korzystająca z aparatury medycznej. Potrzebny agregat. Powiązane z kartą '+e.id+'.','Inne MZ','CPR',p||e);
  if(q&&q.street!==p?.street)queue813(e,'pump',900,'Nie działa przepompownia, woda zalewa piwnicę. Awaria zasilania jak w karcie '+e.id+'.','Inne MZ','Administrator',q);
 }
 if(e.dispatchKind==='mains'||/awaria magistrali wodociag/.test(n))startMains813(e);
 if(e.dispatchKind==='arson'){
  followDesk(e,'police','Dyżurny Policji','Kolejny pożar w rejonie karty '+e.chain+'. Podejrzewamy celowe podpalenia. Proszę o informację po rozpoznaniu.');
 }
 if(e.type==='P'&&!e.chain&&!monitoringCall(e)&&/smietnik|kontener[a-z]* na odpady|wiat[aye] smiet|kosz na|altan/.test(n)&&Math.random()<.32){
  const a=nearAddress(e),b=nearAddress(e,true);
  if(a)queue813(e,'arson',1500,'Pali się wiata śmietnikowa na sąsiedniej ulicy.','P - Śmietniska, wysypiska','Świadek',a);
  if(b&&a?.street!==b.street)queue813(e,'arson',3600,'Pożar kolejnego pojemnika na odpady.','P - Śmietniska, wysypiska','Świadek',b);
 }
 const border=[[/wolka|swidnik|turka|kalinowka|krepiec|me[lł]giew/,'Świdnik'],[/garbow|bogucin/,'Puławy'],[/niemce|czemierniki|nasutow/,'Lubartów'],[/piotrowice|strzyzewice|zakrzew/,'Kraśnik'],[/belzyce|wojciechow/,'Opole Lubelskie'],[/luszczow|sobianowice/,'Łęczna']].find(([re])=>re.test(normalizeRadioText(e.city)));
 if(border&&Math.random()<.12&&!e.chain&&!monitoringCall(e)){
  x.border=true;followDesk(e,'border','SKKP '+border[1],'Mamy zgłoszenie przy granicy powiatów. Kto prowadzi? Możesz odpowiedzieć „przejmujemy” lub „wy przejmijcie”.');
 }
 if(!e.dispatchKind&&!e.originalBrief&&!monitoringCall(e)&&!landing(e.desc)&&!e.chain&&!/rann|osob|uwiez|zakleszcz|poszkod|wybuch|plomien/.test(n)&&Math.random()<.08)x.cancelAt=simClockSeconds+240;
}
function stormTail813(episode){
 if(episode.kind!=='burza')return;
 const group=events.filter(e=>e.wx87===episode.id&&e.field813?.start>=episode.startGame&&e.city&&Number.isFinite(e.lat)&&!e.plannedOuting&&!e.highway);
 const base=group.at(-1)||{wx87:episode.id,city:'Lublin',street:'Rusałka 5',...prgExact('Lublin','Rusałka 5')};
 for(const [i,msg] of ['Po ustąpieniu burzy zauważono uszkodzenie poszycia dachu.','Mieszkaniec wrócił do domu, zalana piwnica.','Powalone drzewo odkryte na drodze dojazdowej.'].entries()){
  const point=nearAddress(base);
  if(point)queue813(base,'after',1800+i*5400,msg,'MZ - Atmosferyczne','Mieszkaniec',point);
 }
}
function asksEndTime(n){
 return /kiedy.*(koniec|koncz|zakoncz)|za ile.*(koniec|koncz|zakoncz)|jak dlugo (?:jeszcze|potrwa|bedziecie)|przewidywan.*(koniec|zakoncz)|ile jeszcze.*(dzial|prac)|o ktorej.*koncz|czas zakonczen|^jak dlugo$/.test(n);
}
function estimate813(e){
 if(e.status==='FINISHED')return 'Działania zakończone.';
 const wait=Math.max(0,...activeSupportVehicles(e).filter(v=>v.phase!=='ONSITE').map(v=>(v.travelTime||0)+(v.prepTime||0)));
 return 'Przewidywane zakończenie około '+formatGameTime(simClockSeconds+(wait+(Number(e.remainingSeconds)||0))*12)+'.';
}
function rescuers813(e){return atScene(e).reduce((a,v)=>a+staffCrew(v),0)}
function object813(e){
 if(e.type!=='P'||monitoringCall(e))return '';
 const n=normalizeRadioText(e.desc+' '+(e.site||''));
 if(/transportu drogowego/.test(normalizeRadioText(e.subtype))&&/^(?:pozar|dym spod maski|pali sie) (?:samochod|pojazd|autobus)/.test(n)&&!/elektrycz/.test(n))return '';
 return [[/fotowolta|paneli pv/,'Zagrożenie przy instalacji fotowoltaicznej. Ustalamy kontakt z właścicielem.'],
 [/samochod\w* elektrycz|pojazd\w* elektrycz/,'Pożar pojazdu elektrycznego. Prowadzimy kontrolę temperatury baterii.'],
 [/sklep|market|lokal handlow/,'Sprawdzamy salę sprzedaży i zaplecze sklepu. Obsługa weryfikuje liczbę klientów.'],
 [/szkol|przedszkol/,'Sprawdzamy sale i korytarze. Dyrekcja weryfikuje obecność uczniów i personelu.'],
 [/magazyn|hali magazyn/,'Trwa rozpoznanie części magazynowej. Ustalamy rodzaj składowanych materiałów.'],
 [/hotel|pensjonat/,'Sprawdzamy pokoje i drogi ewakuacji. Recepcja przygotowuje listę gości.'],
 [/szpital|klinice/,'Ustalamy z personelem, które oddziały są zagrożone i ilu pacjentów wymaga pomocy.']].find(([re])=>re.test(n))?.[1]||'';
}
function style813(v){
 const day=serviceDay();
 const key=v.unitName+':'+(v.shiftRole||v.id)+':'+day;
 return Array.from(key).reduce((a,b)=>(a*31+b.charCodeAt(0))>>>0,0)%3;
}
function variantReport813(e,v){
 const obj=object813(e);
 const special={lake:'Rozpoczynamy przeszukanie akwenu. Ustalamy ostatnie miejsce obserwacji.',river:'Kontrolujemy stan wody w sąsiedztwie posesji.',ecall:'Potwierdzam zdarzenie drogowe. Samochód poza jezdnią, zabezpieczamy miejsce.',train:'Sprawdzamy zgłoszenie maszynisty. Potrzebny kontakt z dyżurnym ruchu.',generator:'Potwierdzam brak zasilania. Proszę o dostarczenie agregatu przez gminę.',blackout:'Potwierdzamy awarię zasilania i zatrzymaną windę.',mains:'Woda wypływa spod jezdni. Potwierdzamy awarię sieci.'}[e.dispatchKind];
 if(!obj&&!special)return '';
 const style=style813(v);
 return [style===1?'Po wstępnym rozpoznaniu.':'',special||obj,peopleReport(e),radioNeeds(e)].filter(Boolean).join(' ');
}
function rush813(e,v){
 if(v.peak813||!v.travelTime||!v.baseRouteSeconds||v.highway||e.highway||e.city!=='Lublin'||v.phase!=='TRAVEL')return;
 v.peak813=true;
 const {hour,date}=getSimulationClockParts();
 if(date.getDay()===0||date.getDay()===6||!(hour>=7&&hour<9||hour>=15&&hour<18))return;
 const extra=Math.min(45,Math.round(v.travelTime*.22));
 v.travelTime+=extra;v.baseRouteSeconds+=extra;v.peakDelay=extra;
}
function roadFind813(e,v){
 rush813(e,v);
 if(e.field813.roadChecked||v.toPoint||!v.travelGeometry?.length||v.travelTime>v.baseRouteSeconds*.65||v.travelTime<10||e.highway||e.chain)return;
 e.field813.roadChecked=true;
 if(Math.random()>=.025)return;
 const path=v.travelGeometry;
 const point=path[Math.round((path.length-1)*(1-v.travelTime/v.baseRouteSeconds))];
 if(!point||!Number.isFinite(point[0]))return;
 const p=nearAddress({city:e.city,street:'',lat:point[0],lng:point[1]});
 if(!p)return;
 e.field813.hazard={...p,car:v.id,until:simClockSeconds+240};
 actionReport(e,'Po drodze zauważyliśmy powalony konar na poboczu w rejonie '+p.street+'. Zatrzymać się czy jechać dalej?',v);
}
function choice813(e,n){
 const x=e?.field813,spot=x?.hazard;
 if(!spot||spot.done||!/(jedz|jechac|kontynu|zatrzym|zostan|sprawdz|dalej)/.test(n))return;
 const v=e.vehicles.find(a=>a.id===spot.car&&a.phase==='TRAVEL');
 if(!v)return;
 const stop=!/nie zatrzym|dalej|kontynu/.test(n)&&/zatrzym|zostan|sprawdz/.test(n);
 spot.done=true;
 if(stop){spot.hold=simClockSeconds+300;v.trafficUntil=spot.hold;}
 else queue813(e,'roadside',0,'Konar na poboczu zgłoszony przez '+v.id+'.','Inne MZ',v.id,spot);
 return {lead:v,reply:stop?'Zatrzymujemy się na sprawdzenie pobocza.':'Kontynuujemy dojazd, przekazujemy miejsce do osobnej karty.'};
}
function fieldReply813(e,n){
 if(!e?.field813)return '';

 if(e.displaced&&/zakwater|nocleg|ilu.*(mieszk|osob)/.test(n))return 'Potrzebujemy zakwaterowania dla '+e.displaced+' osób.';
 if(e.field813.stuck&&/utkn|ugrz|wyciag|blot/.test(n))return e.field813.free?'Samochód już wyciągnięty.':'Potrzebna pomoc w wyciągnięciu samochodu, proszę o pomoc drogową.';
 if(e.field813.ev&&/bater|temperat/.test(n))return e.field813.temp||'Kontrolujemy temperaturę baterii.';
 if(e.dispatchKind==='generator'&&/agregat|zasilan/.test(n))return e.services?.generator?serviceInfo('za ile',e,'generator')||'Agregat zamówiony.':'Potrzebny agregat z gminy.';
 if(e.leadDesk&&/kto prowadzi|stanowisk/.test(n))return 'Prowadzi '+e.leadDesk+'.';
 return '';
}
function field813(e){
 if(e.ecall6&&e.falseAlarmCandidate)return;
 if(e.type==='PZR'||e.regionalTrip||e.plannedOuting||e.status!=='ACTIVE')return;
 if(!e.field813)init813(e);
 const x=e.field813,t=simClockSeconds,d=normalizeRadioText(e.desc);
 const v=incidentLead(e);
 if(!v&&x.cancelAt&&t>=x.cancelAt&&!e.firstArrived&&!e.preArrivalGrowth){
  delete x.cancelAt;
  followDesk(e,'cancel','Zgłaszający • odwołanie','Dzwonię ponownie. Nie widzę już zagrożenia, chciałbym odwołać zgłoszenie. Decyzja o dalszym dojeździe należy do SKKM.');
 }
 if(x.hazard&&!x.hazard.done&&t>=x.hazard.until){
  const ans=choice813(e,'jedz dalej');if(ans)actionReport(e,ans.reply,ans.lead);
 }
 if(!v||!e.reconReport)return;
 if(e.falseAlarmDetected){
  if(e.monitoringAlarm&&!x.repeated){
   x.repeated=true;
   if((!e.repeatNo&&Math.random()<.24)||e.repeatNo===1){
    const original=originalMonitor(e);
    queue813(e,'monitor',2400+Math.floor(Math.random()*3600),original.desc,original.subtype,'Stacja monitorowania',original);
   }
  }
  return;
 }
 if(e.finding||landing(e.desc))return;
 x.on??=t;
 const age=t-x.on,on=atScene(e);
 if(!x.private&&(e.people?.dead||e.dispatchKind==='train'&&/potrac/.test(d)||e.story?.kind==='missing'||/katastrofa|wiele osob uwiezion|zawaleni.*budyn/.test(d))){
  x.private=true;
  followDesk(e,'kdr','KDR • '+v.id,'Dzwonię bezpośrednio z miejsca. '+(e.people?.dead?'Potwierdzono ofiary śmiertelne – '+e.people.dead+'.':e.reconReport),{vehicle:v.id});
 }
 if(!x.initial){
  x.initial=true;
  if(e.dispatchKind==='lake')e.remainingSeconds=Math.max(240,e.remainingSeconds);
  if(e.dispatchKind==='train')e.remainingSeconds=Math.max(130,e.remainingSeconds);
  if(e.type==='P'&&/pojazd\w* elektrycz|samochod\w* elektrycz/.test(d)){
   x.ev=true;e.remainingSeconds=Math.max(e.remainingSeconds,750);
  }
  if(e.type==='P'&&/fotowolta|paneli pv/.test(d)){
   e.ownerDue=t+1200;e.remainingSeconds=Math.max(150,e.remainingSeconds+120);
   followDesk(e,'pv','Właściciel instalacji PV','Dostałem informację o pożarze. Jestem właścicielem instalacji, potwierdźcie miejsce.');
  }
  if(e.type==='P'&&/blok|mieszka|kamienic|domu jednorodz/.test(d)&&!e.contained&&(majorFire(e)||Math.random()<.13)){
   e.displaced=Math.max(1,Math.floor(Math.random()*(/blok|kamienic/.test(d)?20:5))+1);
   actionReport(e,'Do mieszkań nie może wrócić '+e.displaced+' osób. Potrzebują noclegu.');
   followDesk(e,'lodging','Zarządzanie kryzysowe','Ilu mieszkańców wymaga zakwaterowania? Proszę potwierdzić liczbę podaną przez KDR.');
  }
  if(e.type==='P'&&/traw|lesie|lasu|nieuzytk/.test(d)&&Math.random()<.09){
   x.stuck=v.id;e.remainingSeconds+=150;
   actionReport(e,'Ugrzęźliśmy na drodze gruntowej. Proszę o pomoc drogową lub samochód ratownictwa technicznego.');
  }
  if(e.dispatchKind==='river'||e.dispatchKind==='generator')e.remainingSeconds=Math.max(200,e.remainingSeconds);
  if(e.dispatchKind==='train')followDesk(e,'rail','Dyżurny ruchu','Otrzymaliśmy informację od maszynisty. Ustalamy odcinek. Proszę o przekazanie lokalizacji.');
  const m=regional.mains813;
  if(m&&!grassWork(e)&&e.type==='P'&&m.until>t&&haversineKm(m.lat,m.lng,e.lat,e.lng)<=2&&!e.contained){
   e.waterChecked=true;e.waterSupply={need:2,before:on.map(a=>a.id)};
   actionReport(e,'Hydranty w rejonie awarii bez wydajności. Proponuję GCBA z najbliższej wolnej OSP.');
  }
 }
 if(e.railConfirmed&&!x.railAt)x.railAt=t+240;
 if(x.railAt&&t>=x.railAt&&!x.railDone){
   x.railDone=true;followDesk(e,'railEnd','Dyżurny ruchu','Odcinek został ustalony. Ruch kolejowy na tym odcinku wstrzymano. Proszę przekazać KDR.');
 }
 if(e.ownerDue&&!x.owner&&t>=e.ownerDue){
  x.owner=true;actionReport(e,e.ownerPV?'Właściciel na miejscu, przekazał informacje o instalacji.':'Brak potwierdzonego kontaktu z właścicielem. Weryfikacja instalacji potrwa dłużej.');
  if(!e.ownerPV)e.remainingSeconds+=90;
 }
 if(x.ev&&age>=1200&&!x.temp){
  x.temp='Temperatura baterii spada, kontynuujemy obserwację.';actionReport(e,x.temp);
 }
 if(x.ev&&!x.ev2&&age>=3600){
  x.ev2=true;
  if(Math.random()<.23){x.temp='Ponowny wzrost temperatury i zapłon baterii. Wznawiamy działania.';e.contained=false;e.remainingSeconds+=360;}
  else x.temp='Temperatura stabilna, bez kolejnego zapłonu.';
  actionReport(e,x.temp);
 }
 if(!x.food&&!e.mealAt&&age>=14400&&on.length>=2){
  x.food=true;actionReport(e,'Trwają działania. Proszę o kontakt z gminą w sprawie posiłków dla '+rescuers813(e)+' ratowników.');
 }
 if(e.mealAt&&!x.fed&&t>=e.mealAt){x.fed=true;actionReport(e,'Gmina dostarczyła posiłki, liczba porcji – '+e.portions+'.');}
 if(x.stuck&&!x.free){
  if(e.serviceArrivals?.tow||serviceDone(e,'tow')||on.some(a=>a.id!==x.stuck&&/s.*rt|technicz/i.test(a.name))||age>=3600){
   x.free=true;actionReport(e,'Samochód wyciągnięty z grząskiego terenu.'); 
  }else if(e.remainingSeconds<2)e.remainingSeconds=2;
 }
 if(!x.reflood&&e.type==='MZ'&&/piwnic/.test(d)&&/wod|zal|pomp/.test(d)&&e.remainingSeconds<=35&&!e.closure){
  x.reflood=true;
  if(e.dispatchKind==='pump'||Math.random()<.32){e.remainingSeconds+=150;actionReport(e,'Woda wraca do piwnicy. Samo pompowanie nie daje efektu, proszę powiadomić wodociągi.');}
 }
 if(e.dispatchKind==='river'&&age>=480&&!x.high&&!x.supported){
  x.high=true;actionReport(e,'Woda podeszła pod posesje, proszę o worki z piaskiem z gminy.');
 }
 if(!x.supported){
  const k={generator:'generator',river:'bags',lake:'wopr'}[e.dispatchKind];
  if(k&&(e.serviceArrivals?.[k]||serviceDone(e,k))){
   x.supported=true;actionReport(e,{generator:'Agregat na miejscu, przywracamy zasilanie awaryjne.',bags:'Worki dostarczone, zabezpieczamy posesje.',wopr:'WOPR na miejscu. Dzielimy akwen na sektory poszukiwań.'}[k]);
   e.remainingSeconds=Math.max(30,e.remainingSeconds-30);
  }else if(k&&e.remainingSeconds<25&&!x.late){
   x.late=true;e.remainingSeconds+=100;actionReport(e,'Wsparcie jeszcze nie dotarło. '+serviceTypes[k][0]+' nadal potrzebne.');
  }
 }
 if(!x.entryTalk&&!e.closure&&age>=60){
  const approaching=activeSupportVehicles(e).find(a=>a.phase==='TRAVEL'&&!a.toPoint&&!a.staged);
  if(approaching){
   x.entryTalk=true;
   incidentUpdate(e,approaching,'Którędy do was podjechać?',radioVehicleLabel(v.id));
   incidentUpdate(e,v,e.entry?'Wjazd od '+e.entry+'.':'Podjedźcie od strony naszego samochodu, zostawcie wolny przejazd.',radioVehicleLabel(approaching.id));
  }
 }
 if(!x.exchange&&on.length>1&&age>=180&&!e.closure){
  const other=on.find(a=>a.id!==v.id);
  if(other){
   x.exchange=true;
   const water=e.type==='P'&&waterValue(other)&&waterGap(e);
   incidentUpdate(e,v,water?'Gdzie ustawiliście samochód do zaopatrzenia wodnego?':'Zostawcie wolny dojazd kolejnym zastępom. Potwierdźcie ustawienie.',radioVehicleLabel(other.id));
   incidentUpdate(e,other,water?'Stoimy przy drodze dojazdowej, organizujemy dowożenie wody.':'Przyjąłem, ustawiliśmy się z boku. Dojazd wolny.',radioVehicleLabel(v.id));
  }
 }
 if(e.waterSupply&&!e.waterSupply.resolved&&waterGap(e,true)&&!e.contained&&!e.overhaul&&!e.closure){
  x.waterAt??=t;
  if(!x.waterReminder&&t-x.waterAt>=600){
   x.waterReminder=true;
   actionReport(e,'Ponawiam prośbę o wsparcie. '+waterRequest(e));
  }
 }
 if(!x.worse&&!e.contained&&!e.overhaul&&!e.closure&&
   (x.waterReminder&&waterGap(e,true)&&t-x.waterAt>=1200||e.repeatSupport?.reminded&&t-e.repeatSupport.time>1200&&reinforcementStatus(e).includes('Nadal potrzebne')||
    e.kdrQuestion?.reminded&&e.kdrQuestion.key==='water'&&waterGap(e,true)&&t-e.kdrQuestion.time>960)){
  x.worse=true;e.remainingSeconds+=120;
  actionReport(e,'Nadal brak wsparcia. '+(e.type==='P'?'Zagrożenie obejmuje większy obszar.':'Zakres prac się zwiększył.')+' Działania potrwają dłużej.');
 }

}

// Zgłoszenie, szczegóły od świadka, rozpoznanie.
const localCases814=[
 ['miasto','dom','Balkon','Pali się balkon.','Sąsiad widzi ogień na drugim piętrze od podwórza. Nie wie, czy ktoś jest w mieszkaniu.','Palą się przedmioty na balkonie. Sprawdzamy mieszkanie i balkon powyżej.'],
 ['miasto','dom','Klatka schodowa','Dymi się szafka licznikowa.','Szafka jest na półpiętrze. W kilku mieszkaniach zgasło światło.','Źródło zadymienia w szafce na klatce schodowej. Sprawdzamy instalację.'],
 ['miasto','dom','Piwnica','Dym wychodzi z okna piwnicy.','Okno od parkingu. Wejście do piwnicy przez drugą klatkę.','Zadymiony korytarz piwniczny. Sprawdzamy komórki lokatorskie.'],
 ['miasto','inne','Winda','Winda stanęła między piętrami.','W środku ojciec z dzieckiem. Sąsiad rozmawia z nimi przez drzwi.','Kabina zatrzymała się między piętrami. Mamy kontakt z obiema osobami.'],
 ['miasto','bud','Elewacja','Tynk spada na chodnik.','Odłamki leżą przed wejściem do klatki.','Odspojony tynk nad wejściem. Zabezpieczamy przejście.'],
 ['miasto','inne','Mieszkanie','Włączyła się czujka czadu.','Lokatorzy wyszli na zewnątrz. Przed alarmem używali piecyka w łazience.','Mieszkańcy czekają przed budynkiem. Sprawdzamy lokal i mieszkania sąsiednie.'],
 ['handel','lokal','Sklep','Dymi się lada chłodnicza w sklepie.','Obsługa wyprowadziła klientów. Dym wydobywa się spod urządzenia przy kasach.','Zadymienie przy ladzie na sali sprzedaży. Kontrolujemy zaplecze sklepu.'],
 ['handel','lokal','Lokal gastronomiczny','Pali się okap w lokalu.','Pracownik widzi też dym przy wylocie wentylacji na elewacji.','Pożar w obrębie okapu. Sprawdzamy przewód wentylacyjny.'],
 ['handel','inne','Parking','Dziecko zatrzasnęło się w samochodzie.','Opiekun stoi przy aucie. Kluczyki zostały w środku, dziecko reaguje na głos.','Jesteśmy przy pojeździe. Mamy kontakt z opiekunem, trwa otwieranie auta.'],
 ['noc','odpady','Wiata','Pali się wiata śmietnikowa.','Ogień widać od parkingu. Obok stoją dwa samochody.','Płoną pojemniki pod wiatą. Kontrolujemy zaparkowane obok pojazdy.'],
 ['noc','dom','Mieszkanie','Za drzwiami słychać czujkę dymu.','Sąsiad puka do mieszkania na parterze. Nikt nie odpowiada, czuć spaleniznę.','Potwierdzam alarm w lokalu na parterze. Ustalamy możliwość wejścia.'],
 ['wieś','gosp','Przybudówka','Pali się przybudówka.','Płomienie pod okapem od strony sadu. Przybudówka przylega do garażu.','Pożar przybudówki. Sprawdzamy dach przyległego garażu.'],
 ['wieś','gosp','Warsztat','Pali się warsztat na podwórzu.','Właściciel wyszedł na zewnątrz. Wjazd drugą bramą za domem.','Ogień obejmuje stanowisko robocze. Kontrolujemy część magazynową.'],
 ['wieś','zwierzę','Obora','Krowa wpadła do kanału w oborze.','Zwierzę nie może wyjść. Gospodarz czeka przy bramie.','Zwierzę uwięzione w kanale. Uzgadniamy z gospodarzem dostęp do obory.'],
 ['wieś','chem','Gospodarstwo','Z ciągnika wycieka paliwo.','Olej napędowy płynie z podwórza w stronę rowu przy bramie.','Wyciek przy zbiorniku ciągnika. Sprawdzamy, czy paliwo przedostało się do rowu.'],
 ['wieś','bud','Stodoła','Zawaliła się część stropu w stodole.','Właściciel widzi zawalony strop nad przejazdem. Nie potrafi ocenić reszty budynku.','Uszkodzony strop nad przejazdem. Ograniczyliśmy dostęp do budynku.'],
 ['lato','gosp','Wiata','Dymi się prasa do słomy.','Maszyna stoi pod wiatą obok bel słomy. Dym widać przy kole.','Zadymienie w rejonie koła prasy. Sprawdzamy sąsiednie bele.'],
 ['mróz','inne','Budynek','Pękła rura w pustym lokalu.','Woda wypływa spod drzwi, właściciel jest poza miejscowością.','Wyciek z instalacji wodnej. Ustalamy dostęp do zaworu z zarządcą.'],
 ['śnieg','pogoda','Budynek','Sople wiszą nad wejściem.','Jeden fragment lodu spadł już na schody.','Nawis lodowy bezpośrednio nad drzwiami. Zabezpieczamy dojście do budynku.'],
 ['chłód','dom','Kotłownia','Dym wydostaje się z kotłowni.','Po rozpaleniu w piecu dym pojawił się też na korytarzu.','Zadymienie w kotłowni. Sprawdzamy przewód dymowy i pozostałe pomieszczenia.'],
 ['wiosna','inne','Ogród','Uszkodzona rura gazowa w ogrodzie.','Z wykopu przy ogrodzeniu słychać syk, pracownicy odeszli od wykopu.','Uszkodzenie przyłącza w wykopie. Potrzebne pogotowie gazowe.'],
 ['jesień','inne','Ogród','Mężczyzna utknął na drabinie.','Podczas zbioru owoców stopa zaklinowała mu się między szczeblami.','Mamy kontakt z mężczyzną. Przygotowujemy sprowadzenie na ziemię.'],
 ['wiatr','pogoda','Dach','Blacha zwisa z dachu.','Arkusz trzyma się tylko z jednej strony. Pod nim jest wejście do budynku.','Luźny fragment pokrycia nad wejściem. Zabezpieczamy przejście.'],
 ['wiatr','pogoda','Drzewo','Konar spadł na samochód.','Według właściciela auto było puste. Drugi konar wisi nad autem.','Konar opiera się o dach pojazdu. Sprawdzamy pozostałą część drzewa.'],
 ['deszcz','pogoda','Piwnica','Woda wlewa się przez okno piwnicy.','W piwnicy woda po kostki. Właściciel czeka od strony podwórza.','Woda napływa przez zagłębienie przy oknie. Sprawdzamy sąsiednie pomieszczenia.'],
 ['garaż','pogoda','Garaż podziemny','Woda zalewa garaż podziemny.','Nie działa pompa przy zjeździe. Woda dotarła do pierwszego rzędu aut.','Zalany dolny poziom garażu. Administrator sprawdza pompownię.'],
 ['przepust','pogoda','Przepust','Woda przelewa się przez drogę.','Przepust przy posesji jest niedrożny. Woda płynie w stronę domu.','Przepust zatkany gałęziami. Sprawdzamy sąsiednie posesje.']
];
function chooseLocal814(c,season,clock){
 const weather=String(currentWeather.condition||'').toLowerCase();
 const city=/^(Lublin|Bychawa|Bełżyce)$/.test(c.city),day=clock.hour>=7&&clock.hour<21;
 const rain=/deszcz|ulew|burz/.test(weather),calm=!isStormWeather();
 const eligible={miasto:city&&calm,wieś:!city&&calm,handel:city&&day&&calm,noc:city&&!day&&calm,
  wiatr:/wiatr|wichur|burz/.test(weather),deszcz:rain,garaż:city&&rain,przepust:!city&&rain,
  mróz:season==='Zima'&&currentWeather.temperature<=0,śnieg:season==='Zima'&&/śnieg|śnieży|marzn/.test(weather)&&currentWeather.temperature<=0,
  chłód:['Zima','Jesień'].includes(season)&&currentWeather.temperature<10,
  lato:season==='Lato'&&!city&&day&&calm&&!rain,wiosna:season==='Wiosna'&&calm&&day,jesień:season==='Jesień'&&calm&&day};
 const codes={dom:'P - Obiekty mieszkalne',gosp:'P - Obiekty gospodarcze i inne rolnicze',lokal:'P - Instytucje, obiekty użyteczności publicznej',odpady:'P - Śmietniska, wysypiska',inne:'Inne MZ',bud:'MZ - Budowlane',chem:'MZ - Chemiczne',zwierzę:'MZ - Zwierzęta',pogoda:'MZ - Atmosferyczne'};
 const history=regional.recent814??=[];
 const pool=localCases814.filter(([key,code,site,brief,detail])=>eligible[key]&&!history.includes(brief)&&
   (codes[code].startsWith('P -')?'P':'MZ')===c.type&&incidentMatchesWeather({desc:brief+' '+detail,site,subtype:codes[code]},season));
 if(!pool.length)return;
 const [,code,site,brief,detail,recon]=outingPick(pool),subtype=codes[code],desc=brief+' '+detail;
 history.push(brief);if(history.length>6)history.shift();
 Object.assign(c,dispatchLocation({site,subtype,desc},desc,'',''),{scenario:true,subtype,desc,brief814:brief,recon814:recon,caller:generateRandomPolishCaller()});
}


// 8.13.6 • obsada na miejscu i korekty rozpoznania
function grassWork(e){
 return e.type==='P'&&!e.finding&&!e.falseAlarmDetected&&!e.monitoringAlarm&&/\b(?:traw\w*|nieuzytk\w*|such\w+ roslinnosc)\b/.test(normalizeRadioText(e.originalGrass||e.desc));
}
function grassArea(e){
 if(e.fireArea)return e.fireArea;
 const d=String(e.desc||'').replace(/(\d),(\d)/g,'$1.$2');
 const match=d.match(/(\d+(?:\.\d+)?)\s*(ha\b|hektar\w*|ar(?:y|ów|a)?\b|m²|m2\b)/i);
 const value=match?Math.max(1,Math.round(Number(match[1])*(/^h/i.test(match[2])?100:/^m/i.test(match[2])?.01:1))):/rozleg|duż|kilku hektar/i.test(d)?120:/mał|niewiel/i.test(d)?4:20;
 return {value,unit:'arów'};
}
function grassStaff(e,cars=activeSupportVehicles(e)){
 const area=grassArea(e).value,need=e.contained||e.overhaul?3:area<=5?4:area<=25?7:area<=60?10:area<=150?14:20;
 const assigned=cars.filter(x=>!cargo87(x)&&!x.dutyOfficer&&!x.toPoint&&!x.staged);
 const count=assigned.reduce((a,v)=>a+staffCrew(v),0);
 // Obsada rzeczywista określa niedobór. Do oszacowania wsparcia przyjmujemy cztery osoby na zastęp.
 const left=Math.max(0,need-count),teams=Math.ceil(left/4);
 const request=['','jeden zastęp','dwa zastępy','trzy zastępy','cztery zastępy','pięć zastępów'][teams];
 const reason=teams?'Proszę dosłać jeszcze '+request+' z tłumicami.':
  assigned.some(v=>v.phase!=='ONSITE')?'Po dojeździe wsparcia wystarczymy.':'Siły na miejscu wystarczą.';
 return {sufficient:!left,left,teams,reason};
}
function fieldCorrection6(e){
 if(!e.reconReport||e.falseAlarmDetected||e.plannedOuting||e.regionalTrip||e.closure||e.overhaul||e.finding||e.type==='PZR'||!incidentLead(e))return;
 if(e.check6==null)e.check6=simClockSeconds+180+Math.floor(Math.random()*180);
 if(e.check6<0||simClockSeconds<e.check6)return;
 e.check6=-1;
 if(Math.random()>=.28)return;
 let msg;
 if(grassWork(e)&&!e.fireStage&&!e.contained){
  const before=grassArea(e).value;
  e.fireArea={value:Math.max(1,Math.round(before*1.35)),unit:'arów'};
  msg='Korekta po obejściu terenu. Powierzchnia pożaru około '+e.fireArea.value+' arów. '+grassStaff(e).reason;
  e.reconReport=msg;
 }else if(isRoadCall(e)&&!e.story&&e.people?.injured&&!e.people.dead&&!e.people.critical&&!e.rko&&!e.serviceArrivals?.prm&&!serviceDone(e,'prm')){
  e.people.injured++;updateBalance(e);
  msg='Korekta bilansu. Kolejny uczestnik zgłasza dolegliwości. '+peopleReport(e)+(e.services?.prm?'':' Potrzebny ZRM.');
  e.reconReport=e.reconReport.replace(/Mamy (?:jedną|\d+) osob[^.]*poszkod[^.]*\./gi,'')+' '+msg;
 }else if(e.type==='MZ'&&/drzew|konar/.test(normalizeRadioText(e.desc))&&!isRoadCall(e)&&!e.people?.injured&&!e.people?.dead&&!/przew|lini|budyn|dach|auto|samoch|pojazd|torach/.test(normalizeRadioText(e.desc))){
  msg='Prostuję meldunek. Na drodze leży odłamany konar, drzewo stoi. Usuwamy przeszkodę.';e.reconReport=msg;
 }
 if(msg){e.correction6=msg;actionReport(e,msg);}
}
function ospDestination6(e){
 const city=getTownBaseName(e.city||''),street=String(e.street||'').replace(/^(ul\.?|ulica)\s+/i,'').replace(/\s*\d+[a-z]?(?:\/\d+)?$/i,'').trim();
 if(!street||normalizeRadioText(street)===normalizeRadioText(city))return city||getSafePlace(e);
 if(e.highway||/^S\d+\b/.test(street))return getSafePlace(e);
 const urban=/^(Lublin|Bełżyce|Bychawa)$/i.test(city);
 return Math.random()<.5?street:urban?city+', '+street:city;
}
function askAddress6(e,v,osp){
 if(e.locationAsked||e.enRouteQuestion||v.phase!=='TRAVEL'||v.travelTime<10||e.search&&!e.search.fixed||v.toPoint||e.highway)return false;
 const a=ospDistrict(unitExactLocations[osp.name]?.town||''),b=ospDistrict(e.city);
 if(Math.random()>=(a&&b&&a!==b?.16:.04))return false;
 e.locationAsked=true;e.enRouteQuestionChecked=true;
 v.address6={stage:1,until:Date.now()+65000};
 rememberRadioSender('main',v.id);
 logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,ospStation7()+', zgłoś się dla '+ospGenitive(osp)+'.','#ffcc00',true,true);
 return true;
}
function radioJobs6(e){
 if(e.status!=='ACTIVE')return;
 for(const v of e.vehicles){
  if(v.address6&&(v.phase!=='TRAVEL'||v.detachedReturn||v.address6.until<=Date.now())){
   if(v.phase==='TRAVEL'&&!v.detachedReturn&&!v.address6.fromPrep)logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,ospDeparture85(e,[v],unitsOSP.find(u=>u.vehicles.some(x=>x.id===v.id))||{name:v.unitName,vehicles:[v]}),'#ffcc00',true,true,true);
   delete v.address6;
  }
  if(!v.order6&&!v.report6)continue;
  if(!['TRAVEL','ONSITE','PREP'].includes(v.phase)||v.detachedReturn||v.awaitAlarm){delete v.order6;delete v.report6;continue;}
  const send=(job,line)=>job.main?logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,line,'#ffcc00',true,true):actionReport(e,line,v);
  if(v.order6&&Date.now()>=v.order6.at){
    if(!v.order6.road||v.phase==='TRAVEL')send(v.order6,movementRadioLabel(v)+', '+v.order6.ack);
    delete v.order6;
  }
  if(v.report6&&simClockSeconds>=v.report6.at){
   const job=v.report6;delete v.report6;
   const situation=v.phase==='PREP'?'Jeszcze przygotowujemy wyjazd.':v.phase==='TRAVEL'?v.staged?'Czekamy w punkcie koncentracji.':'W drodze, dojazd za '+driveETA(v)+'.':
   e.falseAlarmDetected?'Zagrożenia nie potwierdziliśmy.':!e.reconReport?'Trwa rozpoznanie.':e.closure?conversationFact(e,v,'co robicie')||'Czekamy na przekazanie miejsca.':e.overhaul?'Trwa dogaszanie.':e.contained?'Sytuacja opanowana.':e.developmentReport||e.correction6||e.reconReport;
   const extra=v.phase==='ONSITE'&&e.reconReport&&!e.falseAlarmDetected&&!e.closure&&!e.contained&&!e.overhaul&&!/wystarcz|proszę|potrzeb|brakuje/i.test(situation)?' '+radioNeeds(e):'';
   send(job,movementRadioLabel(v)+', zgodnie z ustaleniami. '+situation+extra);
  }
 }
}
// Historia przejść między statusami. Nie przechowujemy tras ani kopii całych zdarzeń.
function fleetLog6(){
 const book=regional.fleet6??={},now=simClockSeconds;
 const active=new Set();
 function note(id,ref,title,phase,crew){
  if(!id||!phase||Object.hasOwn(Object.prototype,id))return;
  active.add(id+'|'+ref);
  const list=book[id]??=[];
  let row=list.findLast(x=>x.ref===ref);
  if(row?.phase===phase&&row.crew===crew)return;
  const closed=['DONE','CANCEL','REDIRECT','REFUSE'];
  if(!row||closed.includes(row.phase)&&!closed.includes(phase)){
   if(closed.includes(phase))return;
   row={ref,title,steps:[]};list.push(row);
  }
  if(closed.includes(row.phase))return;
  row.phase=phase;row.crew=crew;row.steps.push([now,phase,crew]);
 }
 for(const e of events){
  for(const v of e.vehicles||[]){
   if(gearKind(v)||!v.id)continue;
   const phase=v.refusalReason?'REFUSE':v.cancelledDispatch?'CANCEL':v.redirect6?'REDIRECT':v.phase==='DONE'?'DONE':v.awaitAlarm?'ASSIGN':v.recall6&&v.phase==='RETURN'?'TURN':v.phase;
   if(phase==='DONE'&&!book[v.id])continue;
   note(v.id,'e'+e.id,'ID '+e.id+' • '+(e.plannedOuting||e.subtype||e.type)+' • '+getSafePlace(e),phase,Number(v.obsada)||0);
  }
 }
 for(const p of plannedOutings){
  const phase=({departed:p.arrived?'ONSITE':'TRAVEL',returning:'RETURN',done:'DONE',redirected:'REDIRECT',linked:'REDIRECT'})[p.state];
  if(phase&&!(phase==='DONE'&&!book[p.vehicleId]))note(p.vehicleId,'p'+p.id,p.kind+' • '+p.city+' '+(p.street||''),phase,Number(p.crew||p.obsada||gearProfile(p.vehicleId,p.unit)?.obsada)||0);
 }
 for(const [id,rows] of Object.entries(book)){
  for(const r of rows)if(!active.has(id+'|'+r.ref)&&!['DONE','REFUSE','CANCEL','REDIRECT'].includes(r.phase)){
   const redirected=rows.some(x=>x!==r&&active.has(id+'|'+x.ref)&&['TRAVEL','PREP','ONSITE'].includes(x.phase));
   note(id,r.ref,r.title,redirected?'REDIRECT':'CANCEL',r.crew);
  }
 }
}
function vehicleHistory6(id){
 const list=regional.fleet6?.[id]||[],d=extraDialog('Historia służby • '+id,580);
 const labels={ASSIGN:'Przypisanie bez alarmu',PREP:'Alarmowanie',TRAVEL:'Wyjazd',ONSITE:'Na miejscu',RETURN:'Powrót',TURN:'Odwołanie w drodze i powrót',DONE:'W bazie',REFUSE:'Odmowa',CANCEL:'Odwołanie',REDIRECT:'Przedysponowanie'};
 let trips=0,work=0,away=0,cancel=0,redirect=0;
 const time=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':');
 const duration=t=>Math.floor(t/3600)+' h '+Math.floor(t/60)%60+' min';
 const body=document.createElement('div');
 for(const r of list.slice().reverse()){
  const h=document.createElement('h4');h.textContent=r.title;h.style.cssText='background:#082565;color:white;padding:5px;margin:6px 0';body.append(h);
  r.steps.forEach(([at,phase,n],i)=>{
    const delta=Math.max(0,(r.steps[i+1]?.[0]??simClockSeconds)-at),change=r.steps[i-1]?.[1]===phase;
    if(phase==='TRAVEL'&&!change)trips++;
    if(phase==='ONSITE')work+=delta;
    if(['TRAVEL','ONSITE','RETURN','TURN'].includes(phase))away+=delta;
    if(!change&&['CANCEL','REFUSE','TURN'].includes(phase))cancel++;
    if(phase==='REDIRECT')redirect++;
    const line=document.createElement('div');line.style.padding='3px';
    line.textContent=(at>=86400?'D+'+Math.floor(at/86400)+'  ':'')+time(at)+'   •   '+(change?'Zmiana obsady':labels[phase]||phase)+(n?'   •   '+n+' os.':'');body.append(line);
  });
 }
 const summary=document.createElement('p');summary.textContent=list.length?'Wyjazdy '+trips+'  |  Na miejscu '+duration(work)+'  |  Poza bazą '+duration(away)+'  |  Odwołania i odmowy '+cancel+'  |  Przedysponowania '+redirect:'Brak zapisów dla tego pojazdu.';
 d.append(summary,body);extraButton(d,'Zamknij',()=>d.remove());
}
function joinCard6(){
 const data=currentCPRData;
 if(!data)return;
 const cards=events.filter(e=>e.status==='ACTIVE'&&e.type!=='PZR'&&!e.plannedOuting&&!e.regionalTrip);
 if(!cards.length)return alert('Brak aktywnych kart do połączenia.');
 const d=extraDialog('Dołącz zgłoszenie '+data.id,550),pick=document.createElement('select');
 pick.style.width='100%';
 for(const e of cards)pick.add(new Option('ID '+e.id+' • '+getSafePlace(e)+' • '+e.desc,e.id));
 const same=cards.find(x=>addr8(data)&&addr8(x)===addr8(data));if(same)pick.value=same.id;else if(cards.some(x=>x.id===data.relatedId))pick.value=data.relatedId;
 d.append(pick);
 const summary=document.createElement('p');summary.textContent=[data.city,data.street,data.desc].join(' • ');d.append(summary);
 const save=extraButton(d,'Dołącz do wybranej karty',async()=>{
  save.disabled=true;
  try{
   const id=Number(pick.value);
   await swdRequest({op:'accept',id:data.id,attach6:id});
   d.remove();selectEvent(id);openRadioForEvent(id);
  }catch(err){alert(err.message);save.disabled=false;}
 });
 extraButton(d,'Wróć',()=>d.remove());
}
function reportsPanel6(e){
 const box=document.getElementById('additional6');if(!box)return;
 box.replaceChildren();box.hidden=!e?.additionalCPR?.length;
 if(box.hidden)return;
 const title=document.createElement('b');title.textContent='Dodatkowe zgłoszenia ('+e.additionalCPR.length+')';box.append(title);
 for(const r of e.additionalCPR){
  const row=document.createElement('div');row.style.cssText='padding:5px;border-bottom:1px solid #bbb;white-space:pre-wrap;user-select:text';
  row.textContent=[r.time,r.id,r.caller,r.place].filter(Boolean).join(' • ')+'\n'+r.desc+' ';
  if(e.status==='ACTIVE'&&r.caller)extraButton(row,'Oddzwoń',async()=>{
   try{openSwdPhone(await opsRequest('report6',{id:e.id,ref:r.id}));}catch(err){alert(err.message);}
  });
  box.append(row);
 }
}
function dialReport6(e,r,q){
 if(!r||!r.caller)throw Error('Brak danych zgłaszającego.');
 if(swdPhoneCalls.some(x=>x.report6===r.id&&x.status!=='ended'))throw Error('Połączenie już trwa.');
 const c=operationalPhone('report6',r.caller+' • '+r.id,r.detail||r.desc,e.id,{status:'active',report6:r.id,place:r.place||getSafePlace(e),detail:r.detail||r.desc});
 c.logs.push(c.label+': '+c.detail);dialDelay(c,q);return c.key;
}

function classify6(e){
 if(!e.ecall6&&!e.reconReport&&(e.dispatchKind==='ecall'||/\be[ -]?call\b/i.test(e.desc))){
  e.ecall6=true;e.dispatchKind='ecall';e.falseAlarmCandidate=Math.random()<.8;
  if(e.falseAlarmCandidate)e.people={injured:0,dead:0};
 }

}

// Terminal zastępu i zgłoszenia statusów.
function radioReady83(e){
 return !!e&&(e.regionalTrip||e.type==='PZR'||e.plannedOuting||e.radioReady83||e.firstArrived||e.vehicles.some(v=>v.phase==='ONSITE'&&!v.staged&&!v.reliefFor&&v.shown8!=='TRAVEL'));
}
function waitBase83(e){
 const f=e.flow8;if(!f?.vehicle)return false;
 const car=e.vehicles.find(v=>v.id===f.vehicle);
 if(car?.phase==='RETURN'||car?.phase==='TRAVEL')return true;
 if(!car||car.redirect6||car.phase==='DONE'&&!car.base83){
  if(events.some(x=>x!==e&&x.vehicles.some(v=>v.id===f.vehicle&&!v.awaitAlarm&&['TRAVEL','RETURN','ONSITE'].includes(v.phase))))return true;
  if(getActivePzrForVehicle(f.vehicle))return true;
 }
 return false;
}
function beginReturn83(e,v){
 if(v.back83||v.roadStop||v.returnTime<v.returnRouteSeconds||v.returnTime<=0||e.type==='PZR'||e.plannedOuting||e.regionalTrip)return;
 const {hour,date}=getSimulationClockParts(),urban=e.city==='Lublin';
 const peak=date.getDay()%6!==0&&(hour>=7&&hour<9||hour>=15&&hour<18);
 const factor=hour>=22||hour<6?1.12:peak?(urban?1.58:1.35):(urban?1.32:1.22);
 const scale=n=>Math.ceil(n*factor);
 v.returnRouteSeconds=scale(Math.max(v.returnTime,v.returnRouteSeconds||0));
 v.returnTime=scale(v.returnTime);v.back83=factor;
 log8(e,v.id,'Powrót bez sygnałów • '+formatMMSS(v.returnTime));
}
function tryAlarm83(e,v){
 if(!v.alert83||v.alert83.sent||v.alert83.elapsed>=30||v.awaitAlarm||v.phase!=='PREP')return;
 const a=v.alert83;
 if(++a.elapsed<30||!a.early)return;
 const u=unitsOSP.find(u=>u.name===v.unitName);
 if(!u||!e.vehicles.includes(v))return;
 if(!v.confirmedOspCrew){
  const reason=getOspTurnoutRefusal(u,v);
  if(reason){a.refusal=reason;return}
  v.confirmedOspCrew=true;
 }
 a.sent=true;
 const say=()=>{
  if(!e.vehicles.includes(v)||v.phase!=='PREP'||v.awaitAlarm||v.cancelledDispatch||e.status!=='ACTIVE')return;
  a.confirmed=getSimulationTimeOnly();
  logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,'Przyjąłem alarmowanie, za chwilę wyjazd.','#ffcc00',true,true);
  log8(e,v.id,'Potwierdzono alarmowanie');
 };
 queueRadioCall('main',v.id,say,{e,v});
}
function cancelAlert83(v){
 const q=pendingRadioCalls?.get('main');if(!q)return;
 const first=q.items[0];
 q.items=q.items.filter(x=>x.guard83?.v!==v);
 if(q.items[0]===first)return;
 clearTimeout(q.timer);
 if(q.items.length)announcePendingRadio('main',q);else pendingRadioCalls.delete('main');
}
function crewStatus84(e,v){
 if(v.run90&&v.phase==='ONSITE')return v.run90.state;
 if(v.phase==='ONSITE'&&/^S[HD]/i.test(v.name)&&windStop87(e))return 'Na miejscu • Praca wstrzymana (wiatr)';
 if(v.refusalReason)return 'Odmowa';
 if(v.cancelledDispatch)return 'Odwołany';
 if(v.wait88&&v.phase==='PREP')return 'Czeka na dyspozycję';if(v.watch88>simClockSeconds&&['RETURN','DONE'].includes(v.phase))return 'Na nasłuchu';if(v.awaitAlarm)return 'Przypisany';
 if(v.staged)return 'W punkcie koncentracji';
 if(v.nextCard88)return 'Przedysponowany do karty '+v.nextCard88;
 if(v.phase==='PREP'&&v.alert83?.confirmed)return 'Alarm potwierdzony';
 if(v.phase==='TRAVEL')return v.pending83?'Wyjazd • oczekiwanie na potwierdzenie dojazdu':'Wyjazd';
 if(v.phase==='ONSITE'&&e.contained&&incidentLead(e)===v)return 'Na miejscu • Sytuacja opanowana';
 if(v.phase==='RETURN'&&e.finishedBy84===v.id)return 'Zakończenie działań • Powrót';
 if(v.phase==='DONE'&&v.base83===false)return 'Na zabezpieczeniu rejonu';
 return phases8[v.phase]||v.phase;
}
function ospDeparture85(e,group,osp,equipment=''){
 const words=group.map(v=>{
  const car=osp.vehicles.find(x=>x.id===v.id)||v;
  const name=String(car.name||'').trim();
  if(/^GL(?:BM|M)/i.test(name))return 'lekkim';
  if(/SLBus/i.test(name))return 'busem';
  if(/SLRr/i.test(name))return 'rozpoznawczym';
  if(/SCCn/i.test(name))return 'cysterną';
  if(/SLOp/i.test(name))return 'operacyjnym';
  if(/SLKw/i.test(name))return 'kwatermistrzowskim';
  if(/Peugeot Boxer/i.test(name))return 'Peugeotem Boxerem';
  return ospInstrument(car);
 });
 const same=words.length===2&&words[0]===words[1];
 const kind=same?'na dwa':words.length>1?words.slice(0,-1).join(', ')+' i '+words.at(-1):words[0];
 const who=ospRadioName(osp),options=group[0].brief88&&!group[0].eremizaInformed?[' zgodnie z dyspozycją']:[' zgodnie z kartą',' zgodnie z dyspozycją'];
 if(e?.city&&!e.highway&&(!e.search||e.search.fixed)){
   if(e.city!=='Lublin')options.push(', '+e.city);
   if(e.street)options.push(', '+getSafePlace(e));
 }
 const verb=vary88('ospVerb'+who,busy88()?['wyjazd','wyjeżdżamy']:['wyjazd','wyjeżdżamy','zgłaszam wyjazd']);
 return sk88(who)+verb+' '+kind+vary88('end'+who,options)+(equipment?', '+equipment:'')+'.';
}
function departure84(e,group,osp,equipment=''){
 if(osp)return ospDeparture85(e,group,osp,equipment);
 const who=list88(group),place=e.city&&(!e.search||e.search.fixed)?(e.city==='Lublin'&&e.street?e.street:busy88()?e.city:getSafePlace(e)):'';
 const verb=vary88('psp'+who,busy88()?['wyjazd','wyjeżdżamy']:['wyjazd','wyjeżdżamy','zgłaszam wyjazd','wyjazd do zdarzenia']);
 return sk88(who)+verb+(place?', '+place:'')+(equipment?', '+equipment:'')+'.';
}

function cprServices83(c){
 if(c.services83)return c.services83;
 if(c.dispatchKind==='patrol89')return c.services83=Math.random()<.5?neededServices({...c,lane89:c.lane}):[];
 const choices=c.services83=[];
 if(Math.random()>=.5)return choices;
 if(wxServices87[c.issue87])return c.services83=[...wxServices87[c.issue87]];
 if(case86(c)){choices.push(...case86(c).services);return choices;}
 const n=normalizeRadioText(c.desc+' '+(c.subtype||''));
 const add=k=>{if(!choices.includes(k))choices.push(k)};
 if(/wypad|potrac|zderz|dachow|koliz|karambol|ecall|na torach|poszukiwan|zagin|samoboj|uwiez|otwarcie mieszkania|pozar.*(?:budyn|domu|mieszkan|hali|sklep)/.test(n))add('police');
 if(/nieprzytom|rann|poszkod|zaslab|zatruc|podtruc|krwaw|potrac|uwiez|zakleszcz|reanim|resuscyt|rko|bol w|ecall|pomoc.*pacjent/.test(n)&&!/bez (?:osob )?(?:rann|poszkod)|brak (?:osob )?(?:rann|poszkod)|nikt nie ucierpial/.test(n))add('prm');
 if(/gazociag|wyciek gazu|ulatnia.*gaz|zapach gazu|skrzynk.*gaz/.test(n))add('gas');
 if(/energetyczn|przewod.*prad|transformator|zerw.*linie? pradu|skrzynk.*elektr/.test(n))add('energy');
 if(/wodociag/.test(n))add('waterworks');
 if(/zalew zemborzycki|tonie|utoni/.test(n))add('wopr');
 if(/na torach|kolejow|pociag/.test(n))add('rail');
 if(landing(c.desc))for(const k of ['lpr','prm'])add(k);
 return choices;
}


function depart83(ev,v,departedThisTick=[]){
 if(alarmHold88(ev,v))return;
 cancelAlert83(v);const question=ospDispatchQuestions.get(v.unitName);
 v.prepTime=0;
 const ospUnit = unitsOSP.find(u => u.name === v.unitName && u.vehicles.some(unitVehicle => unitVehicle.id === v.id));
 const refusalReason = ospUnit && v.pzrEventId == null && !v.confirmedOspCrew ? (v.alert83?.refusal||getOspTurnoutRefusal(ospUnit, v)) : null;
 if(question?.v===v){
     if(!refusalReason&&['call','address'].includes(question.stage)){
         v.address6={stage:question.contactEstablished?2:1,until:Date.now()+65000,fromPrep:true};
     }
     ospDispatchQuestions.delete(v.unitName);
 }
 if (refusalReason) {
     // Przy odmowie z powodu zbyt małej obsady zapisujemy faktycznie zebraną,
     // niepełną liczbę osób; przy braku kierowcy/dowódcy pozostaje liczba zebranej załogi.
     if (/zbyt mała liczba ratowników|nie udało się zebrać wymaganej obsady/i.test(refusalReason)) {
         v.obsada = Math.floor(Math.random() * 2) + 1;
     }
     v.phase = 'DONE';
     duty().refusals++;v.refusalReason = refusalReason; finishEremiza(ev,v,false);
     [...unitsPSP, ...unitsOSP].forEach(u => {
         const unitVehicle = u.vehicles.find(unitVehicle => unitVehicle.id === v.id&&!withdrawn(unitVehicle));
         if (unitVehicle) unitVehicle.status = 'green';
     });
     const crewCount = Number.isFinite(Number(v.obsada)) ? Number(v.obsada) : null;
     const crewReport = crewCount !== null
         ? ` W trakcie alarmowania zgłosiło się ${crewCount} ${crewCount === 1 ? 'ratownik' : crewCount >= 2 && crewCount <= 4 ? 'ratowników' : 'ratowników'}.`
         : ' Nie mamy potwierdzonej liczby zebranych ratowników.';
     logToMainRadio(
         `${v.id} (${v.unitName || 'OSP'}) ➔ ${currentCountyCallsign}`,
         `${currentCountyCallsign}, tu ${v.id}. Po alarmowaniu nie możemy wyjechać do zdarzenia — ${refusalReason}.${crewReport} Zastęp pozostaje w jednostce.`,
         '#ff6b6b', true
     );
 } else {
     v.phase = 'TRAVEL';v.addressChecked=true;v.depart6=Date.now();
     finishEremiza(ev,v,true);
     departedThisTick.push(v);
 }

}
function arrive83(ev,v,tablet,batch88){
 delete v.check88;
 cancelAlert83(v);
 v.phase = 'ONSITE';
 v.onsiteSinceGame=simClockSeconds;v.arrivedGame=simClockSeconds;
 ewArrival8(ev,v);
 v.method8=tablet?'terminal':'radio';v.lost8=false;delete v.pending83;
 if(!v.reliefFor)ev.radioReady83=true;
 stampEremiza(ev,v,'arrival');
 if(v.reliefFor){
     const target=ev.vehicles.find(x=>x.id===v.reliefFor&&x.phase==='ONSITE');
     if(target){
       target.onsiteSinceGame=simClockSeconds;
       target.reliefCount=(target.reliefCount||0)+1;
       target.reliefRequested=false;
       target.obsada=v.obsada;
       target.reliefTime=getSimulationTimeOnly();
     }
     incidentUpdate(ev,v,(target?'Obsada '+target.id+' podmieniona. Z poprzednią załogą wracamy do remizy.':'Zastęp opuścił miejsce. Wracamy do remizy.'),currentCountyCallsign,true);
     releaseCrew(ev,v);return;
 }
 if(cargo87(v)){ev.cargoDelivered87=true;actionReport(ev,'Na miejscu. Przekazujemy '+(v.load87||cargoLoad87(ev))+'.',v);}
 else updateIncidentCommand(ev, v);
 [...unitsPSP, ...unitsOSP].forEach(u => {
     const veh = u.vehicles.find(vObj => vObj.id === v.id&&!withdrawn(vObj));
     if (veh) {
         if (ev.type === 'PZR') {
             if (!isVehicleInCombatAction(v.id)) veh.status = 'yellow';
         } else {
             veh.status = 'red';
         }
     }
 });

 if(ev.plannedOuting==='zabezpieczenie imprezy'){
     logToMainRadio(v.id+' ➔ '+currentCountyCallsign,'Na miejscu zabezpieczenia imprezy.','#ffd700',true);
 }else if (ev.type === 'PZR') {
     logToMainRadio(`${v.id} ➔ ${currentCountyCallsign}`, movementRadioMessage(v, [`na miejscu zabezpieczenia rejonu w ${ev.city}.`, `dotarliśmy na zabezpieczenie w ${ev.city}.`]), '#ffd700', true);
 } else if(v.method8!=='terminal') {
     if(batch88)batch88.push(v);else arrival88(ev,[v]);
 }

 if (!ev.firstArrived) ev.firstArrived = true;
 if(ev.search&&!ev.search.fixed){
     if(!ev.search.asked){ev.search.asked=true;actionReport(ev,'W podanym miejscu nic nie widać. Sprawdźcie lokalizację ze zgłaszającym.');}
 }else if(ev.found83){ev.remainingSeconds=Math.min(ev.remainingSeconds||12,12);incidentUpdate(ev,v,ev.reconReport,currentCountyCallsign,true);}else if(!cargo87(v))triggerArrivalRadioReport(ev, v);

}

// 8.16 • Zgłoszenia lokalne. Adres punktu spotkania nie oznacza numeru obiektu.
const areas86={
 blok:['Braci Wieniawskich 7','Braci Wieniawskich 12','Marii Koryznowej 4','Marii Koryznowej 8','Pana Balcera 9','Pana Balcera 12'],
 stolarnia:['Zemborzycka 55E'],aqua:['Aleje Zygmuntowskie 4'],pralnia:['Przesmyk 7'],
 autobus:['Plac Dworcowy 1','Al. Wincentego Witosa 32'],kompost:['Metalurgiczna 9B'],galeria:['Al. Wincentego Witosa 32','Lipowa 13','aleja Unii Lubelskiej 2','Władysława Orkana 6','Aleja Spółdzielczości Pracy 34'],
 beton:['Budowlana 13'],betoniarka:['Budowlana 13'],przejazd:['Pszczela 19'],parking:['Lipowa 13'],
 umcs:['Plac im. Marii Curie-Skłodowskiej 2'],szpital:['Dra Kazimierza Jaczewskiego 8'],
 bocznica:['Antoniny Grygowej 32'],zuraw:['Jana Pawła II 19','Mełgiewska 74','Pana Balcera 12'],
 sklep:['Al. Wincentego Witosa 32','Władysława Orkana 6','Lipowa 13','aleja Unii Lubelskiej 2'],piekarnia:['Koncertowa 11'],
 zaklad:['Frezerów 9','Chemiczna 8','Metalurgiczna 24'],drewno:['Zemborzycka 55E']
};
const country86={
 gospodarstwo:['Babin','Borkowizna','Bychawka Druga','Bychawka Pierwsza','Bogucin','Borzechów','Moszenki','Piotrowice Wielkie','Czółna','Krasienin','Ożarów'],
 las:['Krężnica Jara','Prawiedniki','Zemborzyce Tereszyńskie'],
 budowa:['Kalinówka','Motycz','Prawiedniki','Barak','Dąbrowica','Konopnica','Abramowice Kościelne']
};
country86.pole=country86.gospodarstwo;
country86.dom=country86.budowa;
areas86.osiedle=areas86.blok;
areas86.mieszkanie=areas86.blok;
country86.mieszkanie=country86.budowa;
const categories86={transport:'P - Środki transportu drogowego',dom:'P - Obiekty mieszkalne',prod:'P - Obiekty produkcyjne, instalacje technologiczne',publiczny:'P - Instytucje, obiekty użyteczności publicznej',odpady:'P - Śmietniska, wysypiska',sklad:'P - Obiekty magazynowe, place składowe',inne:'Inne MZ',wypadek:'MZ - Wypadek',pomoc:'MZ - Pomoc PRM',kolej:'MZ - Kolejowe',droga:'MZ - Drogowe',chem:'MZ - Chemiczne',bud:'MZ - Budowlane'};
const cases86=[["osiedle", "transport", "odbior", "2", "0", "Śmieciarka", "Pali się ładunek śmieciarki podczas odbioru odpadów.", "Kierowca zatrzymał pojazd przy altanie śmietnikowej.", "Dym z komory ładunkowej, kabina wolna od ognia.", "Kierowca wskazał miejsce do rozładunku, zabezpieczamy teren.", "Sprawdzamy rozłożone odpady, pojedyncze ogniska jeszcze się tlą."],
 ["blok", "dom", "zawsze", "2", "0", "Mieszkanie", "Pali się hulajnoga ładowana w przedpokoju.", "Lokator wyszedł z mieszkania, dym na klatce.", "Pali się akumulator przy drzwiach wejściowych, mieszkańcy na zewnątrz.", "Ogień nie przeszedł na wyposażenie pokoju.", "Kontrolujemy temperaturę akumulatora i zadymienie klatki."],
 ["blok", "dom", "zawsze", "2", "0", "Mieszkanie", "Z suszarki bębnowej w łazience wydobywa się dym.", "Domownicy opuścili lokal.", "Pali się wnętrze suszarki, zadymiony przedpokój.", "Pożar ograniczył się do urządzenia.", "Sprawdzamy zabudowę łazienki i sąsiednie pomieszczenie."],
 ["stolarnia", "prod", "praca", "3", "0", "Stolarnia", "Dym z instalacji odciągu trocin w stolarni.", "Operator widział iskry przy filtrze.", "Tli się pył w filtrze, zadymiona część hali.", "Obsługa zatrzymała linię, sprawdzamy przebieg odciągu.", "W przewodzie znaleźliśmy jeszcze jedno ognisko żaru."],
 ["zaklad", "prod", "praca", "3", "0", "Hala produkcyjna", "Pali się taśmociąg w hali produkcyjnej.", "Pracownicy wyszli przed bramę zakładu. Ochrona czeka przy wjeździe do strefy przemysłowej, podano punkt spotkania.", "Pożar taśmy przy napędzie, dym pod dachem hali.", "Kierownik zmiany potwierdził wyjście wszystkich pracowników.", "Sprawdzamy konstrukcję nad przenośnikiem."],
 ["aqua", "publiczny", "sport", "3", "0", "Kompleks sportowy", "Zadymienie sauny w kompleksie sportowym.", "Obsługa wyprowadza klientów ze strefy saun.", "Nadpalona okładzina za piecem, silne zadymienie kabiny.", "Personel potwierdził opuszczenie strefy przez klientów.", "Sprawdzamy przestrzeń za drewnianą okładziną."],
 ["pralnia", "prod", "praca", "2", "0", "Pralnia przemysłowa", "Pali się urządzenie w hali pralni.", "Dym widoczny przy wylocie wentylacji.", "Pożar wsadu suszarki przemysłowej, dym w części roboczej.", "Sprawdzamy kanał wyrzutowy i sąsiednie maszyny.", "Brak oznak przeniesienia ognia na składowaną bieliznę."],
 ["autobus", "transport", "kurs", "2", "0", "Autobus miejski", "W autobusie zapalił się powerbank pasażera.", "Kierowca zatrzymał autobus na przystanku przy wskazanym obiekcie, pasażerowie wychodzą.", "Nadpalony plecak na tylnym siedzeniu, pasażerowie wyszli.", "Sprawdzamy tapicerkę i podłogę przy siedzeniu.", "Temperatura baterii spada, pojazd pozostaje pod kontrolą przewoźnika."],
 ["dom", "dom", "zawsze", "2", "0", "Dom jednorodzinny", "Dym z nawiewów w domu jednorodzinnym.", "Na poddaszu słychać trzaski przy centrali rekuperacji.", "Pali się centrala wentylacyjna na poddaszu.", "Sprawdzamy przejścia kanałów przez strop.", "Ogień nie objął więźby, kontrolujemy izolację."],
 ["kompost", "odpady", "zawsze", "3", "0", "Kompostownia", "Dym z pryzmy odpadów zielonych na kompostowni.", "Pracownik zgłasza nagrzewanie się wnętrza pryzmy. Dojazd przez bramę zakładu, zgłaszający wskaże pryzmę.", "Żar w głębi pryzmy, prawdopodobne samozagrzanie materiału.", "Operator udostępnił ładowarkę do rozgarnięcia pryzmy.", "Po rozgarnięciu widoczne kolejne gorące miejsca."],
 ["galeria", "wypadek", "sklep", "2", "1", "Galeria handlowa", "Dłoń dziecka uwięziona w schodach ruchomych.", "Ochrona zatrzymała urządzenie i czeka przy wejściu.", "Dłoń przy dolnej płycie schodów, dziecko przytomne.", "Na miejscu jest serwisant, rodzic przy dziecku.", "Dłoń uwolniona, dziecko wymaga oceny medycznej."],
 ["beton", "wypadek", "praca", "3", "1", "Plac rozładunkowy", "Element betonowy przygniótł pracownika podczas rozładunku.", "Poszkodowany odpowiada na pytania. Zgłaszający czeka przy wjeździe na plac rozładunkowy.", "Noga przygnieciona prefabrykatem przy naczepie.", "Kierownik placu udostępnił sprzęt do podnoszenia ładunku.", "Pracownik uwolniony, przygotowujemy przekazanie medykom."],
 ["osiedle", "wypadek", "odbior", "2", "1", "Śmieciarka", "Pracownik uwięziony w mechanizmie śmieciarki.", "Kierowca zatrzymał zgniatarkę, mężczyzna przytomny.", "Przedramię zakleszczone przy tylnej części zabudowy.", "Przewoźnik przysłał pracownika serwisu.", "Ratownicy uwolnili rękę poszkodowanego."],
 ["przejazd", "kolej", "zawsze", "2", "0", "Przejazd kolejowy", "Samochód między zamkniętymi rogatkami na Pszczelej.", "Kierowca i pasażerowie wyszli z auta, adres wskazuje dojazd do przejazdu.", "Auto stoi na przejeździe, ludzie są poza torowiskiem.", "Ustalamy z dyżurnym ruchu sytuację na szlaku.", "Pojazd poza przejazdem, sprawdzamy uszkodzenia z obsługą kolei."],
 ["parking", "inne", "sklep", "1", "0", "Parking galerii", "Uszkodzony szlaban spadł na samochód przy wyjeździe.", "Ramię blokuje pas wyjazdowy.", "Ramię szlabanu opiera się o dach pojazdu, nikt nie ucierpiał.", "Ochrona kieruje samochody do innego wyjazdu.", "Ramię zabezpieczone, samochód opuścił pas wyjazdowy."],
 ["mieszkanie", "inne", "zawsze", "1", "1", "Mieszkanie", "Potrzebna pomoc w zdjęciu obrączki ze spuchniętego palca.", "Zgłaszający nie może sam zdjąć biżuterii.", "Potwierdzam obrzęk palca, obrączka uciska dłoń.", "Przygotowujemy sprzęt do usunięcia obrączki.", "Obrączka zdjęta, kończymy interwencję."],
 ["betoniarka", "droga", "praca", "3", "1", "Droga do zakładu", "Betonowóz przewrócił się przy wyjeździe z wytwórni.", "Z baku wycieka paliwo, kierowca poza kabiną.", "Pojazd na boku, wyciek przy poboczu, kierowca przytomny.", "Zabezpieczamy wyciek, jeden pas zajęty.", "Wyciek opanowany, do podniesienia pojazdu potrzebna pomoc drogowa."],
 ["blok", "inne", "zawsze", "1", "0", "Budynek wielorodzinny", "Ścieki cofają się do mieszkań na parterze.", "Zalane dwie łazienki i korytarz przy piwnicy.", "Niedrożny odpływ budynku, poziom ścieków rośnie.", "Administrator sprawdza instalację z ekipą kanalizacyjną.", "Napływ ustał, sprawdzamy pomieszczenia poniżej parteru."],
 ["gospodarstwo", "wypadek", "zboze", "3", "1", "Gospodarstwo rolne", "Noga rolnika uwięziona w podajniku ślimakowym.", "Maszyna stoi przy silosie, dojazd przez podwórze.", "Mężczyzna przytomny, noga zakleszczona w obudowie podajnika.", "Uzyskaliśmy dostęp do mechanizmu podajnika.", "Poszkodowany uwolniony, przygotowujemy go do transportu."],
 ["pole", "chem", "oprysk", "2", "0", "Pole uprawne", "Wyciek środka ochrony roślin z opryskiwacza na polu.", "Rolnik czeka przy wjeździe na pole, numer wskazuje dojazd.", "Uszkodzony przewód opryskiwacza, skażony fragment gruntu.", "Właściciel przekazał nazwę preparatu, sprawdzamy zasięg wycieku.", "Wyciek zatrzymany, ciecz nie dotarła do rowu."],
 ["gospodarstwo", "wypadek", "zawsze", "3", "1", "Posesja wiejska", "Nieprzytomna osoba w szambie na posesji.", "Rodzina widzi mężczyznę przez otwarty właz szamba.", "Jedna osoba wewnątrz zbiornika, utrudniony dostęp.", "Trwają działania ratownicze przy włazie.", "Poszkodowany wydobyty, prowadzimy działania medyczne."],
 ["gospodarstwo", "wypadek", "zboze", "2", "1", "Gospodarstwo rolne", "Przenośnik zbożowy przewrócił się przy załadunku.", "Konstrukcja spadła na przyczepę, jedna osoba ranna.", "Uszkodzona podpora, operator poza maszyną, uraz barku.", "Zabezpieczamy konstrukcję opartą o przyczepę.", "Nie ma innych osób pod przenośnikiem."],
 ["drewno", "sklad", "zawsze", "3", "0", "Plac składowy", "Dym ze składowanych zrębków drzewnych.", "Zgłaszający czeka przy drodze wjazdowej na plac. Wjazd od strony stolarni, pracownik wskaże skład.", "Tli się stos zrębków, zagrożona sąsiednia partia drewna.", "Oddzielamy palący się materiał od pozostałych zapasów.", "Kontrola temperatury wykazała żar przy spodzie stosu."],
 ["budowa", "bud", "budowa", "3", "1", "Budowa domu", "Zawalił się szalunek na budowie domu jednorodzinnego.", "Jeden z pracowników nie może wydostać się z wykopu, adres wskazuje dojazd.", "Fragment deskowania przygniótł nogę robotnika.", "Zabezpieczamy niestabilną część szalunku.", "Pracownik uwolniony, teren pozostaje wygrodzony."],
 ["umcs", "chem", "uczelnia", "2", "1", "Laboratorium UMCS", "Rozlano odczynnik w laboratorium chemicznym UMCS.", "Jedna osoba skarży się na pieczenie oczu, sala opuszczona. Pracownik wydziału wskaże wejście do laboratorium.", "Uszkodzone naczynie na stole laboratoryjnym, wyciek w jednej sali.", "Prowadzący przekazał kartę substancji, sprawdzamy korytarz.", "Poza laboratorium pomiary nie wykazały zagrożenia."],
 ["szpital", "inne", "zawsze", "2", "0", "Szpital", "Awaria instalacji tlenu medycznego na oddziale.", "Personel zgłasza spadek ciśnienia w części sal. Zgłaszający wskaże pawilon przy głównym wjeździe.", "Usterka na jednej kondygnacji, personel uruchomił zasilanie rezerwowe.", "Technicy szpitala sprawdzają odcinek instalacji.", "Oddział potwierdził ciągłość zasilania pacjentów w tlen."],
 ["bocznica", "kolej", "zawsze", "2", "0", "Bocznica kolejowa", "Wagon towarowy wykoleił się podczas manewrów na Tatarach.", "Pracownik kolei wskaże wjazd od Grygowej, adres jest punktem spotkania.", "Jeden wózek wagonu poza szynami, wagon stoi pionowo.", "Sprawdzamy ładunek wspólnie ze służbami kolejowymi.", "Nie ma wycieku, wagon pozostaje do dyspozycji kolei."],
 ["zuraw", "pomoc", "budowa", "3", "1", "Plac budowy", "Operator zasłabł w kabinie żurawia wieżowego.", "Brygadzista czeka przy wjeździe na budowę, podano punkt spotkania.", "Operator przytomny, nie jest w stanie samodzielnie zejść.", "Ratownicy dotarli do kabiny, przygotowują ewakuację.", "Operator sprowadzony na poziom placu budowy."],
 ["sklep", "chem", "sklep", "2", "0", "Sklep spożywczy", "Syczenie i nietypowy zapach przy ladzie chłodniczej.", "Kierownik wyprowadził klientów ze sklepu.", "Nieszczelność instalacji chłodniczej, sklep pusty.", "Serwis zlokalizował uszkodzenie na zapleczu.", "Po usunięciu nieszczelności powtarzamy pomiary."],
 ["piekarnia", "prod", "piekarnia", "2", "0", "Piekarnia", "Pali się piec przemysłowy w piekarni.", "Pracownik zgłasza dym nad linią wypieku.", "Pożar przy komorze wypiekowej, dym w hali.", "Sprawdzamy przewód odprowadzający spaliny.", "Ogień nie przeszedł na dach piekarni."],
 ["mieszkanie", "chem", "zawsze", "1", "0", "Mieszkanie", "Rozbito termometr rtęciowy w mieszkaniu.", "Na podłodze widoczne srebrne krople.", "Potwierdzam rozlaną rtęć w jednym pokoju.", "Sprawdzamy szczeliny podłogi przy listwie.", "Pozostałości zabezpieczone, kończymy kontrolę pomieszczenia."],
 ["mieszkanie", "chem", "zawsze", "2", "2", "Mieszkanie", "Dwie osoby kaszlą po zmieszaniu środków czystości.", "Zgłaszający wyszli z łazienki, ostry zapach w mieszkaniu.", "Źródło oparów w łazience, obie osoby poza lokalem.", "Sprawdzamy sąsiednie mieszkania i klatkę schodową.", "Po przewietrzeniu kończymy pomiary w lokalu."],
 ["mieszkanie", "inne", "zawsze", "2", "0", "Mieszkanie", "Słychać syk przy butli z tlenem medycznym w domu.", "Opiekun zgłasza nieszczelność przy reduktorze.", "Nieszczelność zestawu tlenowego, pacjent ma zapasowe źródło tlenu.", "Sprawdzamy pomieszczenie i kontaktujemy się z dostawcą.", "Zestaw zabezpieczony, opiekun potwierdził działanie urządzenia zapasowego."],
 ["las", "chem", "dzien", "2", "0", "Droga przy lesie", "Porzucone pojemniki z nieznaną cieczą przy lesie.", "Jeden pojemnik przecieka, świadek czeka przy podanym adresie i wskaże drogę do lasu.", "Trzy nieopisane kanistry przy leśnym dukcie, miejscowy wyciek.", "Sprawdzamy czy ciecz przedostała się do rowu.", "Pojemniki zabezpieczone, ustalamy odbiór odpadów."],
 ["zaklad", "chem", "praca", "3", "2", "Zakład przemysłowy", "Dwóch pracowników zasłabło podczas czyszczenia zbiornika.", "Jeden nadal w środku, drugi przy włazie. Na miejscu pokieruje ochrona, podano punkt spotkania.", "Podejrzenie zatrucia oparami, utrudniony dostęp do wnętrza.", "Ratownicy dotarli do drugiego pracownika.", "Obaj pracownicy poza zbiornikiem, trwa kontrola atmosfery w hali."]].map(([area,code,period,count,patients,site,brief,detail,recon,first,last],i)=>{
 const subtype=categories86[code],id=i+1;
 const services=({14:['police','rail'],17:['police','tow'],18:['waterworks'],20:['environment'],24:['building'],27:['rail'],34:['police','environment']})[id]||[];
 if(+patients&&id!==16)services.push('prm');
 return {id,area,subtype,type:subtype.startsWith('P -')?'P':'MZ',period,count:+count,patients:+patients,site,brief,detail,recon,first,last,services};
});
function time86(row,clock,weather=currentWeather){
 const h=clock.hour,m=clock.date.getMonth()+1,d=clock.date.getDay(),day=clock.phase==='Dzień';
 const dry=!/deszcz|burz|śnie|grad|ulew|marzn|wichur|wiatr|mżaw/i.test(weather?.condition||'');
 const works=day&&h>=6&&h<19&&d!==0;
 return !!({zawsze:true,dzien:day,praca:h>=6&&h<19&&d!==0,odbior:h>=6&&h<17&&d!==0,
  sport:h>=7&&h<22,kurs:h>=5&&h<23,sklep:h>=9&&h<21&&d!==0,
  budowa:works&&dry&&weather.temperature>0,zboze:day&&m>=7&&m<=10&&dry,
  oprysk:day&&m>=4&&m<=9&&dry&&weather.temperature>=8&&weather.temperature<=26,
  uczelnia:h>=8&&h<18&&d>=1&&d<=5&&m!==7&&m!==8,piekarnia:h<14||h>=21})[row.period];
}
function point86(row,urban){
 const streets=urban?areas86[row.area]:country86[row.area];
 if(!streets)return;
 for(let i=0,start=Math.floor(Math.random()*streets.length);i<streets.length;i++){
  const key=streets[(start+i)%streets.length],city=urban?'Lublin':key;
  if(!Object.hasOwn(locationsDatabase,city))continue;
  const rural=urban?null:PRG_ADDRESS_DATA[city];
  if(!urban&&!rural?.length)continue;
  let chosen=urban?null:outingPick(rural);
  if(!urban&&['pole','gospodarstwo','las'].includes(row.area)){
   // Wybieramy rozproszoną zabudowę jako punkt spotkania, nie środek pola.
   let least=Infinity;
   for(let j=0;j<10;j++){
    const r=outingPick(rural);
    let nearby=0;
    for(const a of rural){
     if(((a[2]-r[2])*111000)**2+((a[3]-r[3])*70000)**2<150**2)nearby++;
     if(nearby>=least)break;
    }
    if(nearby<least){chosen=r;least=nearby;}
   }
   if(least>12)continue;
  }
  const street=urban?key:prgAddress(chosen);
  const point=prgExact(city,street);
  if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng))continue;
  const jrg=getJRGForCoordinates(point.lat,point.lng);
  if(jrg&&cprPointFresh(city,street,point.lat,point.lng))return {...point,city,street,jrg};
 }
}
function install86(c,row,pt){
 const {site,brief,detail,subtype,type,id}=row;
 const desc=brief+' '+detail+(row.area==='gospodarstwo'?' Numer posesji wskazuje dojazd do gospodarstwa.':'');
 Object.assign(c,pt,dispatchLocation({site,subtype,desc},desc,'',''),{scenario:true,case86:id,type,subtype,desc,brief814:brief,recon814:row.recon,caller:generateRandomPolishCaller()});
}
function choose86(c,clock){
 const urban=c.city==='Lublin',poolData=urban?areas86:country86;
 const history=regional.recent86??=[];
 const pool=cases86.filter(r=>r.type===c.type&&poolData[r.area]&&time86(r,clock)&&!history.includes(r.id));
 while(pool.length){
  const row=pool.splice(Math.floor(Math.random()*pool.length),1)[0],pt=point86(row,urban);
  if(!pt||regional.lastPlace86===pt.city+'|'+pt.street)continue;
  regional.lastPlace86=pt.city+'|'+pt.street;
  install86(c,row,pt);history.push(row.id);if(history.length>8)history.shift();return true;
 }
 return false;
}
function case86(e){return cases86[e.case86-1];}
function force86(e,n){
 const missing=Math.max(0,case86(e).count-n);
 return {sufficient:missing===0,reason:missing?'Proszę o '+(missing===1?'jeszcze jeden zastęp':missing===2?'jeszcze dwa zastępy':'jeszcze trzy zastępy')+'.':'Siły i środki wystarczające.'};
}

// Kontekst jest przypisany do zastępu na konkretnej karcie, nigdy do całej zmiany.
function ospOnCard861(v){return /^\s*\.?\s*OSP\b/i.test(v.unitName||'')}
function known861(e,v){return v.notified861===e.id||spoke861(e,v)}
function spoke861(e,v){
 if(v.contact861===e.id)return true;
 if(v.phase!=='TRAVEL'||v.checked861===e.id)return false;
 v.checked861=e.id;
 // Również rozmowy z karty rozpoczętej przed aktualizacją.
 const line=radioVehicleLabel(v.id)+' ➔ ';
 if((e.radioLogs||[]).slice(-35).some(x=>x.includes(line)&&!x.includes(line+currentCountyCallsign))){
  v.contact861=e.id;return true;
 }
 return false;
}
function incoming861(e){
 return activeSupportVehicles(e).filter(x=>x.phase==='TRAVEL'&&!x.toPoint&&!x.staged&&!x.dutyOfficer);
}
function closeKnown861(e){
 const q=e.kdrQuestion;
 if(!q||!['osp','count','lift'].includes(q.key))return;
 const cars=incoming861(e).filter(x=>q.key==='osp'?ospOnCard861(x):q.key==='lift'?/^S[HD]/i.test(x.name):true);
 if(!cars.length||cars.every(v=>known861(e,v)))delete e.kdrQuestion;
}
function mentioned861(e,n){
 const names=[...new Set(activeSupportVehicles(e).filter(ospOnCard861).map(x=>x.unitName))];
 const padded=' '+n+' ';
 // Warianty nazwy w pytaniach o kontakt, np. „ze Świdnikiem Dużym”.
 const matches=name=>{
  const label=normalizeRadioText(ospRadioName({name}).slice(4));
  const parts=label.split(' ');
  return n.split(' ').some((_,i,words)=>parts.every((part,j)=>{
   const got=words[i+j];if(!got)return false;
   if(got===part)return true;
   if(part.length<3)return false;
   const stem=part.replace(/(ie|ki|a|y|e|i)$/,'');
   if(stem.length<2)return false;
   return got.startsWith(stem)&&/^(?:a|em|iem|ami|ie|owi|om|ym|ym[ia]|im|im[ia]|ej|ich|ych|u|ach|kiem|kim|ka|kami)$/.test(got.slice(stem.length));
  }));
 };
 return names.sort((a,b)=>b.length-a.length).find(name=>matches(name)||[ospRadioName({name}).slice(4),ospGenitive({name})].some(s=>s&&padded.includes(' '+normalizeRadioText(s)+' ')));
}
function eta861(v){
 const eta=driveETA(v);
 const parts=eta.match(/^(\d+):(\d+) min$/);
 if(!parts)return eta;
 const m=Number(parts[1]),s=Number(parts[2]);
 return [m?m+' min':'',s?s+' s':''].filter(Boolean).join(' ')||'kilka sekund';
}
function contact861(e,v,n){
 const name=mentioned861(e,n);
 if(!name)return '';
 const cars=activeSupportVehicles(e).filter(x=>x.unitName===name);
 const here=cars.some(x=>x.phase==='ONSITE'),rolling=cars.find(x=>x.phase==='TRAVEL');
 const label=ospRadioName({name});
 if(here&&!rolling)return label+' jest już na miejscu.';
 if(!rolling)return label+' jeszcze nie zgłosiła wyjazdu.';
 const talked=spoke861(e,rolling);
 rolling.notified861=e.id;
 const eta=eta861(rolling);
 return (talked?'Mamy z nimi łączność. ':'Przyjąłem. ')+label+(here?' jedzie drugim wozem, dojazd za ':' dojedzie za ')+eta+'.';
}
function proposal861(e,n){
 const lead=incidentLead(e);
 if(!lead||e.regionalTrip||e.plannedOuting||e.status!=='ACTIVE')return;
 if(!/drug|na dwa|na 2|dwoma|dwiema|dwa |2 |jeszcze|dodatko|doslac|dosylac|podeslac|poslac|podesylac/.test(n))return;
 if(/\b(?:nie moge|nie mam jak|nie wysylam|nie wysylaj|nie moga|nie wyjada|nie wyjedzie|nie maja|nie ma mozliwosci|nie dam rady)\b/.test(n))return;
 const name=mentioned861(e,n),cars=activeSupportVehicles(e).filter(x=>!x.dutyOfficer&&!x.toPoint&&!x.staged);

 const previous=e.proposal861;
 const follow=previous&&previous.lead===lead.id&&simClockSeconds-previous.at<600;
 const second=/\b(?:na (?:dwa|2|dwoch)|dwa wozy|dwoma|dwiema|dwa auta|2 (?:auta|wozy|zastepy)|drugi(?:m|ego)?|druga|drugim)\b/.test(n);
 if(!second&&!/jeszcze (?:jeden|jeden woz|1|jakis)|dodatkow\w* (?:woz|zastep|auto)|doslac|dosylac|podeslac|poslac|podesylac/.test(n))return;
 if(/osob|poszkod|rann|swiad|pasazer|kierowc|pacjent|karet|zrm|patrol|polic|lpr|hydrant|pietr|lokal|butl|wezy|prad|adres|pytani|meldun|minute|minut|powrot|zawroc|odwol|zwolni|przedyspon/.test(n))return;
 if(!/potrzeba|puszczac|brac|wyjazd na dwa|ma(?:ja|m|my)? (?:jeszcze |tez |tez im |ich )?(?:wyje|jecha|posla|wysla|dyspon|rusz|dosla|podje|jechac)|wyslac|wysylac|potrzeb|przyda|dysponowac|doslac|dosylac|podeslac|poslac|podesylac|chcesz|chcecie|moze (?:jechac|wyjechac)|moga wyjechac|mozliwosc wyjazdu|puscic|niech jada czy/.test(n)&&!(follow&&/^(?:a |to )?(?:ten |tym )?drug(?:i|im|iego)(?: tez)?$/.test(n)))return;
 if(!name&&/\bosp\b/.test(n)&&!second&&!/doslac|podeslac|poslac|wyslac|dodatko/.test(n))return;
 const source=name||(!/\bosp\b/.test(n)&&follow?previous.name:null);
 const same=source?cars.filter(v=>v.unitName===source):[];
 const label=source?ospRadioName({name:source}):'';
 e.proposal861={lead:lead.id,name:source||null,at:simClockSeconds};
 if(source&&same.length>1&&second)return label+' ma już dwa zastępy przy tym zdarzeniu. '+(same.some(v=>v.phase==='PREP')?'Trwa jeszcze alarmowanie.':same.some(v=>v.phase==='TRAVEL')?'Czekamy na dojazd.':'Oba są na miejscu.');
 if(e.closure||e.falseAlarmDetected||e.found83)return 'Nie, kolejnego zastępu już nie trzeba.';
 const gap=waterGap(e,true);
 if(gap)return 'Tak. '+waterRequest(e);
 if(e.contained||e.overhaul||e.finding)return 'Nie, mamy sytuację opanowaną. Wystarczymy na miejscu.';
 if(!e.reconReport)return 'Jeszcze rozpoznajemy. Za chwilę podam, czy trzeba kogoś dosłać.';
 const pending=reinforcementStatus(e);
 if(pending.startsWith('Nadal potrzebne')){
   if(/drabina|ciężki/.test(pending))return 'Potrzebuję konkretnego sprzętu. '+pending.split('.')[0]+'.';
   return 'Tak, podeślij jeszcze jeden zastęp.';
 }
 if(grassWork(e)){
  const need=grassStaff(e,cars);
  if(!need.sufficient)return need.teams===1?'Tak, niech wyjadą. Potrzebuję jeszcze jednego zastępu z tłumicami.':'Tak. '+need.reason;
 }else if(!evaluateTacticalForces({...e,vehicles:cars}).sufficient){
   const more=detailedSupport(e,cars);return /wystarcz|nie potrzeb/.test(more)?more:'Tak. '+more;
 }
 if(cars.some(v=>v.phase==='TRAVEL'||v.phase==='PREP')){
   if(second&&same.length===1&&same[0].phase==='TRAVEL')return 'Nie, wystarczy ten, który już jedzie. Drugi niech zostanie w remizie.';
   return 'Nie, po dojeździe zadysponowanych zastępów wystarczymy.';
 }
 return 'Nie, na miejscu mamy wystarczające siły.';
}

// 8.17. Parametry i progi służą wyłącznie symulacji.
const wxNames87={wiatr:'Silny wiatr',mroz:'Silny mróz',lod:'Gołoledź',snieg:'Opady śniegu',burza:'Burze',deszcz:'Intensywne opady deszczu'};
function gmina87(city){return city==='Lublin'?'Lublin':locationsDatabase[city]?.match(/^gm\. ([^,]+)/)?.[1]||city}
function gust87(d){const [lo,hi]=[[0,0],[70,90],[91,115],[116,150]][d];return lo+Math.floor(Math.random()*(hi-lo+1))}
function wxTime87(t){return (Math.floor(t/86400)>Math.floor(simClockSeconds/86400)?'jutro ':'')+formatGameTime(t)}
function wxHeader87(x){return wxNames87[x.kind]+' • '+x.degree+'. stopień'+(x.gust?' • porywy do '+x.gust+' km/h':'')+' • '+(x.zones.join(', ')||'Lublin i powiat lubelski')}
function notice87(x,msg){
 const text='Nr '+x.id+' • '+msg+' • '+wxHeader87(x);
 logToMainRadio('IMGW ➔ SKKM',text,'#ffb347',false,true);
 (x.changes??=[]).push(getSimulationTimeOnly()+' '+msg);
}
function wxStart87(kind,duration,degree){
 const selected=outingPick([['Niemce','Wólka'],['Garbów','Jastków'],['Konopnica','Lublin'],['Bełżyce','Borzechów'],['Bychawa','Krzczonów'],['Głusk','Jabłonna'],['Strzyżewice','Niedrzwica Duża'],['Lublin','Niemce'],['Wojciechów','Bełżyce'],['Zakrzew','Wysokie']]);
 const start=simClockSeconds+3600*(1+Math.floor(Math.random()*3));
 const x={id:regional.wxSeq87=(regional.wxSeq87||0)+1,kind,degree,local87:true,zones:selected.slice(0,degree===1?1:2),startGame:start,endGame:start+duration*60,durationMinutes:duration,
  gust:kind==='wiatr'?gust87(degree):0,review87:start-900,changes:[],next87:start+120,used87:[],count87:0};
 activeWeatherEpisode=x;
 notice87(x,'Ostrzeżenie od '+wxTime87(start)+' do '+wxTime87(x.endGame));
 return true;
}
function wxHere87(e,x=activeWeatherEpisode){
 return !!x?.started&&x.local87&&x.zones.includes(gmina87(e.city))&&simClockSeconds<x.endGame;
}
function windStop87(e){
 const x=activeWeatherEpisode;
 return !!(x?.started&&x.kind==='wiatr'&&x.gust>=70&&wxHere87(e,x));
}
function wxClosed87(x,cancel=false){
 if(!cancel&&x.kind==='wiatr'){
  const night=getSimulationClockParts().phase==='Noc';
  const morning=(Math.floor(simClockSeconds/86400)+(simClockSeconds%86400>=8*3600?1:0))*86400+7*3600;
  let due=night?Math.max(morning,simClockSeconds+1800):simClockSeconds+7200;
  for(let i=0;i<(night?x.degree+1:Math.min(2,x.degree));i++){
   const p=wxCard87(x,'tail',i?null:'tail');if(p)wxQueue87(p,due+i*720);
  }
 }
 if(cancel)notice87(x,'Ostrzeżenie odwołane');x.finished=simClockSeconds;x.cancelled=cancel;
 (regional.history87??=[]).unshift({...x,started:false});regional.history87.length=Math.min(12,regional.history87.length);
 activeWeatherEpisode=null;
 if(!cancel){
  currentWeather=getWeatherSnapshot(getSimulationClockParts().date);
  logToMainRadio('SKKM • Bilans pogodowy',wxHeader87(x)+'. '+wxBalance87(x).join(' • '),'#f5cb70',false,true);
 }
 updateWeatherDisplay(false);scheduleAutomaticWeatherChange();scheduleNextAutoCPR(false);
}
function review87(x,r=Math.random()){
 if(!x.started&&r<.10){wxClosed87(x,true);return}
 if(r<.43&&x.degree<3){
  x.degree++;if(x.gust)x.gust=gust87(x.degree);
  notice87(x,'Podwyższono stopień. Ważne do '+wxTime87(x.endGame));
 }else if(r<.74){
  x.endGame+=3600;x.durationMinutes+=60;notice87(x,'Przedłużono do '+wxTime87(x.endGame));
 }else if(x.started&&r>.91){notice87(x,'Zakończenie przed terminem');wxClosed87(x)}
}
function tickWeather87(x){
 const t=simClockSeconds;
 if(t>=x.endGame){wxClosed87(x);return}
 if(!x.started&&t<x.startGame&&t>=x.review87){delete x.review87;review87(x);return}
 if(t<x.startGame)return;
 if(!x.started){
  x.started=true;x.review87=t+Math.floor((x.endGame-t)/2);
  notice87(x,'Początek zjawiska, do '+wxTime87(x.endGame));
  scheduleNextAutoCPR(false);
 }else if(t>=x.review87){delete x.review87;review87(x);if(!activeWeatherEpisode)return}
 const temps={mroz:-8-3*x.degree,lod:-2,snieg:-3};
 if(currentWeather.alert87!==x.id||currentWeather.level87!==x.degree){
  currentWeather={...currentWeather,alert87:x.id,level87:x.degree,icon:({wiatr:'💨',mroz:'❄️',lod:'🧊',snieg:'🌨️'})[x.kind],
   condition:wxNames87[x.kind].toLowerCase()+(x.gust?' '+x.gust+' km/h':''),temperature:temps[x.kind]??currentWeather.temperature};
  updateWeatherDisplay(false);
 }
 if(x.degree>=2&&!x.aid87&&t>=x.startGame+1200&&x.count87>=2){
  x.aid87=true;
  const place=x.zones[0];
  operationalPhone('desk','Zarządzanie kryzysowe • '+place,'Uruchomiliśmy punkt pomocy dla mieszkańców. '+place+', '+(place==='Lublin'?'punkt miejski':'przy urzędzie gminy')+'. Możemy przyjąć osoby bez ogrzewania lub z uszkodzonych domów.',null,{topic:'aid87',zone87:place});
 }
 if(t<x.next87)return;
 const p=wxCard87(x);
 if(p&&wxQueue87(p,t))x.count87++;
 x.next87=t+(p?[0,1650,870,510][x.degree]+Math.floor(Math.random()*240):240);
}
function wxQueue87(p,due){
 const q=regional.follow813??=[];
 if(q.length>=12||!p)return false;
 q.push({due,expires:due+10800,day:Math.floor(due/86400),data:p});return true;
}
const wxCases87={
 tree:['Drzewo przewróciło się w poprzek drogi, brak przejazdu.','Drzewo blokuje oba pasy, nikt nie został przygnieciony.','Usuwamy pień, przejazd jeszcze zamknięty.','Jezdnia uprzątnięta, ruch przywrócony.'],
 wire:['Przerwany przewód zwisa nad wjazdem na posesję.','Przewód leży na ogrodzeniu, dostęp wygrodzony.','Czekamy na potwierdzenie odłączenia napięcia.','Teren pozostaje wygrodzony do kontroli przez energetyków.'],
 ad:['Nad chodnikiem wisi naderwany szyld, mocowania puszczają.','Reklama trzyma się na jednym uchwycie, zamknęliśmy chodnik.','Obsługa lokalu wskazała dostęp od zaplecza.','Strefę pod szyldem zabezpieczono, administrator na miejscu.'],
 chimney:['Komin pęka u podstawy, cegły spadają na podwórze.','Część komina przechylona nad wejściem, mieszkańcy wyszli.','Wyznaczyliśmy strefę wokół budynku.','Dostęp do zagrożonej części budynku pozostaje zamknięty.'],
 scaffold:['Rusztowanie odchodzi od elewacji przy remoncie budynku.','Poluzowane kotwy na górnym poziomie, przejście zamknięte.','Kierownik robót sprawdza mocowania z ekipą budowlaną.','Zabezpieczenie pozostaje pod nadzorem kierownika robót.'],
 roof:['Zerwana blacha z dachu domu, arkusze spadają na posesję.','Część połaci odkryta, wygrodziliśmy teren.','Ustalamy z właścicielem zakres zabezpieczenia dachu.','Zabezpieczyliśmy zagrożone dojście do domu.'],
 tail:['Mieszkaniec zauważył po kilku godzinach, że oderwała się część pokrycia dachu.','Zerwane mocowanie blachy nad wejściem, jedna połać odkryta.','Sprawdzamy pozostałe fragmenty poszycia.','Zabezpieczenie przekazujemy właścicielowi.'],
 tail2:['Po powrocie do domu właściciel zauważył przewrócone drzewo na garażu.','Drzewo oparte o dach garażu, nikogo w środku.','Sprawdzamy uszkodzenia konstrukcji.','Dostęp do garażu zabezpieczony.'],
 power:['Uszkodzona linia zasilająca, kilka ulic bez prądu.','Uszkodzony słup, przewody zwisają nad drogą.','Energetycy ustalają zakres awarii w okolicy.','Teren przy słupie zabezpieczony.'],
 heater:['Pali się wyposażenie pokoju przy przenośnym ogrzewaczu używanym po zaniku prądu.','Pożar przy piecyku zastępczym, mieszkańcy wyszli.','Sprawdzamy ściany i pomieszczenia obok.','Ogień nie przeszedł na strop, trwa kontrola.'],
 truck:['Ciężarówka zablokowała oblodzony podjazd, auta nie mogą przejechać.','Zestaw stoi w poprzek wzniesienia, nie ma osób rannych.','Oczekujemy na sprzęt zarządcy drogi.','Wznowiono przejazd jednym pasem.'],
 slip:['Auto zsunęło się z jezdni do rowu, kierowca poza pojazdem.','Samochód w rowie, kierujący bez obrażeń.','Zabezpieczamy miejsce do przyjazdu pomocy drogowej.','Jeden pas przejezdny.'],
 ledge:['Nawis śnieżny nad wejściem do budynku, fragment spadł na chodnik.','Zagrożone wejście wygrodzone, wyznaczono drugie dojście.','Sprawdzamy sąsiednie fragmenty dachu.','Wejście pozostaje pod nadzorem zarządcy.'],
 icicle:['Duże sople spadają z okapu nad wejściem do budynku.','Odłamki lodu na chodniku, przejście zamknięte.','Zabezpieczamy strefę pod okapem.','Administrator przejął zabezpieczenie chodnika.'],
 human:['Pod człowiekiem załamał się lód na Zalewie Zemborzyckim. Świadek czeka od strony Krężnickiej.','Jedna osoba w przeręblu, świadek wskazał miejsce.','Ratownicy dotarli do poszkodowanego.','Osoba na brzegu, trwa udzielanie pomocy.'],
 dog:['Pies wpadł do przerębla na Zalewie Zemborzyckim. Dojazd od Krężnickiej.','Zwierzę w wodzie przy krawędzi lodu.','Ratownicy dotarli do zwierzęcia.','Pies na brzegu, właściciel na miejscu.'],
 snow:['Obciążony śniegiem konar złamał się i zawisł nad drogą.','Konar blokuje przejazd przy posesji.','Zabezpieczamy miejsce pod drzewem.','Usunięto zagrożenie nad jezdnią.'],
 burst:['W budynku pękła zamarznięta rura, woda zalewa piwnicę.','Pęknięty przewód przy wejściu do budynku.','Administrator zamknął dopływ, sprawdzamy piwnicę.','Woda nie napływa, kończymy działania.']
};
const wxLists87={wiatr:['tree','wire','ad','chimney','scaffold','roof','power'],mroz:['burst','icicle','power','human','dog'],lod:['truck','slip','icicle'],snieg:['ledge','snow','power','truck'],tail:['tail','tail2']};
function wxCard87(x,kind=x.kind,force,cityOnly){
 const pool=wxLists87[kind]||[];
 const possible=pool.filter(k=>k!==x.last87&&(!['human','dog'].includes(k)||!x.ice87&&x.zones.includes('Lublin')&&getSimulationClockParts().phase==='Dzień'));
 const k=force||outingPick(possible.length?possible:pool);
 if(!k)return;
 const water=k==='human'||k==='dog';
 const urban=['Lublin','Bełżyce','Bychawa','Niemce','Garbów','Jastków','Wólka','Świdnik Duży','Konopnica','Turka','Jabłonna','Krzczonów','Wojciechów','Borzechów','Zakrzew','Wysokie','Strzyżewice','Niedrzwica Duża','Prawiedniki'];
 const towns=Object.keys(PRG_ADDRESS_DATA).filter(city=>locationsDatabase[city]&&x.zones.includes(gmina87(city))&&(!cityOnly||city===cityOnly)&&(!water||city==='Lublin')&&(!['ad','scaffold'].includes(k)||urban.includes(city))&&PRG_ADDRESS_DATA[city].length);
 for(let i=0;i<20&&towns.length;i++){
  const city=towns[(Math.floor(Math.random()*towns.length)+i)%towns.length],rows=PRG_ADDRESS_DATA[city];
  let street=water?'Krężnicka 3':prgAddress(rows[(Math.floor(Math.random()*rows.length)+i)%rows.length]);
  if(city==='Lublin'&&k==='truck')street=outingPick(['Filaretów 44','Jana Pawła II 19','Pana Balcera 12']);
  if(city==='Lublin'&&k==='ad')street=outingPick(['Lipowa 13','Al. Wincentego Witosa 32','Władysława Orkana 4']);
  const point=prgExact(city,street),key=city+'|'+street;
  if(!point||!getJRGForCoordinates(point.lat,point.lng)||x.used87.includes(key)||events.some(e=>e.status==='ACTIVE'&&e.city===city&&e.street===street))continue;
  x.used87.push(key);x.last87=k;if(water)x.ice87=true;
  const subtype=({dog:'MZ - Zwierzęta',human:'MZ - Wodne',heater:'P - Obiekty mieszkalne',slip:'MZ - Drogowe',truck:'MZ - Drogowe',scaffold:'MZ - Budowlane',chimney:'MZ - Budowlane'})[k]||'MZ - Atmosferyczne';
  const desc=wxCases87[k][0]+(k==='truck'?' Zgłaszający wskazuje punkt dojazdu do wzniesienia.':'');
  return {...point,city,street,subtype,desc,type:k==='heater'?'P':'MZ',caller:generateRandomPolishCaller(),scenario:true,dispatchKind:'weather87',wx87:x.id,issue87:k,recon814:wxCases87[k][1],...dispatchLocation({desc,subtype},desc,'','')};
 }
}
function wxBalance87(x){
 const rows=new Map(x.zones.map(z=>[z,{n:0,open:0,roof:0,trips:0}]));
 for(const e of events)if(e.wx87===x.id&&!e.merged8){
  const z=gmina87(e.city);if(!rows.has(z))rows.set(z,{n:0,open:0,roof:0,trips:0});
  const a=rows.get(z);a.n++;if(e.status==='ACTIVE')a.open++;
  if(['tail','roof'].includes(e.issue87)||/uszkodz.*dach|zerw.*dach/i.test(e.desc))a.roof++;
  a.trips+=e.vehicles.filter(v=>!v.awaitAlarm&&!v.refusalReason&&!v.cancelledDispatch&&v.phase!=='PREP'&&!gearKind(v)).length;
 }
 return [...rows].map(([z,a])=>z+' — interwencje '+a.n+', w toku '+a.open+', dachy '+a.roof+', wyjazdy '+a.trips);
}
function weatherPanel87(){
 const d=extraDialog('Ostrzeżenia i bilans interwencji • symulacja',680);
 extraButton(d,'Zamknij',()=>d.remove());
 const pre=pre8(d,'');
 const refresh=()=>{
  const text=[activeWeatherEpisode,...(regional.history87||[])].filter(x=>x?.zones).map(x=>
    [wxHeader87(x),x.cancelled?'Odwołane':(x.finished?'Zakończone':x.started?'W trakcie':'Prognoza')+' • '+formatGameTime(x.startGame)+' – '+formatGameTime(x.finished||x.endGame),
     ...(x.changes||[]),...wxBalance87(x)].join('\n')).join('\n\n');
  if(pre.textContent!==text)pre.textContent=text||'Brak ostrzeżeń na zmianie.';
 };refresh();const timer=setInterval(()=>d.isConnected?refresh():clearInterval(timer),1500);
}

function cargo87(v){return !!v&&(v.cargo87||/^\s*S[LCM]?Kw\b/i.test(v.name||''))}
function pickCargo87(e){
 const pool=[];
 for(const u of unitsPSP){
  const base=unitExactLocations[u.name];if(!base)continue;
  for(const car of u.vehicles)if(cargo87(car)&&ospExtraAvailable(car)&&(!staffLimit(u.name)||staffFree(u.name)>=Number(car.obsada||2)))
    pool.push({u,car,km:haversineKm(base.lat,base.lng,e.lat,e.lng)});
 }
 return pool.sort((a,b)=>a.km-b.km)[0];
}
function cargoLoad87(e){
 return e.load87||(/dach|wichur|rusztowan|blach/i.test(e.desc)?'plandeki i linki':currentWeather.temperature<0?'koce i ciepłe napoje':e.type==='P'?'węże i zapas sprzętu gaśniczego':'oświetlenie i sprzęt logistyczny');
}
function commandStatus87(e){
 if(!e.reconReport)return 'Trwa rozpoznanie.';
 if(e.falseAlarmDetected)return 'Zagrożenia nie potwierdzono.';
 const situation=e.contained?'Sytuacja opanowana.':e.developmentReport||e.steps?.lines?.[e.steps.next-1]||e.recon814||String(e.reconReport).split('. ').find(x=>x.length>18)||e.desc;
 const info=String(situation).split('. ')[0].replace(/[.!]+$/,'');
 const count=atScene(e).filter(x=>!cargo87(x)&&!x.dutyOfficer&&x.id!=='300[L]95').length;
 const word=count===1?'zastęp':count%10>=2&&count%10<=4&&!(count%100>=12&&count%100<=14)?'zastępy':'zastępów';
 return [info+'.',count?'Na miejscu '+count+' '+word+'.':'',peopleReport(e)].filter(Boolean).join(' ');
}
function candidate87(e){
 const old=incidentLead(e);
 return atScene(e).filter(v=>v!==old&&!cargo87(v)&&!v.reliefFor&&!v.sector&&!v.staged&&!v.dutyOfficer&&!v.specialistKind&&(!old||ospOnCard861(old)||!ospOnCard861(v))).sort((a,b)=>getCommandRank(b,e)-getCommandRank(a,e)||(b.onsiteSinceGame||0)-(a.onsiteSinceGame||0))[0];
}
function changeLead87(e){
 const v=candidate87(e),old=incidentLead(e);
 if(!old||!v||!e.reconReport||e.closure||e.awaitingProvince||simClockSeconds-(e.commandStart87??old.onsiteSinceGame??simClockSeconds)<21600)throw Error('Podmiana wymaga 6 godzin dowodzenia i drugiego dowódcy na miejscu.');
 actionReport(e,'Przekazuję dowodzenie do '+movementRadioLabel(v)+'.',old);
 updateIncidentCommand(e,v,true);
 log8(e,'Podmiana KDR',old.id+' → '+v.id);
}
function command87(e){
 const lead=incidentLead(e);
 if(!lead||e.type==='PZR'||e.regionalTrip||e.plannedOuting||e.status!=='ACTIVE')return;
 e.commandStart87??=lead.onsiteSinceGame??simClockSeconds;
 if(!e.reconReport||e.closure||e.awaitingProvince)return;
 if((e.falseAlarmDetected||e.finding||e.contained)&&e.serviceLog?.some(r=>!r.end&&!r.arrival))standDown87(e);
 if(e.falseAlarmDetected)return;
 const on=atScene(e),age=simClockSeconds-(e.firstCommand87??=lead.onsiteSinceGame??simClockSeconds);
 if(!e.reliefNotice87&&simClockSeconds-e.commandStart87>=21600&&candidate87(e)){
  e.reliefNotice87=true;actionReport(e,'Proszę o zorganizowanie podmiany. Dowodzenie może przejąć '+movementRadioLabel(candidate87(e))+'.');
 }
 if(!e.logisticRequest87&&!e.cargoDelivered87&&!e.contained&&((age>=14400&&on.length>=3)||(age>=1800&&['roof','tail'].includes(e.issue87)))&&!activeSupportVehicles(e).some(cargo87)){
  e.logisticRequest87=true;e.load87=cargoLoad87(e);actionReport(e,'Podeślij samochód kwatermistrzowski. Potrzebne będą '+e.load87+'.');
 }
 const lift=on.filter(v=>/^S[HD]/i.test(v.name));
 if(windStop87(e)&&lift.length){
  if(!e.liftHold87){e.liftHold87=true;actionReport(e,'Wstrzymuję pracę na wysokości. Przy tych porywach nie rozstawimy sprzętu. Zabezpieczamy teren z dołu.');}
 }else if(e.liftHold87){
  delete e.liftHold87;if(lift.length)actionReport(e,'Wiatr osłabł. Sprawdzamy ponownie warunki rozstawienia sprzętu.');
 }
 if(!e.frostChecked87&&!e.waterChecked&&!e.waterSupply&&!e.intake83&&e.type==='P'&&buildingFire(e)&&!e.contained&&!grassWork(e)&&!e.overhaul&&currentWeather.temperature<=-8&&(!activeWeatherEpisode?.local87||wxHere87(e))){
  e.frostChecked87=true;
  if(Math.random()<.35){
   e.waterChecked=true;e.waterSupply={need:2,before:on.map(v=>v.id)};
   e.intake83='Hydrant przy budynku zamarznięty. Sprawdzamy kolejny punkt poboru.';
   actionReport(e,e.intake83+' '+waterRequest(e));
  }
 }
 if(e.contained&&!e.withdraw87&&!e.developmentReport&&!e.reinforcement&&e.vehicles.some(v=>v.phase==='TRAVEL'&&/^GCBA/.test(v.name))&&!suggestedGroup(e)&&!waterGap(e)&&!e.people?.critical&&!e.people?.dead&&!e.overhaul){
  const spare=activeSupportVehicles(e).find(v=>v.phase==='TRAVEL'&&!v.staged&&!v.toPoint&&!v.gear&&!v.specialistKind&&!v.dutyOfficer&&!v.reliefFor&&!v.roadStop&&/^GCBA/.test(v.name)&&unitExactLocations[v.unitName]);
  if(spare&&known861(e,spare)&&on.some(v=>/^G(C|L)?BA/.test(v.name))&&evaluateTacticalForces({...e,vehicles:on}).sufficient){
   e.withdraw87=spare.id;e.enRouteReleaseChecked=true;
   actionReport(e,'Siły wystarczą. Zawracam '+label88(spare)+' do jednostki.');
   releaseCrew(e,spare);
   if(spare.phase==='RETURN')incidentUpdate(e,spare,'Przyjąłem, zawracamy.',radioVehicleLabel(lead.id),true);
  }
 }
}
function standDown87(e){
 if(e.people?.injured||e.people?.dead||e.people?.critical||e.inquiry||e.story&&!e.story.result||nightLanding(e)||e.monitor8?.confirmed||e.closed83)return;
 const af=e.falseAlarmDetected||e.finding&&/brak zagro|nie stwierdz|nie potwierdz/.test(normalizeRadioText(e.finding.report));
 if(!af&&(!e.contained||e.type!=='P'||!grassWork(e)))return;
 const clear=af?['police','road','tow','municipal','building','generator','bags','wopr','forest']:['municipal','bags','generator'];
 for(const row of e.serviceLog||[]){
  const k=row.key;
  if(!clear.includes(k)||!e.services?.[k]||row.arrival||row.end||e.serviceArrivals?.[k]||serviceLeft(row)<=0||(!af&&neededServices({...e,services:{...e.services,[k]:false}}).includes(k)))continue;
  row.end=getSimulationTimeOnly();row.result='Odwołano przez KDR';e.services[k]=false;
  (e.cancelled87??={})[k]=row.end;
  if(e.kdrQuestion?.key===k)delete e.kdrQuestion;
  e.requestedServices=e.requestedServices?.filter(s=>s!==k)||[];
  e.aiFollowups=e.aiFollowups?.filter(a=>a.service!==k)||[];
  const title={police:'patrol Policji',road:'zarządcę drogi',tow:'pomoc drogową',municipal:'Straż Miejską',building:'nadzór budowlany',generator:'agregat z gminy',bags:'transport worków',wopr:'WOPR',forest:'Straż Leśną'};
  actionReport(e,'998, odwołuję '+title[k]+'. Na miejscu poradzimy sobie sami.');
  log8(e,'KDR','Odwołano • '+serviceTypes[k][0]);
  e.revision=(e.revision||0)+1;
 }
}
const wxServices87={human:['prm','wopr'],dog:['wopr'],truck:['road','police'],power:['energy'],wire:['energy'],scaffold:['building'],chimney:['building'],heater:['prm','police']};
function heightPaused87(e){return e.liftHold87&&windStop87(e)&&e.type==='MZ'&&/dach|drabin|wysoko|ruszt|sopl|nawis|komin|reklam|szyld|blach/i.test(e.desc)}

// 8.18 • Ruch radiowy stanowiska i zastępów
const recent88=new Map(),air88=[];
function vary88(key,choices){
 const old=recent88.get(key)||[], pool=[...new Set(choices.filter(Boolean))];
 if(!pool.length)return '';
 let left=pool.filter(x=>!old.includes(x));
 if(!left.length)left=pool.filter(x=>x!==old.at(-1));
 const item=outingPick(left.length?left:pool);
 recent88.set(key,[...old,item].slice(-Math.min(3,Math.max(1,pool.length-1))));
 return item;
}
function busy88(){
 return !!(activeWeatherEpisode?.started&&['wiatr','burza'].includes(activeWeatherEpisode.kind))||air88.filter(t=>Date.now()-t<30000).length>=6||pendingRadioCalls?.get('main')?.items.length>=3;
}
function code88(v){return movementRadioLabel(v).replace('[L]','-')}
function label88(v){
 if(!v)return currentCountyCallsign;
 const u=unitsOSP.find(u=>u.name===v.unitName||!v.unitName&&u.vehicles.some(x=>x.id===v.id));
 return u?ospRadioName(u):code88(v);
}
function sk88(name){return outingPick(['Lublin 98','Lublin 998'])+', '+name+', '}
function list88(group){
 const names=[];
 for(const v of group){
  const name=label88(v);
  if(names.includes(name))continue;
  const count=group.filter(x=>label88(x)===name).length;
  names.push(count>1?name+' ('+count+' zast.)':name);
 }
 return names.length>1?names.slice(0,-1).join(', ')+' i '+names.at(-1):names[0];
}
function alarmHold88(e,v){
 if(!v.digitexSent||v.eremizaInformed||v.brief88||v.awaitAlarm||v.phase!=='PREP'||v.prepTime>Math.max(1,v.askAt88||1))return false;
 const unit=unitsOSP.find(u=>u.name===v.unitName);if(!unit)return false;
 if(!v.confirmedOspCrew){
  const reason=v.alert83?.refusal||getOspTurnoutRefusal(unit,v);
  if(reason){(v.alert83??={}).refusal=reason;return false}
  v.confirmedOspCrew=true;
 }
 const other=e.vehicles.find(x=>x.unitName===v.unitName&&x.phase==='PREP'&&x.wait88&&!x.eremizaInformed);
 if(!other||other===v&&simClockSeconds>=v.wait88){
  v.wait88=simClockSeconds+420;
  const who=ospRadioName(unit);
  if(!v.sirenMode882)v.sirenMode882=Math.random()<.5?'call':'direct';
  const station=outingPick(['Lublin 998','Lublin 98']);
  if(v.place88||v.nature88)ospDispatchSay({v},station+', '+who+', '+(v.place88?'podaj jeszcze rodzaj zdarzenia.':'podaj jeszcze adres.'));
  else if(v.sirenMode882==='call')ospDispatchSay({v},vary88('sirenCall'+who,[station+' dla '+who+'.',station+', zgłoś się dla '+ospGenitive(unit)+'.']));
  else ospDispatchSay({v},'Lublin 998, '+who+', załączyłeś mi alarmowanie, słucham dyspozycji.');
 }
 return true;
}
function verifyNumber88(e,v){
 if(!v.eremizaInformed||v.numberAsked88||!v.address88||e.search&&!e.search.fixed||e.highway)return;
 const old=normalizeRadioText(v.address88).match(/\b(\d+[a-z]?)$/)?.[1],now=normalizeRadioText(e.street).match(/\b(\d+[a-z]?)$/)?.[1];
 if(!old||!now||old===now||e.vehicles.some(x=>x.unitName===v.unitName&&x.numberAsked88===now))return;
 v.numberAsked88=now;v.check88=true;
 ospDispatchSay({v},sk88(label88(v))+'w E-Remizie mamy numer '+old+', na karcie '+now+'. Potwierdź numer posesji.');
}
function briefReply88(raw,channel,ctx){
 const n=normalizeRadioText(raw);
 if(!n||/odwol|zawroc|anuluj|wstrzymaj|wszystk|przedyspon|status|obsad|zostancie|powrot|nasluch|^pa |^jrg |^do wszystkich|^za \d+ minut/.test(n))return;
 const pairs=[];
 for(const e of events)if(e.status==='ACTIVE'&&(!channel||channel===e))
  for(const v of e.vehicles)if(!v.awaitAlarm&&!v.detachedReturn&&(v.wait88&&v.phase==='PREP'&&!v.eremizaInformed||v.check88&&['PREP','TRAVEL'].includes(v.phase)))pairs.push({e,v});
 if(!pairs.length)return;
 const explicit=explicitGroupTargets(raw),last=radioLastSender.get(channel?'event:'+channel.id:'main')?.id;
 if(explicit.length>1)return;
 const pair=explicit.length?pairs.find(p=>p.v.id===explicit[0].vehicle.id||p.v.unitName===explicit[0].unit.name)||pairs.find(p=>p.v.id===last&&normalizeRadioText(getTownBaseName(p.e.city))===normalizeRadioText(ospRadioName(explicit[0].unit).slice(4))&&/\d/.test(n)&&!n.startsWith('osp ')):pairs.find(p=>p.v.id===last)||pairs.find(p=>p.v.id===ctx?.last&&ctx.until>Date.now())||(!last&&pairs.length===1?pairs[0]:null);
 if(!pair)return;
 const {v,e}=pair,unit=unitsOSP.find(x=>x.name===v.unitName);
 if(!unit)return;
 const reply=msg=>{
  if(channel){if(typeof dispatchLine==='function')dispatchLine(channel,currentCountyCallsign,radioVehicleLabel(v.id),raw,true);incidentUpdate(e,v,msg,currentCountyCallsign,true)}
  else{logToMainRadio(currentCountyCallsign+' ➔ '+v.id,raw.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),'#00ffff',true,true);ospDispatchSay({v},msg)}
  return {last:v.id,event:e.id,until:Date.now()+120000};
 };
 const body=n.replace(/^(?:lublin )?(?:998|98) /,'').replace(/^\d{3} (?:l )?\d{2} /,'');
 const has=t=>t&&(' '+body+' ').includes(' '+t+' ');
 const st=streetNorm(e.street),road=st.replace(/(?:^| )\d+[a-z]?$/,'').trim(),num=st.match(/\b(\d+[a-z]?)$/)?.[1];
 const place=has(normalizeRadioText(getTownBaseName(e.city)))||has(road)||has(st);
 const spoken=body.match(/\b\d+[a-z]?\b/)?.[0];
 const nature=/pozar|pali|palac|dym|zadym|wypad|koliz|traw|drzew|gaz|wod|zalani|zalana|zalewa|plam|olej|pomoc|zrm|zabezpiec|wiatr|dach|owad|szersz|kot|pies|otwar|alarm|monitor|sadzy|komin|smiet|zwierz|przewod|konar|wyciek|poszuk|zderz|potrac|auto|samoch|plonie|karambol|pojazd|gniazd|ratown|zwarcie|czad|przer[eę]bl/.test(body);
 if(v.check88){
  if(spoken&&spoken!==num)return reply('Na karcie widzę '+num+'. Sprawdź numer i popraw kartę, jeśli trzeba.');
  if(!spoken&&!/potwierdzam|zgodnie z karta|jak w karcie/.test(body))return reply('Potwierdź numer z karty, '+num+'.');
  delete v.check88;return reply('Przyjąłem, numer '+num+'.');
 }
 if(!v.place88&&!v.nature88&&(radioAck(raw)||/^(?:zglaszam(?: sie)?|slucham|nadaj|nadawaj|mow|jestem)$/.test(body))){
  v.wait88=simClockSeconds+420;
  return reply('Słucham dyspozycji.');
 }
 if(num&&spoken&&spoken!==num&&!has(st))return reply('Sprawdź numer posesji i powtórz adres.');
 if(place||e.search&&!e.search.fixed&&/dojazd|kierun|okol|rejon/.test(body))v.place88=true;
 if(nature||place&&body.replace(normalizeRadioText(ospRadioName(unit)),'').replace(st,'').replace(normalizeRadioText(e.city),'').replace(/\b(ul|ulica|jedzcie|wyjazd|osp|numer|do|na|srednim|ciezkim)\b/g,'').trim().length>4)v.nature88=true;
 v.wait88=simClockSeconds+420;
 if(!v.place88||!v.nature88)return reply(v.place88?'Adres przyjąłem, co tam mamy?':v.nature88?'Przyjąłem. Podaj jeszcze lokalizację.':'Słucham dyspozycji.');
 for(const car of e.vehicles)if(car.unitName===v.unitName&&car.phase==='PREP'&&car.digitexSent&&!car.awaitAlarm){car.brief88=true;delete car.wait88;car.askedPrep6=true;car.deskNote5=raw.slice(0,200)}
 return reply(vary88('received',['Przyjąłem dyspozycję.','Zrozumiałem, przygotowujemy wyjazd.','Przyjąłem, za chwilę ruszamy.']));
}
function arrival88(e,group){
 if(!group.length)return;
 const lead=group.find(v=>v.id===e.kdrVehicleId)||group[0],name=list88([lead,...group.filter(v=>v!==lead)]);
 const options=['na miejscu.','dojechaliśmy.'];
 if(!e.reconReport&&e.recognitionPending)options.push('na miejscu, rozpoznanie.','dojazd, przystępujemy do rozpoznania.');
 if(!busy88()&&e.city&&!e.search)options.push('na miejscu, '+getSafePlace(e)+'.');
 logToMainRadio(lead.id+' ➔ '+currentCountyCallsign,sk88(name)+vary88('arrival',options),'#ffa500',true,true);
}
function routeTalk88(e){
 if(pauseRadio89('main')||pauseRadio89('event:'+e.id))return;
 // Wczytana zmiana może jeszcze mieć zaplanowaną starą rozmowę o kierunkach.
 delete e.dialog88;
 if(e.status!=='ACTIVE'||e.plannedOuting||e.regionalTrip||e.type==='PZR'||e.search&&!e.search.fixed||e.falseAlarmDetected||e.closure)return;
 const on=atScene(e),lead=incidentLead(e);
 const rolling=incoming861(e).filter(x=>!x.roadStop&&!x.check88&&x.travelTime>=4&&!x.pending83&&!x.reliefFor&&!cargo87(x));
 const engine=x=>/^G(?:L|C)?BA/i.test(x.name)&&!x.sector&&!x.gear&&!x.specialistKind;
 const entry=e.entry||'';
 const lift=activeSupportVehicles(e).find(x=>/^S[HD]/i.test(x.name)&&!x.staged&&!x.toPoint);
 const water=e.type==='P'&&!e.contained&&!e.overhaul&&!grassWork(e)&&!waterGap(e)&&/wydajność wystarczająca/.test(e.intake83||'')&&!/zamarz|niesprawn|brak wody/i.test(e.intake83);
 function send(a,b,msg){
  if(e.radioReady83||lead)incidentUpdate(e,a,msg,radioVehicleLabel(b.id),true);
  else logToMainRadio(radioVehicleLabel(a.id)+' ➔ '+radioVehicleLabel(b.id),msg,'#ffd265',true,true);
 }
 const turn=e.peer883;
 if(turn){
  if(simClockSeconds<turn.at)return;
  delete e.peer883;
  const from=e.vehicles.find(x=>x.id===turn.from),to=e.vehicles.find(x=>x.id===turn.to);
  if(![from,to].every(x=>x&&['TRAVEL','ONSITE'].includes(x.phase)&&!x.detachedReturn&&!x.staged&&!x.toPoint&&!x.roadStop))return;
  if(turn.kind==='entry'&&(lead!==from||to.phase!=='TRAVEL'||turn.entry!==entry))return;
  if(turn.kind==='water'&&(!water||lead!==to)||turn.kind==='park'&&(!lift||windStop87(e)||lead!==to))return;
  if(turn.kind==='block'&&!regional.roads?.some(r=>r.id===turn.road&&r.until>simClockSeconds))return;
  send(from,to,turn.reply);
  return;
 }
 if(e.nextPeer883>simClockSeconds)return;
 const used=e.talk883||{};
 function talk(kind,a,b,msg,reply,road){
  e.talk883=used;used[kind]=true;e.nextPeer883=simClockSeconds+180;
  send(a,b,code88(b)+', '+code88(a)+', '+msg);
  e.peer883={kind,from:b.id,to:a.id,at:simClockSeconds+24,reply,entry,road:road||null};
 }
 if(!used.block&&rolling.length>1){
  for(const r of regional.roads||[]){
   if(![0,3].includes(r.kind)||r.until<=simClockSeconds+24)continue;
   const a=rolling.find(x=>x.trafficSeen?.[r.id+'T']);
   if(!a)continue;
   const b=rolling.find(x=>x.unitName!==a.unitName&&!x.trafficSeen?.[r.id+'T']&&x.travelGeometry?.length>1&&roadHits(x.travelGeometry.slice(Math.max(0,Math.floor((1-x.travelTime/Math.max(1,x.baseRouteSeconds))*(x.travelGeometry.length-1)))),r));
   if(b)return talk('block',a,b,'nie przejedziecie tędy, '+trafficKinds[r.kind][0].toLowerCase()+'.','Przyjąłem, sprawdzamy objazd.',r.id);
  }
 }
 if(!lead||e.kdrQuestion||!e.radioReady83&&!e.firstArrived)return;
 if(entry&&!used.entry){
  const osp=rolling.find(x=>ospOnCard861(x)&&x.unitName!==lead.unitName&&!x.access6);
  if(osp)return talk('entry',osp,lead,vary88('askEntry',['którędy wjechać?','gdzie jest wjazd?','którą bramą wjeżdżamy?']),'Wjazd od strony '+String(entry).replace(/[<>]/g,'')+'.');
 }
 if(!e.reconReport||busy88())return;
 if(lift&&!used.park&&!windStop87(e)&&lift.phase!=='ONSITE'&&engine(lead)){
  const car=rolling.find(x=>engine(x)&&x.travelTime<=20&&x.travelTime<lift.travelTime);
  if(car)return talk('park',lead,car,vary88('park',['stań za mną, zostaw miejsce dla '+(/SH/i.test(lift.name)?'podnośnika.':'drabiny.'),'zostaw wolny wjazd dla '+(/SH/i.test(lift.name)?'podnośnika.':'drabiny.')]),'Przyjąłem.');
 }
 if(water&&!used.water){
  const first=on.find(engine),other=on.find(x=>x!==first&&x!==lead&&engine(x));
  if(first&&other)return talk('water',lead,other,first===lead?'podepnij się pod hydrant i podaj mi wodę.':'zasil '+code88(first)+' z hydrantu przy wjeździe.','Przyjąłem, podpinamy się.');
 }
}
function order88(e,team){
 const guard=guardCrew(team),lead=incidentLead(e);
 const value=v=>v===lead||v===guard||v.gear||v.specialistKind||v.sector||v.dutyOfficer||v.reliefFor||getActivePzrForVehicle(v.id)||!unitExactLocations[v.unitName]?Infinity:
  cargo87(v)?(e.cargoDelivered87?0:Infinity):/^S[HD]/i.test(v.name)?(/dach|wysoko|komin|poddasz/i.test(e.desc)?Infinity:1):
  /^GCBA/i.test(v.name)?(waterGap(e)||e.waterSupply?Infinity:4):/^G/i.test(v.name)?3:2;
 return team.filter(v=>Number.isFinite(value(v))).sort((a,b)=>value(a)-value(b)||(a.arrivedGame||0)-(b.arrivedGame||0));
}
function pass88(e,v){
 if(e.kdrVehicleId!==v.id||v.phase!=='ONSITE'||e.status!=='ACTIVE')return;
 const next=atScene(e).filter(x=>x!==v&&!cargo87(x)&&!x.reliefFor&&!x.staged).sort((a,b)=>getCommandRank(b,e)-getCommandRank(a,e))[0];
 if(!next)return;
 actionReport(e,sk88(commanderForVehicle(v.id)||label88(v))+'przekazuję dowodzenie, przejmuje '+(commanderForVehicle(next.id)||label88(next))+'.',v);
 updateIncidentCommand(e,next,true);
}
function watch88(e,v){
 if(v.watchTest88||v.phase!=='RETURN'||e.regionalTrip||e.plannedOuting||e.type==='PZR'||v.gear||v.dutyOfficer||v.specialistKind||v.reliefFor||v.recall6||getActivePzrForVehicle(v.id)||!/^G(?:L|C)?BA/i.test(v.name))return;
 v.watchTest88=true;
 for(const prev of events)for(const car of prev.vehicles)if(car!==v&&car.id===v.id)delete car.watch88;
 const zone=gmina87(e.city);
 const calls=events.filter(x=>x!==e&&x.status==='ACTIVE'&&!x.regionalTrip&&!x.plannedOuting&&x.type!=='PZR'&&gmina87(x.city)===zone);
 if(!calls.length||calls.length<2&&!wxHere87(e)&&!isStormWeather())return;
 if(e.vehicles.some(x=>x!==v&&x.unitName===v.unitName&&x.watch88>simClockSeconds))return;
 v.watch88=simClockSeconds+1800;
 const name=ospOnCard861(v)?label88(v)+' '+v.id.replace('[L]','-'):code88(v);
 logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,sk88(name)+'możemy zostać na nasłuchu? W razie potrzeby wywołaj nas.','#ffcc00',true,true);
 log8(e,v.id,'Nasłuch do '+formatGameTime(v.watch88));
}

// 8.19.0 — stan i czas dotyczą wyłącznie symulacji.
const priority89=new Map();
function pauseRadio89(key){
 const stop=priority89.get(key);
 return !!stop&&stop.until>simClockSeconds;
}
function urgent89(e,v,message){
 if(!v||e.status!=='ACTIVE')return;
 const key='event:'+e.id;
 for(const channel of ['main',key]){
  const q=pendingRadioCalls?.get(channel);
  if(q)clearTimeout(q.timer);
  priority89.set(channel,{until:simClockSeconds+60,event:e.id,id:v.id});
 }
 const body=sk88(label88(v))+'PILNE! '+message;
 logToMainRadio(radioVehicleLabel(v.id)+' ➔ '+currentCountyCallsign,body,'#ff6464',true,true);
 incidentUpdate(e,v,body,currentCountyCallsign,true);
 log8(e,v.id,body);
}
function resume89(){
 for(const [key,p] of priority89){
  const ev=events.find(e=>e.id===p.event);
  if(p.until>simClockSeconds&&ev?.status==='ACTIVE')continue;
  priority89.delete(key);
  const q=pendingRadioCalls?.get(key);
  if(!q)continue;
  if(key!=='main'&&ev?.status!=='ACTIVE'){pendingRadioCalls.delete(key);continue}
  if(key!=='main')q.items=q.items.filter(x=>ev.vehicles.some(v=>v.id===x.id&&['PREP','TRAVEL','ONSITE'].includes(v.phase)));
  if(q.items.length)announcePendingRadio(key,q);else pendingRadioCalls.delete(key);
 }
}
function medical89(e,lead){
 const row=e.serviceLog?.find(r=>r.key==='prm'&&!r.end&&!r.arrival);
 if(e.patientSent||e.serviceArrivals?.prm||e.people?.critical||!e.people?.injured||e.people.dead||!row||serviceLeft(row)<=0)return;
 e.people.critical=true;e.worse89=simClockSeconds;
 if(e.phoneFacts)e.phoneFacts.injury='Stan ciężki po pogorszeniu na miejscu';
 urgent89(e,lead,'Stan jednej osoby się pogarsza. Ponagl ZRM, podaj czas dojazdu.');
}
function secondFire89(e,lead){
 if(!e.overhaul||e.second89||e.remainingSeconds>32||e.closure||e.finding||e.falseAlarmDetected||!buildingFire(e)||grassWork(e))return;
 e.second89='checked';
 if(Math.random()>=.15)return;
 const where=/poddasz|dach|strop/i.test(e.desc)?'pod poszyciem dachu':/magazyn|skład|hal[iaę]/i.test(e.desc)?'w kolejnej części hali':'w sąsiednim pomieszczeniu';
 e.second89='active';e.overhaul=false;e.contained=false;delete e.controlBy84;delete e.controlTablet84;
 e.remainingSeconds+=100;e.fireStage=Math.max(2,e.fireStage||0);
 e.developmentReport='Przy dogaszaniu znaleźliśmy drugie ognisko '+where+'. Wznawiamy gaszenie.';
 e.developmentChecked=true;e.developmentAt=0;e.steps={lines:[],next:0,initial:e.remainingSeconds,last:simClockSeconds};
 const need=activeSupportVehicles(e).filter(x=>waterValue(x)>0&&!x.staged&&!x.toPoint).length<2;
 if(need&&!e.reinforcement)e.reinforcement={before:atScene(e).map(x=>x.id),kinds:['zastęp gaśniczy']};
 urgent89(e,lead,e.developmentReport+(need?' Podeślij jeszcze jeden gaśniczy.':''));
}
function power89(e,lead){
 if(!e.services?.energy||e.currentOff||e.serviceArrivals?.energy||e.power89||serviceDone(e,'energy')||swdPhoneCalls.some(c=>c.id===e.id&&c.service==='energy'&&c.status!=='ended'))return;
 const d=normalizeRadioText(e.desc+' '+(e.recon814||''));
 const station=/transformator|trafostac|stacj\w* (?:energetyczn|trafo)/.test(d);
 if(!station&&!/slup|linia zasil|lini\w* energet|zerw\w* przewod|przewod\w* (?:zwisa|lezy|energet)|przewod\w* pod napieciem/.test(d))return;
 const row=e.serviceLog?.find(x=>x.key==='energy'&&!x.arrival&&!x.end);
 if(!row||serviceLeft(row)<=60)return;
 const object=station?'stacji transformatorowej':'słupa';
 const code=(station?'ST-':'')+(1000+Math.floor(Math.random()*9000));
 e.power89={code,object};
 operationalPhone('service','Pogotowie energetyczne','Karta '+e.id+', '+getSafePlace(e)+'. Potrzebuję numeru '+object+'. Czy dowódca widzi oznaczenie?',e.id,{service:'energy',power89:true});
 log8(e,lead.id,'Energetycy proszą o numer '+object);
}
function powerPhone89(e,text){
 const p=e.power89;
 if(p.done)return 'Numer '+p.code+' już przekazaliśmy ekipie.';
 if(e.status!=='ACTIVE'||!e.services?.energy)return 'Zgłoszenie nie jest już aktywne.';
 const code=p.code.replace(/\D/g,'');
 if(!text.match(/\d+/g)?.includes(code))return /\d/.test(text)?'Numer nie pasuje do tego rejonu. Sprawdź go jeszcze z dowódcą.':'Zapytaj KDR o numer '+p.object+'. Ekipa ma już adres.';
 p.done=true;log8(e,'Energetyka','Potwierdzono numer '+p.code);
 return 'Przyjąłem '+p.code+'. Przekazuję ekipie.'+(e.currentOff?' Zasilanie odłączone.':' Odłączenie potwierdzimy oddzielnie.');
}
function cancelShow89(){
 const x=activeWeatherEpisode;
 if(!x?.started||simClockSeconds>=x.endGame||!['burza','wiatr','snieg','lod','deszcz'].includes(x.kind))return;
 for(const p of plannedOutings){
  if(/Hala Globus|Targi Lublin/i.test(p.venue)&&x.degree<3)continue;
  if(p.kind!=='zabezpieczenie imprezy'||p.state!=='scheduled'||p.replaces||p.departGame<simClockSeconds||p.check89===(x.id??x.startGame)&&p.level89===x.degree||x.local87&&!wxHere87(p,x))continue;
  p.check89=x.id??x.startGame;p.level89=x.degree;
  if(Math.random()>=[0,.18,.60,1][x.degree])continue;
  const list=plannedOutings.filter(a=>a.state==='scheduled'&&(a===p||a.replaces===p.id));
  for(const a of list){a.state='cancelled';a.reason89=wxNames87[x.kind]}
  const note=p.venue+', '+p.city+'. Odwołujemy imprezę ze względu na warunki pogodowe. Zabezpieczenie nie będzie potrzebne.';
  operationalPhone('desk','Organizator • '+p.venue,note,null,{topic:'cancel89',venue89:p.venue});
  logToMainRadio('SKKM','Odwołane zabezpieczenie • '+p.venue+', '+p.city+'. '+list.map(a=>a.unit).join(', ')+' — bez wyjazdu.','#ffbd62',false,true);
 }
}
function smoke89(e){
 if(e.plume89||e.type!=='P'||!majorFire(e)||e.overhaul||e.contained||e.monitoringAlarm||!Number.isFinite(e.lat)||!Number.isFinite(e.lng)||!e.reconReport)return;
 e.plume89=[];
 if(Math.random()>=.55)return;
 const nearby=[];
 for(const [city,rows] of Object.entries(PRG_ADDRESS_DATA)){
  if(city===e.city||!locationsDatabase[city]||!rows.length)continue;
  const row=outingPick(rows),lat=row[2],lng=row[3];
  if(Math.abs(e.lat-lat)>.11||Math.abs(e.lng-lng)>.18)continue;
  const dist=haversineKm(e.lat,e.lng,lat,lng);
  if(dist<1||dist>11||!getJRGForCoordinates(lat,lng))continue;
  nearby.push({city,street:prgAddress(row),lat,lng,dist,angle:Math.atan2(lat-e.lat,(lng-e.lng)*.63)});
 }
 nearby.sort((a,b)=>a.dist-b.dist);
 const sets=nearby.map(a=>nearby.filter(b=>Math.cos(b.angle-a.angle)>.75)).filter(set=>set.length>=2);
 const group=outingPick(sets);
 if(!group)return;
 for(const [i,p] of group.slice(0,3).entries()){
  const desc=['Na całej ulicy czuć spaleniznę, nie widać płomieni.','Dym napływa nad zabudowania. Zgłaszający nie widzi źródła.','Czuć intensywny zapach spalenizny, lekka mgła dymu nad drogą.'][i];
  const data={city:p.city,street:p.street,lat:p.lat,lng:p.lng,caller:generateRandomPolishCaller(),desc,type:'MZ',subtype:'Inne MZ',dispatchKind:'smoke89',chain:e.id,relatedId:e.id,scenario:true,recon814:'Dym napływa z rejonu '+e.city+'. Na miejscu nie stwierdziliśmy drugiego pożaru.'};
  if(wxQueue87(data,simClockSeconds+180+i*240+Math.round(p.dist*40)))e.plume89.push(p.city);
 }
}
// GDDKiA, GPR 2025, punkty 80730, 80732, 80733, 80217, 80325. Fikcyjne zdarzenia i pasy.
const patrolPoints89=[
 ['S12','S12/S17','Przybysławice','36+260',51.380482,22.290071,'Lublin'],
 ['S12','S12/S17','Przybysławice','36+160',51.380771,22.288712,'Warszawa'],
 ['S12','S12/S17','Panieńszczyzna','54+493',51.288798,22.461060,'Warszawa'],
 ['S12','S12/S17','Dys','62+122',51.301188,22.562579,'Warszawa'],
 ['S12','S12/S17','Łagiewniki','65+283',51.296119,22.604824,'Piaski'],
 ['S12','S12/S17','Panieńszczyzna','54+480',51.288725,22.460915,'Piaski'],
 ['S12','S12/S17','Dys','62+107',51.301149,22.562373,'Piaski'],
 ['S19','S19','Motycz','7+726',51.225911,22.439163,'Kraśnik'],
 ['S19','S19','Motycz','7+745',51.225741,22.439194,'Lublin Sławinek']
];
const roadReports821=[
 ['Po uderzeniu w bariery z auta wyciekają płyny. Kierowca wyszedł sam.','Wyciek z uszkodzonego pojazdu, kierowca bez obrażeń.'],
 ['Na jezdni rozlany olej, dwa auta w poślizgu. Oba zatrzymały się na poboczu.','Plama oleju na jezdni, kierowcy poza pojazdami.'],
 ['Dostawczak zgubił część ładunku, uszkodzone pojemniki z farbą na jezdni.','Pojemniki uszkodzone, farba rozlana na jednym pasie.'],
 ['Po wystrzale opony ciężarówka uderzyła w barierę. Z baku leci paliwo.','Rozcięty zbiornik ciągnika, olej napędowy spływa do rowu.','awaryjny'],
 ['Z naczepy spadły płyty OSB. Dwa auta najechały na ładunek.','Płyty na obu pasach, auta stoją na poboczu. Kierowcy bez obrażeń.','oba pasy'],
 ['Bus najechał na stojące auto serwisowe. Pasażer busa nie może wysiąść.','Zablokowane drzwi po stronie pasażera, potrzebny dostęp do poszkodowanego.','1 (prawy)',1],
 ['Spod plandeki naczepy wydobywa się dym. Kierowca zatrzymał zestaw.','Pali się ładunek na paletach w przedniej części naczepy.','awaryjny',0,true],
 ['Płonie komora silnika samochodu osobowego. Rodzina czeka za barierą.','Pożar objął przód pojazdu, wszyscy wysiedli przed naszym dojazdem.','awaryjny',0,true],
 ['Dym i płomienie przy tylnym kole autokaru. Trwa wysiadanie pasażerów.','Pali się koło na tylnej osi. Kierowca potwierdził, że autokar jest pusty.','awaryjny',0,true],
 ['Samochód osobowy dachował na pasie rozdziału. Kierowca jest w środku.','Auto leży na dachu przy barierze środkowej, kierowca przytomny.','2 (lewy)',1],
 ['Na końcu zatoru zderzyły się trzy auta. Dwie osoby zgłaszają ból.','Trzy samochody po najechaniu na tył, poszkodowani poza pojazdami.',null,2],
 ['Z przyczepy spadła maszyna budowlana, z przewodów wycieka olej.','Minikoparka leży na boku, wyciek oleju hydraulicznego na jezdnię.','1 (prawy)'],
 ['Po uderzeniu auta w bariery ich fragment wystaje na jezdnię.','Uszkodzona bariera środkowa, odłamki na lewym pasie.','2 (lewy)'],
 ['Przyczepa kempingowa przewróciła się i zablokowała jezdnię.','Przyczepa na boku, samochód stoi na kołach. Oba pasy nieprzejezdne.','oba pasy'],
 ['Ciężarówka przewożąca butelki straciła część ładunku. Szkło na jezdni.','Rozbite szkło na odcinku około stu metrów. Potrzebna ekipa utrzymania drogi.','oba pasy'],
 ['Po kolizji z łosiem uszkodzona przednia szyba auta. Kierowca jest ranny.','Kierowca poza pojazdem, pasażer bez obrażeń. Auto blokuje pas.',null,1],
 ['Motocyklista uderzył w tył osobówki. Leży obok motocykla.','Motocyklista przytomny, z motocykla wycieka benzyna.',null,1],
 ['Z auta dostawczego wypadły metalowe profile. Jeden przebił chłodnicę osobówki.','Profile na jezdni, wyciek płynu chłodniczego. Bez poszkodowanych.'],
 ['Samochód na lawecie zaczął się palić. Kierowca zatrzymał się na poboczu.','Pali się przewożony samochód, ogień przechodzi na zabudowę lawety.','awaryjny',0,true],
 ['Ciągnik z naczepą stanął w poprzek drogi. Kierowca uwięziony w kabinie.','Kabina wgnieciona od strony kierowcy. Oba pasy zablokowane.','oba pasy',1],
 ['Zderzenie dwóch busów, jeden wypadł za barierę. Trzy osoby potrzebują pomocy.','Dwa busy, jeden w rowie. Wszyscy poza pojazdami.','1 (prawy)',3],
 ['Po ulewie woda stoi na prawym pasie, samochód wpadł w poślizg i uderzył w bariery.','Zalany prawy pas, niedrożny odpływ. Kierowca bez obrażeń.','1 (prawy)',0,false,/ulew|deszcz|burz/],
 ['Na oblodzonej jezdni doszło do zderzenia czterech aut. Dwie osoby ranne.','Cztery auta blokują oba pasy. Potrzebna piaskarka.','oba pasy',2,false,/oblodz|gololed|marzn/]
];
const special822={
 road:[
 ['Auto na dachu za barierą, świadek nie widzi kierowcy.','W samochodzie nikogo nie ma. Ślady prowadzą w stronę pól.','awaryjny',0,false,null,'search'],
 ['Ciężarówka przebiła bariery i wjechała na przeciwną jezdnię.','Zestaw stoi w poprzek pasów, odłamki na obu jezdniach.','oba pasy',2],
 ['Płonie agregat chłodniczy z przodu naczepy.','Ogień przy agregacie, kierowca odpiął ciągnik.','awaryjny',0,true],
 ['Z cysterny spożywczej po kolizji wypływa mleko.','Nieszczelny zawór spustowy. Mleko spływa do odwodnienia.','1 (prawy)'],
 ['Osobówka wjechała pod tył naczepy. Kierowca zakleszczony.','Kierowca uwięziony za kierownicą, potrzebne narzędzia hydrauliczne.','1 (prawy)',1],
 ['Bus uderzył w pojazd z tablicą zabezpieczającą roboty drogowe.','Uszkodzona osłona, pracownicy poza strefą ruchu. Kierowca busa ranny.',null,1],
 ['Przewrócił się samochód do przewozu bydła. Zwierzęta na jezdni.','Część bydła poza naczepą. Powiadom weterynarza i Policję.','oba pasy'],
 ['Ciężarówka leży na boku. Kierowca nie może wydostać się z kabiny.','Kabina oparta o barierę. Kierowca jest przytomny, noga uwięziona.','1 (prawy)',1],
 ['Z uszkodzonej naczepy wysypało się zboże na długości kilkuset metrów.','Ziarno na obu pasach. Potrzebny sprzęt do oczyszczenia nawierzchni.','oba pasy']
 ],
 service:[['Osobówka wypadła z ekspresówki na drogę serwisową.','Pojazd poniżej skarpy. Do auta dotrzemy od strony drogi serwisowej.','pobocze',1]],
 screen:[['Oderwany panel ekranu akustycznego zwisa nad pasem.','Uszkodzone mocowanie, patrol zabezpiecza skrajny pas.','1 (prawy)']],
 grass:[['Pali się sucha roślinność pod ekranami akustycznymi.','Ogień wzdłuż ekranu, zadymienie jezdni.','pobocze',0,'grass']],
 bridge:[['Osoba w kryzysie przy barierze wiaduktu nad ekspresówką.','Jesteśmy na wiadukcie. Osoba przy barierze, mamy z nią kontakt.','wiadukt',0,false,null,'crisis'],['Ładunek ponadgabarytowy uderzył w spód wiaduktu.','Widoczne uszkodzenie belki. Potrzebna ocena zarządcy obiektu.','1 (prawy)',0,false,null,'bridge']],
 exit:[['Ciężarówka przewróciła się na łuku zjazdu.','Naczepa blokuje zjazd, kierowca wyszedł sam.','łącznica zjazdowa'],['Osobówka uderzyła w osłonę energochłonną przy zjeździe.','Jedna osoba w aucie, osłona uszkodzona.','pas wyłączania',1],['Zderzenie trzech samochodów na zjeździe.','Uszkodzone pojazdy blokują łącznicę, wyciek płynów.','zjazd',2]],
 merge:[['Bus uderzył w bok naczepy przy włączaniu się do ruchu.','Zablokowany pas włączania, pasażer busa wymaga pomocy.','pas rozbiegowy',1],['Dostawczak stracił koło na wjeździe. Zbiornik paliwa uszkodzony.','Wyciek oleju napędowego, wjazd częściowo zablokowany.','łącznica wjazdowa'],['Samochód na wjeździe wypadł z łuku i dachował.','Pojazd za barierą, kierowca poza autem.','łącznica wjazdowa',1]],
 mop:[['Kierowca ciężarówki nie oddycha, świadkowie rozpoczęli resuscytację.','Przejęliśmy resuscytację od świadków. Potwierdź dojazd ZRM.','parking ciężarówek',1,'nzk'],['Dym w sanitariatach, obsługa wyprowadza podróżnych.','Pożar suszarki do rąk, pomieszczenie zadymione.','sanitariaty',0,true],['Z zaparkowanej ciężarówki wycieka paliwo do kratki ściekowej.','Zbiornik uszkodzony, zabezpieczamy odpływ.','parking ciężarówek'],['Dym spod kabiny zaparkowanej ciężarówki.','Pali się instalacja ogrzewania postojowego.','parking ciężarówek',0,true]],
 fuel:[['Wyciek paliwa przy dystrybutorze. Obsługa wyłączyła pompę.','Paliwo na placu, pracownicy zamknęli stanowiska.','stacja paliw']],
 tail:[['Najechanie na tył ostatniego auta stojącego w zatorze.','Dwa samochody, kierowca drugiego wymaga pomocy.','1 (prawy)',1]]
};
function select822(p){
 const recent=regional.text822||[],weather=normalizeRadioText(currentWeather?.condition||'');
 let pool=p.kind==='road'?[...roadReports821,...special822.road]:[...special822[p.kind]];
 const extra=['bridge','screen','service','fuel'].filter(k=>p[k]).flatMap(k=>special822[k]);
 if(p.screen&&!isStormWeather()&&!/snie|deszcz|ulew/.test(weather)&&getSeasonNameForDate(getSimulationClockParts().date)!=='Zima')extra.push(...special822.grass);
 const bonus=extra.filter(x=>!recent.includes(x[0]));
 if(bonus.length&&Math.random()<.7)return outingPick(bonus);
 pool=pool.filter(x=>!x[5]||x[5].test(weather));
 for(let i=0;i<=recent.length;i++){const fresh=pool.filter(x=>!recent.slice(i).includes(x[0]));if(fresh.length)return outingPick(fresh)}
}
function roadCard822(id,p,data,tank=false){
 const [desc,recon814,fixed,injured=0,type]=data;
 const lane=fixed||outingPick(['1 (prawy)','2 (lewy)']),fire=type&&type!=='nzk';
 const {road,area,lat,lng,direction}=p,city=resolveTownKey(p.town),jrg=getJRGForCoordinates(lat,lng);
 if(!city||!jrg)return;
 const addr=p.kind==='mop'?'MOP '+p.name:p.kind==='exit'?'zjazd':p.kind==='merge'?'wjazd':'';
 const correction=p.estimate&&Math.random()<.22;
 const kmMark=correction?km822(Math.round(Number(p.kmMark.replace('+',''))/500)*500):p.kmMark;
 const marker=kmMark?(p.estimate?'ok. ':'')+'km '+kmMark:'GPS '+lat.toFixed(5)+', '+lng.toFixed(5);
 const street=[area,addr,marker,'kierunek '+direction].filter(Boolean).join(', ');
 const place=/^[12] |^awaryjny/.test(lane)?'pas '+lane:lane;
 return setup22({id,city,street,jrg,lat,lng,area,direction,road,isExpressway:true,approximate:false,roadNo:area,kmMark,lane,site:addr||'Droga ekspresowa',type:fire?'P':'MZ',
 subtype:type==='nzk'?'MZ - Pomoc PRM':type==='grass'?'P - Trawy, torfowiska, lasy, pola, stogi':fire?(lane==='sanitariaty'?'P - Instytucje, obiekty użyteczności publicznej':'P - Środki transportu drogowego'):'MZ - Drogowe',
 desc:street+', '+place+'. '+desc,caller:p.kind==='mop'?'Obsługa MOP':correction?'Kierowca':'Patrol GDDKiA',dispatchKind:'patrol89',scenario:true,recon814,
 ...(tank?{job90:'tank'}:{}),road822:{...p,injured,critical:type==='nzk',correction:correction&&kmMark!==p.kmMark,block:/oba pasy|blokuje zjazd|kabiny|wiaduktu|zablokowan|przebiła|zwierzęta/i.test(lane+' '+desc)},raw822:desc},p,data,tank);
}
function rememberRoad822(c){
 regional.roads822=[...(regional.roads822||[]),{lat:c.lat,lng:c.lng}].slice(-15);
 regional.text822=[...(regional.text822||[]),c.raw822].slice(-15);
}
async function patrol89(id,point,tank=false){
 const p=Array.isArray(point)?fixed822(point):point||await pickRandomExpresswayLocationInCounty(tank);
 if(!p)return false;
 const row=tank?['Cysterna po zderzeniu z barierą, wyciek ładunku.',cases90.tank[1],'1 (prawy)']:select822(p);
 const c=roadCard822(id,p,row,tank);if(!c)return false;
 currentCPRData=c;rememberRoad822(c);
 for(const k of ['id','city','street','caller','desc'])safeSetElementText('cpr-'+k,c[k]);
 shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();saveSimulationState();return true;
}
function target822(lat,lng){
 const match=p=>p&&Math.abs(p.lat-lat)<1e-7&&Math.abs(p.lng-lng)<1e-7;
 for(const e of [pendingCprPoint,currentCPRData,...events]){
  const r=e?.road822;if(!r)continue;
  if(match(r.reported))return r.reported;
  if(r.split&&match(r.upper))return r.upper;
  if(match(r)||match(e))return r;
 }
}
function upstream822(r,meters){
 let s=net822.find(x=>x.id===r.seg);if(!s)return;
 let remain=meters-s.len*r.frac;
 while(remain>0){s=s.prev;if(!s)return;remain-=s.len}
 const p=local822(s,1+remain/s.len,net822,false);
 if(!freshExpressPoint(p.lat,p.lng,.32))return;
 p.kind='tail';return p;
}
function traffic822(e){
 const r=e.road822;if(!r||r.kind==='mop'||e.falseAlarmDetected||!e.reconReport||!incidentLead(e))return;
 const t=simClockSeconds;
 if(r.correction&&e.serviceArrivals?.road){
  r.correction=false;r.corrected=true;e.kmMark=r.kmMark;e.revision=(e.revision||0)+1;
  call90('km','Patrol GDDKiA','Korekta do karty '+e.id+'. Po sprawdzeniu na miejscu około km '+r.kmMark+', kierunek '+r.direction+'.',e);
 }
 if(r.kind==='tail')return;
 if(!r.checked){
  r.checked=true;r.start=t;r.jam=r.block||e.job90==='tank'||Math.random()<.28;
  if(r.jam){r.next=t+180;r.size=0;r.second=Math.random()<.18;
   if(r.block){actionReport(e,'Poproś Policję o zamknięcie wjazdu na '+r.area+' w kierunku '+r.direction+'.');e.closed83=true}
  }
 }
 if(r.block&&e.serviceArrivals?.police&&!r.secured){r.secured=true;call90('secure','Dyżurny Policji','Zabezpieczyliśmy wjazd na '+r.area+', kierunek '+r.direction+'. Ruch kierujemy objazdem.',e)}
 if(!r.jam||r.done||t<r.next)return;
 const open=r.s22?.lanes?!r.s22.lanes[0].some(Boolean)||r.s22.lanes[0].includes(0)&&e.remainingSeconds<35&&!r.s22.wait:e.roadFlow?.stage===2||e.remainingSeconds<35&&!e.tasks90?.wait||r.secured&&t-r.start>600;
 r.size=open?Math.max(0,r.size-600):Math.min(6000,r.size+200+Math.floor(Math.random()*6)*100);
 r.next=t+360;
 if(!r.size)r.done=true;
 if(!r.last||r.size!==r.last){
  r.last=r.size;
  notice90('GDDKiA • karta '+e.id+' • '+r.area+' → '+r.direction+' • '+(r.size?'zator '+r.size+' m':'ruch płynny'));
 }
 if(r.size>=500&&r.second&&!open&&!currentCPRData&&!cprBusy&&events.filter(x=>x.status==='ACTIVE'&&x.type!=='PZR').length<3){
  const pt=upstream822(r,r.size);if(!pt)return;
  const c=roadCard822('WCPR-2026-'+cprCounter++,pt,special822.tail[0]);if(!c)return;
  r.second=false;c.parent822=e.id;c.desc+=' Zator przy zdarzeniu ID '+e.id+'.';
  currentCPRData=c;rememberRoad822(c);shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();
 }
}
// Zmiana 8.20 – wspólny stan dyżurnych, czas symulacji
function state90(){return regional.desk90??={seq:0,lights:{},sites:[],orders:[]}}
const cases90={
 museum:['Dym w drewnianym budynku na terenie Muzeum Wsi Lubelskiej.','Pracownicy wyprowadzili zwiedzających. Pali się poddasze. Potrzebuję kontaktu z opiekunem zbiorów.','aleja Warszawska 96'],
 river:['Oleisty ślad na Bystrzycy przy moście na Muzycznej.','Widać smugę płynącą z nurtem. Podeślij zastęp do sprawdzenia przy kolejnym moście.','Muzyczna – most',51.2354,22.5598],
 tank:['','Uszkodzony zbiornik, kierowca bez obrażeń. Ustal u przewoźnika, kiedy podstawią drugą cysternę.'],
 store:['Pracownik widzi płomienie w hali magazynowej od strony rampy.','Pali się w części składowej. Ustal z właścicielem, co trzymają za rampą.','Metalurgiczna 24'],
 flat:['Patrol prosi o pomoc przy otwarciu mieszkania w ramach czynności służbowych.','Drzwi zamknięte. Czynności uzgodnimy z patrolem.','Lubartowska 61'],
 water:['Po skażeniu sieci gmina prosi o organizację punktów wydawania wody pitnej.','Mieszkańcy czekają przy pierwszym punkcie. Potrzebujemy dostaw wody pitnej z gminy.'],
 silo:['Pracownik uwięziony w silosie zbożowym w gospodarstwie.','Jedna osoba wewnątrz zbiornika. Proszę o grupę wysokościową i ZRM.'],
 snow:['ZRM utknął w zaspach, pacjent w gospodarstwie za nieprzejezdnym odcinkiem.','Karetka nie przejedzie. Potrzebujemy terenowego z OSP do przewiezienia zespołu.']
};
async function generate90(id,kind){
 const k=kind||outingPick(['river','silo','water','flat','museum','store','tank',...(/snieg|zamiec|sniezy/.test(normalizeRadioText(currentWeather?.condition||''))?['snow','snow']:[])]);
 if(events.some(e=>e.job90===k&&e.status==='ACTIVE'))return false;
 if(k==='tank')return (regional.text822||[]).includes('Cysterna po zderzeniu z barierą, wyciek ładunku.')?false:patrol89(id,null,true);
 const [desc,recon814,street0,lat,lng]=cases90[k];
 let city='Lublin',street=street0,pt=lat?{lat,lng}:street&&prgExact(city,street);
 if(k==='flat'||k==='store'){
  const streets=k==='flat'?['Lubartowska','Pana Balcera','Braci Wieniawskich','Marii Koryznowej','Wileńska','Grażyny','Zana','Gliniana','Nadbystrzycka','Organowa','Elsnera','Kiepury','Chopina','Narutowicza','Bursztynowa']:['Metalurgiczna','Frezerów','Chemiczna','Budowlana','Hutnicza','Mełgiewska','Antoniny Grygowej','Vetterów','Do Dysa'];
  const rows=PRG_ADDRESS_DATA.Lublin.filter(row=>streets.includes(row[0])&&getJRGForCoordinates(row[2],row[3])&&cprPointFresh(city,prgAddress(row),row[2],row[3]));
  const row=outingPick(rows);if(!row)return false;
  street=prgAddress(row);pt={lat:row[2],lng:row[3]};
 }
 if(!street){
  city=outingPick(k==='water'?['Bełżyce','Bychawa']:['Moszenki','Piotrowice','Jastków','Babin','Bychawka Druga','Krasienin','Czółna','Bychawka Pierwsza','Bogucin','Ożarów']);
  const list=PRG_ADDRESS_DATA[city];if(!list?.length)return false;
  const row=outingPick(list.filter(a=>getJRGForCoordinates(a[2],a[3])&&cprPointFresh(city,prgAddress(a),a[2],a[3])));if(!row)return false;
  street=prgAddress(row);pt={lat:row[2],lng:row[3]};
 }
 const jrg=pt&&getJRGForCoordinates(pt.lat,pt.lng);if(!jrg||!cprPointFresh(city,street,pt.lat,pt.lng))return false;
 const type=['museum','store'].includes(k)?'P':'MZ';
 const subtype={museum:'P - Instytucje, obiekty użyteczności publicznej',store:'P - Obiekty magazynowe, place składowe',river:'MZ - Wodne',snow:'MZ - Pomoc PRM',flat:'MZ - Pomoc Policji'}[k]||'Inne MZ';
 currentCPRData={id,caller:({flat:'Policja',water:'Urząd gminy',snow:'Dyspozytor medyczny',museum:'Ochrona muzeum'})[k]||generateRandomPolishCaller(),city,street,jrg,...pt,type,subtype,desc,recon814,scenario:true,dispatchKind:'desk90',job90:k,approximate:false};
 rememberCprPoint(currentCPRData);
 for(const f of ['id','city','street','caller','desc'])safeSetElementText('cpr-'+f,currentCPRData[f]);
 shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();saveSimulationState();return true;
}
function off90(e){return !!(e.monitoringAlarm||e.dispatchKind==='monitor')&&state90().sites.some(x=>x.key===addr8(e)&&x.until>simClockSeconds)}
function site90(e){
 const s=state90(),key=addr8(e);if(!key)return;
 let x=s.sites.find(a=>a.key===key);
 if(!x){
  const m=e.monitor8||monitor8(e);
  x={key,place:e.city+', '+e.street,...m,admin:outingPick(['A. Maj','T. Kurek','B. Wilk']),guard:outingPick(['P. Nowak','J. Król','M. Mazur'])};
  s.sites.push(x);
 }
 x.id=e.id;return x;
}
function call90(kind90,label,opening,e,extra={}){
 return operationalPhone('desk90',label,opening,e?.id??null,{kind90,...extra});
}
function notice90(msg){logToMainRadio('SKKM • Dyżurny',msg,'#ffcc00',true,true)}
function alarm90(v,manual=false){
 if(!manual&&v.dwa90||!/^30[1-6]\[L\]/.test(v.id)||gearKind(v))return;
 if(!manual)v.dwa90=true;
 const s=state90();s.lights[v.id]=simClockSeconds+144;s.seq++;
}
function tick90(){
 if(!window.swdEngine)return;
 const s=state90(),t=simClockSeconds;
 for(const id in s.lights)if(s.lights[id]<=t)delete s.lights[id];
 for(const e of events)if(e.monitoringAlarm&&!e.siteSeen90){site90(e);e.siteSeen90=true}
 for(const x of s.sites){
  if(x.until&&t>=x.until){delete x.until;x.restored90=t;call90('online','Administrator • '+x.admin,'Prace zakończone. Transmisja z '+x.place+' ponownie działa.',null,{site:x.key})}
 }
 const day=serviceDay();
 if(s.day!==day){
  s.day=day;s.check=t+600;s.next=t+1200+Math.floor(Math.random()*7200);s.tested=false;s.works=t+900;
 }
 if(t>=s.check&&s.sites.length){
  s.check=t+5400;
  const x=outingPick(s.sites.filter(x=>!x.until&&(!x.restored90||t-x.restored90>86400)&&!events.some(e=>e.status==='ACTIVE'&&addr8(e)===x.key)));
  if(x&&Math.random()<.25){
   x.until=t+1800+Math.floor(Math.random()*3600);
   call90('offline','Administrator • '+x.admin,x.place+'. Serwis instalacji. Wyłączamy transmisję SSP do '+formatGameTime(x.until)+'. Po zakończeniu zadzwonię.',null,{site:x.key});
  }
 }
 if(s.platoon?.stage==='Kompletowanie'&&s.platoon.expires<=t){s.platoon.active=false;s.platoon.stage='Odwołano zbiórkę';call90('cancel','SKKW Lublin','Minął czas na zebranie plutonu. Odwołuję polecenie.')}
 if(!s.tested&&t>=s.next&&!s.platoon?.active){
  s.tested=true;if(currentCountyId==='lubelski'&&Math.random()<.24)invite90();
 }
 if(t>=s.works){
  s.works=t+7200;
  const v=events.flatMap(e=>e.vehicles.map(v=>({v,e}))).find(({v})=>v.phase==='TRAVEL'&&v.travelTime>15&&v.travelGeometry?.length>5);
  if(!v){s.works=t+300;return}
  if(Math.random()<.45){
   const path=v.v.travelGeometry,i=Math.floor((path.length-1)*(1-.55*v.v.travelTime/Math.max(1,v.v.baseRouteSeconds)));
   if(!path[i])return;
   const bridge=events.find(e=>e.job90==='river'&&e.status==='ACTIVE'&&haversineKm(...path[i],e.lat,e.lng)<.2);
   const kind=bridge?3:outingPick([2,2,3,0]),name=bridge?'Zamknięty most • ul. Muzyczna':({2:'Roboty drogowe',3:'Zamknięty odcinek',0:'Droga zablokowana'})[kind]+' • '+v.v.unitName+' → '+getSafePlace(v.e);
   (regional.roads??=[]).push({id:'road'+t,name,kind,path:path.slice(Math.max(0,i-2),i+3),point:path[i],until:t+(kind===2?3600:900)});
   notice90(name+' • wykaz utrudnień');
  }
 }
}
function invite90(){
 const s=state90(),units=unitsPSP.filter(u=>/^JRG/.test(u.name)&&u.vehicles.some(v=>waterValue(v)&&ospExtraAvailable(v)));
 if(units.length<3)return;
 const list=[];
 while(list.length<3){
  const u=units.splice(Math.floor(Math.random()*units.length),1)[0];
  list.push(outingPick(u.vehicles.filter(v=>/^G(C|L)?BA/.test(v.name)&&ospExtraAvailable(v)))?.id);
 }
 if(list.some(x=>!x))return;
 const pk=outingPick(unitsPSP.filter(u=>/^JRG/.test(u.name)&&unitExactLocations[u.name]));
 const target=outingPick([['Radom',51.4027,21.1471],['Rzeszów',50.0412,21.9991]]);
 const p=s.platoon={active:true,stage:'Kompletowanie',list,pk:pk.name,target,expires:simClockSeconds+3600};
 call90('platoon','SKKW Lublin','Przygotuj pluton gaśniczy do wsparcia poza województwem. '+plan90(p)+' Po zbiórce czekaj na decyzję. Urządzenia → Dyżurny SKKM → Pluton.');
}
function plan90(p){return p.list.join(', ')+'. Koncentracja przy '+p.pk+', kierunek '+p.target[0]+'.'}
async function assemble90(p,ids){
 if(!p?.active||p.stage!=='Kompletowanie'||!Array.isArray(ids)||ids.length!==p.list.length||!p.list.every(id=>ids.includes(id)))throw Error('Sprawdź skład plutonu.');
 const dest=unitExactLocations[p.pk],group=p.list.map(id=>{
  const u=unitsPSP.find(u=>u.vehicles.some(v=>v.id===id&&!withdrawn(v)));
  const car=u?.vehicles.find(v=>v.id===id&&!withdrawn(v));
  if(!car||!ospExtraAvailable(car))throw Error(id+' niedostępny. Zgłoś brak sił.');
  return {u,car};
 });
 const routes=await Promise.all(group.map(({u})=>getUnitProximityAsync(u.name,'Lublin',dest.lat,dest.lng)));
 if(p.stage!=='Kompletowanie'||group.some(x=>!ospExtraAvailable(x.car)))throw Error('Dostępność zmieniła się.');
 const e={id:Math.max(0,...events.map(x=>x.id))+1,time:getSimulationTimeOnly(),city:p.pk,street:'Punkt koncentracji',lat:dest.lat,lng:dest.lng,jrg:p.pk,regionalTrip:true,platoon90:true,type:'MZ',subtype:'MZ - Pomoc innym służbom',status:'ACTIVE',desc:plan90(p),radioLogs:[],services:{},remainingSeconds:900,vehicles:group.map(({u,car},i)=>{
  const path=routes[i].coordinates||[],sec=Math.max(2,Math.round(routes[i].sec||30));
  return {...car,unitName:u.name,phase:'PREP',prepTime:generateDeparturePrepSeconds(u.name),travelGeometry:path,travelTime:sec,baseRouteSeconds:sec,returnGeometry:path.slice().reverse(),returnTime:sec,returnRouteSeconds:sec};
 })};
 staffValidate(e.vehicles);
 for(const {car} of group)car.status='orange';
 p.stage='Dojazd do koncentracji';p.id=e.id;events.push(e);notice90(plan90(p));
}
function move90(e){
 const p=state90().platoon,t=simClockSeconds;
 const finish=()=>{p.active=false;p.stage='Powrót';triggerEventFinishAndReturn(e)};
 if(!p||p.id!==e.id){triggerEventFinishAndReturn(e);return}
 if(e.vehicles.length!==p.list.length||e.vehicles.some(v=>v.detachedReturn||v.phase==='DONE')){finish();return}
 for(const v of e.vehicles){
  if(v.phase==='PREP'){alarm90(v);if(--v.prepTime<=0){v.phase='TRAVEL';logToMainRadio(v.id+' ➔ Lublin 998',sk88(label88(v))+'wyjazd na koncentrację.','#ffcc00',true)}}
  else if(v.phase==='TRAVEL'&&!trafficWait(e,v)&&--v.travelTime<=0){v.phase='ONSITE';v.travelTime=0;v.arrivedGame=t;
   const base=unitsPSP.find(u=>u.name===v.unitName)?.vehicles.find(x=>x.id===v.id&&!withdrawn(x));if(base)base.status='red';}
 }
 if(!e.vehicles.every(v=>v.phase==='ONSITE'))return;
 if(p.stage==='Dojazd do koncentracji'){
  p.stage='Oczekiwanie na SKKW';p.due=t+300+Math.floor(Math.random()*600);
  notice90('Pluton w komplecie. Oczekiwanie na decyzję SKKW.');
 }else if(p.stage==='Oczekiwanie na SKKW'&&t>=p.due){
  if(Math.random()<.25){call90('cancel','SKKW Lublin','Odwołuję koncentrację. Zastępy wracają do jednostek.',e);finish();return}
  p.stage='Rozkaz wyjazdu';call90('go','SKKW Lublin','Kieruj pluton na '+p.target[0]+'. Potwierdź wyjazd w panelu Pluton.',e);
 }else if(p.stage==='W drodze'){p.stage='Poza województwem';p.end=t+14400;notice90('Pluton dotarł do '+p.target[0]+'.')}
 else if(p.end&&t>=p.end)finish();
}
async function go90(p){
 const e=events.find(e=>e.id===p?.id&&e.status==='ACTIVE');
 if(!e||p.stage!=='Rozkaz wyjazdu')throw Error('Brak rozkazu wyjazdu.');
 const [city,lat,lng]=p.target,r=await getRoadRouting(e.lat,e.lng,lat,lng,true);
 if(p.stage!=='Rozkaz wyjazdu'||e.status!=='ACTIVE')return;
 const sec=Math.max(60,Math.round(r.durationSec||haversineKm(e.lat,e.lng,lat,lng)*5));
 for(const v of e.vehicles){
  const base=unitsPSP.find(u=>u.name===v.unitName)?.vehicles.find(x=>x.id===v.id&&!withdrawn(x));if(base)base.status='orange';
  v.phase='TRAVEL';v.travelOrigin=[e.lat,e.lng];v.travelGeometry=r.coordinates||[];v.travelTime=v.baseRouteSeconds=sec;
  v.returnGeometry=v.travelGeometry.slice().reverse().concat(v.returnGeometry);v.returnTime=v.returnRouteSeconds+=sec;
 }
 Object.assign(e,{city,lat,lng,street:'Wsparcie międzywojewódzkie'});p.stage='W drodze';notice90('Wyjazd plutonu • '+city);
}
function supply90(e,lead){
 const t=simClockSeconds;
 if(!e.waterSupply||grassWork(e)||e.type!=='P')return;
 const f=e.flow90??={rounds:0,info:'Rozpoznajemy punkt czerpania.',due:t+120};
 const end=e.contained||e.overhaul||e.remainingSeconds<35;
 for(const v of e.vehicles){
  let m=v.run90;if(!m)continue;
  if(v.phase!=='ONSITE'){delete v.run90;continue}
  if(!m.fill&&trafficWait(e,{...v,trafficSeen:m.seen,travelGeometry:m.path,travelTime:m.left,baseRouteSeconds:m.total}))continue;
  if(--m.left>0)continue;
  if(m.back){
   f.rounds++;delete v.run90;v.next90=t+144;
   f.info=label88(v)+' wraca z wodą. Kursów łącznie '+f.rounds+'.';
   incidentUpdate(e,v,'Woda na miejscu'+(end?'.':', po zrzucie jedziemy ponownie.'),radioVehicleLabel(lead.id),true);
  }else if(!m.fill){m.fill=true;m.left=m.total=12;m.path=[m.path.at(-1),m.path.at(-1)];m.state='Napełnianie'}
  else{m.fill=false;m.back=true;m.left=m.total=f.sec;m.path=f.path.slice().reverse();m.state='Powrót z wodą'}
 }
 if(end||t<f.due)return;
 const on=atScene(e);
 if(!f.mode){
  const source=on.find(v=>v.travelGeometry?.length>2);
  if(!source||on.some(v=>/wężow|^SW\b/i.test(v.name))||Math.random()<.25){
   f.mode='line';f.due=t+420;f.info='Rozwijamy magistralę od drugiego hydrantu.';actionReport(e,f.info);return;
  }
  const route=source.travelGeometry,pt=route.at(-1);let i=route.length-2;
  while(i>0&&haversineKm(...route[i],...pt)<1)i--;
  f.path=route.slice(i).reverse();f.sec=Math.max(10,Math.round(source.baseRouteSeconds*(f.path.length-1)/route.length)||18);
  f.mode='cars';f.info='Punkt czerpania na trasie dojazdu, około '+haversineKm(...route[i],...pt).toFixed(1)+' km od nas. Organizuję dowożenie.';actionReport(e,f.info);
 }
 if(f.mode==='line'){
  if(on.filter(v=>waterValue(v)).length>=2&&!f.ready){f.ready=true;e.waterSupply.resolved=true;f.info='Magistrala pracuje, zasilanie ciągłe.';actionReport(e,f.info)}
  return;
 }
 if(e.vehicles.filter(v=>v.run90).length>=2)return;
 const car=on.filter(v=>v!==lead&&waterValue(v)&&!(v.next90>t)&&!v.reliefFor&&!v.dutyOfficer).sort((a,b)=>waterValue(b)-waterValue(a))[0];
 if(car){
  car.run90={path:f.path,left:f.sec,total:f.sec,state:'Dojazd po wodę',seen:{}};
  f.due=t+120;actionReport(e,label88(car)+', pojedź po wodę do punktu czerpania.');
 }
}
function hold90(e){
 const road=e.road822?.s22;
 if(road&&!e.falseAlarmDetected&&e.remainingSeconds<=2&&(road.wait||road.order?.length&&!e.closure))return true;
 const x=e.tasks90;
 return !!(e.vehicles.some(v=>v.run90)&&e.remainingSeconds<=2||x&&e.remainingSeconds<=2&&(x.until>simClockSeconds||x.found&&!e.serviceArrivals?.prm||x.wait));
}
function status90(e,msg){e.tasks90.info=msg;actionReport(e,msg)}
function scene90(e,lead){
 if(e.road822){start22(e);scene22(e);traffic822(e)}
 const t=simClockSeconds,k=e.job90;
 const x=e.tasks90??={start:t,limit:t+5400};
 const elapsed=t-x.start,on=atScene(e);
 if(e.falseAlarmDetected&&!e.monitoringAlarm&&e.dispatchKind!=='ecall'&&!x.callBack&&e.cprRef){x.callBack=true;status90(e,'Nic tu nie widać. Oddzwoń do zgłaszającego, niech wyjdzie przed posesję.')}
 if(x.callBack&&!x.relay&&elapsed<540&&e.remainingSeconds<3)e.remainingSeconds=3;
 if(e.falseAlarmDetected)return;
 supply90(e,lead);
 if(!x.eta&&elapsed>90){
  const r=e.serviceLog?.find(r=>!r.arrival&&!r.end&&serviceLeft(r)>180&&serviceTypes[r.key]);
  if(r){x.eta=r.key;status90(e,'Sprawdź, ile jeszcze mamy czekać. Chodzi o '+serviceTypes[r.key][0]+'.')}
 }
 if(!x.press&&elapsed>240&&(majorFire(e)||e.people?.injured>=4||k==='museum')){
  x.press=true;call90('press','Rzecznik KM PSP','Dzień dobry, rzecznik komendy. '+getSafePlace(e)+'. Ile zastępów pracuje i czy są poszkodowani?',e);
 }
 if(!x.visit&&!k&&!e.road822?.split&&!e.road822?.s22?.wait&&elapsed>90&&isRoadCall(e)&&e.services?.police&&(e.people?.dead||e.people?.critical||Math.random()<.12)){
  x.visit=true;x.until=t+1200;call90('police','Dyżurny Policji','Proszę zachować miejsce do oględzin. Potrzebujemy jednego zastępu do czasu przyjazdu technika, około '+formatGameTime(x.until)+'.',e);
 }else if(elapsed>90&&isRoadCall(e)&&e.services?.police)x.visit=true;
 if(x.until>t&&e.remainingSeconds<=4&&!x.reduced&&!e.people?.critical&&!e.people?.dead&&!e.inquiry){
  x.reduced=true;const rest=on.filter(v=>v!==lead&&!v.dutyOfficer&&!v.specialistKind&&!v.gear);
  if(rest.length){status90(e,'Do oględzin zostaje '+label88(lead)+'. Do jednostek wracają '+list88(rest)+'.');for(const v of rest)releaseCrew(e,v)}
 }
 if(x.visit&&!x.inspected&&x.until&&t>=x.until){x.inspected=true;call90('clear','Dyżurny Policji','Technik przejął miejsce, zastęp może już wracać.',e)}
 if(e.overhaul&&!x.debris&&buildingFire(e)&&!e.closure){
  x.debris=true;
  if(Math.random()<.09){
   e.people??={};e.people.injured=(e.people.injured||0)+1;e.people.critical=true;e.patientSent=false;
   e.remainingSeconds=Math.max(e.remainingSeconds,90);x.found=true;
   urgent89(e,lead,'Przy rozbiórce znaleźliśmy jeszcze jedną osobę. Potrzebny kolejny ZRM i Policja. Przekaż do SKKW.');
   x.recall={};
   for(const key of ['prm','police'])if(key==='prm'||serviceDone(e,key)){
    x.recall[key]=true;
    for(const row of e.serviceLog||[])if(row.key===key){row.prev90=true;if(!row.end){row.end=getSimulationTimeOnly();row.result='Pierwsze wezwanie'}}
    delete e.serviceArrivals?.[key];delete e.cancelled87?.[key];e.services??={};e.services[key]=false;
   }
   e.revision=(e.revision||0)+1;
   e.province={dead:e.people.dead||0,requested:t,previous:e.province?.report||''};
   notice90('Karta '+e.id+' • uzupełnij meldunek telefoniczny do SKKW.');
  }
 }
 if(!k){
  if(!x.owner&&!e.overhaul&&e.type==='P'&&/magazyn|hali składow/i.test(e.desc)&&!e.monitoringAlarm){
   x.owner=true;status90(e,'Ustal z właścicielem, co jest składowane w magazynie.');
  }
  if(!x.callBack&&e.cprRef&&!e.monitoringAlarm&&/nie (?:stwierdz|znale|widzi|potwierdz)|brak (?:oznak|zagroż)|nic nie widać/i.test(e.reconReport)){
   x.callBack=true;status90(e,'Na miejscu nic nie widać. Oddzwoń do zgłaszającego, niech wskaże miejsce.');
  }
  return;
 }
 if(!x.started){
  x.started=true;x.wait=true;x.info=cases90[k][1];x.owner=k==='store';
  if(k==='flat'&&!e.services?.police&&!e.serviceArrivals?.police)request813(e,'police');
  if(k==='water')x.points=[e.street,prgAddress(PRG_ADDRESS_DATA[e.city].find(row=>row[0]&&row[0]!==PRG_ADDRESS_DATA[e.city][0][0]&&haversineKm(e.lat,e.lng,row[2],row[3])>.5)||PRG_ADDRESS_DATA[e.city][1])];
  if(k==='tank')x.limit=t+14400;
 }
 if(!x.wait)return;
 if(k==='tank'&&x.tanker&&!x.pump)x.info='Cysterna zastępcza • '+formatGameTime(x.tanker);
 if(k==='silo'&&elapsed>900&&!x.recheck){x.recheck=true;status90(e,'Potwierdź dojazd grupy wysokościowej i ZRM.')}
 let msg='';
 if(k==='flat'&&e.serviceArrivals?.police)msg='Patrol na miejscu. Po uzgodnieniu z policjantami otworzyliśmy lokal.';
 if(k==='snow'&&on.some(v=>ospOnCard861(v)&&terrain90(v)))msg='Terenowy dotarł. Zespół z wyposażeniem przewieziony do pacjenta.';
 if(k==='silo'&&on.some(v=>v.specialistKind==='height'||v.id==='302[L]72')&&e.serviceArrivals?.prm)msg='Grupa wysokościowa wydobyła poszkodowanego. Przekazany ZRM.';
 if(k==='tank'&&x.tanker&&t>=x.tanker){
  if(!x.pump){x.pump=t+7200;status90(e,'Druga cysterna na miejscu. Rozpoczyna się przepompowywanie ładunku.')}
  if(t>=x.pump)msg='Ładunek przepompowany, zbiornik pusty.';
 }
 if(k==='water'&&x.deliveries){
  for(const d of x.deliveries)if(!d.done&&t>=d.time){d.done=true;status90(e,d.type+' na miejscu. Wydajemy wodę przy '+d.place+'.')}
  if(x.deliveries.filter(d=>d.done).length===2)msg='Oba punkty działają. Dystrybucję przejmuje gmina.';
 }
 if(k==='river'){
  const i=Math.min(2,Math.floor(elapsed/480)),bridges=['Muzyczna','Piłsudskiego','Fabryczna'];
  if(!x.barrier&&x.bridge!==i){x.bridge=i;status90(e,'Czoło plamy przy moście • '+bridges[i]+'. '+(i<2?'Kolejny punkt kontroli • '+bridges[i+1]+'.':'Sprawdzamy brzegi.'))}
  if(on.length>=2&&elapsed>=480&&!x.barrier){x.barrier=t+300;x.patrol=(on.find(v=>v!==lead)||on[1]).id;status90(e,label88(on.find(v=>v!==lead)||on[1])+', sprawdź brzeg przy '+bridges[Math.min(i+1,2)]+'. Rozstawiamy zaporę.')}
  if(x.barrier&&!on.some(v=>v.id===x.patrol)){delete x.barrier;status90(e,'Potrzebny zastęp do dalszej kontroli rzeki.')}
  if(t>=x.barrier){incidentUpdate(e,on.find(v=>v.id===x.patrol),'Poniżej zapory nie widać już śladu na wodzie.',radioVehicleLabel(lead.id),true);msg='Zapora zatrzymała plamę. Zbieramy zanieczyszczenia z powierzchni wody.'}
 }
 if(k==='museum'&&x.relay&&on.length<2&&!x.more){x.more=true;status90(e,'Podeślij jeszcze jeden zastęp do pomocy przy ewakuacji zbiorów.')}
 if(k==='museum'&&x.relay&&on.length>=2&&!x.packed){x.packed=t+600;status90(e,'Z opiekunem zbiorów wynosimy wskazane eksponaty z sąsiedniej sali.')}
 if(k==='museum'&&t>=x.packed)msg='Eksponaty przekazane pracownikom muzeum.';
 if(k==='store'&&x.relay)msg='Przyjąłem informacje o zawartości magazynu. Przekazuję dowódcom.';
 if(msg){x.wait=false;x.resolved=true;status90(e,msg)}
 else if(t>=x.limit&&!x.late){x.late=true;status90(e,'Nadal czekamy na wsparcie. Potwierdź dalsze dyspozycje.')}
}
function terrain90(v){return /4\s*[x×]\s*4|6\s*[x×]\s*6|terenow|star 266|unimog|pickup|hilux|ranger/i.test(v.name)}
function reply90(e,text){
 const x=e.tasks90,v=incidentLead(e),n=normalizeRadioText(text);
 if(!v||e.status!=='ACTIVE')return;
 if(e.road822?.s22?.lanes&&/przejezd|ktory pas|co z ruchem|droga wolna/.test(n)){
  dispatchLine(e,currentCountyCallsign,radioVehicleLabel(v.id),text,true);actionReport(e,laneText22(e.road822.s22),v);return true;
 }
 if(!x)return;
 let msg;
 if(x.brief&&!x.relay&&/wlasciciel|ochron|opiekun|muze|zbior|eksponat|magazyn|ramp|sklad|farb|papier|karton|mebl|lakier|zglaszaj|bram|wejsc|czeka przy/.test(n)&&!text.includes('?')){
  x.relay=true;msg='Przyjąłem, przekazuję zastępom.';if(x.callBack)msg='Przyjąłem, sprawdzimy wskazane wejście.';
 }else if(x.eta&&x.eta!=='done'&&/minut|\bmin\b|juz jed|w drodze|dojada|beda za/.test(n)&&!text.includes('?')){msg='Przyjąłem czas dojazdu, czekamy.';x.eta='done'}
 else if((e.job90||x.visit)&&/na jakim etapie|co z (cystern|plam|woda|patrol|eksponat)|jak sytuacja/.test(n))msg=x.info;
 if(!msg)return;
 dispatchLine(e,currentCountyCallsign,radioVehicleLabel(v.id),text,true);actionReport(e,msg,v);return true;
}
const contacts90={road22:'Dyżurny GDDKiA',store:'Właściciel magazynu',museum:'Opiekun zbiorów',tank:'Przewoźnik',water:'Urząd gminy',caller:'Zgłaszający',guard:'Ochrona',admin:'Administrator'};
function answer90(c,e,n){
 const s=state90(),x=e?.tasks90,k=c.kind90;
 if(k==='road22'&&e?.road822?.s22&&e.status==='ACTIVE')return phone22(e,n);
 if(c.site){
  const a=s.sites.find(y=>y.key===c.site);if(!a)return c.opening;
  if(/wej|bram|dojaz|klucz/.test(n))return a.entry;
  if(/czuj|stref|alarm|gdzie/.test(n))return monitorText8(a)+'. '+a.entry;
  return a.place+'. '+(a.until?'Przerwa serwisowa do '+formatGameTime(a.until)+'.':'Transmisja włączona. '+a.entry);
 }
 if(k==='platoon')return s.platoon?plan90(s.platoon)+' '+s.platoon.stage+'.':c.opening;
 if(k==='press'){
  if(/zastep|osob|rann|poszkod|ofiar|sil|\d/.test(n)){c.noted=true;return 'Dziękuję. Proszę jeszcze o informację, czy sytuacja jest opanowana.'}
  return c.noted?'Przyjąłem, dziękuję za aktualizację.':'Potrzebuję potwierdzonej liczby zastępów i informacji o poszkodowanych.';
 }
 if(!x||!e||e.status!=='ACTIVE')return c.opening;
 if(k==='store'||k==='museum'||k==='caller'){
  x.brief??=k==='store'?outingPick(['Za rampą są kartony i papier.','Składujemy meble i materace.','Za rampą stoją pojemniki z farbami i lakierami.']):k==='museum'?'Czekam przy bramie z wykazem zbiorów. Najpierw dokumenty z sąsiedniej sali.':'Jestem przy bocznym wejściu. Wyjdę przed bramę i wskażę miejsce.';
  return x.brief;
 }
 if(k==='tank'){
  if(!x.tanker&&/wys|podstaw|potrzeb|zastep|cystern|przepomp|organiz/.test(n))x.tanker=simClockSeconds+3600+Math.floor(Math.random()*3600);
  return x.tanker?(x.tanker>simClockSeconds?'Cysterna wysłana. Przewidywany dojazd o '+formatGameTime(x.tanker)+'.':'Kierowca zgłosił dojazd.'):'Czy mamy podstawić cysternę zastępczą?';
 }
 if(k==='water'){
  x.deliveries??=[];
  for(const [i,type] of ['Cysterna do wody pitnej','Kontener do wody pitnej'].entries()){
   if((/oba|obydw|dwa punk/.test(n)||(i?/kontener/:/cystern/).test(n))&&!x.deliveries.some(d=>d.type===type))x.deliveries.push({type,place:x.points[i],time:simClockSeconds+900+i*600});
  }
  return x.deliveries.map(d=>d.type+' • '+d.place+' • '+(d.done?'na miejscu':formatGameTime(d.time))).join('. ')||'Podstawić cysternę, kontener czy oba? Punkty przy '+x.points.join(' oraz ')+'.';
 }
 return c.opening;
}
function options90(e){
 const x=e.tasks90||{},opts=[];
 if(e.road822?.s22)opts.push('road22');
 if(x.owner||e.job90==='store')opts.push('store');
 if(x.callBack)opts.push('caller');
 if(['museum','tank','water'].includes(e.job90)&&x.started)opts.push(e.job90);
 return opts;
}
function operate90(q,e){
 if(['drone22','tow22','gate22'].includes(q.do90))return roadOp22(q,e);
 const s=state90(),p=s.platoon;
 if(q.do90==='brief'){
  if(e?.status!=='ACTIVE'||!e.tasks90?.brief||e.tasks90.relay||!reply90(e,e.tasks90.brief))throw Error('Nie można przekazać informacji. Sprawdź kartę i obecność KDR.');
  return;
 }
 if(q.do90==='light'){
  const v=unitsPSP.flatMap(u=>u.vehicles).find(v=>v.id===q.car&&!gearKind(v));
  if(!v)throw Error('Brak pojazdu.');
  if(q.on===true)alarm90(v,true);else delete s.lights[v.id];return;
 }
 if(q.do90==='assemble')return assemble90(p,q.ids);
 if(q.do90==='go')return go90(p);
 if(q.do90==='refuse'&&p?.stage==='Kompletowanie'){p.active=false;p.stage='Brak sił';notice90('SKKW przyjęło informację o braku sił.');return}
 if(q.do90==='dial'){
  const site=s.sites.find(a=>a.key===q.site),k=q.contact;
  if(!(site?['guard','admin'].includes(k):e?.status==='ACTIVE'&&options90(e).includes(k)))throw Error('Kontakt nieaktywny.');
  const label=contacts90[k]+(site?' • '+site[k]:' • ID '+e.id);
  if(swdPhoneCalls.some(a=>a.label===label&&a.site===site?.key&&a.status!=='ended'))throw Error('Połączenie jest już aktywne.');
  const c=call90(k,label,'Dzień dobry, słucham.',site?events.find(y=>y.id===site.id):e,{site:site?.key});
  c.status='active';c.logs.push(label+': '+c.opening);dialDelay(c,q);return c.key;
 }
 throw Error('Sprawdź aktualny stan panelu.');
}
let panel90,ctx90;
function frame90(seq){
 if(regional.desk90?.seq&&seq!==regional.desk90.seq&&Object.keys(regional.desk90.lights).length){
  try{
   ctx90??=new (window.AudioContext||window.webkitAudioContext)();
   const a=ctx90,o=a.createOscillator(),g=a.createGain(),t=a.currentTime;
   o.disconnect();g.disconnect();
   for(let i=0;i<8;i++)for(const [freq,amp] of [[920,.10],[1470,.055],[2310,.025]]){const bell=a.createOscillator(),gain=a.createGain(),start=t+i*.24;bell.frequency.value=freq;gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(amp,start+.008);gain.gain.exponentialRampToValueAtTime(.001,start+.21);bell.connect(gain);gain.connect(a.destination);bell.start(start);bell.stop(start+.22);}
  }catch{}
 }
 if(panel90?.isConnected)panel90.refresh();
}
function desk90(tab){
 if(panel90?.isConnected)panel90.remove();
 const d=panel90=extraDialog('Stanowisko kierowania • Lublin',710),body=document.createElement('section');
 let station=1,marked=new Set(),last='';
 const send=async(do90,data={})=>{
  try{const key=await opsRequest('desk90',{do90,...data});if(do90==='dial'){d.remove();openSwdPhone(key)}}
  catch(err){alert(err.message)}
 };
 const tabs=['DWA','Działania','Obiekty SSP','Utrudnienia','Pluton'];
 const btn=(p,label,fn)=>{const b=extraButton(p,label,fn);b.style.margin='3px';return b};
 const buttons=tabs.map((name,i)=>btn(d,name,()=>{tab=i;last='';d.refresh()}));
 btn(d,'Zamknij',()=>d.remove());d.append(body);
 function row(text){
  const el=document.createElement('div');el.style.cssText='padding:7px;border-top:1px solid #b5b39f;line-height:1.55;white-space:pre-line';el.textContent=text;body.append(el);return el;
 }
 d.refresh=()=>{
  const s=regional.desk90||{sites:[],lights:{}},p=s.platoon;
  const list=events.filter(e=>e.status==='ACTIVE'&&(e.road822?.s22||e.flow90||e.job90||e.tasks90?.info||e.tasks90?.points));
  const sig=JSON.stringify([tab,station,[s.lights,list.map(e=>[e.id,e.road822?.s22,e.serviceArrivals,e.vehicles.map(v=>[v.phase,v.site22,!!v.via22]),e.tasks90,e.flow90?.info,e.vehicles.map(v=>v.run90?.state)]),s.sites,regional.roads,p][tab]]);
  if(last===sig)return;last=sig;body.replaceChildren();buttons.forEach((b,i)=>b.disabled=i===tab);
  if(tab===0){
   for(let i=1;i<=6;i++)btn(body,'JRG '+i,()=>{station=i;d.refresh()}).disabled=station===i;
   row('Zielona kontrolka oznacza aktywny alarm. Kliknięcie włącza lub wyłącza wyświetlacz bez dysponowania pojazdu.');
   const grid=row('');grid.style.display='grid';grid.style.gridTemplateColumns='repeat(auto-fit,minmax(180px,1fr))';
   for(const v of unitsPSP.flatMap(u=>u.vehicles).filter(v=>v.id.startsWith('30'+station+'[L]')&&!gearKind(v)&&!withdrawn(v))){
    const on=!!s.lights[v.id];const b=btn(grid,(on?'● ':'○ ')+v.id+'\n'+v.name,()=>send('light',{car:v.id,on:!on}));
    b.style.cssText+=';height:auto;white-space:pre-line;padding:8px;background:'+(on?'#14723f;color:white':'#deddd3;color:#202020');
   }
  }else if(tab===1){
   if(!list.length)row('Brak dodatkowych ustaleń dla aktywnych kart.');
   for(const e of list){
    const x=e.tasks90||{};
    const snow=e.job90==='snow'&&x.wait?unitsOSP.filter(u=>u.vehicles.some(v=>terrain90(v)&&!withdrawn(v))).map(u=>u.name).join(', '):'';
    const a=row(['ID '+e.id+' • '+getSafePlace(e),x.info,snow?'Wozy terenowe w wykazie • '+snow:'',x.points?.join(' / '),x.deliveries?.map(d=>d.type+' • '+d.place+' • '+(d.done?'na miejscu':formatGameTime(d.time))).join(' / '),x.brief&&!x.relay?'Przekaż KDR przez radio. '+x.brief:'',e.flow90?.info,...e.vehicles.filter(v=>v.run90).map(v=>v.id+' • '+v.run90.state)].filter(Boolean).join('\n'));
    panel22(e,a,btn,send);
    if(x.brief&&!x.relay)btn(a,'Przekaż informację KDR przez radio',()=>send('brief',{id:e.id}));
    for(const contact of options90(e))btn(a,'☎ '+contacts90[contact],()=>send('dial',{id:e.id,contact}));
   }
  }else if(tab===2){
   if(!s.sites.length)row('Obiekty pojawiają się w kartotece po pierwszym alarmie SSP.');
   for(const x of s.sites){
    const a=row(x.name+' • '+x.place+'\n'+monitorText8(x)+'\n'+x.entry+' • '+(x.until?'Serwis do '+formatGameTime(x.until):'Transmisja aktywna'));
    for(const contact of ['guard','admin'])btn(a,'☎ '+contacts90[contact]+' • '+x[contact],()=>send('dial',{site:x.key,contact}));
   }
  }else if(tab===3){
   if(!regional.roads?.length)row('Brak zgłoszonych utrudnień.');
   for(const r of regional.roads||[]){
    const a=row((r.name||trafficKinds[r.kind][0])+' • '+trafficKinds[r.kind][0]+' do '+formatGameTime(r.until));
    btn(a,'Pokaż na mapie',()=>{d.remove();switchMainView('map');if(leafletMap)leafletMap.setView(r.point,16)});
   }
  }else if(p){
   row(plan90(p)+'\n'+p.stage);
   if(p.stage==='Kompletowanie'){
    for(const id of p.list){
     const a=row(''),box=document.createElement('input');box.type='checkbox';box.checked=marked.has(id);
     box.onchange=()=>box.checked?marked.add(id):marked.delete(id);a.append(box,id);
    }
    btn(body,'Alarmuj i skieruj na koncentrację',()=>send('assemble',{ids:[...marked]}));
    btn(body,'Zgłoś brak sił',()=>send('refuse'));
   }else if(p.stage==='Rozkaz wyjazdu')btn(body,'Potwierdź wyjazd plutonu',()=>send('go'));
  }else row('Brak polecenia SKKW. Po otrzymaniu telefonu tutaj skompletujesz pluton.');
 };
 d.refresh();
}
const venues822=[
 [['Lipowa 13','Władysława Orkana 6','Al. Wincentego Witosa 32','aleja Unii Lubelskiej 2','Aleja Spółdzielczości Pracy 34'],[
 ['P','Dym z okapu w lokalu gastronomicznym w galerii. Obsługa wyprowadza klientów.','Pali się filtr w okapie. Sprawdzamy kanał wentylacyjny.'],
 ['MZ','Winda w galerii zatrzymała się między piętrami. W środku rodzic z dzieckiem.','Kontakt z obiema osobami zachowany, konserwator w drodze.'],
 ['MZ','Woda z uszkodzonej instalacji zalewa pasaż handlowy i schodzi do lokalu piętro niżej.','Obsługa zamknęła dopływ. Sprawdzamy pomieszczenia na dolnej kondygnacji.'],
 ['P','Dym z rozdzielnicy na zapleczu sklepu. Ochrona czeka przy wejściu dla dostaw.','Nadpalona izolacja przewodów w rozdzielnicy, bez przerzutu ognia.']]],
 [['Aleje Zygmuntowskie 4','Łabędzia 4'],[
 ['MZ','Pękł przewód w maszynowni pływalni. Woda napływa do pomieszczenia technicznego.','Obsługa odcięła dopływ, wypompowujemy wodę z maszynowni.'],
 ['P','Pracownik pływalni zauważył dym z wentylatora w szatni.','Pożar silnika wentylatora, pomieszczenie opuszczone.']]],
 [['Dra Kazimierza Jaczewskiego 8','Aleje Racławickie 23','Lubartowska 81'],[
 ['MZ','Winda szpitalna stanęła z pacjentem i personelem. Technicy czekają przy wejściu.','Personel ma kontakt z oddziałem. Ustalamy dostęp z konserwatorem.'],
 ['P','Dym w pomieszczeniu gospodarczym na oddziale. Personel przeniósł pacjentów do drugiego skrzydła.','Palił się pojemnik na odpady, sprawdzamy zadymione pomieszczenia.']]]
];
function venue822(id){
 const choices=[];
 for(const [places,stories] of venues822)for(const street of places){
  const p=prgExact('Lublin',street);
  if(!p||!cprPointFresh('Lublin',street,p.lat,p.lng))continue;
  const jrg=getJRGForCoordinates(p.lat,p.lng);if(!jrg)continue;
  for(const [type,desc,recon814] of stories)if(!(regional.venues822||[]).includes(desc))choices.push({city:'Lublin',street,...p,jrg,type,desc,recon814});
 }
 if(!choices.length)return false;
 const a=outingPick(choices);
 regional.venues822=[...(regional.venues822||[]),a.desc].slice(-5);
 currentCPRData={...a,id,caller:'Pracownik obiektu',scenario:true,dispatchKind:'venue822',subtype:a.type==='P'?'P - Instytucje, obiekty użyteczności publicznej':'Inne MZ'};
 rememberCprPoint(a);
 for(const k of ['id','city','street','caller','desc'])safeSetElementText('cpr-'+k,currentCPRData[k]);
 shiftStats.cprTotalGenerated++;startCprFormatkaAlarm();saveSimulationState();return true;
}

// Ekspresówki – geometria obiektów pozostaje poza zapisem zmiany.
function index22(net,data){
 const nodes=data.elements.filter(n=>Number.isFinite(n.lat)&&Number.isFinite(n.lon));
 net.cameras=nodes.filter(n=>n.tags?.man_made==='surveillance'&&/traffic/.test(n.tags['surveillance:type']+' '+n.tags['surveillance:zone']+' '+n.tags['surveillance:purpose']+' '+n.tags.surveillance));
 net.gates=[];net.crossings=[];
 const gates=nodes.filter(n=>/^(lift_gate|gate|swing_gate)$/.test(n.tags?.barrier));
 for(const w of net.features){
  const t=w.tags,g=w.geometry.map(p=>[p.lat,p.lon]);
  if(t.highway==='service'&&gates.length){
   for(const gate of gates){
    if(![gate.tags,t].some(a=>a.emergency==='yes'||a.access==='emergency'||a.service==='emergency_access'))continue;
    const i=g.findIndex(a=>a[0]===gate.lat&&a[1]===gate.lon);if(i<0)continue;
    for(const path of [g.slice(i),g.slice(0,i+1).reverse()]){
     if(path.length<2)continue;
     const s=net.find(x=>!x.kind&&String(x.a)===String(path.at(-1)));
     if(s)net.gates.push({s,path});
    }
   }
  }
  if(!t.bridge||t.bridge==='no'||! /^(primary|secondary|tertiary|unclassified|residential|service)$/.test(t.highway)||Number(t.layer||1)<1)continue;
  const min=Math.min(...g.map(x=>x[0])),max=Math.max(...g.map(x=>x[0]));
  for(const s of net){
   if(s.kind||s.bridge22||Math.max(s.a[0],s.b[0])<min||Math.min(s.a[0],s.b[0])>max)continue;
   for(let i=1;i<g.length;i++){
    const a=g[i-1],b=g[i],diff=(a,b)=>a.map((x,j)=>x-b[j]),det=(a,b)=>a[0]*b[1]-a[1]*b[0];
    const u=diff(s.b,s.a),v=diff(b,a),d=diff(a,s.a),den=det(u,v);
    if(!den)continue;
    const f=det(d,v)/den,h=det(d,u)/den;
    if(f<0||f>1||h<0||h>1||Math.abs(angle822(s.bearing,bear822(a,b))-90)>56)continue;
    const cross=at822(s,f);
    // Osobny punkt na pomoście, kilka metrów od osi dolnej jezdni.
    const end=h>.5?a:b,dist=haversineKm(...cross,...end);
    if(dist<.003)continue;
    const [lat,lng]=at822({a:cross,b:end},Math.min(.95,.012/dist));
    net.crossings.push({s,f,upper:{kind:'upper',lat,lng,axis:bear822(a,b),name:String(t.ref||t.name||'droga lokalna').replace(/[<>&]/g,'').slice(0,65)}});
   }
  }
 }
}
function equip22(p,net){
 if(p.kind!=='road')return p;
 const near=net.crossings?.find(x=>x.s.id===p.seg&&Math.abs(x.f-p.frac)*x.s.len<15);
 if(near){p.upper=near.upper;p.bridge=true}
 p.camera=!!net.cameras?.some(n=>haversineKm(p.lat,p.lng,n.lat,n.lon)<.125);
 if(net.gates?.length){
  let s=net.find(x=>x.id===p.seg),dist=s?.len*p.frac;
  const path=[[p.lat,p.lng]];
  while(s&&dist<2500){
   path.unshift(s.a);
   const g=net.gates.find(x=>x.s===s);
   if(g){p.gate=[...g.path.slice(0,-1),...path];break}
   s=s.prev;dist+=s?.len||0;
  }
 }
 return p;
}
function opposite22(p){
 const f=patrolPoints89.find(a=>a[0]===p.road&&a[2]===p.town&&a[6]!==p.direction&&haversineKm(p.lat,p.lng,a[4],a[5])<.2);
 if(!p.seg)return f&&fixed822(f);
 let best,limit=.05;
 for(const s of net822){
  if(s.kind||!s.roads.includes(p.road)||angle822(s.bearing,p.bearing)<145)continue;
  const t=project822(s,[p.lat,p.lng]),dist=haversineKm(p.lat,p.lng,...at822(s,t));
  if(dist>=limit||dist<.003)continue;
  limit=dist;best=local822(s,t,net822,false);
 }
 return best&&best.direction!==p.direction?best:null;
}
function setup22(c,p,row,tank){
 const r=c.road822;
 if(p.kind!=='road'&&p.kind!=='exit')return c;
 r.mode=row[6]||(/przewróciła się|leży na boku/i.test(row[0])&&/ciężarówka/i.test(row[0])?'heavy':/przebiła bariery/.test(row[0])?'both':'');
 if(r.mode==='heavy')r.spill=Math.random()<.42;
 if(r.mode==='crisis'||r.mode==='bridge'){
  r.split=true;r.block=true;
  if(r.mode==='crisis'){
   c.street='Wiadukt nad '+r.area+' • '+r.upper.name+' • '+c.street.split(', ').slice(1,-1).join(', ');
   c.desc=c.street+'. '+row[0];c.caller='Świadek';c.site='Wiadukt';c.subtype='MZ - Inne';
   Object.assign(c,{lat:r.upper.lat,lng:r.upper.lng});r.correction=false;
  }
 }
 if(!tank&&p.kind==='road'&&!r.split&&!r.correction&&r.mode!=='both'&&Math.random()<.15){
  const wrong=opposite22(p);
  if(wrong){
   const old=c.street;
   r.actual={...p,street:old};r.reported=wrong;
   c.street=[p.area,wrong.kmMark?'ok. km '+wrong.kmMark:'okolice miejscowości '+p.town,'kierunek '+wrong.direction].join(', ');
   Object.assign(c,{lat:wrong.lat,lng:wrong.lng,direction:wrong.direction,kmMark:wrong.kmMark,caller:'Kierowca z przeciwnej jezdni'});
   c.desc=c.desc.replace(old,c.street);
  }
 }
 return c;
}
function start22(e){
 const r=e.road822;
 if(!r||r.kind==='mop'||r.s22)return;
 const x=r.s22={};
 if(r.reported)x.verify=simClockSeconds+180;
 if(r.kind==='road'&&(r.block||e.job90==='tank')&&Math.random()<.35)x.jam=true;
 if(r.mode==='heavy')x.heavy=true;
}
function destination22(e,v){
 const r=e.road822;
 if(v.toPoint&&e.point)return e.point;
 if(v.site22==='upper'&&r?.upper)return [r.upper.lat,r.upper.lng];
 if(v.site22==='lower'&&r)return [r.lat,r.lng];
 return [e.lat,e.lng];
}
function current22(e,v){
 const a=unitExactLocations[v.unitName],b=v.travelOrigin||v.recalledReturnTarget||a;
 const from=Array.isArray(b)?b:[b.lat,b.lng];
 if(v.phase==='PREP')return from;
 if(v.travelGeometry?.length>1)return moveOrigin(e,v);
 const to=destination22(e,v),ratio=Math.min(1,Math.max(0,1-v.travelTime/Math.max(1,v.baseRouteSeconds)));
 return at822({a:from,b:to},ratio);
}
function reroute22(v,from,to,via=null){
 const pts=[from,...(via||[to])];
 const km=pts.slice(1).reduce((d,p,i)=>d+haversineKm(...pts[i],...p),0);
 v.travelOrigin=from;v.travelGeometry=[];v.returnGeometry=[];v.via22=via;
 v.travelTime=v.baseRouteSeconds=Math.max(6,Math.round(km*23));
 v.returnTime=v.returnRouteSeconds=v.travelTime;
 v.route22=(v.route22||0)+1;pendingRoadRetries.delete(v);delete v.pending83;
}
function verify22(e){
 const r=e.road822;
 if(!r.reported)return;
 const cars=e.vehicles.filter(v=>['PREP','TRAVEL'].includes(v.phase)&&!v.toPoint).map(v=>[v,current22(e,v)]);
 const p=r.actual;
 Object.assign(e,{lat:p.lat,lng:p.lng,street:p.street,highwayDirection:p.direction,kmMark:p.kmMark,revision:(e.revision||0)+1});
 delete r.reported;delete r.actual;r.corrected=true;
 for(const [v,from] of cars)reroute22(v,from,[p.lat,p.lng]);
 r.s22.note='Korekta kierunku • '+p.street;
 log8(e,'GDDKiA',r.s22.note);
 for(const [v] of cars)if(v.phase==='TRAVEL')incidentUpdate(e,v,sk88(label88(v))+'przyjąłem zmianę kierunku na '+p.direction+'.',currentCountyCallsign,true);
}
function split22(e){
 const r=e.road822,lead=incidentLead(e);
 if(!r.split||!lead||e.closure||r.s22.complete)return;
 const other=r.mode==='crisis'?'lower':'upper',name=other==='upper'?'wiadukt • '+r.upper.name:r.area+' pod wiaduktem, kierunek '+r.direction;
 const x=r.s22;
 if(e.vehicles.some(v=>v.site22===other&&['PREP','TRAVEL','ONSITE'].includes(v.phase)))return;
 const v=e.vehicles.find(v=>['TRAVEL','PREP'].includes(v.phase)&&!v.awaitAlarm&&!v.toPoint&&!v.staged&&!gearKind(v)&&!v.reliefFor);
 if(!v){
  if(!x.asked){x.asked=true;actionReport(e,'Podeślij jeszcze jeden zastęp na '+name+'.')}
  return;
 }
 const from=current22(e,v);v.site22=other;reroute22(v,from,destination22(e,v));
 actionReport(e,label88(v)+' kieruję na '+name+'.');
 x.note=label88(lead)+' • '+(other==='upper'?'pod wiaduktem':'na wiadukcie')+' / '+label88(v)+' • '+name;
}
function approach22(e,v){
 const r=e.road822,x=r?.s22;
 if(!x||v.toPoint||v.staged)return false;
 if(r.reported&&(simClockSeconds>=x.verify||v.travelTime<=2||e.serviceArrivals?.road)){
  verify22(e);call90('verify22','Patrol GDDKiA','Świadek pomylił jezdnie. Potwierdzam '+e.street+'.',e);
 }
 if(r.split)split22(e);
 if(x.jam&&!v.via22&&v.travelTime<=Math.max(4,v.baseRouteSeconds*.35)){
  if(!x.until){
   x.until=simClockSeconds+240;
   incidentUpdate(e,v,sk88(label88(v))+'stoimy w korku, nie ma korytarza życia. Potrzebny patrol.',currentCountyCallsign,true);
  }
  if(e.serviceArrivals?.police)x.until=Math.min(x.until,simClockSeconds+12);
  if(simClockSeconds<x.until)return true;
  x.jam=false;incidentUpdate(e,v,sk88(label88(v))+'mamy przejazd, jedziemy dalej.',currentCountyCallsign,true);
 }
 return false;
}
function lanes22(e){
 const r=e.road822,x=r.s22;
 if(r.kind!=='road'||!e.lane89||x.lanes)return;
 const both=['both','crisis'].includes(r.mode);
 const main=r.block||both?[1,1]:/^1/.test(e.lane89)?[1,0]:/^2/.test(e.lane89)?[0,1]:[0,0];
 x.lanes=[main,both?[1,1]:[0,0]];
 x.names=[r.direction,opposite22(r)?.direction||'przeciwny'];
 x.base=Math.max(15,e.remainingSeconds);
 x.order=[[1,0],[1,1],[0,1],[0,0]].filter(([i,j])=>x.lanes[i][j]);
 e.roadFlow={stage:x.order.length?0:2,initial:x.base,closed:main.every(Boolean),text:laneText22(x)};
}
function laneText22(x){
 return x.lanes?.map((row,i)=>'Kierunek '+x.names[i]+' • '+(row.every(Boolean)?'oba pasy zamknięte':row.some(Boolean)?(row[0]?'prawy':'lewy')+' zamknięty':'oba pasy wolne')).join('\n');
}
function report22(e,msg){
 e.road822.s22.info=msg;actionReport(e,msg);log8(e,'KDR',msg);
}
function scene22(e){
 const r=e.road822,x=r.s22,t=simClockSeconds;
 if(!x||e.falseAlarmDetected)return;
 lanes22(e);split22(e);
 if(x.start==null){
  x.start=t;
  if(r.mode==='crisis'){x.wait=true;report22(e,'Potrzebuję Policji z negocjatorem i ZRM. Zabezpieczcie też jezdnie pod wiaduktem.')}
  if(r.mode==='search'){x.wait=true;x.end=t+1800;report22(e,'W aucie nikogo nie ma. Zaczynamy przeszukanie terenu za ogrodzeniem. Sprawdź możliwość użycia drona.')}
  if(x.heavy){x.wait=true;report22(e,'Zwykła laweta nie wystarczy. Potrzebuję ciężkiej pomocy drogowej do postawienia zestawu.')}
 }
 if(r.mode==='bridge'&&!x.complete){
  x.wait=!atScene(e).some(v=>v.site22==='upper');
  if(!x.wait){x.complete=true;report22(e,'Zastęp na wiadukcie. Górna droga zabezpieczona, obiekt przekazujemy do oceny zarządcy.')}
 }
 if(r.mode==='crisis'&&x.wait){
  if(e.serviceArrivals?.police&&!x.neg){x.neg=t+600;report22(e,'Patrol na miejscu, Policja organizuje negocjatora.')}
  if(t>=x.neg&&!x.talk){x.talk=t+480;report22(e,'Negocjator na wiadukcie. Trwa rozmowa.')}
  if(t>=x.talk&&e.serviceArrivals?.prm&&atScene(e).some(v=>v.site22==='lower')){
   x.complete=true;x.wait=false;report22(e,'Osoba w bezpiecznym miejscu, przekazana zespołowi ratownictwa medycznego.');
  }
 }
 if(r.mode==='search'&&x.wait){
  if(x.drone&&t>=x.drone&&!x.air){x.air=true;x.end=Math.min(x.end,t+300);report22(e,'Operator na miejscu, dron sprawdza teren za ogrodzeniem.')}
  if(t>=x.end){
   x.wait=false;report22(e,(x.air?'Operator drona wskazał miejsce. ':'')+'Znaleźliśmy kierowcę poza pasem drogowym. Jest przytomny, pozostaje pod opieką ratowników.');
  }
 }
 if(x.heavy&&x.wait){
  if(e.serviceArrivals?.tow&&!x.tow&&!x.light){x.light=true;report22(e,'Przyjechała laweta do osobówek. Nadal czekamy na ciężki holownik.')}
  if(t>=x.tow&&!x.lifting){x.lifting=t+300;report22(e,'Ciężka pomoc na miejscu. Przygotowują zestaw do podnoszenia.')}
  if(t>=x.lifting&&e.remainingSeconds<=20&&!x.lift){
   x.lift=true;
   if(r.spill){
    x.cleanup=t+600;e.remainingSeconds=Math.max(60,e.remainingSeconds);e.contained=false;
    if(x.lanes){x.lanes[0]=[1,1];x.order=[[0,1],[0,0]];x.base=60;e.closed83=true;e.roadFlow={stage:0,closed:true,initial:60,text:laneText22(x)}}
    r.jam=true;r.done=false;r.next=t+60;r.size=r.size||0;
    report22(e,'Przy podnoszeniu zestawu puścił zbiornik. Olej napędowy na jezdni, ponownie zamykamy przejazd. Potrzebny zarządca drogi.');
   }else{x.wait=false;report22(e,'Zestaw na kołach, pomoc drogowa zabiera pojazd.')}
  }
  if(t>=x.cleanup){x.wait=false;report22(e,'Wyciek zatrzymany, jezdnia oczyszczona.')}
 }
 if(x.lanes&&x.order.length){
  e.closed83=x.lanes[0].every(Boolean);
  if(x.wait||e.tasks90?.wait||e.tasks90?.until>t||e.remainingSeconds>2&&(e.inquiry&&!e.inquiry.done||patientWaiting(e))||e.remainingSeconds>x.base*(.12+.14*(x.order.length-1))||t<x.nextLane)return;
  const [i,j]=x.order.shift();x.lanes[i][j]=0;x.nextLane=t+48;
  e.closed83=x.lanes[0].every(Boolean);
  const msg='Kierunek '+x.names[i]+', '+(j?'lewy':'prawy')+' pas otwarty.'+(x.lanes[i].some(Boolean)?'':' Oba pasy przejezdne.');
  e.roadFlow={stage:x.order.length?1:2,text:laneText22(x),closed:e.closed83,initial:x.base};
  actionReport(e,msg);
 }
}
function phone22(e,n){
 const r=e.road822,x=r.s22,t=simClockSeconds;
 if(/kamer|obraz|monitor|widac|kierun|potwierdz/.test(n)){
  if(!r.camera)return 'Nie mamy obrazu z tego miejsca. Potwierdzenie po dojeździe patrolu.';
  verify22(e);return 'Na obrazie z kamery widać '+(r.mode==='crisis'?'osobę na wiadukcie':r.mode==='search'?'auto na dachu':x.heavy?'ciężarówkę na jezdni':'zdarzenie na jezdni')+'. '+e.street+'.';
 }
 if(/bram|wjazd|awaryjn/.test(n)){
  if(!r.gate||r.split||r.reported)return 'Nie mogę potwierdzić wjazdu ratowniczego do tego miejsca.';
  x.gate=true;return 'Wjazd uzgodniony. Możesz skierować zastęp przez bramę w panelu Działania.';
 }
 return laneText22(x)||'Podaj, czy chodzi o obraz z kamer, czy o wjazd awaryjny.';
}
function roadOp22(q,e){
 const r=e?.road822,x=r?.s22;
 if(!x||e.status!=='ACTIVE')throw Error('Karta nieaktywna.');
 if(q.do90==='drone22'&&r.mode==='search'&&x.wait&&!x.drone){
  x.drone=simClockSeconds+480;x.note='Operator drona • dojazd ok. '+formatGameTime(x.drone);
 }else if(q.do90==='tow22'&&x.heavy&&!x.tow){
  x.tow=simClockSeconds+1800+Math.floor(Math.random()*1800);x.note='Ciężka pomoc drogowa • dojazd ok. '+formatGameTime(x.tow);
 }else if(q.do90==='gate22'&&x.gate&&r.gate){
  const v=e.vehicles.find(a=>a.id===q.car&&a.phase==='TRAVEL'&&!a.toPoint&&!a.via22);
  if(!v)throw Error('Zastęp nie jest już w drodze.');
  reroute22(v,current22(e,v),[r.lat,r.lng],r.gate);
  x.note=label88(v)+' • wjazd ratowniczy';incidentUpdate(e,v,sk88(label88(v))+'przyjąłem, dojazd przez bramę.',currentCountyCallsign,true);
 }else throw Error('Sprawdź aktualny stan działań.');
 log8(e,'SKKM',x.note);
}
function panel22(e,a,btn,send){
 const r=e.road822,x=r?.s22;if(!x)return;
 const notes=[x.note,x.info,x.jam&&x.until?'Zator • brak korytarza życia':'',laneText22(x)];
 if(r.mode==='bridge'&&x.wait)notes.push('Potrzebny drugi zastęp na wiadukcie');
 if(r.mode==='crisis'&&x.wait){
  if(!e.serviceArrivals?.police)notes.push('Oczekiwanie na Policję');
  if(!e.serviceArrivals?.prm)notes.push('Oczekiwanie na ZRM');
  if(!atScene(e).some(v=>v.site22==='lower'))notes.push('Potrzebny drugi zastęp pod wiaduktem');
 }
 const box=document.createElement('div');box.textContent=notes.filter(Boolean).join('\n');a.append(box);
 if(x.heavy&&!x.tow)btn(a,'Zamów ciężką pomoc drogową',()=>send('tow22',{id:e.id}));
 if(r.mode==='search'&&x.wait&&!x.drone)btn(a,'Poproś o drona',()=>send('drone22',{id:e.id}));
 if(x.gate)for(const v of e.vehicles.filter(v=>v.phase==='TRAVEL'&&!v.toPoint&&!v.via22))btn(a,'Brama • '+v.id,()=>send('gate22',{id:e.id,car:v.id}));
}
