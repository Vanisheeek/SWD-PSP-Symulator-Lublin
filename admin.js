function swdAdmin(u) {
  const panel = swdEl("panel"),
    manage = swdEl("manage");
  manage.hidden = !u.admin;
  if (!u.admin) {
    panel.hidden = true;
    swdEl("users").replaceChildren();
    return;
  }
  manage.onclick = () => (panel.hidden = !panel.hidden);
  function button(parent, label, request) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = async () => {
      if (!confirm(label + "?")) return;
      b.disabled = true;
      try {
        const pass = await swdRequest(request);
        if(request.op==='reset'){
          alert(pass?.reset847?'Zresetowano zmianę '+shiftName(request.id)+'.':'Brak potwierdzenia. Sprawdź wersję serwera.');
        }else if (pass)
          prompt("Nowe hasło. Przekaż je prywatnie właścicielowi konta.", pass);
      } catch (e) {
        alert(e.message);
      } finally {
        b.disabled = false;
      }
    };
    parent.append(b);
  }
  const resets = swdEl("resets");
  resets.replaceChildren();
  for (const id of [1, 2, 3])
    button(resets, "Reset zmiany " + shiftName(id), { op: "reset", id });
  swdEl("players").textContent =
    "Online • " +
    u.users
      .filter((v) => v.online)
      .map((v) => v.nick)
      .join(", ");
  const list = swdEl("users");
  list.replaceChildren();
  for (const v of u.users.sort((a, b) => b.registered - a.registered)) {
    const row = document.createElement("article"),
      title = document.createElement("b"),
      dates = document.createElement("p");
    title.textContent =
      v.nick +
      " • " +
      {
        pending: "oczekuje",
        active: "aktywne",
        blocked: "zablokowane",
        rejected: "odrzucone",
      }[v.status] +
      (v.admin ? " • administrator" : "") + (v.skkw?" • SKKW":"") +
      (v.shift ? " • Zmiana " + shiftName(v.shift) : "");
    dates.textContent =
      "Rejestracja " +
      new Date(v.registered).toLocaleString("pl-PL") +
      " • Ostatnie logowanie " +
      new Date(v.lastLogin).toLocaleString("pl-PL");
    row.append(title, dates);
    list.append(row);
    if (v.nick === u.nick || v.nick === "Admin998") continue;
    const act = (action, label) =>
      button(row, label, { op: "admin", uid: v.uid, action });
    if (v.shift && v.canKickShift)
      button(row, "Wyrzuć ze zmiany " + shiftName(v.shift), { op: "admin", uid: v.uid, action: "kickShift", id: v.shift });
    if (v.status === "pending") {
      act("approve", "Zatwierdź");
      act("reject", "Odrzuć");
    }
    if (v.status === "rejected") act("approve", "Zatwierdź");
    if (v.status === "blocked") act("unblock", "Odblokuj");
    if (v.status === "active") {
      if(u.canGrantProvince)act(v.skkw?"removeProvince":"grantProvince",v.skkw?"Odbierz SKKW":"Nadaj SKKW");
      act("block", "Zablokuj");
      if (v.admin) act("remove", "Odbierz administratora");
      else act("grant", "Nadaj administratora");
    }
    act("password", "Zresetuj hasło");
  }
}
