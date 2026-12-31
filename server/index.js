"use strict";
console.log("[BH3] Start",process.version,"| limit sterty",Math.round(require("node:v8").getHeapStatistics().heap_size_limit/1048576),"MiB");
const { initializeApp, cert } = require("firebase-admin/app"),
  { getAuth } = require("firebase-admin/auth"),
  { getDatabase } = require("firebase-admin/database");
const {signature,clearFrames,cancelRelease,releaseIdle}=require("./memory");
const { pageOrigin, connectServer } = require("./connection"),
  crypto = require("node:crypto"),
  engine = (...args) => {
    console.log("[BH3] Wczytywanie zmiany");
    return require("./engine")(...args);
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
const rooms = ["lubelski","opolski","pulawski","leczynski","lubartowski","swidnicki","krasnicki","rycki"].flatMap(county=>[1, 2, 3].map((id) => ({
  county,
  id,
  players: new Set(),
  ref: db.child((county==="krasnicki"?"shifts-krasnicki/":county==="rycki"?"shifts-rycki/":county==="swidnicki"?"shifts-swidnicki/":county==="lubartowski"?"shifts-lubartowski/":county==="leczynski"?"shifts-leczynski/":county==="pulawski"?"shifts-pulawski/":county==="opolski"?"shifts-opolski/":"shifts/") + id),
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
    const offset=s.county==="krasnicki"?18:s.county==="rycki"?21:s.county==="swidnicki"?15:s.county==="lubartowski"?12:s.county==="leczynski"?9:s.county==="pulawski"?6:s.county==="opolski"?3:0;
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
      if (key === "radioLogs" || key === "mainRadioLogs" || key === "ops846")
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
  if (["reset", "import","resetCounty"].includes(q.op)) {
    const allowed=()=>isAdmin(s)||(q.op!=='import'&&province.entitled(s));
    requireOk(allowed());
    const r = roomFor(Number(q.id),q.op==='resetCounty'?q.county:s.county);
    return enqueue(r, async () => {
      requireOk(allowed());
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
      const old=r.game;
      next.pause();
      old?.pause();
      let saved;
      try{
        if(q.op!=='import'&&old){
          const prev=old.state().shiftStats||{};
          next.state().shiftStats.annual27=prev.annual27||{};
          next.state().shiftStats.archive=[prev.duty,...(Array.isArray(prev.archive)?prev.archive:[])].filter(Boolean).slice(0,14);
        }
        requireOk(allowed());
        saved=JSON.stringify(next.state());
        await r.ref.set(saved);
      }catch(err){
        next.close();
        if(old&&r.players.size)old.resume();
        throw Error('Nie zapisano zmiany. '+err.message);
      }
      cancelRelease(r);clearFrames(r);old?.close();
      r.game=next;r.saved=signature(saved);
      province.saved(r,next.state());
      if(r.players.size)next.resume();
      else{next.close();r.game=undefined;clearFrames(r)}
      province.tick();
      broadcast(r,'reset');
      frame(r,true);
      if(q.op!=='import')return {reset847:true,county:r.county,id:r.id};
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
    if(q.op==="order900"||q.op==="communicator"||q.op==="operations"||String(q.op).startsWith("phone"))q.operator=String(users.get(s.uid)?.nick||"Dyspozytor");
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
    s.county=s.handshake.auth.county==="krasnicki"?"krasnicki":s.handshake.auth.county==="rycki"?"rycki":s.handshake.auth.county==="swidnicki"?"swidnicki":s.handshake.auth.county==="lubartowski"?"lubartowski":s.handshake.auth.county==="leczynski"?"leczynski":s.handshake.auth.county==="skkw"?"skkw":s.handshake.auth.county==="pulawski"?"pulawski":s.handshake.auth.county==="opolski"?"opolski":"lubelski";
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
