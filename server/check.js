const assert = require("node:assert/strict");
process.env.SWD_OFFLINE = "1";
const engine = require("./engine");
async function test() {
  const audio = [],
    g = await engine(null, (x) => audio.push(x)),
    w = g.window;
  try {
    const targets = (text) =>
      Array.from(w.explicitGroupTargets(text), (t) => t.unit.name);
    assert.deepEqual(targets("Bystrzyca, udajcie się Turka 35, pożar traw"), [
      "OSP Bystrzyca",
    ]);
    assert.deepEqual(targets("Bystrzyca i Turka, udajcie się Moszenki 1"), [
      "OSP Bystrzyca",
      "OSP KSRG Turka",
    ]);
    assert.equal(targets("2-13 i 3-13, udajcie się Turka 35").length, 2);
    assert.equal(w.getSimulationTimeOnly(), "08:15:00");
    for (let i = 0; i < 300; i++) w.advanceSimulationClock();
    assert.equal(w.getSimulationTimeOnly(), "09:15:00");
    for (let i = 0; i < 1000; i++) {
      for (const [name, min, max] of [
        ["JRG 1", 5, 10],
        ["OSP KSRG Moszenki", 50, 85],
        ["OSP Bystrzyca", 70, 100],
      ]) {
        const n = w.generateDeparturePrepSeconds(name);
        assert(n >= min && n <= max);
      }
    }
    const unit = g.state().unitsPSP[0],
      vehicle = unit.vehicles[0];
    const card = {
      op: "save",
      id: null,
      city: "Lublin",
      street: "Test 1",
      type: "P",
      subtype: "",
      desc: "test",
      jrg: "",
      time: "09:15",
      services: {},
      vehicles: [[vehicle.id, unit.name]],
    };
    w.rememberPoint(card.city,card.street,{lat:51.2465,lng:22.5684});
    await g.command(card);
    await assert.rejects(g.command(card), /zajęty/);
    assert.equal(g.state().events.length, 1);
    const ids = g
      .state()
      .unitsOSP.filter((u) => u.vehicles.length)
      .slice(0, 3)
      .map((u) => u.vehicles[0].id);
    const alarm = {
      op: "alarm",
      id: 1,
      mode: "eremiza",
      form: { type: "P", subtype: "", desc: "Dym" },
    };
    for (const id of ids.slice(0, 2)) await g.command({ ...alarm, ids: [id] });
    const r = g.state().eremizaRecords[0];
    assert.equal(r.vehicle, ids[1]);
    const v = g.state().events[0].vehicles.find((x) => x.id === r.vehicle),
      prep = v.prepTime;
    const count = audio.length;
    await g.command({
      op: "history",
      key: r.key,
      form: { ...alarm.form, desc: "Nowy opis" },
    });
    assert.equal(r.desc, "Nowy opis");
    assert.equal(v.prepTime, prep);
    assert.equal(audio.length, count);
    const digitex = { op: "alarm", id: 1, mode: "digitex", ids: [ids[2]] };
    await g.command(digitex);
    await assert.rejects(g.command(digitex), /zaalarmowany/);
    assert(audio.some((x) => x.startsWith("selekt")));
    const copy = await engine(JSON.parse(JSON.stringify(g.state())), () => {});
    assert.equal(copy.state().eremizaRecords[0].desc, r.desc);
    copy.close();
    console.log(
      "OK • zegar, radio, czasy, dysponowanie, e-Remiza, Digitex i zapis",
    );
  } finally {
    g.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
