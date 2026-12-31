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
  "login.html", "skkw.html", "skkw.css",
  "index.html",
  "login.css",
  "style.css",
  "multiplayer.js",
  "auth.js", "province.js",
  "admin.js",
  "script.js",
  "profiles.js",
  "lubartow.js", "lubartow-mapa.js", "audio/lubartow/selektllb.wav", "audio/opole/selektlop.wav", "krasnik.js","krasnik-mapa.js","ryki.js","ryki-mapa.js","swidnik.js","swidnik-mapa.js","leczna.js", "leczna-mapa.js", "audio/leczna/selekt.wav", "opole.js", "opole-mapa.js", "pulawy.js", "pulawy-mapa.js", "zatory.js",
  "audio/pulawy/selekt.wav", "audio/pulawy/nowe-zgloszenie.mp3", "audio/opole/selekt.wav",
  "jrg-abakus-index.js",
  "jrg-map-county.png",
  "jrg-map-county-cut.png",
  "jrg-map-city.png",
  "eremiza-alarm.mp3",
  "motorola.ogg",
  "nowe zdarzenie odbierz.mp3",
  "selekty/selekt-osp-nasutow.wav",
  "selekty/selekt-osp-jastkow.wav",
  "selekty/selekt-osp-borzechow.wav",
  "selekty/selekt-osp-pawlin.wav",
  "selekty/selekt.wav",
  "selekty/selektksrg.wav",
  "selekty/selekt-osp-chmiel.wav",
  "selekty/selekt-osp-lublin-glusk.wav",
  "selekty/selekt-osp-niemce.wav",
  "selekty/selekt-osp-belzyce.wav",
  "selekty/selekt-osp-dys.wav",
  "selekty/selekt-osp-garbow.wav",
  "selekty/selekt-osp-kozubszczyzna.wav",
  "selekty/selekt-osp-moszenki.wav",
  "selekty/selekt-osp-piotrkow.wav",
  "selekty/selekt-osp-plouszowice.wav",
  "selekty/selekt-osp-radawiec-duzy.wav",
  "selekty/selekt-osp-strzeszkowice-duze.wav",
  "selekty/selekt-osp-tarnawka.wav",
  "selekty/selekt-osp-turka.wav",
  "selekty/selekt-osp-wilczopole.wav",
  "selekty/selekt-osp-wola-przybyslawska.wav",
  "selekty/selekt-osp-zagorze.wav",
  "selekty/selekt-osp-swidnik-duzy.wav",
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
      const opoleClip=/^audio\/opole\/(?:nowe-zgloszenie\.mp3|selekty\/selekt-osp-[a-z0-9-]+\.wav)$/.test(name);
      if (!files.has(name) && !(opoleClip && fs.existsSync(path.resolve(__dirname, "..", name)))) {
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
