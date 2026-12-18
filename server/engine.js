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
    // Apply fleet changes to existing shifts without resetting incidents.
    const profile = w.swdState();
    const busy = id => (saved.events || []).some(e =>
      e.vehicles?.some(v => v.id === id && v.phase !== "DONE")) ||
      (saved.plannedOutings || []).some(p => p.vehicleId === id &&
        ["scheduled", "departed", "returning", "linked"].includes(p.state));
    for (const key of ["unitsPSP", "unitsOSP"]) {
      for (const unit of saved[key] || []) {
        const current = profile[key].find(u => u.name === unit.name);
        if (!current) continue;
        const added = current.vehicles.find(v => v.id === "301[L]23");
        if (added && !unit.vehicles.some(v => v.id === added.id))
          unit.vehicles.splice(current.vehicles.indexOf(added), 0, {...added});
        unit.vehicles = unit.vehicles.filter(v => {
          if (v.id !== "302[L]55" || busy(v.id)) return true;
          return current.vehicles.some(x => x.id === v.id);
        });
        for (const v of unit.vehicles) {
          if (!["305[L]25","339[L]97","339[L]74"].includes(v.id) || busy(v.id)) continue;
          const spec = current.vehicles.find(x => x.id === v.id);
          if (!spec) continue;
          if (v.staffCapacity != null) {
            v.staffCapacity = spec.obsada;
            v.obsada = Math.min(v.obsada, spec.obsada);
          } else v.obsada = spec.obsada;
        }
      }
    }
    if (saved.unitExactLocations && profile.unitExactLocations["OSP Radawczyk"])
      saved.unitExactLocations["OSP Radawczyk"] = profile.unitExactLocations["OSP Radawczyk"];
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
