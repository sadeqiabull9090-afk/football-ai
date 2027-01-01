// Trainiert die 100 Agents mit allen Ergebnissen seit 2012 und lässt sie über die nächsten Spiele abstimmen.
// Aufruf: node scheine/training.mjs <datenordner> <verlauf.json>   Läuft viermal am Tag über .github/workflows/agents.yml
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{execFileSync}from'node:child_process';import{AGENTS,N,Team100}from'./agents.mjs';import{Merkmale}from'./merkmale.mjs';
const OUT=process.argv[2]||'daten',HIST=process.argv[3]||'verlauf.json',mod={exports:{}};
new Function('module',fs.readFileSync(new URL('./engine.js',import.meta.url),'utf8'))(mod);const E=mod.exports;
const DAY=864e5,now=Date.now(),API='https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard',ymd=t=>new Date(t).toISOString().slice(0,10).replace(/-/g,'');
async function board(t){for(let i=0;i<4;i++){try{const r=await fetch(`${API}?dates=${ymd(t)}&limit=1000`,{signal:AbortSignal.timeout(4e4)});if(r.ok)return(await r.json()).events||[]}catch{}await new Promise(s=>setTimeout(s,1500*(i+1)))}return null}
async function pool(a,n,f){const q=[...a];await Promise.all(Array.from({length:n},async()=>{while(q.length)await f(q.shift())}))}
const sides=e=>{const c=e.competitions?.[0],H=c?.competitors?.find(x=>x.homeAway==='home'),A=c?.competitors?.find(x=>x.homeAway==='away');return H?.team&&A?.team?{c,H,A,l:+(e.uid?.match(/l:(\d+)/)?.[1]||0)}:null};

// 1. Ergebnisse holen: beim ersten Mal alles, danach nur die letzten Tage
let D={bis:0,m:{}};try{D=JSON.parse(fs.readFileSync(HIST,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
if(D.v!==2)D={v:2,bis:0,m:{}}; // Version 2: mit Torschüssen und Ecken
const days=[];for(let t=D.bis?D.bis-4*DAY:Date.UTC(2012,6,1);t<now+DAY;t+=DAY)days.push(t);
let fail=0;await pool(days,5,async t=>{const L=await board(t);if(!L){fail++;return}
  for(const e of L){const x=sides(e),s=x?.c.status?.type;if(!x||!/^STATUS_(FULL_TIME|FINAL)$/.test(s?.name||'')||!(+x.H.score>=0&&+x.A.score>=0))continue; // Verlängerung zählt nicht
    const g=(t,k)=>{const v=t.statistics?.find(s=>s.name===k)?.displayValue;return v==null?-1:+v},q=['totalShots','shotsOnTarget','wonCorners'].flatMap(k=>[g(x.H,k),g(x.A,k)]);
    D.m[e.id]=[Date.parse(e.date)/6e4,x.l,+x.H.team.id,+x.A.team.id,+x.H.score,+x.A.score,0,x.c.neutralSite?1:0,...(q[0]+q[1]>4&&q[2]+q[3]>0?q:[])]}});
if(fail>days.length*.02){console.error(`Zu viele Tage fehlen (${fail})`);process.exit(1)}
D.bis=now;fs.writeFileSync(HIST,JSON.stringify(D));
const M=Object.values(D.m).sort((a,b)=>a[0]-b[0]);

// 2. Spiel für Spiel: erst tippen, dann das Ergebnis lernen. So schummelt kein Agent.
const T=new Team100(),uh=new Float64Array(N),ua=new Float64Array(N),K=N+3;
const feat=(u,n,home)=>{const x=new Float32Array(K);let s=0;for(let i=0;i<N;i++){x[i]=u[i];s+=u[i]/N}x[N]=1;x[N+1]=s/(1+n/10);x[N+2]=home?1/(1+n/10):0;return x};
const MK=new Merkmale(),Z=[],seit=Date.UTC(2017,0)/6e4,min=(now-900*DAY)/6e4,test=(now-180*DAY)/6e4,X=[],ok=new Float64Array(N),ok30=new Float64Array(N);let n=0,n30=0;
// Wahrscheinlichster Ausgang aus zwei Tor-Erwartungen: schnelle Näherung reicht für die Stimme nicht, daher die echte Rechnung
const GR=new Map(),vote=(a,b)=>{const k=Math.round(a*40)*1e3+Math.round(b*40);let v=GR.get(k);if(!v){const r=E.grid(Math.max(.05,Math.round(a*40)/40),Math.max(.05,Math.round(b*40)/40),0,0,-.08);v=r.h>=r.d&&r.h>=r.a?'h':r.a>=r.d?'a':'d';GR.set(k,v)}return v};
const out=(h,a)=>h>a?'h':h<a?'a':'d';
for(const m of M){const p=T.predict(m,uh,ua);
  if(m[0]>=min)X.push([m[0],feat(uh,p.n,1),p.bh,m[4],feat(ua,p.n,0),p.ba,m[5],p.n,Z.length]);
  if(m[0]>=seit)Z.push([m[0],m[4]>m[5]?0:m[4]<m[5]?2:1,+(m[0]>=test),m[4]+m[5],m[1],...MK.zeile(m,p,uh,ua)]);
  if(m[0]>=test&&p.n>=10){const r=out(m[4],m[5]),z=m[0]>=(now-30*DAY)/6e4;n++;n30+=z;for(let i=0;i<N;i++)if(vote(Math.exp(p.bh+uh[i]),Math.exp(p.ba+ua[i]))===r){ok[i]++;if(z)ok30[i]++}}
  T.learn(m,uh,ua,p);MK.merken(m)}

// 3. Der Chef lernt, wem er wie stark vertraut (Poisson-Regression, zu gleichen Gewichten hin gedämpft)
function solve(A,b){const n=b.length;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const f=A[j][i]/A[i][i];for(let k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}for(let i=n-1;i>=0;i--){for(let k=i+1;k<n;k++)b[i]-=A[i][k]*b[k];b[i]/=A[i][i]}return b}
const dot=(w,x)=>{let s=0;for(let i=0;i<K;i++)s+=w[i]*x[i];return s};
function chef(S){const w=new Float64Array(K).fill(1/N);w[N]=w[N+1]=w[N+2]=0;const w0=w.slice();
  for(let it=0;it<3;it++){const A=Array.from({length:K},()=>new Float64Array(K)),b=new Float64Array(K);
    for(const r of S)for(const[x,o,y]of[[r[1],r[2],r[3]],[r[4],r[5],r[6]]]){const l=Math.exp(o+dot(w,x)),e=Math.min(y,7)-l;for(let i=0;i<K;i++){b[i]+=e*x[i];const q=l*x[i];for(let j=i;j<K;j++)A[i][j]+=q*x[j]}}
    for(let i=0;i<K;i++){for(let j=0;j<i;j++)A[i][j]=A[j][i];const r=i<N?30:1;A[i][i]+=r;b[i]-=r*(w[i]-w0[i])}
    const d=solve(A,b);for(let i=0;i<K;i++)w[i]+=d[i]}return w}
const lam=(w,x,o)=>Math.min(6,Math.max(.1,Math.exp(o+dot(w,x))));
const codes=r=>({h:r.h,a:r.a,'1x':r.h+r.d,x2:r.a+r.d,'o1.5':E.over(r,1.5),'o2.5':E.over(r,2.5),'u2.5':1-E.over(r,2.5),'u3.5':1-E.over(r,3.5),'u4.5':1-E.over(r,4.5),by:r.btts,bn:1-r.btts});
const w=chef(X);

// 4. Abstimmen über die Spiele der nächsten 3 Tage
const spiele=[];for(let d=-1;d<4;d++)for(const e of await board(now+d*DAY)||[]){const x=sides(e);if(!x||x.c.status?.type?.state!=='pre'||Date.parse(e.date)<now||/POSTPONED|CANCEL/.test(x.c.status.type.name))continue;
  const m=[Date.parse(e.date)/6e4,x.l,+x.H.team.id,+x.A.team.id,0,0,0,x.c.neutralSite?1:0];if(!T.t.has(m[2])||!T.t.has(m[3]))continue;
  const p=T.predict(m,uh,ua);if(p.n<10)continue;
  const lh=lam(w,feat(uh,p.n,1),p.bh),la=lam(w,feat(ua,p.n,0),p.ba),ja={},z=Z.push([m[0],-1,0,0,m[1],...MK.zeile(m,p,uh,ua)])-1;let st='';
  for(let i=0;i<N;i++){const a=Math.exp(p.bh+uh[i]),b=Math.exp(p.ba+ua[i]),g=codes(E.grid(a,b,0,0,-.08));st+=vote(a,b);for(const k in g)if(g[k]>.5)ja[k]=(ja[k]||0)+1}
  spiele.push({t:Date.parse(e.date),h:x.H.team.displayName,a:x.A.team.displayName,hk:x.H.team.shortDisplayName||x.H.team.displayName,ak:x.A.team.shortDisplayName||x.A.team.displayName,l:x.c.altGameNote?.split(',')[0]||(e.season?.slug||'').replace(/^\d{4}(-\d+)?-/,'').replace(/-/g,' '),n:p.n,l2:[lh,la],z,st,ja})}

// 5. Die Entscheidungsbäume als zweiter Chef: Sie prüfen Sieg, Remis, Niederlage noch einmal. Fallen sie aus, zählt nur der erste Chef.
let B=null;const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'baeume-'));
try{const W=Z[0].length,F=new Float64Array(Z.length*W);Z.forEach((z,i)=>F.set(z,i*W));fs.writeFileSync(`${tmp}/zeilen.bin`,F);
  execFileSync('python3',[new URL('./baeume.py',import.meta.url).pathname,tmp,String(W)],{stdio:['ignore','ignore','inherit'],timeout:9e5});
  const b=fs.readFileSync(`${tmp}/p.bin`);B=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));if(B.length!==Z.length*4)throw Error('falsche Länge')}
catch(e){B=null;console.log('Ohne Entscheidungsbäume:',String(e.message).slice(0,200))}
fs.rmSync(tmp,{recursive:true,force:true});
// Beide Chefs zusammen (Gewichte aus dem zweiten Halbjahr 2025), danach passende Tor-Erwartungen
function beide(l,z){const g=E.grid(l[0],l[1],0,0,-.08),b=B&&[...B.slice(z*4,z*4+4)];if(!b||!b.every(v=>v>0))return l;
  const q=[g.h,g.d,g.a].map((v,i)=>v**.35*b[i]**.67),s=q[0]+q[1]+q[2];return E.rates({h:q[0]/s,d:q[1]/s,a:q[2]/s,line:2.5,over:(E.over(g,2.5)+b[3])/2})}
// Ehrliche Prüfung: Beide lernen nur bis vor 180 Tagen und tippen dann Spiele, die sie nie gesehen haben
const wt=chef(X.filter(r=>r[0]<test)),stufen={},sieger={},alt={};let cn=0,cok=0;
for(const r of X)if(r[0]>=test&&r[7]>=10){const g0=[lam(wt,r[1],r[2]),lam(wt,r[4],r[5])],g=E.grid(...beide(g0,r[8]),0,0,-.08),z={done:true,sport:'soccer',period:2,hs:r[3],as:r[6]};cn++;cok+=(g.h>=g.d&&g.h>=g.a?'h':g.a>=g.d?'a':'d')===out(r[3],r[6]);
  for(const[o,v]of[[sieger,g],[alt,E.grid(...g0,0,0,-.08)]]){const k=v.h>=v.a?'h':'a';for(const u of[50,60,70,80])if(v[k]>=u/100){const q=o[u]??=[0,0];q[0]++;q[1]+=k===out(r[3],r[6])}}
  const[c,p]=Object.entries(codes(g)).filter(x=>x[1]<=.93&&x[0]!=='u4.5').sort((a,b)=>b[1]-a[1])[0],s=Math.min(90,Math.floor(p*20)*5),q=stufen[s]??=[0,0,0];q[0]++;q[1]+=E.grade(c,z);q[2]+=p}
for(const s of spiele){const l=beide(s.l2,s.z),r=E.grid(l[0],l[1],0,0,-.08);delete s.z;s.l2=l.map(v=>+v.toFixed(3));s.p=[r.h,r.d,r.a].map(v=>+v.toFixed(3));s.sc=r.sc}
const ids=new Set();const S=spiele.filter(s=>{const k=s.t+s.h;return!ids.has(k)&&ids.add(k)}).sort((a,b)=>a.t-b.t);
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(`${OUT}/agents.json`,JSON.stringify({stand:now,gelernt:M.length,schuesse:M.filter(m=>m.length>8).length,teams:T.t.size,test:{n:cn,quote:+(cok/cn).toFixed(4),stufen,sieger,baeume:!!B},n,n30,agents:AGENTS.map((a,i)=>[a.f,a.name,+(ok[i]/n).toFixed(4),n30?+(ok30[i]/n30).toFixed(4):null]),spiele:S}));
console.log(`Gelernt aus ${M.length} Spielen, ${T.t.size} Teams. Chef ${(100*cok/cn).toFixed(1)} % bei ${cn} neuen Spielen, bester Agent ${(100*Math.max(...ok)/n).toFixed(1)} %. Nächste Spiele: ${S.length}`);
for(const s in stufen)console.log(`Tipps ab ${s} %: ${stufen[s][1]} von ${stufen[s][0]} richtig (${(100*stufen[s][1]/stufen[s][0]).toFixed(1)} %, erwartet ${(100*stufen[s][2]/stufen[s][0]).toFixed(1)} %)`);
for(const s in sieger)console.log(`Sieger-Tipps ab ${s} %: ${sieger[s][1]} von ${sieger[s][0]} richtig (${(100*sieger[s][1]/sieger[s][0]).toFixed(1)} %), ohne Bäume ${alt[s]?.[1]} von ${alt[s]?.[0]}`);
