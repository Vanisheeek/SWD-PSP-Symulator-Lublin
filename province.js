'use strict';
window.provinceUI=(()=>{
 const style=document.createElement('style');
 style.textContent=`
 dialog.pv{margin:auto;padding:10px;border:2px outset #ddd;background:#ece9d8;color:#111;max-width:95vw;max-height:91vh;overflow:auto;box-shadow:0 6px 24px #0005;font:12px Tahoma,Arial,sans-serif;text-align:left}
 .pv *{box-sizing:border-box;font:inherit;color:inherit}
 .pv .pvbar{background:#082565;color:#fff;font-weight:bold;padding:7px;display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
 .pv button,.pv select,.pv input{display:inline-block;width:auto;min-width:0;height:auto;margin:2px;padding:5px 8px;border:1px solid #888;border-radius:0;color:black;background:#fafafa;white-space:normal;cursor:pointer}
 .pv button{background:#eeeadd;border:2px outset #ddd}
 .pv button:hover,.pv button:focus{background:#dbeaff;outline:1px solid #245e94}
 .pv .pvline{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:5px 0}
 .pv .pvfill{flex:1}
 .pv .pvgrid{display:grid;grid-template-columns:235px minmax(0,1fr) 295px;gap:7px;min-height:320px;height:65vh}
 .pv .pvbox{background:#fff;border:1px solid #9a9a9a;overflow:auto;padding:6px;overflow-wrap:anywhere}
 .pv .pvhead{font-weight:bold;background:#dfe8f3;padding:6px;margin:4px 0}
 .pv .pvroom{display:block;width:100%;margin:2px 0;padding:7px;text-align:left;line-height:1.55}
 .pv .picked{background:#c9e2ff}
 .pv .pvtext{white-space:pre-wrap;line-height:1.5;margin:5px 0;overflow-wrap:anywhere}
 .pv .pvred{color:#a30000;font-weight:bold}
 .pv .pvgreen{color:#175b26;font-weight:bold}
 .pv .pvlog{height:225px;overflow:auto;background:white;border:1px solid #999;padding:7px;white-space:pre-wrap;line-height:1.5;overflow-wrap:anywhere}
 .pv table{width:100%;border-collapse:collapse;text-align:left;font:12px Tahoma,Arial;color:#111;background:white}
 .pv td,.pv th{border:1px solid #bbb;padding:6px;vertical-align:top;white-space:normal;text-align:left}
 .pv th{background:#e5e5e5;position:sticky;top:0;font-weight:bold}
 .pv tr[tabindex]{cursor:pointer}.pv tr[tabindex]:hover{background:#ecf5ff}
 @media(max-width:900px){.pv .pvgrid{grid-template-columns:1fr;height:auto}.pv .pvbox{max-height:42vh}}
 `;
 document.head.append(style);
 const el=(p,tag,text,cls)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!=null)a.textContent=text;p.append(a);return a};
 const div=(p,t,cls='pvtext')=>el(p,'div',t,cls);
 const row=p=>div(p,null,'pvline');
 const button=(p,t,fn,cls)=>{const b=el(p,'button',t,cls);b.type='button';b.onclick=async()=>{try{await fn()}catch(err){alert(err.message)}};return b};
 const req=(action,args={})=>swdRequest({...args,op:'province',action});
 const title=(p,t)=>div(p,t,'pvhead');
 const popup=(label,width)=>{
  const d=el(document.body,'dialog',null,'pv');d.style.width=width+'px';
  const h=div(d,label,'pvbar');button(h,'Zamknij',()=>d.close());
  d.addEventListener('close',()=>d.remove());d.showModal();return d
 };
 let user,desk,deskButton,contactButton,dialog,call,chat,thread,records=[],unread=0,all=[],selection='',card='',timer,stage,filter,source,details,list,status;
 const roomKey=r=>r.county+'-'+r.id;
 const phase={PREP:'Alarmowanie',ASSIGN:'Przypisany',TRAVEL:'W drodze',ONSITE:'Na miejscu',RETURN:'Powrót',DONE:'W bazie'};
 const stamp=t=>new Date(t).toLocaleTimeString('pl-PL');
 const kw=(cmd,args={})=>req('coord',{cmd,...args});
 let operations,kwButton,unseen=0,refreshOps,redrawMap;
 function kwBadge(){
  if(deskButton&&user?.provinceDuty)deskButton.textContent='SKKW • '+(unseen?unseen+' nowych':'na służbie');
  if(kwButton)kwButton.textContent='Województwo'+(unseen?' ('+unseen+')':'');
  if(desk?.ops)desk.ops.textContent='Kanał KW / polecenia'+(unseen?' ('+unseen+')':'');
 }
 function kwClose(){
  for(const d of document.querySelectorAll('dialog.kw'))d.close();
  operations=refreshOps=redrawMap=null;unseen=0;kwBadge();
 }
 function modal(label,w=650){const d=popup(label,w);d.classList.add('kw');return d}
 function select(p,items){
  const a=el(p,'select');
  for(const [id,t] of items)a.add(new Option(t,id));
  return a;
 }
 function input(p,h){const a=el(p,'input',null,'pvfill');a.placeholder=h;a.maxLength=500;return a}
 function check(p,t,on=false){
  const label=el(p,'label'),a=el(label,'input');a.type='checkbox';a.checked=on;el(label,'span',t);return a;
 }
 function submit(p,label,fn){
  const b=button(p,label,async()=>{b.disabled=true;try{await fn()}finally{b.disabled=false}});return b
 }
 function roomLabel(k){return user?.crews?.find(r=>roomKey(r)===k)?.name||k}
 async function sendReport(r,e){
  const d=modal('Żądanie meldunku • '+r.name+' • ID '+e.id);
  div(d,[e.city,e.street,e.desc].join(' '));
  const l=row(d),m=input(l,'Zakres meldunku');m.value='Podaj aktualną sytuację, siły i potrzeby.';
  submit(l,'Zażądaj meldunku',async()=>{await kw('create',{kind:'report',card:e.id,to:[roomKey(r)],text:m.value});d.close();await openOps()})
 }
 async function makeOrder(data){
  const d=modal('SKKW • nowe polecenie');
  const top=row(d),kind=select(top,[['reserve','Odwód operacyjny'],['exercise','Ćwiczenia wojewódzkie']]);
  if(!data.live.length){div(d,'Brak obsadzonych zmian.');return}
  const host=select(top,data.live.map(n=>[n.key,'Gospodarz • '+n.name]));
  const box=div(d),l=row(d),m=input(l,'Polecenie lub scenariusz ćwiczeń');
  let station,checks;
  async function load(){
   const k=host.value;
   box.replaceChildren();station=null;
   const places=await kw('stations',{host:k});
   if(k!==host.value)return;
   title(box,'Punkt koncentracji');station=select(box,places.map(x=>[x,x]));
   title(box,'Komendy uczestniczące • ta sama zmiana');
   checks=data.live.filter(n=>n.id===data.live.find(x=>x.key===k).id).map(n=>{
    const a=check(row(box),n.name,true);a.disabled=n.key===k;return [a,n.key]
   });
  }
  host.onchange=()=>load().catch(e=>alert(e.message));await load();
  submit(l,'Wyślij',async()=>{
   if(!station?.value||!m.value.trim())throw Error('Wybierz punkt i podaj treść.');
   await kw('create',{kind:kind.value,host:host.value,station:station.value,text:m.value,to:checks.filter(([a])=>a.checked).map(x=>x[1])});
   d.close()
  })
 }
 function cooperate(data){
  const d=modal('Współpraca z sąsiednią komendą',730);
  const own=data.live.find(n=>n.key===data.mine);
  const other=data.live.filter(n=>n.id===own?.id&&n.key!==data.mine);
  if(!other.length||!data.events.length){div(d,!other.length?'Brak sąsiedniej komendy online na tej zmianie.':'Brak aktywnych kart z lokalizacją.');return}
  const l=row(d),kind=select(l,[['aid','Poproś o pomoc'],['border','Zdarzenie graniczne'],['transfer','Przekaż kartę']]);
  const target=select(l,other.map(n=>[n.key,n.name]));
  const event=select(row(d),data.events.map(([id,text,free])=>[id,'ID '+id+' • '+text+(free?'':' • przydzielono siły')]));
  div(d,'Przekazanie jest możliwe przed wysłaniem sił i służb. Karta zostanie zamknięta po przyjęciu przez sąsiada.');
  const bottom=row(d),m=input(bottom,'Jakiej pomocy potrzebujesz?');
  submit(bottom,'Wyślij',async()=>{await kw('create',{kind:kind.value,card:Number(event.value),to:[target.value],text:m.value});d.close()})
 }
 async function respond(t,cmd){
  const d=modal(t.label+' • '+[t.seed.city,t.seed.street].join(' '),750);
  div(d,t.seed.desc);div(d,t.text);
  const dispatch=cmd!=='decline'&&t.kind!=='report',choices=[];
  if(dispatch){
   const search=input(row(d),'Filtruj po jednostce, numerze lub typie');
   const box=div(d,null,'pvbox');box.style.maxHeight='44vh';
   for(const [id,text] of await kw('fleet')){
    const line=div(box);choices.push([check(line,text),id,line])
   }
   if(!choices.length)div(box,'Brak wolnych zastępów.');
   search.oninput=()=>{for(const [,id,line] of choices)line.hidden=!line.textContent.toLowerCase().includes(search.value.toLowerCase())}
  }
  const l=row(d),m=input(l,dispatch?'Uwagi':cmd==='decline'?'Powód odmowy':'Treść meldunku');
  submit(l,dispatch?'Przyjmij i dysponuj / alarmuj OSP':cmd==='decline'?'Odmów':'Wyślij meldunek',async()=>{
   await kw(cmd,{task:t.id,ids:choices.filter(([a])=>a.checked).map(x=>x[1]),text:m.value});d.close();refreshOps?.()
  })
 }
 async function openOps(){
  if(operations?.open)return;
  const d=operations=modal('Województwo • kanał KW i współpraca komend',1080);
  const bar=row(d),grid=div(d,null,'pvgrid');grid.style.gridTemplateColumns='repeat(auto-fit,minmax(min(360px,100%),1fr))';
  const jobs=div(grid,null,'pvbox'),log=div(grid,null,'pvbox');
  const l=row(d),mode=select(l,[['radio','Radio KW']]);
  if(user.provinceDuty)mode.add(new Option('Ogłoszenie do wszystkich','announce'));
  const m=input(l,'Wiadomość do dyżurnych wszystkich zmian');
  const send=submit(l,'Nadaj',async()=>{if(!m.value.trim())return;await kw(mode.value,{text:m.value,desk:!!user.provinceDuty});m.value=''});
  m.onkeydown=e=>{if(e.key==='Enter')send.click()};
  let revision=0;
  refreshOps=async()=>{
   const v=++revision;
   try{
    const data=await kw('list');
    if(!d.open||v!==revision)return;
    unseen=0;kwBadge();
    const y=jobs.scrollTop,ly=log.scrollTop;
    bar.replaceChildren();jobs.replaceChildren();log.replaceChildren();
    if(data.mine)button(bar,'Pomoc / granica / przekazanie',()=>cooperate(data));
    if(data.kw)button(bar,'Odwód / ćwiczenia',()=>makeOrder(data));
    button(bar,'Odśwież',refreshOps);
    div(bar,'Obsadzone zmiany • '+data.live.length);
    title(jobs,'Polecenia i współpraca');
    if(!data.jobs.length)div(jobs,'Brak poleceń.');
    for(const t of data.jobs){
     const pending=t.to.includes(data.mine)&&!t.answers[data.mine]&&!t.expired;
     title(jobs,(pending?'● ':'')+t.label+' • '+stamp(t.time)+' • '+t.from);
     div(jobs,(t.card?'ID '+t.card+' • ':'')+[t.seed.city,t.seed.street].filter(Boolean).join(', '));
     div(jobs,[...new Set([t.seed.desc,t.text])].filter(Boolean).join('\n'));
     for(const k of t.to){
      const a=t.answers[k];div(jobs,roomLabel(k)+' • '+(a?a.from+' • '+a.status+' '+a.text:t.expired?'Karta źródłowa zamknięta':'Oczekuje'),a?.card?'pvgreen':'pvtext');
     }
     for(const c of t.cards)div(jobs,roomLabel(c.room)+' • ID '+c.id+' • '+c.cars.map(([id,p])=>id+' '+(phase[p]||p)).join(', ')+(c.report?'\n'+c.report:''));
     const buttons=row(jobs);
     if(pending){
      button(buttons,t.kind==='report'?'Złóż meldunek':'Wybierz zastępy',()=>respond(t,'accept'));
      button(buttons,'Odmów',()=>respond(t,'decline'))
     }else if(t.answers[data.mine]?.card&&t.cards.some(c=>c.room===data.mine))button(buttons,'Doślij zastępy',()=>respond(t,'more'));
     button(buttons,'Wiadomość do uczestników',()=>{
      const note=modal(t.label),line=row(note),txt=input(line,'Treść');
      submit(line,'Wyślij',async()=>{await kw('note',{task:t.id,text:txt.value});note.close()})
     })
    }
    title(log,'Kanał wojewódzki • najnowsze na górze');
    for(const a of data.log){div(log,stamp(a.time)+' • '+a.kind+' • '+a.from,a.kind==='Ogłoszenie'?'pvred':'pvhead');div(log,a.text)}
    jobs.scrollTop=y;log.scrollTop=ly;
   }catch(e){if(d.open)div(bar,e.message,'pvred')}
  };
  const id=setInterval(()=>refreshOps?.(),10000);
  d.addEventListener('close',()=>{clearInterval(id);if(d===operations)operations=refreshOps=null});
  await refreshOps()
 }
 function overview(mapMode){
  if(mapMode&&!window.L)throw Error('Nie udało się załadować Leaflet. Sprawdź połączenie.');
  const d=modal(mapMode?'Wspólna mapa wojewódzka':'Bilans wojewódzki',1140),bar=row(d);
  const shift=select(bar,[['','Wszystkie zmiany'],[1,'I'],[2,'II'],[3,'III']]);
  const county=select(bar,[['','Wszystkie komendy'],['lubelski','Lublin'],['opolski','Opole Lubelskie'],['pulawski','Puławy']]);
  const archive=check(bar,'Pokaż też zapisy pustych zmian');
  const info=div(d),box=div(d,null,'pvbox');box.style.height='59vh';
  let map,layer,first=true;
  if(mapMode){
   map=L.map(box).setView([51.27,22.23],9);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
   layer=L.layerGroup().addTo(map);
   div(d,'Czerwony • pożar / zator     Pomarańczowy • MZ     Fioletowy • CPR     Niebieski • pojazd w ruchu. Kliknij zdarzenie, by otworzyć kartę.');
  }
  const draw=redrawMap=()=>{
   if(!d.open)return;
   const selected=all.filter(r=>!r.error&&(archive.checked||r.live)&&(!shift.value||r.id===Number(shift.value))&&(!county.value||county.value===r.county));
   const seen=new Map(),points=[],weather=[];
   let available=0,out=0,table;
   if(mapMode)layer.clearLayers();
   else{
    box.replaceChildren();table=el(box,'table');const h=el(table,'tr');
    for(const c of ['Komenda','Interwencje','Aktywne','Dostępne','Wycofane','Ranni','Zgony'])el(h,'th',c)
   }
   const totals=m=>[m.size,[...m.values()].filter(e=>e.active).length,...['injured','dead'].map(k=>[...m.values()].reduce((a,e)=>a+e[k],0))];
   function line(label,values,a,b){const tr=el(table,'tr');for(const t of [label,...values.slice(0,2),a,b,...values.slice(2)])el(tr,'td',t)}
   for(const r of selected){
    const k=roomKey(r),name=roomLabel(k)+(r.live?'':' (zapis)'),stats=r.stats||{},local=new Map();
    if(stats.storm){
     weather.push(name+' • '+stats.storm);
     if(mapMode){
      const center={lubelski:[51.25,22.56],opolski:[51.14,21.97],pulawski:[51.41,21.97]}[r.county];
      const label=document.createElement('span');label.textContent=name+' • '+stats.storm+' • położenie orientacyjne';
      L.circle(center,{radius:15000,color:'#693b9b',fillOpacity:.09,weight:2,dashArray:'6 5'}).addTo(layer).bindTooltip(label);
      points.push(center)
     }
    }
    available+=stats.available||0;out+=stats.withdrawn||0;
    if(mapMode)for(const path of stats.roads||[])L.polyline(path,{weight:4,color:'#cb2020'}).addTo(layer);
    for(const e of r.events){
     const active=e.status==='ACTIVE',pos=[Number(e.lat),Number(e.lng)];
     if(e.status!=='CPR'&&e.type!=='PZR'&&!['exercise','reserve'].includes(e.kind)){
      const id=e.group||k+'-'+e.id;
      for(const m of [seen,local]){
       const prior=m.get(id);m.set(id,{active:active||prior?.active,injured:Math.max(prior?.injured||0,e.injured||0),dead:Math.max(prior?.dead||0,e.dead||0)})
      }
     }
     if(!mapMode)continue;
     const dot=(p,color,label,radius)=>{
      if(!p||!p.every(Number.isFinite)||!p[0]||!p[1])return;
      points.push(p);const a=document.createElement('span');a.textContent=name+' • '+label;
      L.circleMarker(p,{radius,color:'#fff',weight:2,fillColor:color,fillOpacity:.95}).addTo(layer).bindTooltip(a).on('click',()=>{d.close();choose(r,e.id)})
     };
     if(active||e.status==='CPR')dot(pos,e.status==='CPR'?'#7739ba':e.type==='P'?'#c41319':'#db6900','ID '+e.id+' • '+[e.city,e.street,e.desc].filter(Boolean).join(' '),9);
     if(e.jam?.path)L.polyline(e.jam.path,{color:'#e00000',weight:6}).addTo(layer).bindTooltip('Zator '+Number(e.jam.size)+' m');
     for(const v of e.cars)if(v.pos)dot(v.pos,'#1359bd',v.id+' • '+v.unit,6)
    }
    if(table)line(name,totals(local),stats.available||0,stats.withdrawn||0)
   }
   if(table){line('Razem',totals(seen),available,out);table.lastChild.className='pvhead'}
   if(first&&points.length){map.fitBounds(points,{padding:[25,25],maxZoom:13});first=false}
   info.textContent='Zmiany • '+selected.length+'    |    Interwencje • '+seen.size+'    |    Aktywne • '+totals(seen)[1]+(weather.length?'\n'+weather.join('   |   '):'');
  };
  for(const a of [shift,county,archive])a.onchange=()=>{first=true;draw()};
  if(!mapMode)div(d,'Suma liczy wspólne zdarzenie raz. Pomija CPR, odwody, ćwiczenia wojewódzkie i PZR. Dostępność z zapisów jest orientacyjna.');
  d.addEventListener('close',()=>{map?.remove();if(redrawMap===draw)redrawMap=null});draw()
 }
 function closeBoard(){
  clearInterval(timer);desk?.close();desk=null;all=[];selection='';card='';
 }
 function disconnect(){
  kwClose();kwButton?.remove();kwButton=null;closeBoard();dialog?.close();dialog=null;call=null;user=null;records=[];unread=0;
  deskButton?.remove();contactButton?.remove();deskButton=contactButton=null;
  window.provinceRinging=false;badge();
 }
 function account(u){
  if(user&&(user.nick!==u.nick||u.status!=='active'||user.canProvince&&!u.canProvince))disconnect();
  if(user?.provinceDuty&&!u.provinceDuty)kwClose();
  user=u;
  if(u.status!=='active')return;
  if(stationMode){if(!u.provinceDuty)closeBoard();else if(desk)render();return}
  if(u.county==='skkw')return;
  const lobby=document.getElementById('lobby');
  const bar=lobby||document.querySelector('.workspace > .tabs-bar');
  if(!bar)return;
  if(u.canProvince&&!deskButton){
   deskButton=button(bar,'SKKW',board,lobby?'secondary':'tab-btn');
   if(lobby)bar.insertBefore(deskButton,document.getElementById('manage'));
  }
  if(!lobby&&!kwButton)kwButton=button(bar,'Województwo',openOps,'tab-btn');
  if(!u.provinceDuty)closeBoard();
  if(deskButton)deskButton.textContent=u.provinceDuty?'SKKW • na służbie':'SKKW';
  if(!contactButton&&(!lobby||u.canProvince))contactButton=button(bar,'☎ SKKW',contacts,lobby?'secondary':'tab-btn');
  badge();kwBadge();if(desk)render();
 }
 let bell;
 function badge(){
  window.provinceRinging=call?.state==='ringing'&&call.incoming;
  if(contactButton){
   contactButton.textContent=(call?.state==='ringing'?'☎ Dzwoni':call?.state==='active'?'☎ Rozmowa':'☎ Łączność')+(unread?' ('+unread+')':'');
   contactButton.style.color=window.provinceRinging||unread?'#b00000':'';
   contactButton.title='Połączenia z SKKW i wiadomości do graczy';
  }
  window.swdPhoneRefresh?.();
  if(!window.swdPhoneRefresh){
   if(window.provinceRinging&&!bell&&window.AudioContext){
    try{
     bell=new AudioContext();const osc=bell.createOscillator(),gain=bell.createGain();
     osc.frequency.value=440;osc.connect(gain);gain.connect(bell.destination);
     gain.gain.value=0;
     for(let i=0;i<60;i+=3){gain.gain.setValueAtTime(.055,bell.currentTime+i);gain.gain.setValueAtTime(0,bell.currentTime+i+.6)}
     osc.start();osc.stop(bell.currentTime+60);
    }catch{}
   }
   if(!window.provinceRinging&&bell){bell.close();bell=null}
  }
 }
 const stationMode=document.body.id==='kwStation';
 let area,shift,archives,workspaceMap,paint,stations=new Map(),dutyLabel;
 const inScope=r=>(!area.value||r.county===area.value)&&(!shift.value||r.id===Number(shift.value));
 function scope(r){
  area.value=r?.county||'';shift.value=r?.id||'';
  if(r&&!r.players.length)archives.checked=true;
  choose(r);fitMap()
 }
 function fitMap(){
  const bounds={lubelski:[[50.86,22.05],[51.53,22.97]],opolski:[[50.95,21.73],[51.34,22.33]],pulawski:[[51.26,21.72],[51.68,22.4]]};
  workspaceMap?.fitBounds(bounds[area.value]||[[50.24,21.55],[52.3,24.18]],{animate:false,padding:[8,8]})
 }
 function mountStation(){
  desk=el(document.body,'main',null,'pv kwWork');
  desk.open=true;desk.close=function(){
   this.open=false;clearTimeout(this.next);workspaceMap?.remove();workspaceMap=null;
   paint=null;stations.clear();this.remove();contactButton=null
  };
  const top=div(desk,null,'pvbar');
  el(top,'b','SWD-PSP 8.33   •   SKKW PSP Lublin');
  dutyLabel=div(top,'','pvfill');el(top,'span',user.nick);
  const tools=row(desk);
  area=select(tools,[['','Wszystkie komendy'],['lubelski','SKKM Lublin'],['opolski','SKKP Opole Lubelskie'],['pulawski','SKKP Puławy']]);
  shift=select(tools,[['','Wszystkie zmiany'],[1,'Zmiana I'],[2,'Zmiana II'],[3,'Zmiana III']]);
  stage=select(tools,[['live','Aktywne i CPR'],['all','Wszystkie zdarzenia'],['past','Zakończone']]);
  filter=input(tools,'Szukaj po ID, adresie lub opisie');
  area.onchange=shift.onchange=()=>{choose(user.crews.find(r=>area.value&&shift.value&&inScope(r)));fitMap()};
  stage.onchange=filter.oninput=render;
  button(tools,'Bilans',()=>overview(false));
  desk.ops=button(tools,'Kanał KW / polecenia',openOps);kwBadge();
  contactButton=button(tools,'☎ Łączność',contacts);badge();
  button(tools,'Zakończ służbę',async()=>{await req('duty',{enabled:false});location.replace('login.html')});
  const grid=div(desk,null,'pvgrid');
  source=div(grid,null,'pvbox kwSide');
  const center=div(grid,null,'kwCenter'),bar=div(center,null,'pvline kwMapBar');
  const box=div(center,null,'kwMap');
  list=div(grid,null,'pvbox kwCalls');details=div(grid,null,'pvbox kwSide kwRight');
  status=div(desk,'Łączenie…','kwStatus');
  button(bar,'Całe województwo',()=>scope(null));
  const wide=button(bar,'Rozwiń mapę',()=>{wide.textContent=desk.classList.toggle('wide')?'Pokaż panele':'Rozwiń mapę';workspaceMap?.invalidateSize()});
  const vehicles=check(bar,'Zastępy',true),bases=check(bar,'JRG / OSP',true),wx=check(bar,'Burze',true),traffic=check(bar,'Utrudnienia',true);
  archives=check(bar,'Puste zmiany (zapis)');
  for(const a of [vehicles,bases,wx,traffic,archives])a.onchange=render;
  if(!window.L){div(box,'Mapa niedostępna. Sprawdź dostęp do Leaflet i odśwież stronę.');return}
  const map=workspaceMap=L.map(box,{zoomSnap:.25});fitMap();
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
  const layer=L.layerGroup().addTo(map),stationLayer=L.layerGroup().addTo(map);
  let stamp='';
  map.on('zoomend',()=>{if(desk?.open)render()});
  paint=items=>{
   layer.clearLayers();
   const selected=all.filter(r=>inScope(r)&&(r.live||archives.checked)&&!r.error),zoom=map.getZoom();
   const used=new Map();
   const marker=(p,caption,kind,tip,r,e)=>{
    if(!p||!p.every(Number.isFinite)||!p[0]||!p[1])return;
    const label=document.createElement('span');label.className='kwMarker '+kind;label.textContent=caption;
    const point=map.project(p,zoom),key=Math.round(point.x/70)+'-'+Math.round(point.y/24);
    const count=used.get(key)||0;used.set(key,count+1);
    label.style.top=(count%2?1:-1)*Math.ceil(count/2)*24+'px';
    const tooltip=document.createElement('span');tooltip.textContent=roomLabel(roomKey(r))+(r.live?'':' • zapis')+'\n'+tip;
    L.marker(p,{icon:L.divIcon({className:'',html:label,iconSize:[0,0]}),zIndexOffset:1000}).addTo(layer).bindTooltip(tooltip).on('click',()=>{
     desk.classList.remove('wide');map.invalidateSize();choose(r,e.id);
    })
   };
   const bs=[...new Set(selected.map(r=>r.county))],sig=[bases.checked,zoom,...bs.map(c=>c+stations.get(c)?.length)].join('/');
   if(sig!==stamp){
    stamp=sig;stationLayer.clearLayers();
    if(bases.checked)for(const county of bs)for(const [name,lat,lng] of stations.get(county)||[]){
     const osp=/OSP/i.test(name);
     if(osp&&zoom<10)continue;
     const a=document.createElement('span');a.textContent=name;
     L.circleMarker([lat,lng],{radius:osp?4:6,color:'#fff',weight:1,fillColor:osp?'#178353':'#0a246a',fillOpacity:1}).addTo(stationLayer)
      .bindTooltip(a,{permanent:zoom>=13||!osp&&zoom>=10,direction:'right'}).on('click',()=>{area.value=county;area.onchange()})
    }
   }
   for(const r of selected){
    if(wx.checked&&r.stats?.storm){
     const t=document.createElement('span');t.textContent=roomLabel(roomKey(r))+' • '+r.stats.storm+' (obszar orientacyjny)';
     L.circle({lubelski:[51.25,22.56],opolski:[51.14,21.97],pulawski:[51.41,21.97]}[r.county],{radius:15000,color:'#693b9b',fillOpacity:.08,weight:2,dashArray:'6 5'}).addTo(layer).bindTooltip(t)
    }
    if(traffic.checked)for(const path of r.stats?.roads||[])L.polyline(path,{weight:5,color:'#cf1717'}).addTo(layer);
    for(const e of r.events){
     if(traffic.checked&&e.jam?.path)L.polyline(e.jam.path,{color:'#e00000',weight:6}).addTo(layer).bindTooltip('Zator '+Number(e.jam.size)+' m');
     if(vehicles.checked)for(const v of e.cars)if(v.pos)marker(v.pos,v.id,v.phase==='RETURN'?'back':'truck',v.unit+' • '+phase[v.phase],r,e)
    }
   }
   for(const {e,r,active} of items)if(active){
    const cpr=e.status==='CPR',prefix={lubelski:'LU',opolski:'OP',pulawski:'PU'}[r.county];
    const label=(r.players.length?'':'ZAPIS ')+(cpr?'☎ CPR':'🚨 '+prefix+' '+shiftName(r.id)+' • ID '+e.id)+(zoom>=10?' '+e.city:'');
    marker([Number(e.lat),Number(e.lng)],label,cpr?'cpr':'',[e.city,e.street,e.desc].filter(Boolean).join(' '),all.find(x=>roomKey(x)===roomKey(r)),e)
   }
  }
 }
 async function board(){
  if(!user?.canProvince)return;
  if(desk?.open)return;
  if(!user.provinceDuty)await req('duty',{enabled:true});
  if(!user?.canProvince)return;
  if(stationMode){
   mountStation();timer=setInterval(refresh,5000);await refresh();return
  }
  desk=popup('SKKW Lublin • podgląd wojewódzki',1310);
  const own=desk;
  desk.onclose=()=>{if(desk===own){clearInterval(timer);desk=null;all=[]}};
  const tools=row(desk);
  stage=el(tools,'select');for(const [id,t] of [['all','Wszystkie zdarzenia'],['live','Aktywne i CPR'],['past','Zakończone']])stage.add(new Option(t,id));
  filter=el(tools,'input',null,'pvfill');filter.placeholder='Szukaj po ID, adresie lub opisie';
  filter.oninput=stage.onchange=render;
  button(tools,'Mapa',()=>overview(true));button(tools,'Bilans',()=>overview(false));
  desk.ops=button(tools,'Kanał KW / polecenia',openOps);kwBadge();
  button(tools,'☎ Łączność',contacts);
  button(tools,'Zakończ służbę SKKW',async()=>{await req('duty',{enabled:false});closeBoard()});
  status=div(desk,'Wczytuję zdarzenia…');
  const grid=div(desk,null,'pvgrid');
  source=div(grid,null,'pvbox');list=div(grid,null,'pvbox');details=div(grid,null,'pvbox');
  timer=setInterval(refresh,5000);await refresh()
 }
 async function refresh(){
  const target=desk;if(!target?.open||target.loading)return;
  target.loading=true;
  const r=user.crews.find(x=>roomKey(x)===selection);
  try{
   const data=await req('board',{stations:stationMode,known:[...stations.keys()],county:r?.county,id:r?.id,card,versions:Object.fromEntries(all.map(r=>[roomKey(r),r.version]))});
   if(desk!==target||!user?.canProvince)return;
   all=data.map(item=>{
    if(item.stations)stations.set(item.county,item.stations);
    if(item.unchanged)item.events=all.find(r=>roomKey(r)===roomKey(item))?.events||[];
    return item;
   });render();redrawMap?.();
  }catch(e){if(desk===target)status.textContent=e.message}
  finally{target.loading=false}
 }
 function choose(r,id=''){
  selection=r?roomKey(r):'';card=String(id);list.scrollTop=details.scrollTop=0;render();
  if(desk?.open){clearTimeout(desk.next);desk.next=setTimeout(()=>{if(desk?.open)refresh()},1100)}
 }
 function render(){
  if(!desk?.open||!user?.canProvince)return;
  const positions=[source,list,details].map(x=>x.scrollTop);
  source.replaceChildren();list.replaceChildren();details.replaceChildren();
  const rooms=user.crews||[];
  const items=[];
  if(stationMode)dutyLabel.textContent='Obsada SKKW • '+(user.desks||[]).join(', ');
  button(source,'Wszystkie komendy',()=>stationMode?scope(null):choose(null),'pvroom'+(!selection?' picked':''));
  for(const r of rooms){
   const key=roomKey(r),data=all.find(x=>roomKey(x)===key);
   const live=(data?.events||[]).filter(e=>['ACTIVE','CPR'].includes(e.status)).length;
   if(r.id===1)title(source,r.name.split(' • ')[0]);
   const extra=stationMode?'\n'+(r.players.map(p=>p.nick).join(', ')||'Wolna')+(data?.live&&Number.isFinite(data.clock)?'\n'+new Date(data.clock*1000).toISOString().slice(11,16)+' • '+(data.stats?.storm||data.weather||''):''):'';
   const b=button(source,'Zmiana '+shiftName(r.id)+' • '+r.players.length+'/3 • '+live+' aktyw. '+(data?.error?'⚠':!r.players.length?'(zapis)':'')+extra,()=>stationMode?scope(r):choose(r),'pvroom'+(selection===key?' picked':''));
   b.title=r.players.map(p=>p.nick).join(', ');
   if(stationMode?(!inScope(r)||!data?.live&&!archives.checked):selection&&key!==selection)continue;
   for(const e of data?.events||[]){
    const active=['ACTIVE','CPR'].includes(e.status);
    if(stage.value==='live'&&!active||stage.value==='past'&&active)continue;
    if(![e.id,r.name,e.city,e.street,e.desc,e.type].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
    items.push({e,r,active})
   }
  }
  items.sort((a,b)=>Number(b.active)-Number(a.active));
  status.textContent='Zdarzenia • '+items.length+'    |    Aktualizacja co 5 s    |    Nieobsadzone zmiany pokazują ostatni zapis.'+(all.some(a=>a.error)?' ⚠ Nie odczytano części zapisów.':'');
  if(stationMode){
   status.textContent='SKKW PSP Lublin   |   Obsadzonych zmian '+all.filter(r=>r.live).length+'/9   |   Widocznych kart '+items.length+'   |   '+(all.some(r=>r.error)?'⚠ Niepełne dane':'Odświeżanie co 5 s')+'   |   JRG i komendy • granatowe    OSP • zielone od zbliżenia 10    Burze • obszar orientacyjny';
   paint?.(items)
  }
  if(!items.length)div(list,'Brak zdarzeń w tym widoku.');
  const table=el(list,'table'),head=el(table,'tr');
  for(const t of ['Zmiana','ID / czas','Stan','Adres i zgłoszenie','SiS'])el(head,'th',t);
  for(const {e,r,active} of items){
   const tr=el(table,'tr');tr.tabIndex=0;
   if(selection===roomKey(r)&&card===String(e.id))tr.className='picked';
   el(tr,'td',r.name+(stationMode&&!r.players.length?' (zapis)':''));el(tr,'td',e.id+' • '+(e.time||'—'));
   el(tr,'td',e.status==='CPR'?'CPR':active?e.type:'Zamknięte',active?'pvred':'');
   const cell=el(tr,'td');el(cell,'b',[e.city,e.street].filter(Boolean).join(', '));div(cell,e.desc);
   el(tr,'td',e.cars.filter(v=>v.phase!=='DONE').length);
   tr.onclick=()=>{
    choose(r,e.id);
    if(stationMode&&e.lat&&e.lng)workspaceMap?.setView([e.lat,e.lng],14)
   };tr.onkeydown=ev=>{if(ev.key==='Enter')tr.click()}
  }
  const r=rooms.find(x=>roomKey(x)===selection),data=all.find(x=>roomKey(x)===selection);
  if(r){
   title(details,r.name);
   if(r.players.length)button(details,'☎ Zadzwoń na zmianę',()=>dial(r,'',true));
   else div(details,'Zmiana nieobsadzona.');
   for(const p of r.players){
    const l=row(details);div(l,p.nick,'pvfill');
    if(p.nick!==user.nick){
     button(l,'☎',()=>dial(r,p.nick,true));button(l,'Napisz',()=>writeTo(r,p.nick,true))
    }
   }
   const e=data?.events.find(e=>String(e.id)===card);
   if(e){
    if(stationMode){
     title(details,[e.city,e.street].filter(Boolean).join(', '));div(details,e.desc);
     if(e.lat&&e.lng)button(details,'Wyśrodkuj na mapie',()=>workspaceMap?.setView([e.lat,e.lng],15));
    }
    if(r.players.length&&e.status==='ACTIVE'&&e.type!=='PZR')button(details,'Żądaj meldunku',()=>sendReport(r,e));
    title(details,'Karta '+e.id+' • '+e.type);
    if(e.type!=='PZR'&&e.status!=='CPR'&&(e.ewid||e.year))div(details,'EWID • '+(e.ewid||({lubelski:'300',opolski:'480',pulawski:'500'}[r.county]+'[L]'+String(e.id).padStart(4,'0')+'/'+e.year)));
    div(details,[e.subtype,e.jrg,e.report,e.kdr?'KDR '+e.kdr:'',e.services?.join(', ')].filter(Boolean).join('\n'));
    for(const v of e.cars)div(details,v.id+' • '+v.unit+' • '+(phase[v.phase]||v.phase)+' • '+(v.crew||0)+' os.');
    if(e.lat&&e.lng){const a=el(details,'a','Pokaż na mapie ↗');a.href='https://www.openstreetmap.org/?mlat='+Number(e.lat)+'&mlon='+Number(e.lng)+'#map=17/'+Number(e.lat)+'/'+Number(e.lng);a.target='_blank';a.rel='noopener noreferrer'}
   }
   if(data?.units){
    if(Number.isFinite(data.clock))div(details,'Czas gry '+new Date(data.clock*1000).toISOString().slice(11,19)+' • '+(data.weather||''));
    for(const [label,lines] of [['Radio zdarzenia',data.eventRadio],['Radio główne',data.radio]])if(lines?.length){title(details,label);div(details,lines.slice(-12).reverse().join('\n'))}
    title(details,'Siły i środki');
    for(const [u,vs] of data.units){
     el(details,'b',u);for(const [id,name,color,crew] of vs)div(details,id+' '+name+' • '+crew+' os. • '+({green:'dostępny',red:'zajęty',orange:'w ruchu',yellow:'zabezpieczenie'}[color]||color))
    }
   }
  }else div(details,'Wybierz zmianę lub kartę, aby zobaczyć szczegóły i skontaktować się z obsadą.');
  [source,list,details].forEach((x,i)=>x.scrollTop=positions[i]);
 }
 function dial(r,target,asDesk){return req('dial',{county:r?.county,id:r?.id,target,asDesk})}
 function writeTo(r,target,asDesk){thread={county:r.county,id:r.id,target,asDesk};contacts(true)}
 function contacts(keep=false){
  if(!user)return;
  if(!keep)thread=null;
  if(dialog?.open)dialog.close();
  dialog=popup('Łączność SKKW • połączenia telefoniczne i wiadomości',650);
  const d=dialog;d.onclose=()=>{if(dialog===d)dialog=null};
  if(call){
   title(d,(call.incoming?'Przychodzące':'Wychodzące')+' • '+call.room+' • '+call.peer);
   if(call.state==='ringing'){
    if(call.incoming)button(d,'Odbierz',()=>req('answer',{callId:call.id}));
    else div(d,'Oczekiwanie na odebranie…');
   }
   button(d,call.incoming&&call.state==='ringing'?'Odrzuć':'Rozłącz',()=>req('end',{callId:call.id}));
  }else{
   if(!stationMode&&document.getElementById('lobby')===null){
    const l=row(d);title(l,'Dyżurni SKKW');
    for(const name of (user.desks||[]).filter(n=>n!==user.nick)){
     button(l,'☎ '+name,()=>dial(null,name,false));button(l,'Napisz • '+name,()=>writeTo({county:user.county,id:swdRoom},name,false))
    }
    if(l.children.length===1)div(l,'Brak innych dyżurnych SKKW online.');
   }
   if(stationMode)for(const r of user.crews.filter(x=>x.players.length)){
    const line=row(d);title(line,r.name);button(line,'Zadzwoń',()=>dial(r,'',true));
    for(const p of r.players)button(line,'Napisz • '+p.nick,()=>writeTo(r,p.nick,true))
   }
   if(user.provinceDuty)button(d,'Wybierz zmianę w SKKW',()=>{d.close();return board()});
  }
  if(thread&&!call)title(d,'Do • '+thread.target);
  chat=div(d,null,'pvlog');
  if(call?.state==='active'||thread&&!call){
   const l=row(d),input=el(l,'input',null,'pvfill');input.maxLength=800;input.placeholder='Wpisz wiadomość…';
   const send=button(l,'Wyślij',async()=>{
    if(!input.value.trim()||send.disabled)return;
    send.disabled=true;
    try{await req(call?'talk':'message',{...thread,text:input.value,callId:call?.id});input.value='';input.focus()}finally{send.disabled=false}
   });
   input.onkeydown=e=>{if(e.key==='Enter')send.click()};input.focus();
  }
  unread=0;drawChat();badge()
 }
 function drawChat(){
  if(!dialog?.open)return;
  chat.replaceChildren();
  for(const m of records){
   if(call&&m.callId!==call.id||!call&&thread&&(m.callId||m.peer!==thread.target||m.county!==thread.county||m.id!==thread.id))continue;
   const line=div(chat,stamp(m.time)+' • '+m.room+' • '+(m.asDesk?'SKKW • ':'')+(m.own?'Ty → '+m.peer:m.from)+'\n'+m.text);
   if(!call&&!thread&&!m.own&&!m.callId)button(line,'Odpowiedz',()=>writeTo(m,m.peer,!m.asDesk));
  }
  if(!chat.childNodes.length)div(chat,call?.state==='active'?'Rozmowa trwa.':'Brak wiadomości.');
  chat.scrollTop=chat.scrollHeight;
 }
 function bind(socket){
  socket.on('disconnect',disconnect);
  let queued;
  socket.on('kwNotice',()=>{
   if(operations?.open){clearTimeout(queued);queued=setTimeout(()=>refreshOps?.(),150)}
   else{unseen++;kwBadge()}
  });
  socket.on('provinceMessage',m=>{
   records.push(m);if(records.length>180)records.shift();
   if(!m.own&&(!dialog?.open||call&&call.id!==m.callId||thread&&!call&&thread.target!==m.peer))unread++;
   drawChat();badge();
  });
  socket.on('provinceCall',c=>{
   if(c.state==='ended'){
    if(call?.id!==c.id)return;
    records.push({time:Date.now(),room:call.room,from:call.peer,text:c.reason,callId:c.id});
    call=null;thread=null;if(dialog?.open)contacts();
   }else{call=c;thread=null;contacts()}
   badge()
  })
 }
 return {account,bind,contacts,board,
  available:()=>user?.desks?.filter(n=>n!==user.nick)||[],
  callDesk:target=>dial(null,target,false)
 };
})();
