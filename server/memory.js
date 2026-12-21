"use strict";
const {createHash}=require("node:crypto");
// Keep small comparison values, not another full archive for every room.
function signature(json) {
  return typeof json==="string" && json.length>1024 ?
    "#"+createHash("sha256").update(json).digest("base64") : json;
}
function clearFrames(r) {
  r.last = r.eventFrames = r.saved = undefined;
}
function cancelRelease(r) {
  clearTimeout(r.release);
  r.release = undefined;
}
function releaseIdle(r,enqueue,persist,delay=60000) {
  cancelRelease(r);
  const game=r.game;
  if (!game || r.players.size) return;
  const timer = setTimeout(()=>enqueue(r,async()=>{
    if (r.release!==timer || r.players.size || r.game!==game) return;
    await persist(r);
    if (r.release!==timer || r.players.size || r.game!==game) return;
    game.close();
    r.game=undefined;
    r.release=undefined;
    clearFrames(r);
    console.log("[RAM] Zwolniono pustą zmianę",r.id);
  }).catch(e=>{
    console.warn("[RAM] Nie udało się zapisać zmiany",r.id,e.message);
    if (r.release===timer) releaseIdle(r,enqueue,persist);
  }),delay);
  r.release=timer;
  timer.unref();
}
module.exports={signature,clearFrames,cancelRelease,releaseIdle};
