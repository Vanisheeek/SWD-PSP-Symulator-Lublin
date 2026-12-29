"use strict";
// SWD Lublin 8.12.2 BH3 • uruchamiaj jako server/bh3.js
let bh3Engine;
console.log("[BH3] Start",process.version,"| limit sterty",Math.round(require("node:v8").getHeapStatistics().heap_size_limit/1048576),"MiB");
const { initializeApp, cert } = require("firebase-admin/app"),
  { getAuth } = require("firebase-admin/auth"),
  { getDatabase } = require("firebase-admin/database");
const {signature,clearFrames,cancelRelease,releaseIdle}=(function(){
"use strict";
const {createHash}=require("node:crypto");
// Keep small comparison values, not another full archive for every room.
function signature(json) {
  return typeof json==="string" && json.length>1024 ?
    "#"+createHash("sha256").update(json).digest("base64") : json;
}
function clearFrames(r) {
  r.last = r.eventFrames = r.saved = undefined;
}
function cancelRelease(r) {
  clearTimeout(r.release);
  r.release = undefined;
}
function releaseIdle(r,enqueue,persist,delay=60000) {
  cancelRelease(r);
  const game=r.game;
  if (!game || r.players.size) return;
  const timer = setTimeout(()=>enqueue(r,async()=>{
    if (r.release!==timer || r.players.size || r.game!==game) return;
    await persist(r);
    if (r.release!==timer || r.players.size || r.game!==game) return;
    game.close();
    r.game=undefined;
    r.release=undefined;
    clearFrames(r);
    console.log("[RAM] Zwolniono pustą zmianę",r.id);
  }).catch(e=>{
    console.warn("[RAM] Nie udało się zapisać zmiany",r.id,e.message);
    if (r.release===timer) releaseIdle(r,enqueue,persist);
  }),delay);
  r.release=timer;
  timer.unref();
}
return {signature,clearFrames,cancelRelease,releaseIdle};

})();
const { pageOrigin, connectServer } = (function(){
"use strict";
const { Server } = require("socket.io");
function pageOrigin(value) {
  try {
    const u = new URL(value);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) throw Error();
    return u.origin;
  } catch {
    throw Error("Sprawdź ORIGIN. Podaj adres strony graczy, np. https://vanisheeek.github.io");
  }
}
function connectServer(http, origin) {
  let logged = -Infinity;
  return new Server(http, {
    cors: { origin },
    allowRequest(req, done) {
      if (req.headers.origin === origin) return done(null, true);
      if (Date.now() - logged > 10000) {
        logged = Date.now();
        console.warn("[SWD] Odrzucone połączenie. ORIGIN =",origin,
          "Źródło przeglądarki =",JSON.stringify((req.headers.origin || "(brak)").slice(0,180)));
      }
      done("Niedozwolony adres strony. Sprawdź ORIGIN.",false);
    },
    perMessageDeflate: { threshold: 256, serverNoContextTakeover: false, clientNoContextTakeover: false },
    maxHttpBufferSize: 4000000,
  });
}
return  {pageOrigin, connectServer};

})(),
  crypto = require("node:crypto"),
  engine = (...args) => {
    console.log("[BH3] Wczytywanie zmiany");
    return (bh3Engine ??= (function(){
const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const read = (file) =>
  fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const html = read("index.html").replace(/<script[\s\S]*?<\/script>/g, "");
// Keep the large PRG table out of V8's compiled source and share it across shifts.
function loadProfiles(file="profiles.js") {
  const bytes = fs.readFileSync(path.resolve(__dirname, "..", file));
  const profileHash = require("node:crypto").createHash("sha256")
    .update(bytes).digest("hex").slice(0, 12);
  const marker = "var PRG_ADDRESS_DATA = ";
  const start = bytes.indexOf(marker);
  if (start < 0) throw Error("Brak tabeli adresów w "+file);
  const addresses = JSON.parse(bytes.toString("utf8",start+marker.length).trim().replace(/;$/, ""));
  for (const rows of Object.values(addresses)) {
    for (const row of rows) Object.freeze(row);
    Object.freeze(rows);
  }
  console.log("[SiS] Synchronizacja listy aktywna |",file,profileHash);
  return {profiles:bytes.toString("utf8",0,start), addresses:Object.freeze(addresses)};
}
const programs = new Map();
function compileCounty(county) {
  if(programs.has(county))return programs.get(county);
  const local=county==="lubartowski"||county==="leczynski"||county==="opolski"||county==="pulawski";
  const {profiles,addresses}=loadProfiles(county==="lubartowski"?"lubartow.js":county==="leczynski"?"leczna.js":county==="pulawski"?"pulawy.js":local?"opole.js":"profiles.js");
  const program=new vm.Script([profiles,local?"":read("jrg-abakus-index.js"),...["script.js","multiplayer.js","server/commands.js"].map(read)].join("\n;\n"),{filename:county+".js"});
  programs.set(county,{program,addresses});
  return programs.get(county);
}
return async function engine(saved, sound, county="lubelski") {
  if(saved && saved.countyId!==county)throw Error("Zapis z innego powiatu");
  const {program,addresses}=compileCounty(county);
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://simulation.invalid/",
    pretendToBeVisual: true,
    storageQuota: 10000000,
  });
  const w = dom.window;
  const lifetime = new AbortController();
  Object.defineProperty(w.HTMLElement.prototype, "innerText", {
    get() {
      return this.textContent;
    },
    set(v) {
      this.textContent = v;
    },
  });
  w.swdEngine = true;
  Object.defineProperty(w, "PRG_ADDRESS_DATA", {value:addresses});
  w.Audio = class {
    constructor(src) {
      this.src = src;
    }
    pause() {}
    async play() {
      sound(this.src);
    }
  };
  w.alert = (msg) => {
    throw Error(msg);
  };
  w.confirm = () => true;
  w.AbortController = AbortController;
  w.fetch = (url, options = {}) => {
    if (process.env.SWD_OFFLINE === "1")
      return Promise.reject(Error("offline"));
    const limit = AbortSignal.any([lifetime.signal,AbortSignal.timeout(15000)]);
    return fetch(url, {
      ...options,
      signal: options.signal ? AbortSignal.any([options.signal, limit]) : limit,
    });
  };
  program.runInContext(dom.getInternalVMContext());
  await new Promise((resolve) =>
    w.addEventListener("DOMContentLoaded", resolve, { once: true }),
  );
  if (saved) {
    const profile = w.swdState();
    if(county==='lubartowski')require('./lubartow-fleet').migrate(saved,profile);
    if(county==='opolski'){
      require('./opole-fleet').migrate(saved,profile);
      const oldName='OSP Ratoszyn Drugi',newName='OSP Ratoszyn';
      saved.unitsOSP=(saved.unitsOSP||[]).filter(u=>{
        if(u.vehicles?.length)return true;
        if(saved.unitExactLocations)delete saved.unitExactLocations[u.name];
        return false;
      });
      const old=saved.unitsOSP.find(u=>u.name===oldName);
      if(old&&!saved.unitsOSP.some(u=>u.name===newName)){
        old.name=newName;
        if(saved.unitExactLocations)delete saved.unitExactLocations[oldName];
        for(const e of saved.events||[])for(const v of e.vehicles||[])if(v.unitName===oldName)v.unitName=newName;
        for(const x of [...(saved.plannedOutings||[]),...(saved.eremizaRecords||[])])if(x.unit===oldName)x.unit=newName;
      }
    }
    const active = new Set();
    for (const e of saved.events || []) {
      for (const v of e.vehicles || []) {
        if (v.phase === "DONE") continue;
        active.add(v.id);
        if (v.gear) active.add(v.gear.id);
      }
    }
    for (const p of saved.plannedOutings || []) {
      if (["scheduled", "departed", "returning", "linked"].includes(p.state))
        active.add(p.vehicleId);
    }
    let restored = 0;
    for (const key of ["unitsPSP", "unitsOSP"]) {
      const previous = new Map((saved[key] || []).map(u => [u.name, u]));
      const merged = profile[key].map(unit => {
        const old = previous.get(unit.name);
        previous.delete(unit.name);
        const remaining = new Set(old?.vehicles || []);
        const vehicles = unit.vehicles.map(spec => {
          // A withdrawn vehicle can share a callsign with its successor.
          const matches = [...remaining].filter(v => v.id === spec.id &&
            w.withdrawn(v) === w.withdrawn(spec));
          const prior = matches.find(v => v.name === spec.name) || matches[0];
          if (!prior) {
            restored++;
            return {...spec};
          }
          remaining.delete(prior);
          const next = {...spec, ...prior, id: spec.id, name: spec.name};
          if (!active.has(spec.id) || (key === "unitsPSP" && w.districtStaff842(unit.name))) {
            if (prior.staffCapacity != null) {
              next.staffCapacity = spec.obsada;
              next.obsada = Math.min(prior.obsada, spec.obsada);
            } else if (key === "unitsPSP" || ["339[L]97","339[L]74"].includes(spec.id)) {
              next.obsada = spec.obsada;
            }
          }
          return next;
        });
        // Keep user-added vehicles and equipment still in use.
        for (const v of remaining) {
          if (unit.vehicles.some(x => x.id === v.id)) continue;
          if (v.id === "302[L]55" && !active.has(v.id)) continue;
          vehicles.push(v);
        }
        return {...old, ...unit, vehicles};
      });
      saved[key] = merged.concat([...previous.values()]);
    }
    saved.unitExactLocations = {...saved.unitExactLocations, ...profile.unitExactLocations};
    console.log("[SiS] Uzupełnione pozycje:", restored);
    w.swdRestore(saved);
  }
  return {
    state: w.swdState,
    command: w.engineCommand,
    pause: w.pauseShift,
    resume: w.resumeShift,
    close: () => {lifetime.abort();dom.window.close();},
    window: w,
  };
};

})())(...args);
  };
const {
  ADMIN_UID = "h5ervM40d5cMC4TQVPSBhe6RBB93",
  ORIGIN: rawOrigin,
} = process.env;
const PORT = Number(process.env.SERVER_PORT || process.env.PORT || 8080);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535)
  throw Error("Sprawdź numer portu w zakładce Sieć.");
if (!rawOrigin) throw Error("Ustaw ORIGIN w zakładce Środowisko, np. https://vanisheeek.github.io");
const ORIGIN = pageOrigin(rawOrigin);
if (!ADMIN_UID) throw Error("Ustaw ADMIN_UID w zakładce Środowisko.");
const demo = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (process.env.SERVER_PORT && !demo && !process.env.FIREBASE_SERVICE_ACCOUNT && !process.env.GOOGLE_APPLICATION_CREDENTIALS)
  throw Error("Ustaw FIREBASE_SERVICE_ACCOUNT w zakładce Środowisko jako prywatną zmienną JSON.");
if (
  demo !== !!process.env.FIREBASE_DATABASE_EMULATOR_HOST ||
  (demo && !ORIGIN.startsWith("http://127.0.0.1:"))
)
  throw Error("Nieprawidłowy tryb emulatorów");
initializeApp({
  ...(!demo && process.env.FIREBASE_SERVICE_ACCOUNT ? { credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) } : {}),
  projectId: demo ? "demo-swd" : "swd-psp-lublin",
  databaseURL: demo
    ? "https://demo-swd-default-rtdb.firebaseio.com"
    : "https://swd-psp-lublin-default-rtdb.europe-west1.firebasedatabase.app",
});
const auth = getAuth(),
  db = getDatabase().ref("simulatorV1"),
  accounts = db.child("accounts");
const http = require("node:http").createServer((req, res) =>
  res.end("SWD Lublin"),
);
const io = connectServer(http, ORIGIN);
const rooms = ["lubelski","opolski","pulawski","leczynski","lubartowski"].flatMap(county=>[1, 2, 3].map((id) => ({
  county,
  id,
  players: new Set(),
  ref: db.child((county==="lubartowski"?"shifts-lubartowski/":county==="leczynski"?"shifts-leczynski/":county==="pulawski"?"shifts-pulawski/":county==="opolski"?"shifts-opolski/":"shifts/") + id),
  queue: Promise.resolve(),
})));
const online = new Set(),
  users = new Map();
function requireOk(ok, msg = "Brak uprawnień") {
  if (!ok) throw new Error(msg);
}
function roomFor(id,county) {
  const r = rooms.find((x) => x.id === id && x.county===county);
  requireOk(r);
  return r;
}
function approved(s) {
  return s.connected && users.get(s.uid)?.status === "active";
}
function isAdmin(s) {
  return approved(s) && users.get(s.uid).admin;
}
function enqueue(r, f) {
  const p = r.queue.then(f);
  r.queue = p.catch(() => {});
  return p;
}
const province=require('./province')({rooms,users,online,approved,ADMIN_UID,requireOk,enqueue,persist,frame});
function notice() {
  province.sync();
  const crews=province.roster(),desks=province.deskNames();
  const shifts = rooms.map((r) =>
    Array.from(r.players, (s) => users.get(s.uid).nick),
  );
  const roster = rooms.map(r => Array.from(r.players, player => {
    const p = users.get(player.uid).profile;
    return p ? [p.rank, p.first, p.last, p.code ? "[" + p.code + "]" : ""].filter(Boolean).join(" ") : "";
  }));
  const ids = [...new Set(Array.from(online, (s) => s.uid))];
  for (const s of online) {
    const u = users.get(s.uid);
    const offset=s.county==="lubartowski"?12:s.county==="leczynski"?9:s.county==="pulawski"?6:s.county==="opolski"?3:0;
    s.emit("account", {
      ...u, county:s.county,
      canProvince:province.entitled(s),provinceDuty:!!s.provinceDuty,
      canGrantProvince:approved(s)&&s.uid===ADMIN_UID,
      crews:approved(s)&&(s.room||province.entitled(s))?crews:[],
      desks:approved(s)?desks:[],
      shifts: approved(s)&&s.county!=="skkw" ? shifts.slice(offset,offset+3) : [],
      roster: approved(s) && s.room ? roster.slice(offset,offset+3) : [],
      users: isAdmin(s)
        ? Array.from(users, ([uid, v]) => ({
            ...v,
            uid,
            online: ids.includes(uid),
            shift: rooms.find(r => r.county===s.county && [...r.players].some(p => p.uid === uid))?.id || null,
            canKickShift: s.uid === ADMIN_UID,
          }))
        : undefined,
    });
  }
}
function broadcast(r, kind, data) {
  for (const s of r.players) if (approved(s)) s.emit(kind, data);
}
function frame(r, force = false) {
  if (!r.game || !r.players.size) return;
  r.game.window.dutyOnline([...r.players].map(p=>users.get(p.uid)?.nick).filter(Boolean));
  const patch = {};
  r.last ||= new Map();
  for (const [k, v] of Object.entries(r.game.state())) {
    if(k==='events'){
      const previous=r.eventFrames||new Map(), next=new Map(), changed=[];
      for(const e of v){const json=signature(JSON.stringify(e));next.set(e.id,json);if(previous.get(e.id)!==json)changed.push(e);}
      if(force||!r.eventFrames)patch.events=v;
      else {const removed=[...previous.keys()].filter(id=>!next.has(id));if(changed.length||removed.length)patch.eventDelta={changed,removed,order:v.map(e=>e.id)};}
      r.eventFrames=next;continue;
    }
    const json = signature(JSON.stringify(v));
    if (force || r.last.get(k) !== json) {
      patch[k] = v;
      r.last.set(k, json);
    }
  }
  if (Object.keys(patch).length) broadcast(r, "state", JSON.stringify(patch));
}
async function persist(r) {
  if (!r.game) return;
  const image=r.game.state();
  const json = JSON.stringify(image);
  const key = signature(json);
  if (r.saved !== key) {
    await r.ref.set(json);
    r.saved = key;
    province.saved(r,image);
  }
}
function leave(s) {
  province.offline(s);
  const r = s.room;
  if (!r) return;
  r.players.delete(s);
  s.room = null;
  if (!r.players.size)
    enqueue(r, async () => {
      if (!r.players.size && r.game) {
        r.game.pause();
        releaseIdle(r,enqueue,persist);
        await persist(r);
      }
    }).catch(console.error);
  notice();
}
function kick(uid) {
  for (const s of online)
    if (s.uid === uid) {
      s.emit("kick");
      s.disconnect(true);
    }
}
async function change(s, q) {
  requireOk(isAdmin(s));
  const { uid, action } = q,
    u = users.get(uid);
  requireOk(u && uid !== ADMIN_UID && uid !== s.uid);
  if(action==='grantProvince'||action==='removeProvince'){
    requireOk(s.uid===ADMIN_UID && (action==='removeProvince'||u.status==='active'));
    const skkw=action==='grantProvince';
    await accounts.child(uid).update({skkw});
    u.skkw=skkw;
    if(!skkw)for(const p of online)if(p.uid===uid)province.offline(p);
    notice();return;
  }
  if (action === "kickShift") {
    requireOk(s.uid === ADMIN_UID);
    const r = roomFor(q.id,s.county);
    return enqueue(r, async () => {
      requireOk(isAdmin(s) && s.uid === ADMIN_UID);
      const target = [...r.players].find(p => p.uid === uid);
      requireOk(target, "Gracz nie jest już na tej zmianie.");
      target.emit("shiftKicked", "Administrator usunął Cię ze zmiany.");
      leave(target);
      target.disconnect(true);
    });
  }
  if (action === "password") {
    const password = crypto.randomBytes(15).toString("base64url") + "9aA!";
    await auth.updateUser(uid, { password });
    await auth.revokeRefreshTokens(uid);
    kick(uid);
    return password;
  }
  requireOk(
    ["grant", "remove", "approve", "reject", "block", "unblock"].includes(
      action,
    ),
  );
  const patch =
    action === "grant" || action === "remove"
      ? { admin: action === "grant" }
      : {
          status: {
            approve: "active",
            reject: "rejected",
            block: "blocked",
            unblock: "active",
          }[action],
        };
  requireOk(
    typeof patch.status === "string" || typeof patch.admin === "boolean",
  );
  if (patch.admin) requireOk(u.status === "active");
  if (patch.status && patch.status !== "active") {patch.admin = false;patch.skkw=false;}
  await accounts.child(uid).update(patch);
  Object.assign(u, patch);
  if (u.status !== "active") kick(uid);
  notice();
}
function validArchive(data) {
  if (
    !data ||
    !["unitsPSP", "unitsOSP", "events"].every((k) => Array.isArray(data[k]))
  )
    return false;
  if (
    !data.events.every(
      (e, i) =>
        Number.isInteger(e?.id) &&
        Array.isArray(e.vehicles) &&
        e.vehicles.every((v) => typeof v.id === "string"),
    )
  )
    return false;
  if (
    ![...data.unitsPSP, ...data.unitsOSP].every(
      (u) =>
        typeof u?.name === "string" &&
        Array.isArray(u.vehicles) &&
        u.vehicles.every(
          (v) => typeof v.id === "string" && !/['"\\]/.test(v.id),
        ),
    )
  )
    return false;
  if (![1, 2, 5, 10].includes(data.simSpeed ?? 1)) return false;
  const safe = (v, key) => {
    if (typeof v === "string") {
      if (key === "radioLogs" || key === "mainRadioLogs")
        return !/[<>]/.test(
          v.replace(
            /<\/?(?:div|span|b|br)(?: style="[-\w: #;.%,()]+")?\s*\/?>/gi,
            "",
          ),
        );
      return !/[<>]/.test(v);
    }
    if (Array.isArray(v)) return v.every((x) => safe(x, key));
    return (
      !v ||
      typeof v !== "object" ||
      Object.entries(v).every(
        ([k, x]) =>
          !["__proto__", "constructor", "prototype"].includes(k) &&
          !/[<>]/.test(k) &&
          safe(x, k),
      )
    );
  };
  return safe(data, "");
}
async function handle(s, q) {
  requireOk(approved(s));
  if(q.op==='communicator'&&q.recipient==='SKKW'&&s.room&&province.deskNames().length){
    return province.request(s,{action:'message',target:province.deskNames().find(n=>n!==users.get(s.uid).nick),text:q.text},notice);
  }
  if (q.op === "province")return province.request(s,q,notice);
  if (q.op === "admin") return change(s, q);
  if (q.op === "profile") {
    const profile = {};
    for (const k of ["first", "last", "rank", "code"]) {
      const x = q[k];
      requireOk(
        typeof x === "string" && /^[\p{L}\d ._-]{1,45}$/u.test(x),
        "Sprawdź dane profilu",
      );
      profile[k] = x;
    }
    await accounts.child(s.uid).child("profile").set(profile);
    users.get(s.uid).profile = profile;
    notice();
    return;
  }
  if (q.op === "leave") return leave(s);
  if (q.op === "join") {
    const r = roomFor(q.id,s.county);
    return enqueue(r, async () => {
      requireOk(approved(s) && !s.room);
      requireOk(r.players.size < 3, "Zmiana jest pełna");
      requireOk(
        !rooms.some((t) => [...t.players].some((p) => p.uid === s.uid)),
        "Konto jest już na zmianie",
      );
      if (!r.game) {
        const raw = (await r.ref.get()).val();
        r.game = await engine(raw ? JSON.parse(raw) : null, (a) =>
          broadcast(r, "sound", a), r.county,
        );
        releaseIdle(r,enqueue,persist);
      }
      requireOk(approved(s) && !s.room);
      requireOk(
        !rooms.some((t) => [...t.players].some((p) => p.uid === s.uid)),
        "Konto jest już na zmianie",
      );
      cancelRelease(r);
      if (!r.players.size) r.game.resume();
      s.room = r;
      r.players.add(s);
      province.tick();
      notice();
      frame(r, true);
      logRam();
    });
  }
  if (["reset", "import"].includes(q.op)) {
    requireOk(isAdmin(s));
    const r = roomFor(q.id,s.county);
    return enqueue(r, async () => {
      requireOk(isAdmin(s));
      if (q.op === "import")
        requireOk(
          validArchive(q.data) &&
            Array.isArray(q.data?.events) &&
            q.data.countyId === r.county &&
            !/<\s*(?!\/?(?:div|br|span|b)\b)|\bon\w+\s*=|javascript:/i.test(
              JSON.stringify(q.data),
            ),
          "Nieprawidłowy zapis",
        );
      const next = await engine(q.op === "import" ? q.data : null, (a) =>
        broadcast(r, "sound", a), r.county,
      );
      if(q.op==='reset'&&r.game){
        const prev=r.game.state().shiftStats;
        next.state().shiftStats.archive=[prev.duty,...(prev.archive||[])].filter(Boolean).slice(0,14);
      }
      cancelRelease(r);
      clearFrames(r);
      r.game?.close();
      r.game = next;
      if (r.players.size) next.resume();
      else { next.pause(); releaseIdle(r,enqueue,persist); }
      province.tick();
      broadcast(r, "reset");
      frame(r, true);
      await persist(r);
    });
  }
  const r = s.room;
  requireOk(r);
  return enqueue(r, async () => {
    requireOk(approved(s) && s.room === r);
    if(q.op==="ewid"){
      const u=users.get(s.uid),p=u.profile;
      q.operator=p?[p.rank,p.first,p.last,"["+p.code+"]",u.nick].join(" "):u.nick;
      q.canUnlock=!!isAdmin(s);
    }
    if(q.op==="communicator"||q.op==="operations"||String(q.op).startsWith("phone"))q.operator=String(users.get(s.uid)?.nick||"Dyspozytor");
    const before=r.game.window.dutySnapshot();
    const result = await province.command(s,r,q);
    if(q.op==="season")province.tick(r);
    r.game.window.dutyCommand(users.get(s.uid).nick,q,before);
    if(q.op==="ewid")await persist(r);
    frame(r);
    return result;
  });
}
const alias = /^([a-z0-9_]{3,24})@nick\.swd-psp\.invalid$/;
io.use(async (s, next) => {
  try {
    s.county=s.handshake.auth.county==="lubartowski"?"lubartowski":s.handshake.auth.county==="leczynski"?"leczynski":s.handshake.auth.county==="skkw"?"skkw":s.handshake.auth.county==="pulawski"?"pulawski":s.handshake.auth.county==="opolski"?"opolski":"lubelski";
    const t = await auth.verifyIdToken(s.handshake.auth.token, true);
    const name = t.email?.match(alias)?.[1],
      nick = s.handshake.auth.nick;
    requireOk(
      name &&
        typeof nick === "string" &&
        /^[A-Za-z0-9_]{3,24}$/.test(nick) &&
        nick.toLowerCase() === name &&
        t.firebase.sign_in_provider === "password",
    );
    const root = t.uid === ADMIN_UID;
    requireOk(root === (name === "admin998"));
    const ref = accounts.child(t.uid);
    let u = users.get(t.uid);
    if (!u) {
      const reserved = await db
        .child("nicknames/" + name)
        .transaction((old) => old || t.uid);
      requireOk(reserved.snapshot.val() === t.uid);
      const user = await auth.getUser(t.uid);
      const signup = {
        nick: root ? "Admin998" : nick,
        status: root ? "active" : "pending",
        admin: root,
        registered: Date.parse(user.metadata.creationTime),
      };
      u = (await ref.transaction((old) => old || signup)).snapshot.val();
    }
    requireOk(u.nick.toLowerCase() === name);
    const lastLogin = t.auth_time * 1000;
    await ref.update({ lastLogin });
    u = users.get(t.uid) || u;
    u.lastLogin = lastLogin;
    users.set(t.uid, u);
    s.uid = t.uid;
    s.exp = t.exp;
    next();
  } catch (e) {
    console.error(e.message);
    next(
      Error(
        "Nie udało się potwierdzić konta. Sprawdź nick i konfigurację Firebase.",
      ),
    );
  }
});
io.on("connection", (s) => {
  online.add(s);
  notice();
  const expiry = setTimeout(
    () => s.disconnect(true),
    Math.max(1, s.exp * 1000 - Date.now()),
  );
  s.on("disconnect", () => {
    clearTimeout(expiry);
    online.delete(s);
    leave(s);
    notice();
  });
  let busy = 0;
  let sent = 0,
    period = Date.now();
  s.on("request", async (q, cb) => {
    if (Date.now() - period > 10000) {
      sent = 0;
      period = Date.now();
    }
    if (++sent > 60) return s.disconnect(true);
    if (typeof cb !== "function") return;
    if (busy >= 6) return cb({ error: "Poczekaj na zapis." });
    busy++;
    try {
      cb({ value: await handle(s, q) });
    } catch (e) {
      console.warn(e.message);
      cb({ error: e.message.slice(0, 200) });
    } finally {
      busy--;
    }
  });
});
function logRam() {
  const mb = n=>Math.round(n/1048576);
  const {rss,heapUsed}=process.memoryUsage();
  console.log("[RAM] RSS",mb(rss),"MB | sterta",mb(heapUsed),"MB | zmiany",rooms.filter(r=>r.game).length,"| gracze",online.size);
}
async function start() {
  setInterval(logRam,60000).unref();
  console.log("[BH3] Odczyt kont Firebase");
  logRam();
  const data = (await accounts.get()).val() || {};
  for (const [id, u] of Object.entries(data)) users.set(id, u);
  setInterval(() => {
    province.tick();
    for (const r of rooms) frame(r);
  }, 1000);
  setInterval(() => {
    for (const r of rooms)
      if (r.players.size && !r.saving) {
        r.saving = true;
        enqueue(r, () => persist(r))
          .catch(console.error)
          .finally(() => (r.saving = false));
      }
  }, 30000);
  http.listen(PORT, demo ? "127.0.0.1" : "0.0.0.0", () =>
    console.log("SWD", PORT, "| ORIGIN", ORIGIN, "| BH3"),
  );
}
start().catch((e) => {
  console.error(e);
  process.exit(1);
});
