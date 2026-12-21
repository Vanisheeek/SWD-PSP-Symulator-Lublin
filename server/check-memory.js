"use strict";
const assert=require("node:assert/strict");
const {setTimeout:wait}=require("node:timers/promises");
const {signature,releaseIdle,cancelRelease}=require("./memory");
async function run(){
  process.env.SWD_OFFLINE="1";
  const engine=require("./engine");
  const a=await engine(null,()=>{}),b=await engine(null,()=>{});
  try {
    assert(a.window.PRG_ADDRESS_DATA===b.window.PRG_ADDRESS_DATA);
    assert(Object.isFrozen(a.window.PRG_ADDRESS_DATA.Lublin[0]));
    assert(a.state().unitsOSP!==b.state().unitsOSP);
    assert(a.window.prgExact("Lublin","Zadębie 147"));
    assert(signature("A".repeat(2000)).length<100);
    assert.notEqual(signature("A".repeat(2000)),signature("B".repeat(2000)));
    const r={id:1,players:new Set(),game:a,last:new Map(),saved:"old"};
    let save,queue=Promise.resolve();
    const enqueue=(_,f)=>(queue=queue.then(f));
    releaseIdle(r,enqueue,async()=>{},5);
    cancelRelease(r);
    await wait(20);assert(r.game===a);
    releaseIdle(r,enqueue,async()=>{throw Error("test błędu zapisu")},5);
    await wait(20);assert(r.game===a);cancelRelease(r);
    queue=Promise.resolve();
    releaseIdle(r,enqueue,async()=>{save=JSON.stringify(a.state())},5);
    await wait(30);await queue;
    assert(!r.game&&!r.saved&&!r.last);
    const c=await engine(JSON.parse(save),()=>{});
    try{assert.equal(c.state().unitsOSP.length,b.state().unitsOSP.length)}
    finally{c.close()}
    console.log("OK RAM, izolacja zmian, zapis, zwolnienie i powrót");
  }finally{a.close();b.close()}
}
run().catch(e=>{console.error(e.message);process.exit(1)});
