const swdKW=document.body.id==='kwStation';
const swdCounty=swdKW||(document.getElementById('county')&&sessionStorage.getItem('swd-county')==='skkw')?'skkw':sessionStorage.getItem("swd-county")==="krasnicki"?"krasnicki":sessionStorage.getItem("swd-county")==="rycki"?"rycki":sessionStorage.getItem("swd-county")==="lubartowski"?"lubartowski":sessionStorage.getItem("swd-county")==="swidnicki"?"swidnicki":sessionStorage.getItem("swd-county")==="leczynski"?"leczynski":sessionStorage.getItem("swd-county")==="pulawski"?"pulawski":sessionStorage.getItem("swd-county")==="opolski"?"opolski":"lubelski";
const countyChoice=document.getElementById("county");
if(countyChoice){
 countyChoice.value=swdCounty;
 countyChoice.onchange=()=>{
   sessionStorage.setItem("swd-county",countyChoice.value);
   sessionStorage.removeItem("swd-room");
   if(document.getElementById("lobby").hidden===false)location.reload();
 };
}
const swdEl = (id) => document.getElementById(id);
const swdLogin = !!swdEl("credentials"),
  swdRoom = Number(sessionStorage.getItem("swd-room"));
let swdSocket,
  swdUser,
  swdAuth,
  registering = false,
  swdJoining = false;
const shiftName = (id) => ["", "I", "II", "III"][id];
function swdMessage(msg) {
  if (swdLogin) swdEl("message").textContent = msg;
  else {
    document.documentElement.style.visibility = "hidden";
    let box = swdEl("swd-connecting");
    if (!box) {
      box = document.createElement("div");
      box.id = "swd-connecting";
      box.style.cssText =
        "position:fixed;inset:0;visibility:visible;z-index:999999;background:white;padding:10vw;color:#102e58;font:17px system-ui";
      document.body.append(box);
    }
    box.replaceChildren(msg, " ");
    const a = document.createElement("a");
    a.href = "login.html";
    a.textContent = "Wróć do logowania";
    box.append(a);
  }
}
function swdRequest(q) {
  return new Promise((resolve, reject) => {
    if (!swdSocket?.connected) return reject(Error("Brak połączenia."));
    swdSocket.timeout(90000).emit("request", q, (err, response) => {
      if (err || response?.error)
        reject(
          Error(response?.error || "Brak potwierdzenia. Sprawdź stan zmiany."),
        );
      else resolve(response.value);
    });
  });
}
async function swdLogout() {
  swdSocket?.disconnect();
  sessionStorage.removeItem("swd-room");
  await swdAuth.signOut();
  if (swdLogin) location.replace("login.html");
}
async function swdLeave() {
  try {
    await swdRequest({ op: "leave" });
  } catch {}
  sessionStorage.removeItem("swd-room");
  location.replace("login.html");
}
function swdProfile() {
  let dialog = swdEl("profile-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "profile-dialog";
    dialog.style.cssText =
      "padding:20px;max-width:95vw;background:#ece9d8;border:2px solid #0a246a;font:14px Arial";
    dialog.innerHTML =
      '<h3>Profil dyspozytora</h3><form style="display:grid;gap:10px"><label>Imię <input name="first" maxlength="45" required></label><label>Nazwisko <input name="last" maxlength="45" required></label><label>Stopień <select name="rank"></select></label><label>Identyfikator <input name="code" maxlength="45" required></label><button class="btn-win">Zapisz profil</button></form><p id="crew"></p>';
    document.body.append(dialog);
    const form = dialog.querySelector("form");
    for (const name of "Strażak,Starszy strażak,Sekcyjny,Starszy sekcyjny,Młodszy ogniomistrz,Ogniomistrz,Starszy ogniomistrz,Młodszy aspirant,Aspirant,Starszy aspirant,Aspirant sztabowy,Młodszy kapitan,Kapitan,Starszy kapitan,Młodszy brygadier,Brygadier,Starszy brygadier,Nadbrygadier,Generał brygadier".split(
      ",",
    ))
      form.elements.rank.add(new Option(name, name));
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await swdRequest({
          op: "profile",
          ...Object.fromEntries(new FormData(form)),
        });
        dialog.close();
      } catch (err) {
        alert(err.message);
      }
    };
    for (const [text, fn] of [
      ["Zamknij", () => dialog.close()],
      ["Opuść zmianę", swdLeave],
      ["Wyloguj", swdLogout],
    ]) {
      const b = document.createElement("button");
      b.className = "btn-win";
      b.textContent = text;
      b.onclick = fn;
      dialog.append(b);
    }
  }
  for (const [k, v] of Object.entries(swdUser.profile || {}))
    dialog.querySelector("form").elements[k].value = v;
  swdEl("crew").textContent = swdCrew();
  dialog.showModal();
}
function swdCrew() {
  const names = swdUser.shifts[swdRoom - 1] || [];
  return (
    "Zmiana " +
    shiftName(swdRoom) +
    " • " +
    names.length +
    "/3 • " +
    names.join(", ")
  );
}
function swdRoster(){
  const bar=document.querySelector('.workspace > .tabs-bar');
  if(!bar)return;
  let btn=swdEl('swd-players'),panel=swdEl('swd-roster');
  if(!btn){
    btn=document.createElement('button');
    btn.id='swd-players';
    btn.className='tab-btn';
    panel=document.createElement('dialog');
    panel.id='swd-roster';
    panel.style.cssText='padding:10px;background:#ece9d8;color:#121212;border:2px outset #ddd;width:1100px;max-width:94vw;overflow:auto;font:12px Tahoma,sans-serif;margin:auto';
    const title=document.createElement('strong'),list=document.createElement('div'),close=document.createElement('button');
    title.textContent='Gracze • obsada komend';
    list.id='swd-roster-list';
    list.setAttribute('aria-live','polite');
    close.className='btn-win';
    close.textContent='Zamknij';
    close.onclick=()=>panel.close();
    panel.append(title,list,close);
    btn.onclick=()=>panel.showModal();
    bar.append(btn);
    document.body.append(panel);
  }
  const crews=swdUser.crews||[];
  const table=document.createElement('table');
  table.style.cssText='width:100%;min-width:780px;border-collapse:collapse;table-layout:fixed;margin:8px 0;color:black;font:12px Tahoma;text-align:left;background:white';
  const head=table.insertRow();
  for(const label of ['Komenda','Zmiana I','Zmiana II','Zmiana III']){
    const cell=head.insertCell();cell.textContent=label;cell.style.cssText='padding:7px;background:#082565;color:white;font-weight:bold;border:1px solid #aaa';
  }
  head.cells[0].style.width='155px';
  for(const county of ['lubelski','opolski','pulawski','leczynski','lubartowski','swidnicki','krasnicki','rycki']){
    const row=table.insertRow();
    const label=row.insertCell();
    label.textContent={lubelski:'SKKM Lublin',opolski:'SKKP Opole Lubelskie',pulawski:'SKKP Puławy',leczynski:'SKKP Łęczna',swidnicki:'SKKP Świdnik',krasnicki:'SKKP Kraśnik',rycki:'SKKP Ryki',lubartowski:'SKKP Lubartów'}[county];
    label.style.cssText='padding:7px;background:#e6e6e6;border:1px solid #aaa;font-weight:bold';
    for(let id=1;id<=3;id++){
      const data=crews.find(r=>r.county===county&&r.id===id);
      const cell=row.insertCell();
      cell.style.cssText='border:1px solid #aaa;vertical-align:top;white-space:pre-line;padding:7px;line-height:1.55;overflow-wrap:anywhere';
      if(county===swdCounty&&id===swdRoom)cell.style.background='#dbeaff';
      const players=data?.players||[];
      cell.textContent=players.length?players.length+'/3\n'+players.map(p=>[p.profile,p.nick].filter(Boolean).join(' — ')).join('\n'):'0/3 • Wolna';
    }
  }
  swdEl('swd-roster-list').replaceChildren(table);
  btn.textContent='Gracze ('+crews.reduce((a,r)=>a+r.players.length,0)+')';
  btn.title='Obsada wszystkich komend i zmian';
}
function swdIdentity() {
  swdRoster();
  const p = swdUser.profile;
  currentUserRank = p?.rank || "";
  currentUserName = p
    ? p.first + " " + p.last + " [" + p.code + "]"
    : swdUser.nick;
  updateStatusBarUserDisplay();
  const b = document.querySelector('[onclick="openLauncherModal()"]');
  if (b) {
    b.textContent = "Profil • " + swdCrew();
    b.title = "Edytuj profil lub opuść zmianę";
  }
  if (swdEl("crew")) swdEl("crew").textContent = swdCrew();
  for (const fn of ["resetShiftState", "importShiftStateFromFile"]) {
    const el = document.querySelector('[onclick="' + fn + '()"]');
    if (el) el.hidden = !(swdUser.admin || fn==="resetShiftState"&&swdUser.canProvince);
  }
}
async function swdAccount(u) {
  swdUser = u;
  window.provinceUI?.account(u);
  if(swdKW){
    if(!u.canProvince||u.status!=='active'){
      sessionStorage.setItem('swd-error','Brak uprawnień SKKW.');
      return location.replace('login.html');
    }
    if(swdJoining)return;
    swdJoining=true;
    try{
      await provinceUI.board();
      swdEl('swd-connecting')?.remove();
      document.documentElement.style.visibility='visible';
    }catch(e){swdJoining=false;swdMessage(e.message)}
    return;
  }
  if (swdLogin) {
    swdEl("login").hidden = true;
    swdEl("lobby").hidden = false;
    swdEl("identity").textContent = u.nick;
    swdEl("shifts").replaceChildren();
    swdMessage(
      {
        pending: "Konto czeka na zatwierdzenie przez administratora.",
        blocked: "Konto zablokowane.",
        rejected: "Rejestracja odrzucona.",
      }[u.status] || "",
    );
    const woj=u.county==='skkw';
    swdEl('lobby').querySelector('h1').textContent=woj?'SKKW PSP Lublin':'Wybór zmiany';
    if(woj){
      if(u.canProvince){
        const b=document.createElement('button');
        b.textContent='Rozpocznij służbę w SKKW PSP Lublin\nWszystkie komendy • zmiany I, II i III\nNa służbie w SKKW • '+(u.desks.join(', ')||'brak obsady');
        b.onclick=()=>{sessionStorage.removeItem('swd-room');location.assign('skkw.html')};
        swdEl('shifts').append(b);
      }else if(u.status==='active')swdMessage('Dostęp do SKKW nadaje właściciel. Wybierz inną komendę.');
    }
    if(!woj)u.shifts.forEach((names, i) => {
      const b = document.createElement("button"),
        title = document.createElement("b");
      title.textContent =
        "Zmiana " + shiftName(i + 1) + "   " + names.length + "/3";
      b.append(
        title,
        (u.county==="rycki"?"SKKP PSP Ryki\n\n":u.county==="krasnicki"?"SKKP PSP Kraśnik\n\n":u.county==="swidnicki"?"SKKP PSP Świdnik\n\n":u.county==="lubartowski"?"SKKP PSP Lubartów\n\n":u.county==="leczynski"?"SKKP PSP Łęczna\n\n":u.county==="pulawski"?"SKKP PSP Puławy\n\n":u.county==="opolski"?"SKKP PSP Opole Lubelskie\n\n":"SKKM PSP Lublin\n\n") +
          (names.join(", ") || "Wolna zmiana"),
      );
      b.disabled = names.length >= 3;
      b.onclick = () => {
        sessionStorage.setItem("swd-room", i + 1);
        location.assign("index.html");
      };
      swdEl("shifts").append(b);
    });
    swdAdmin(u);
    swdEl("resets").hidden=woj;
    return;
  }
  if (u.status !== "active" || !shiftName(swdRoom))
    return location.replace("login.html");
  swdIdentity();
  if (swdJoining) return;
  swdJoining = true;
  try {
    await swdRequest({ op: "join", id: swdRoom });
    swdEl("swd-connecting")?.remove();
    if (!u.profile && !swdEl("profile-dialog")?.open) swdProfile();
  } catch (e) {
    if (swdSocket.connected) {
      sessionStorage.setItem("swd-error", e.message);
      location.replace("login.html");
    }
  }
}
function swdConnect(user) {
  if (!user) {
    swdSocket?.disconnect();
    if (!swdLogin) return location.replace("login.html");
    swdEl("login").hidden = false;
    swdEl("lobby").hidden = true;
    swdMessage("");
    return;
  }
  if (swdLogin) {
    swdEl("login").hidden = true;
    swdEl("lobby").hidden = false;
    swdMessage("Łączenie ze zmianami…");
  }
  swdSocket = io(SWD.server, {
    transports: ["websocket", "polling"],
    tryAllTransports: true,
    auth: async (done) => {
      const typed = localStorage.getItem("swd-nick");
      try {
        done({
          county: countyChoice?.value || swdCounty,
          token: await user.getIdToken(),
          nick:
            typed?.toLowerCase() === user.email.split("@")[0]
              ? typed
              : user.email.split("@")[0],
        });
      } catch {
        await swdLogout();
      }
    },
  });
  window.provinceUI?.bind(swdSocket);
  swdSocket.on("account", async (u) => {
    if((u.county||"lubelski")!==(countyChoice?.value||swdCounty)){
      swdMessage("Zaktualizuj serwer do wersji z obsługą powiatów.");return;
    }
    await swdAccount(u);
    const error = sessionStorage.getItem("swd-error");
    if (swdLogin && error) {
      swdMessage(error);
      sessionStorage.removeItem("swd-error");
    }
  });
  swdSocket.on("kick", swdLogout);
  let removedFromShift = false;
  swdSocket.on("shiftKicked", (message) => {
    removedFromShift = true;
    sessionStorage.removeItem("swd-room");
    sessionStorage.setItem("swd-error", message);
    swdSocket.disconnect();
    location.replace("login.html");
  });
  swdSocket.on("connect_error", (e) => {
    if (!swdSocket.active) return swdMessage(e.message);
    const status = Number(e.description || e.context?.status);
    const hint = status === 403 ? "HTTP 403. Sprawdź ORIGIN i domenę hostingu."
      : "Sprawdź domenę serwera i ORIGIN w panelu.";
    swdMessage("Brak połączenia. " + hint + " Strona graczy: " + location.origin +
      " • Serwer: " + SWD.server + " • " + e.message + ". Ponawiam…");
  });
  swdSocket.on("disconnect", (why) => {
    if (removedFromShift) return;
    swdJoining = false;
    swdMessage("Połączenie przerwane. Ponawiam…");
    if (why === "io server disconnect")
      setTimeout(() => swdSocket.connect(), 1200);
  });
  if (!swdLogin&&!swdKW) {
    swdSocket.on("state", swdFrame);
    swdSocket.on("reset", swdReset);
    swdSocket.on("sound", swdSound);
  }
}
async function swdStart() {
  if (!swdLogin && !swdKW && !shiftName(swdRoom)) return location.replace("login.html");
  if (
    SWD.firebase.apiKey.startsWith("UZUPELNIJ") ||
    SWD.server.includes("UZUPELNIJ")
  )
    return swdMessage(
      "Uzupełnij firebase-config.js zgodnie z instrukcją w ZIP-ie.",
    );
  firebase.initializeApp(SWD.firebase);
  swdAuth = firebase.auth();
  if (SWD.emulator && location.hostname === "127.0.0.1")
    swdAuth.useEmulator("http://127.0.0.1:9099", { disableWarnings: true });
  await swdAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
  if (swdLogin) {
    swdEl("logout").onclick = swdLogout;
    const passDialog = swdEl("password-dialog");
    swdEl("change-pass").onclick = () => passDialog.showModal();
    swdEl("cancel-pass").onclick = () => passDialog.close();
    passDialog.onclose = () => {
      swdEl("password-form").reset();
      swdEl("password-error").textContent = "";
    };
    swdEl("password-form").onsubmit = async (e) => {
      e.preventDefault();
      const form = new FormData(e.target),
        u = swdAuth.currentUser;
      if (form.get("next") !== form.get("repeat"))
        return (swdEl("password-error").textContent = "Hasła są różne.");
      try {
        await u.reauthenticateWithCredential(
          firebase.auth.EmailAuthProvider.credential(u.email, form.get("old")),
        );
        await u.updatePassword(form.get("next"));
        passDialog.close();
        swdMessage("Hasło zostało zmienione.");
      } catch (err) {
        swdEl("password-error").textContent = "Sprawdź hasło. " + err.code;
      }
    };
    swdEl("toggle").onclick = () => {
      registering = !registering;
      swdEl("repeat").hidden = !registering;
      swdEl("again").required = registering;
      swdEl("submit").textContent = registering ? "Zarejestruj" : "Zaloguj się";
      swdEl("toggle").textContent = registering
        ? "Wróć do logowania"
        : "Załóż konto";
      swdEl("pass").autocomplete = registering
        ? "new-password"
        : "current-password";
      swdMessage("");
    };
    swdEl("credentials").onsubmit = async (e) => {
      e.preventDefault();
      const nick = swdEl("nick").value.trim(),
        email = nick.toLowerCase() + "@nick.swd-psp.invalid",
        password = swdEl("pass").value;
      if (registering && password !== swdEl("again").value)
        return swdMessage("Hasła są różne.");
      if (registering && password.length < 10)
        return swdMessage("Hasło musi mieć co najmniej 10 znaków.");
      if (registering && nick.toLowerCase() === "admin998")
        return swdMessage("Nick zastrzeżony.");
      swdEl("submit").disabled = true;
      localStorage.setItem("swd-nick", nick);
      try {
        await swdAuth[
          registering
            ? "createUserWithEmailAndPassword"
            : "signInWithEmailAndPassword"
        ](email, password);
        e.target.reset();
      } catch (err) {
        swdMessage(
          registering
            ? "Nie udało się utworzyć konta. Sprawdź nick i wymagania hasła. " +
                err.code
            : "Nie udało się zalogować. Sprawdź nick i hasło. " + err.code,
        );
      } finally {
        swdEl("submit").disabled = false;
      }
    };
  }
  swdAuth.onAuthStateChanged(swdConnect);
}
window.addEventListener("DOMContentLoaded", () =>
  swdStart().catch((e) => swdMessage(e.message)),
);
