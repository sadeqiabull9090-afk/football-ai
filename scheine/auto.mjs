// Tippt alle Spiele vor dem Anpfiff und prüft sie nach dem Abpfiff. Läuft über .github/workflows/scheine.yml
import fs from 'node:fs';
const OUT=process.argv[2]||'daten',API=process.env.SS_API||'https://sportscore.com/api/',mod={exports:{}};
new Function('module',fs.readFileSync(new URL('./engine.js',import.meta.url),'utf8'))(mod);
const E=mod.exports,read=(f,d)=>{try{return JSON.parse(fs.readFileSync(`${OUT}/${f}`,'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}};
fs.mkdirSync(`${OUT}/tage`,{recursive:true});
const T=read('tipps.json',{games:{}}),G=T.games,days=read('bilanz.json',{}),now=Date.now(),H=36e5;
const name=s=>s==='soccer'?'football':s;let bad=0,calls=0;const why={},note=k=>why[k]=(why[k]||0)+1;
async function get(p,q){
  for(let i=0;i<3;i++){calls++;try{const r=await fetch(API+p+'?'+new URLSearchParams(q),{headers:{accept:'application/json'},signal:AbortSignal.timeout(15e3)});if(r.ok)return await r.json();note('HTTP '+r.status);if(r.status===404)return null}catch(e){note(e.name)}await new Promise(r=>setTimeout(r,2000*(i+1)))}
  bad++;return null;
}
async function pool(a,f){const q=[...a];await Promise.all(Array.from({length:3},async()=>{while(q.length)await f(q.shift())}))}
// Ein Tag geht von 7 Uhr bis 7 Uhr, damit Nachtspiele zum Abend gehören
const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(new Date(t-7*H)),utc=t=>new Date(t).toISOString().slice(0,10);

// Die 100 Agents (training.mjs) stimmen über Fußballspiele ab. Mit Quoten sind sie zweite Meinung, ohne Quoten tippen sie allein.
const TEAM=read('agents.json',{spiele:[],stand:0}),fresh=now-TEAM.stand<4*24*H;
const agents=g=>{if(!fresh||g.sport!=='soccer')return null;const f=TEAM.spiele.filter(s=>Math.abs(s.t-g.start)<9e5&&(E.same(s.h,g.home)||E.same(s.hk,g.home))&&(E.same(s.a,g.away)||E.same(s.ak,g.away)));return f.length===1?f[0]:null};
const solo=a=>{const r=E.grid(a.l2[0],a.l2[1],0,0,-.08);return{h:r.h,d:r.d,a:r.a,line:2.5,over:E.over(r,2.5)}};
function tip(g){
  if(Date.now()>=g.start)return;
  const A=agents(g),own=!g.odds;if(own)g.odds=solo(A);
  const p=E.slips(g).map(x=>({c:x.c,x:x.text,p:+x.p.toFixed(3),...(A?{ja:A.ja[x.c]||0}:{})})),o=Object.fromEntries(Object.entries(g.odds).map(([k,v])=>[k,v==null?v:+v.toFixed(4)]));
  if(p.length){const old=G[g.id],m=g.sport==='soccer'?E.model({...g,state:'pre'}):null,e=m?.l?E.scores(g,m,1)[0]:null,W=m?.l?E.winner(m):null,S=m?.l?E.group(g,m):null;G[g.id]={v:2,t:g.start,s:g.sport,k:'ss',u:g.slug,h:g.hslug,n:g.home+' – '+g.away,l:g.league,o,p,...(e?{e:[e[0],+e[1].toFixed(3)]}:{}),...(W?{w:[W[0],+W[1].toFixed(3)]}:{}),...(S?{gr:S[0]}:{}),...(own?{solo:1}:{}),...(old?.msg?{msg:1}:{})};note(own?'Tipp nur von Agents':'Tipp')}else{if(!G[g.id]?.msg)delete G[g.id];note('kein passender Tipp')}
}
// Zweite Quelle für Quoten. SportScore zeigt bei Teams, die sich öfter treffen, manchmal ein altes Spiel.
const boards={},ET=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(t)).replace(/-/g,'');
async function espn(g){
  const k=g.sport==='soccer'?'soccer/all':g.nba?'basketball/nba':/^National Collegiate|NCAA.*\bMen/i.test(g.league)?'basketball/mens-college-basketball':null;if(!k)return null;
  const u=`https://site.api.espn.com/apis/site/v2/sports/${k}/scoreboard?dates=${ET(g.start)}&limit=500${k.includes('college')?'&groups=50':''}`;
  const L=await(boards[u]??=fetch(u,{signal:AbortSignal.timeout(2e4)}).then(r=>r.ok?r.json():{}).then(j=>(j.events||[]).map(e=>E.parse(e,g.sport,k)).filter(Boolean)).catch(()=>[]));
  const f=L.filter(x=>x.odds&&Math.abs(x.start-g.start)<9e5&&E.same(x.home,g.home)&&E.same(x.away,g.away));return f.length===1?f[0]:null;
}
// 1. Tippen
T.tried??={};for(const k in T.tried)if(T.tried[k]<now-48*H)delete T.tried[k];
const list=new Map();let lists=0;
for(const s of['soccer','basketball'])for(const d of new Set([utc(now),utc(now+20*H)])){
  const j=await get('v1/fixtures/',{sport:name(s),status:'upcoming',date:d,limit:200});if(j)lists++;
  for(const m of j?.matches||[]){const g=E.ss(m,s);if(g&&g.state==='pre')list.set(g.id,g)}
}
await pool([...list.values()].filter(g=>g.start>now&&g.start<now+20*H&&(G[g.id]?.v===2?g.start<now+.8*H:G[g.id]&&g.start<now+1.25*H||!T.tried[g.id]||T.tried[g.id]<now-(g.start<now+4*H?.4:3)*H)),async g=>{
  T.tried[g.id]=now;
  const d=await get('widget/match/',{sport:name(g.sport),slug:g.slug});
  if(!(d?.match?.status==='upcoming'&&E.detail(g,d)&&g.odds)){const o=(await espn(g))?.odds;if(o){g.odds=o;return tip(g)}
    if(!G[g.id]&&agents(g)){g.odds=null;return tip(g)}}
  const no=!d?'keine Details':d.match?.status!=='upcoming'?'Status '+d.match?.status:!E.detail(g,d)?'anderes Spiel':!g.odds?'keine Quoten':Date.now()>=g.start?'schon gestartet':'';
  if(no){note(no);if(g.pop)console.log('ohne Tipp:',g.home,'-',g.away,'|',g.league,'|',no,'|',new Date(g.start).toISOString(),d?.match?.time||'',(d?.match?.odds?.markets||[]).map(m=>m.key+':'+Object.keys(m.rows?.[0]||{})).join(' '));return}
  tip(g);
});
// Nachricht aufs Handy, 5 bis 45 Minuten vor dem Anpfiff: Dann sind die Quoten am genauesten
const esc2=n=>n.toFixed(2).replace('.',','),uhr=t=>new Date(t).toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
if(process.env.NTFY_TOPIC){
  const MIN=+process.env.NTFY_MIN||.76,N=Object.entries(G).filter(([,x])=>!x.r&&!x.msg&&x.v===2&&x.t>Date.now()+3e5&&x.t<now+.75*H&&x.p[0].p>=MIN).sort((a,b)=>b[1].p[0].p-a[1].p[0].p);
  for(let i=0;i<Math.min(N.length,24);i+=6){const L=N.slice(i,i+6);
    try{const r=await fetch(process.env.NTFY_URL||'https://ntfy.sh/',{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(15e3),body:JSON.stringify({topic:process.env.NTFY_TOPIC,title:L.length>1?`Jetzt tippen: ${L.length} Spiele`:`Jetzt tippen: ${L[0][1].p[0].x}`,click:process.env.APP_URL,
      message:L.map(([,x])=>{const p=x.p[0];return`${x.n}, Anpfiff ${uhr(x.t)}\nTipp: ${p.x}\nChance ${Math.round(p.p*100)} %. Nur nehmen, wenn die Quote mindestens ${esc2(E.MINQ)} ist (fair wäre ${esc2(Math.ceil(100/p.p)/100)}).${p.ja!=null&&/^[ha]$/.test(p.c)?`\n${p.ja} von 100 Agenten sehen das auch so`:''}${x.solo?', ohne Quoten berechnet':''}`}).join('\n\n')})});
      if(r.ok){for(const[,x]of L)x.msg=1;note('Nachricht')}else note('ntfy HTTP '+r.status)}catch(e){note('ntfy '+e.name)}}
}
// 2. Prüfen
await pool(Object.entries(G).filter(([,x])=>!x.r&&x.t<now-1.7*H&&x.t>now-72*H),async([id,x])=>{
  const g={id,slug:x.u,sport:x.s,start:x.t,state:'post',home:'',away:'',hs:0,as:0,period:2,red:[0,0],ev:[],stats:[]};
  const d=await get('widget/match/',{sport:name(x.s),slug:x.u});
  if(!(d&&E.detail(g,d)&&g.done)&&x.h){ // sonst in der Tagesliste nachsehen
    const j=await get('v1/fixtures/',{sport:name(x.s),date:utc(x.t),team:x.h,limit:20}),m=(j?.matches||[]).map(m=>E.ss(m,x.s)).find(m=>m?.id===id&&m.done);if(m)Object.assign(g,{done:true,hs:m.hs,as:m.as,period:m.period});
  }
  if(g.done){x.r=g.hs+':'+g.as;if(g.period<3){if(x.e)x.e[2]=+(x.e[0]===x.r);if(x.w)x.w[2]=E.grade(x.w[0],g);if(x.gr)x.grok=+x.gr.includes(x.r)}for(const y of x.p)y.ok=E.grade(y.c,g)}
});
// 3. Tageslisten und Bilanz
const by={};for(const x of Object.values(G))(by[day(x.t)]??=[]).push(x);
for(const[d,a]of Object.entries(by)){
  if(Math.min(...a.map(x=>x.t))<now-4.5*24*H)continue; // alte Tage nicht mehr ändern
  a.sort((x,y)=>x.t-y.t);const P=a.flatMap(x=>x.p).filter(p=>p.ok!=null),F=a.filter(x=>x.p[0].ok!=null).map(x=>x.p[0]),top=P.filter(p=>p.p>=E.TOP),n=q=>q.filter(p=>p.ok).length;
  days[d]={tipps:P.length,richtig:n(P),erwartet:+P.reduce((s,p)=>s+p.p,0).toFixed(1),erste:F.length,ersteRichtig:n(F),top:top.length,topRichtig:n(top),spiele:a.length,genau:a.filter(x=>x.e?.[2]===1).length,sieger:a.filter(x=>x.w?.[2]===1).length,siegerVon:a.filter(x=>x.w?.[2]!=null).length,genauVon:a.filter(x=>x.e?.[2]!=null).length,offen:a.filter(x=>!x.r).length};
  const D=days[d];
  fs.writeFileSync(`${OUT}/tage/${d}.md`,`# Tipps ${d}\n\nRichtig: ${D.richtig} von ${D.tipps} (erwartet ${D.erwartet}). Bester Tipp je Spiel: ${D.ersteRichtig} von ${D.erste}. Top-Tipps ab 85 %: ${D.topRichtig} von ${D.top}. Spiele: ${D.spiele}, noch offen: ${D.offen}.\n\n`+a.map(x=>`- ${x.n} (${x.l}) ${x.r||'offen'}: `+x.p.map(p=>`${p.ok==null?(x.r?'zählt nicht':'offen'):p.ok?'RICHTIG':'FALSCH'} ${p.x} ${Math.round(p.p*100)} %`).join('; ')).join('\n')+'\n');
}
for(const id in G)if(G[id].t<now-5*24*H)delete G[id];
T.updated=now;fs.writeFileSync(`${OUT}/tipps.json`,JSON.stringify(T));fs.writeFileSync(`${OUT}/bilanz.json`,JSON.stringify(days,null,1));
console.log(`Kommende Spiele ${list.size}, gespeichert ${Object.keys(G).length}, geprüft ${Object.values(G).filter(x=>x.r).length}, Abfragen ${calls}, Fehler ${bad}`,JSON.stringify(why));console.log('Listen',[...list.values()].reduce((o,g)=>(o[g.sport+' '+utc(g.start)]=(o[g.sport+' '+utc(g.start)]||0)+1,o),{}));
if(!lists){console.error('Datenquelle nicht erreichbar');process.exit(1)}
// Der Ablauf in scheine.yml prüft alle 10 Minuten weiter, solange bald Spiele anfangen
if(process.env.NTFY_TOPIC&&[...list.values()].some(g=>g.start>now&&g.start<now+1.8*H))fs.writeFileSync('weiter','1');
