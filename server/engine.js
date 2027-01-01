let jamWays;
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
  const local=county==="krasnicki"||county==="rycki"||county==="swidnicki"||county==="lubartowski"||county==="leczynski"||county==="opolski"||county==="pulawski";
  const {profiles,addresses}=loadProfiles(county==="krasnicki"?"krasnik.js":county==="rycki"?"ryki.js":county==="swidnicki"?"swidnik.js":county==="lubartowski"?"lubartow.js":county==="leczynski"?"leczna.js":county==="pulawski"?"pulawy.js":local?"opole.js":"profiles.js");
  const program=new vm.Script([profiles,local?"":read("jrg-abakus-index.js"),...["script.js","multiplayer.js","server/commands.js"].map(read)].join("\n;\n"),{filename:county+".js"});
  programs.set(county,{program,addresses});
  return programs.get(county);
}
module.exports = async function engine(saved, sound, county="lubelski") {
  if(saved && saved.countyId!==county)throw Error("Zapis z innego powiatu");
  const {program,addresses}=compileCounty(county);
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://simulation.invalid/",
    pretendToBeVisual: true,
    storageQuota: 10000000,
  });
  const w = dom.window;
  if(county==="lubelski")Object.defineProperty(w,"swdJamWays",{configurable:true,get(){return jamWays??=JSON.parse(read("zatory.js").split("window.swdJamWays=")[1].trim().replace(/;$/, ""))}});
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
    if(county==='rycki'){
      const id='521[L]25',old='JRG Ryki',post='PJRG Dęblin - Masów';
      const target=profile.unitsPSP.find(u=>u.name===post&&u.vehicles.some(v=>v.id===id));
      const from=saved.unitsPSP?.find(u=>u.name===old);
      if(target&&from&&!profile.unitsPSP.find(u=>u.name===old)?.vehicles.some(v=>v.id===id)){
        const prior=from.vehicles.find(v=>v.id===id);
        from.vehicles=from.vehicles.filter(v=>v.id!==id);
        let dest=saved.unitsPSP.find(u=>u.name===post);
        if(!dest){dest={...target,vehicles:[]};saved.unitsPSP.push(dest)}
        if(prior&&!dest.vehicles.some(v=>v.id===id))dest.vehicles.push(prior);
        for(const e of saved.events||[])for(const v of e.vehicles||[]){
          if(v.id===id&&v.unitName===old&&v.phase!=='DONE')v.unitName=post;
        }
        for(const q of saved.plannedOutings||[])if(q.vehicleId===id&&q.unit===old&&['scheduled','departed','returning','linked'].includes(q.state))q.unit=post;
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
