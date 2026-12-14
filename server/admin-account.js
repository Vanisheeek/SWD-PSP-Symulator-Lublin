// Jednorazowe narzędzie dla właściciela projektu. Nie uruchamia się przy starcie usługi.
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { randomBytes } = require("node:crypto");
const { createInterface } = require("node:readline/promises");
const uid = process.env.ADMIN_UID || "h5ervM40d5cMC4TQVPSBhe6RBB93";
const email = "admin998@nick.swd-psp.invalid";
initializeApp({
  projectId: process.env.FIREBASE_AUTH_EMULATOR_HOST
    ? "demo-swd"
    : "swd-psp-lublin",
});
const auth = getAuth();
async function setup() {
  const user = await auth.getUser(uid).catch((e) => {
    if (e.code !== "auth/user-not-found") throw e;
  });
  console.log("UID", uid);
  if (
    user?.email === email &&
    user.providerData.some((p) => p.providerId === "password")
  ) {
    console.log("Konto Admin998 jest skonfigurowane.");
    return;
  }
  if (user && !user.providerData.some((p) => p.providerId === "password"))
    throw Error(
      "To nie jest konto hasłowe. Wybierz osobne konto z hasłem dla symulatora.",
    );
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const msg = user
    ? "Zmienić adres logowania " +
      user.email +
      " na " +
      email +
      " i zachować hasło?"
    : "Utworzyć konto Admin998 z losowym hasłem?";
  const reply = await rl.question(msg + " Wpisz TAK, aby potwierdzić. ");
  rl.close();
  if (reply !== "TAK") return;
  if (user) {
    await auth.updateUser(uid, { email, emailVerified: false });
    await auth.revokeRefreshTokens(uid);
    console.log(
      "Adres logowania zmieniony. Użyj nicku Admin998 i dotychczasowego hasła.",
    );
  } else {
    const password = randomBytes(18).toString("base64url") + "A1!a";
    await auth.createUser({ uid, email, password });
    console.log(
      "Zapisz w menedżerze haseł. Hasło Admin998 wyświetlane tylko raz:",
      password,
    );
  }
}
setup().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
