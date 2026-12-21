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
module.exports = {pageOrigin, connectServer};
