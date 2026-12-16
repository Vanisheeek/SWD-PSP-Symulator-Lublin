const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const read = (file) =>
  fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const html = read("index.html").replace(/<script[\s\S]*?<\/script>/g, "");
const program = new vm.Script(
  ["profiles.js", "script.js", "multiplayer.js", "server/commands.js"]
    .map(read)
    .join("\n;\n"),
  { filename: "simulation.js" },
);
module.exports = async function engine(saved, sound) {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "https://simulation.invalid/",
    pretendToBeVisual: true,
    storageQuota: 30000000,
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
    const limit = AbortSignal.timeout(/overpass|private\.coffee/.test(url) ? 40000 : 8000);
    return fetch(url, {
      ...options,
      signal: options.signal ? AbortSignal.any([options.signal, limit]) : limit,
    });
  };
  program.runInContext(dom.getInternalVMContext());
  await new Promise((resolve) =>
    w.addEventListener("DOMContentLoaded", resolve, { once: true }),
  );
  if (saved) w.swdRestore(saved);
  return {
    state: w.swdState,
    command: w.engineCommand,
    pause: w.pauseShift,
    resume: w.resumeShift,
    close: () => dom.window.close(),
    window: w,
  };
};
