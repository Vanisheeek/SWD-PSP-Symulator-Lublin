"use strict";
const assert = require("node:assert/strict");
const http = require("node:http");
const {JSDOM, VirtualConsole} = require("jsdom");
const {pageOrigin,connectServer}=require("./connection");
const fs=require("node:fs");
const path=require("node:path");
const bundle=fs.readFileSync(path.resolve(require.resolve("socket.io"),"../../client-dist/socket.io.min.js"),"utf8");
const source=fs.readFileSync(path.join(__dirname,"../auth.js"),"utf8");
const opts=JSON.parse("{"+source.match(/transports: \[[^\]]+\],\s*tryAllTransports: true/)[0].replace(/(\w+):/g,'"$1":')+"}");
async function check(blockWebSocket) {
  const server=http.createServer();
  const origin=pageOrigin(" http://127.0.0.1:8800/projekt/ ");
  assert.equal(origin,"http://127.0.0.1:8800");
  assert.throws(()=>pageOrigin("*"));
  const io=connectServer(server,origin);
  if(blockWebSocket) {
    server.removeAllListeners("upgrade");
    server.on("upgrade",(_,s)=>s.destroy());
  }
  io.on("connection",s=>s.on("test",cb=>cb(s.conn.transport.name)));
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const url="http://127.0.0.1:"+server.address().port;
  const {window:w}=new JSDOM("",{url:origin,runScripts:"outside-only",virtualConsole:new VirtualConsole()});
  let client;
  try {
    const denied=await fetch(url+"/socket.io/?EIO=4&transport=polling",{headers:{Origin:origin+".evil.example"}});
    assert.equal(denied.status,403);
    w.eval(bundle);
    client=w.io(url,{...opts,reconnection:false,timeout:3500});
    const result=await new Promise((ok,err)=>{
      client.on("connect_error",err);
      client.on("connect",()=>client.timeout(3000).emit("test",(e,value)=>e?err(e):ok(value)));
    });
    assert.equal(result,blockWebSocket?"polling":"websocket");
    console.log("OK",result);
  } finally {client?.close();w.close();io.close();server.closeAllConnections();}
}
check(false).then(()=>check(true)).catch(e=>{console.error(e.message);process.exit(1)});
