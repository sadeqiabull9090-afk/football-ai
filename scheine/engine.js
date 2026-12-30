/* Rechnet Gewinnchancen aus Quoten vor dem Spiel, Spielstand und Restzeit. */
const ScheineEngine=(()=>{
const num=v=>{const n=typeof v==='string'?(/^even$/i.test(v)?100:parseFloat(v.replace(/^[ou]/i,''))):v;return Number.isFinite(n)?n:null};
const imp=a=>{a=num(a);return a===null||Math.abs(a)<100?null:a>0?100/(a+100):-a/(100-a)}; // amerikanische Quote -> Anteil
function norm(h,d,a,sport,line,ov,un){
  if(!h||!a)return null;
  if(sport==='soccer'&&!d)d=(h+a)*.26/.74;
  if(sport!=='soccer')d=0;
  [h,d,a]=fair([h,d,a]);return{h,d,a,line:line>0?line:null,over:ov&&un?fair([ov,un])[0]:.5};
}
// Marge per Potenz herausrechnen: an alten Spielen genauer als gleichmäßig zu kürzen
function fair(q){
  let lo=.7,hi=2;const f=k=>q.reduce((s,x)=>s+(x?x**k:0),0);
  for(let i=0;i<40;i++){const m=(lo+hi)/2;f(m)>1?lo=m:hi=m}
  const s=f(lo);return q.map(x=>x?x**lo/s:0);
}
const pick=(o,...k)=>{for(const x of k)if(o?.[x]!=null)return o[x];return null};
function boardOdds(o,sport){
  if(!o)return null;const m=o.moneyline,v=s=>pick(pick(m?.[s],'current','close','open'),'odds'),t=s=>pick(pick(o.total?.[s],'current','close','open'),'odds');
  return norm(imp(v('home')??o.homeTeamOdds?.moneyLine),imp(v('draw')??o.drawOdds?.moneyLine),imp(v('away')??o.awayTeamOdds?.moneyLine),sport,num(o.overUnder??pick(o.total?.over,'close','open')?.line),imp(t('over')??o.overOdds),imp(t('under')??o.underOdds));
}
// Nur Quoten von vor dem Anpfiff, nie die laufende Quote
function coreOdds(j,sport){
  for(const o of j?.items||[]){const v=s=>{const c=pick(s,'close','open')?.moneyLine;return imp(c?.american??c?.alternateDisplayValue)};
    const c=pick(o,'close','open'),r=norm(v(o.homeTeamOdds),v(o.drawOdds),v(o.awayTeamOdds),sport,num(c?.total?.american??c?.total?.alternateDisplayValue),null,null);if(r)return r}
  return null;
}
const NAMES=[['totalShots','Schüsse'],['shotsOnTarget','Aufs Tor'],['possessionPct','Ballbesitz %'],['wonCorners','Ecken'],['foulsCommitted','Fouls'],['fieldGoalPct','Wurfquote %'],['threePointFieldGoalPct','Dreier %'],['rebounds','Rebounds'],['assists','Assists']];
function parse(e,sport,league){
  const c=e.competitions?.[0],st=c?.status||e.status,H=c?.competitors?.find(x=>x.homeAway==='home'),A=c?.competitors?.find(x=>x.homeAway==='away');
  if(!H||!A||!st?.type)return null;
  const bad=/POSTPONED|CANCEL|ABANDON|SUSPENDED|DELAYED/.test(st.type.name||''),state=bad?'post':st.type.state;
  const stat=(t,k)=>t.statistics?.find(s=>s.name===k)?.displayValue,red=t=>(c.details||[]).filter(d=>d.redCard&&String(d.team?.id)===String(t.team?.id)).length;
  const rec=t=>(t.records?.find(r=>/total|overall/i.test((r.type||'')+(r.name||'')))||t.records?.[0])?.summary?.split('-').map(Number);
  return{id:String(e.id),sport,league,state,done:!bad&&st.type.state==='post',start:Date.parse(e.date),home:H.team?.shortDisplayName||H.team?.displayName,away:A.team?.shortDisplayName||A.team?.displayName,
    hs:+H.score||0,as:+A.score||0,period:+st.period||0,sec:+st.clock||0,
    clock:/HALFTIME/.test(st.type.name||'')?'Pause':sport==='soccer'?(st.displayClock||'Live'):(league==='nba'?'Q':'H')+st.period+' '+(st.displayClock||''),half:/HALFTIME/.test(st.type.name||''),
    red:[red(H),red(A)],rec:[rec(H),rec(A)],odds:state==='pre'?boardOdds((c.odds||[]).find(Boolean),sport):null,
    stats:NAMES.map(([k,n])=>[n,stat(H,k),stat(A,k)]).filter(x=>x[1]!=null&&x[2]!=null)};
}
const pois=(l,n)=>{const r=[Math.exp(-l)];for(let k=1;k<=n;k++)r.push(r[k-1]*l/k);return r};
function grid(lh,la,hs=0,as=0,rho=0){
  const a=pois(lh,12),b=pois(la,12),r={h:0,d:0,a:0,btts:0,tot:Array(40).fill(0)};
  a.forEach((x,i)=>b.forEach((y,j)=>{const p=x*y*(i>1||j>1?1:i&&j?1-rho:i?1+la*rho:j?1+lh*rho:1-lh*la*rho),h=hs+i,w=as+j;r[h>w?'h':h<w?'a':'d']+=p;if(h&&w)r.btts+=p;r.tot[Math.min(39,h+w)]+=p}));return r;
}
const over=(r,l)=>r.tot.reduce((s,p,k)=>s+(k>l?p:0),0);
function rates(o){ // Tor-Erwartung passend zu Sieg- und Tore-Quoten
  const line=o.line??2.5,ov=o.line?o.over:.52;let lo=.5,hi=7;
  for(let i=0;i<30;i++){const m=(lo+hi)/2,t=pois(m,20);let p=0,push=0;t.forEach((x,k)=>{if(k>line)p+=x;else if(k===line)push=x});p/(1-push)<ov?lo=m:hi=m}
  const T=(lo+hi)/2,target=o.h-o.a;lo=.03;hi=.97;
  for(let i=0;i<30;i++){const m=(lo+hi)/2,r=grid(T*m,T*(1-m));r.h-r.a<target?lo=m:hi=m}
  return[T*(lo+hi)/2,T*(1-(lo+hi)/2)];
}
function rough(g){ // ohne Quoten: Bilanz der Teams, stark gedämpft
  const [h,a]=g.rec;if(!h||!a||[...h,...a].some(Number.isNaN))return null;
  const n=x=>x.reduce((s,v)=>s+v,0);if(n(h)<5||n(a)<5)return null;
  // Fußball-Bilanz von ESPN: Siege-Unentschieden-Niederlagen
  if(g.sport==='soccer'){if(h.length<3||a.length<3)return null;const f=x=>(3*x[0]+x[1]+1.37*12)/(n(x)+12),d=.526*(f(h)-f(a));return[1.477*Math.exp(d),1.107*Math.exp(-d)]}
  const f=x=>(x[0]+5)/(x[0]+x[1]+10);return f(h)-f(a);
}
const cdf=z=>{const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
const inv=p=>{let a=-4,b=4;for(let i=0;i<40;i++){const m=(a+b)/2;cdf(m)<p?a=m:b=m}return(a+b)/2};
// Tore nach der Pause je nach Rückstand oder Führung, gemessen an rund 100.000 Spielen
const STAND=[[1.14,1.07],[1.08,1],[.97,.98],[.96,1.09],[.98,1.14]];
function picks(g){
  const out=[],MARKET={w:'Sieger',t:'Über/Unter',b:'Beide Teams treffen'},add=(f,c,text,p,m)=>{if(p>=.25&&p<=.93)out.push({f,c,text,p,g,m:m||MARKET[f]})},live=g.state==='in';
  if(g.sport==='soccer'){
    if(live&&g.period>2)return out;
    let l=g.odds?rates(g.odds):rough(g)||(live?[1.477,1.107]:null);if(!l)return out;
    let f=1;if(live){const min=g.half?45:Math.min(90,g.sec/60);if(min>=88)return out;f=min<45?.555+.445*(45-min)/45:.555*(94-min)/49;
      const [rh,ra]=g.red,[mh,ma]=STAND[Math.max(-2,Math.min(2,g.hs-g.as))+2];l=[l[0]*f*mh*.65**rh*1.25**ra,l[1]*f*ma*.65**ra*1.25**rh]}
    const r=grid(l[0],l[1],g.hs,g.as,g.hs+g.as?0:-.08*f);if(!live&&g.odds){r.h=g.odds.h;r.d=g.odds.d;r.a=g.odds.a}
    add('w','h','Sieg '+g.home,r.h);add('w','a','Sieg '+g.away,r.a);
    add('w','1x',g.home+' oder Unentschieden',r.h+r.d,'Doppelte Chance 1X');add('w','x2',g.away+' oder Unentschieden',r.a+r.d,'Doppelte Chance X2');
    const now=g.hs+g.as;for(const x of[1.5,2.5,3.5,4.5]){if(live?x>now+2:x>3.5)continue;const o=over(r,x),n=String(x).replace('.',',');if(x>g.hs+g.as){add('t','o'+x,'Über '+n+' Tore',o);add('t','u'+x,'Unter '+n+' Tore',1-o)}}
    if(!(g.hs&&g.as)){add('b','by','Beide treffen: Ja',r.btts);add('b','bn','Beide treffen: Nein',1-r.btts)}
  }else{
    const e=g.odds?null:rough(g);if(!g.odds&&e===null)return out;
    let mu=g.odds?inv(g.odds.h)*12:e*20+2.5,f=1;
    if(live){const N=g.league==='nba'?4:2,Q=N===4?720:1200;f=g.period>N?g.sec/(N*Q):((N-g.period)*Q+g.sec)/(N*Q);if(f<.03)return out}
    const sd=12*Math.sqrt(f),p=cdf((g.hs-g.as+mu*f)/sd);
    add('w','h','Sieg '+g.home,p);add('w','a','Sieg '+g.away,1-p);
    if(g.odds?.line&&!live){const n=String(g.odds.line).replace('.',',');add('t','o'+g.odds.line,'Über '+n+' Punkte',g.odds.over);add('t','u'+g.odds.line,'Unter '+n+' Punkte',1-g.odds.over)}
  }
  return out;
}
const near=(a,t)=>a.reduce((x,y)=>!x||Math.abs(y.p-t)<Math.abs(x.p-t)?y:x,null);
function slips(g){const a=picks(g),out=[];for(const t of[.8,.62,.42]){const c=near(a.filter(x=>!out.some(o=>o.f===x.f)),t);if(c&&Math.abs(c.p-t)<.16)out.push(c)}return out.sort((x,y)=>y.p-x.p)}
function combo(gs){const legs=gs.filter(g=>g.odds).map(g=>near(picks(g).filter(x=>x.p>=.7&&x.p<=.88),.8)).filter(Boolean).sort((a,b)=>b.p-a.p).slice(0,3);return legs.length<2?null:{legs,p:legs.reduce((s,l)=>s*l.p,1)}}
// 1 richtig, 0 falsch, null zählt nicht (Verlängerung, Gleichstand mit der Linie)
function grade(c,g){
  if(!g.done||(g.sport==='soccer'&&g.period>2))return null;
  const h=g.hs,a=g.as,t=h+a,x=+c.slice(1),R={h:h>a,a:a>h,'1x':h>=a,x2:a>=h,by:h&&a,bn:!(h&&a)};
  if(c in R)return R[c]?1:0;return t===x?null:(c[0]==='o'?t>x:t<x)?1:0;
}
return{parse,grade,fair,coreOdds,boardOdds,rates,grid,over,picks,slips,combo};
})();
if(typeof module!=='undefined')module.exports=ScheineEngine;
