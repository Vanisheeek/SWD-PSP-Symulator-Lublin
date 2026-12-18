// Uruchamiaj przez firebase emulators:exec z katalogu głównego projektu.
const http = require("node:http"),
  path = require("node:path"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
if (
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9099" ||
  process.env.FIREBASE_DATABASE_EMULATOR_HOST !== "127.0.0.1:9000"
)
  throw Error("Uruchom oba emulatory lokalne zgodnie z instrukcją.");
const local = "http://127.0.0.1:8800";
const uid = "demo-admin";
const files = new Set([
  "login.html",
  "index.html",
  "login.css",
  "style.css",
  "multiplayer.js",
  "auth.js",
  "admin.js",
  "script.js",
  "profiles.js",
  "jrg-abakus-index.js",
  "jrg-map-county.png",
  "jrg-map-county-cut.png",
  "jrg-map-city.png",
  "eremiza-alarm.mp3",
  "motorola.ogg",
  "nowe zdarzenie odbierz.mp3",
  "selekt.wav",
  "selektksrg.wav",
  "selekt-osp-chmiel.wav",
  "selekt-osp-lublin-glusk.wav",
  "selekt-osp-niemce.wav",
  "selekt-osp-belzyce.wav",
  "selekt-osp-dys.wav",
  "selekt-osp-garbow.wav",
  "selekt-osp-kozubszczyzna.wav",
  "selekt-osp-moszenki.wav",
  "selekt-osp-piotrkow.wav",
  "selekt-osp-plouszowice.wav",
  "selekt-osp-radawiec-duzy.wav",
  "selekt-osp-strzeszkowice-duze.wav",
  "selekt-osp-tarnawka.wav",
  "selekt-osp-turka.wav",
  "selekt-osp-wilczopole.wav",
  "selekt-osp-wola-przybyslawska.wav",
  "selekt-osp-zagorze.wav",
  "selekt-osp-swidnik-duzy.wav",
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".png": "image/png",
};
initializeApp({ projectId: "demo-swd" });
async function run() {
  const password = crypto.randomBytes(12).toString("hex");
  await getAuth().createUser({
    uid,
    email: "admin998@nick.swd-psp.invalid",
    password,
  });
  const child = spawn(process.execPath, [path.join(__dirname, "index.js")], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: "8080",
      ORIGIN: local,
      ADMIN_UID: uid,
      SWD_OFFLINE: "1",
    },
  });
  child.on("exit", (code) => process.exit(code ?? 0));
  process.on("exit", () => child.kill());
  http
    .createServer((req, res) => {
      let name;
      try {
        name =
          decodeURIComponent(req.url.split("?")[0].slice(1)) || "login.html";
      } catch {
        res.writeHead(400);
        return res.end();
      }
      res.setHeader("Cache-Control", "no-store");
      if (name === "firebase-config.js") {
        res.setHeader("Content-Type", types[".js"]);
        return res.end(
          "window.SWD=" +
            JSON.stringify({
              firebase: {
                apiKey: "demo",
                projectId: "demo-swd",
                authDomain: "demo-swd.firebaseapp.com",
              },
              emulator: true,
              server: "http://127.0.0.1:8080",
            }),
        );
      }
      if (!files.has(name)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader("Content-Type", types[path.extname(name)]);
      fs.createReadStream(path.resolve(__dirname, "..", name)).pipe(res);
    })
    .listen(8800, "127.0.0.1", () =>
      console.log("DEMO", local, "Admin998", password),
    );
}
run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
