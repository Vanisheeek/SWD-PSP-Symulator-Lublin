const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const read = (file) =>
  fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const html = read("index.html").replace(/<script[\s\S]*?<\/script>/g, "");
const program = new vm.Script(
  ["profiles.js", "jrg-abakus-index.js", "script.js", "multiplayer.js", "server/commands.js"]
    .map(read)
    .join("\n;\n"),
  { filename: "simulation.js" },
);
const profileHash = require("node:crypto").createHash("sha256")
  .update(read("profiles.js")).digest("hex").slice(0, 12);
console.log("[SiS] Synchronizacja listy aktywna | profiles.js:", profileHash);
module.exports = async function engine(saved, sound) {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://simulation.invalid/",
    pretendToBeVisual: true,
    storageQuota: 10000000,
  });
  const w = dom.window;
  Object.defineProperty(w.HTMLElement.prototype, "innerText", {
    get() {
      return this.textContent;
    },
    set(v) {
      this.textContent = v;
    },
  });
  w.swdEngine = true;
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
    const limit = AbortSignal.timeout(15000);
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
          if (!active.has(spec.id)) {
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
    close: () => dom.window.close(),
    window: w,
  };
};
