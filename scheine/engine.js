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
    ev:(c.details||[]).filter(d=>d.scoringPlay||d.redCard).map(d=>[d.clock?.displayValue||'',d.redCard?'Rot':'Tor',d.athletesInvolved?.[0]?.shortName||d.athletesInvolved?.[0]?.displayName||'',String(d.team?.id)===String(H.team?.id)?0:1]),
    parts:sport==='basketball'?[H,A].map(t=>(t.linescores||[]).map(x=>x.value??x.displayValue)):null,
    clock:/HALFTIME/.test(st.type.name||'')?'Pause':sport==='soccer'?(st.displayClock||'Live'):(league==='nba'?'Q':'H')+st.period+' '+(st.displayClock||''),half:/HALFTIME/.test(st.type.name||''),
    red:[red(H),red(A)],rec:[rec(H),rec(A)],odds:state==='pre'?boardOdds((c.odds||[]).find(Boolean),sport):null,
    stats:NAMES.map(([k,n])=>[n,stat(H,k),stat(A,k)]).filter(x=>x[1]!=null&&x[2]!=null)};
}
/* SportScore: Spielliste und Spieldetails */
const DE={'Ball Possession':'Ballbesitz %','Shots on Target':'Aufs Tor','Shots off Target':'Daneben','Attacks':'Angriffe','Dangerous Attacks':'Gefährliche Angriffe','Corners':'Ecken','Rebounds':'Rebounds','Assists':'Assists','Field Goals':'Würfe','3-Pointers':'Dreier','Free Throws':'Freiwürfe','Turnovers':'Ballverluste'};
function ss(m,sport){
  const x=String(m.status_text||''),st=m.status,k=sport==='basketball',mi=String(m.live_minute??''),half=/^HT$/i.test(mi)||/half.?time/i.test(x),extra=/extra|over ?time|penal|shoot|AET/i.test(x)||m.home_shootout_score!=null;
  const start=Date.parse(m.time),slug=String(m.url||'').split('/').filter(Boolean).pop();if(!slug||!m.home||!m.away||!start)return null;
  const nba=k&&/National Basketball Association|^NBA$/i.test(m.competition||''),halves=k&&/^(1st|2nd) half/i.test(x),q=+(x.match(/(\d)(st|nd|rd|th)/)||[])[1]||(half?2:1),min=parseInt(mi)||0;
  const g={id:slug+'@'+String(m.time).slice(0,10),slug,sport,league:m.competition||'',country:m.country||'',pop:!!m.competition_popular,nba,N:halves?2:4,Q:halves?1200:nba?720:600,
    state:st==='live'?'in':st==='upcoming'?'pre':'post',done:st==='finished',start,hslug:m.home_slug,home:m.home,away:m.away,hs:+m.home_score||0,as:+m.away_score||0,half,red:[0,0],rec:[],ev:[],stats:[],parts:null,odds:null};
  if(k){g.period=extra?g.N+1:q;const gone=/end|break|pause/i.test(x);g.sec=gone||half?0:g.Q*.75;g.guess=true;g.clock=half?'Pause':extra?'Verl.':q+(halves?'. Hz.':'. Viertel')}
  else{g.period=extra?3:/2nd/i.test(x)||min>45?2:1;g.sec=(half?45:min)*60;g.clock=half?'Pause':extra?'Verl.':mi?mi+"'":'Live';g.nomin=!half&&!min}
  return g;
}
const line=v=>{const a=String(v??'').split('/').map(Number);return a.every(Number.isFinite)&&a.length?a.reduce((x,y)=>x+y,0)/a.length:null};
const inv1=v=>+v>1?1/v:null,hk=v=>+v>0?1/(+v+1):null;
function row(rows,ok){for(const c of['Pinnacle','Bet365','Sbobet'])for(const x of rows||[])if(x.company===c&&ok(x))return x;return(rows||[]).find(ok)||null}
// Die App nutzt home/draw/away als Quote vor dem Anpfiff; das zweite Paar ist im Spiel die letzte Live-Quote
const second=(x,k)=>x?+(x['open_'+k]??x[k+'_open']??x['opening_'+k]??x.open?.[k]):NaN;
function detail(g,d){
  const m=d?.match;if(!m||Math.abs(Date.parse(m.time)-g.start)>432e5||m.home_slug&&g.hslug&&m.home_slug!==g.hslug)return false;
  const M=k=>(m.odds?.markets||[]).find(x=>x.key===k)?.rows,w=M(g.sport==='soccer'?'1x2':'ml'),o=M('ou');
  const a=row(w,x=>+x.home>1&&+x.away>1),t=row(o,x=>line(x.line)>0&&+x.over>0&&+x.under>0);
  g.odds=a?norm(inv1(a.home),inv1(a.draw),inv1(a.away),g.sport,t?line(t.line):null,t&&hk(t.over),t&&hk(t.under)):null;
  // Basketball ohne Siegquote: Chance aus dem Handicap (plus heißt Heimteam ist Favorit)
  if(!g.odds&&g.sport!=='soccer'){const y=row(M('ah'),x=>String(x.line??'')!==''&&line(x.line)!=null&&+x.home>0&&+x.away>0);if(y){const h=cdf((line(y.line)+12*inv(fair([hk(y.home),hk(y.away)])[0]))/12);g.odds={h,d:0,a:1-h,line:t?line(t.line):null,over:t?fair([hk(t.over),hk(t.under)])[0]:.5}}}
  if(g.state==='in'){const l=row(w,x=>second(x,'home')>1&&second(x,'away')>1);g.lv=null;if(l){const f=norm(inv1(second(l,'home')),inv1(second(l,'draw')),inv1(second(l,'away')),g.sport);g.lv={...f,q:{h:second(l,'home'),d:second(l,'draw'),a:second(l,'away')},by:l.company}}}
  const I=(m.incidents||[]).slice().sort((x,y)=>x.time-y.time),R=I.filter(x=>/red/i.test(x.type));g.red=['home','away'].map(k=>R.filter(x=>x.side===k).length);
  g.ev=I.filter(x=>x.is_goal||R.includes(x)).map(x=>[x.time+"'",x.is_goal?'Tor':'Rot',x.player||'',x.side==='away'?1:0]);
  g.stats=(m.stats||[]).filter(x=>DE[x.label]).map(x=>[DE[x.label],x.home,x.away]);
  g.parts=m.periods?.length?[m.periods.map(p=>p.home),m.periods.map(p=>p.away)]:null;
  if(m.status==='finished'){g.done=true;g.state='post';g.hs=+m.home_score||0;g.as=+m.away_score||0;if(/extra|penal|AET/i.test(m.status_text||'')||m.home_shootout_score!=null)g.period=3}
  return true;
}
const words=n=>String(n).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/^(city|united|town|real|club|state|university|women|college)$/.test(w));
const women=n=>/\bwomen|\(w\)|\bw$/i.test(n);
const same=(a,b)=>String(a).toLowerCase()===String(b).toLowerCase()||women(a)===women(b)&&words(a).some(w=>words(b).includes(w));
const pois=(l,n)=>{const r=[Math.exp(-l)];for(let k=1;k<=n;k++)r.push(r[k-1]*l/k);return r};
function grid(lh,la,hs=0,as=0,rho=0){
  const a=pois(lh,12),b=pois(la,12),r={h:0,d:0,a:0,btts:0,top:0,sc:'',tot:Array(40).fill(0)};
  a.forEach((x,i)=>b.forEach((y,j)=>{const p=x*y*(i>1||j>1?1:i&&j?1-rho:i?1+la*rho:j?1+lh*rho:1-lh*la*rho),h=hs+i,w=as+j;r[h>w?'h':h<w?'a':'d']+=p;if(h&&w)r.btts+=p;if(p>r.top){r.top=p;r.sc=h+':'+w}r.tot[Math.min(39,h+w)]+=p}));return r;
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
// Live-Quote übernehmen, aber nur wenn sie zum Spielstand passt
function market(g,r){const m=g.state==='in'&&g.lv;return m&&Math.abs(m.h-r.h)+Math.abs(m.d-r.d)+Math.abs(m.a-r.a)<.35?m:null}
// Alles, was über den Ausgang geschätzt werden kann
// Tore, die beide Teams ab dieser Minute noch erwarten lassen
function rest(l,min,hs,as,red){
  const f=min<45?.555+.445*(45-min)/45:.555*(94-min+Math.max(0,min-60)*.07)/49,[rh,ra]=red,[mh,ma]=STAND[Math.max(-2,Math.min(2,hs-as))+2];
  return[[l[0]*f*mh*.65**rh*1.25**ra,l[1]*f*ma*.65**ra*1.25**rh],f];
}
// Wer trifft als Nächstes? Heim, Gast oder kein Tor mehr
function next(l){const s=l[0]+l[1],no=Math.exp(-s);return{h:l[0]/s*(1-no),a:l[1]/s*(1-no),no}}
// Die wahrscheinlichsten Endstände mit ihrer Chance
function scores(g,m,n=3){
  const a=pois(m.l[0],9),b=pois(m.l[1],9),rho=m.rho,L=[];a.forEach((x,i)=>b.forEach((y,j)=>L.push([(g.hs+i)+':'+(g.as+j),x*y*(i>1||j>1?1:i&&j?1-rho:i?1+m.l[1]*rho:j?1+m.l[0]*rho:1-m.l[0]*m.l[1]*rho)])));
  return L.sort((x,y)=>y[1]-x[1]).slice(0,n);
}
// Sieger-Tipp nur, wenn ein Team mindestens 50 % hat
function winner(m){const k=m.h>=m.a?'h':'a';return m[k]>=.5?[k,m[k]]:null}
// So viele Endstände, dass zusammen mindestens 50 % Chance herauskommt
function group(g,m){const L=[];let p=0;for(const x of scores(g,m,40)){L.push(x[0]);p+=x[1];if(p>=.5)break}return[L,p]}
function model(g){
  const live=g.state==='in';
  if(g.sport==='soccer'){
    if(live&&g.period>2)return null;
    let l=g.odds?rates(g.odds):rough(g)||(live?[1.477,1.107]:null),f=1,min=0;if(!l)return null;
    if(live&&g.nomin)return null;if(live){min=g.half?45:Math.min(90,g.sec/60);[l,f]=rest(l,min,g.hs,g.as,g.red)}
    const r=grid(l[0],l[1],g.hs,g.as,g.hs+g.as?0:-.08*f);if(!live&&g.odds){r.h=g.odds.h;r.d=g.odds.d;r.a=g.odds.a}
    const mk=market(g,r);if(mk){r.h=mk.h;r.d=mk.d;r.a=mk.a}
    return{...r,total:g.hs+g.as+l[0]+l[1],late:min>=88,next:next(l),l,rho:g.hs+g.as?0:-.08*f};
  }
  const e=g.odds?0:rough(g)??(live?0:null);if(e===null)return null;
  const N=g.N||(g.league==='nba'?4:2),Q=g.Q||(g.league==='nba'?720:1200),nba=g.nba||g.league==='nba',avg=g.odds?.line||(nba?228:N===2?146:158);let mu=g.odds?inv(g.odds.h)*12:e*20+2.5,f=1,pts=avg;
  if(live){f=g.half?.5:g.period>N?g.sec/(N*Q):((N-g.period)*Q+g.sec)/(N*Q);f=Math.max(.002,Math.min(1,f));
    // Tempo des Spiels zählt mit, je länger es läuft
    if(f<.95)pts=avg*(1-(1-f)*.5)+(g.hs+g.as)/(1-f)*(1-f)*.5}
  const T=(live?g.hs+g.as:0)+pts*f,m=(live?g.hs-g.as:0)+mu*f,u=cdf(m/(12*Math.sqrt(f))),h=market(g,{h:u,d:0,a:1-u})?.h??u;
  return{h,d:0,a:1-h,total:T,sd:18*Math.sqrt(f),sc:Math.round((T+m)/2)+':'+Math.round((T-m)/2),late:live&&f<.03,known:!!g.odds?.line};
}
// Keine Tipps mit Mini-Quote: Tipico zahlt etwa 0,94 geteilt durch die Chance, unter MINQ lohnt es nicht
const MINQ=1.2,MAXP=.94/MINQ;
function picks(g){
  const live=g.state==='in',r=model(g),out=[],MARKET={w:'Sieger',t:'Über/Unter',b:'Beide Teams treffen'},add=(f,c,text,p,m)=>{if(p>=.25&&p<=MAXP)out.push({f,c,text,p,g,m:m||MARKET[f]})};
  if(!r||r.late)return out;
  add('w','h','Sieg '+g.home,r.h);add('w','a','Sieg '+g.away,r.a);
  if(g.sport==='soccer'){
    add('w','1x',g.home+' oder Unentschieden',r.h+r.d,'Doppelte Chance 1X');add('w','x2',g.away+' oder Unentschieden',r.a+r.d,'Doppelte Chance X2');
    const now=g.hs+g.as;for(const x of[1.5,2.5,3.5,4.5]){if(live?x>now+2:x>3.5)continue;const o=over(r,x),n=String(x).replace('.',',');if(x>now){add('t','o'+x,'Über '+n+' Tore',o);add('t','u'+x,'Unter '+n+' Tore',1-o)}}
    if(!(g.hs&&g.as)){add('b','by','Beide treffen: Ja',r.btts);add('b','bn','Beide treffen: Nein',1-r.btts)}
  }else if(g.odds?.line&&!live){const n=String(g.odds.line).replace('.',',');add('t','o'+g.odds.line,'Über '+n+' Punkte',g.odds.over);add('t','u'+g.odds.line,'Unter '+n+' Punkte',1-g.odds.over)}
  else if(live&&g.odds?.line&&!g.guess&&g.period<=(g.N||4))for(const k of[-1,1]){const x=Math.floor(r.total+k*.55*r.sd)+.5,o=1-cdf((x-r.total)/r.sd),n=String(x).replace('.',',');k<0?add('t','o'+x,'Über '+n+' Punkte',o):add('t','u'+x,'Unter '+n+' Punkte',1-o)}
  return out;
}
const near=(a,t)=>a.reduce((x,y)=>!x||Math.abs(y.p-t)<Math.abs(x.p-t)?y:x,null);
// Bis zu drei Tipps aus verschiedenen Wettarten, immer der wahrscheinlichste zuerst, nie unter 55 %
function slips(g){const a=picks(g).sort((x,y)=>y.p-x.p),out=[];for(const c of a)if(c.p>=(out.length?.55:.5)&&!out.some(o=>o.f===c.f))out.push(c);return out.slice(0,3)}
const TOP=.75;
// Höchste Chance über alle Spiele, höchstens ein Tipp je Spiel
function best(gs,n){
  const L=gs.filter(g=>!g.guess||g.odds||g.lv).map(g=>near(picks(g).filter(x=>x.p>=.65&&x.p<=.95),.95)).filter(Boolean),K=L.filter(l=>l.g.odds),U=(K.length>=(n>1?2:1)?K:L).sort((a,b)=>b.p-a.p).slice(0,n);
  return U.length<(n>1?2:1)?null:{legs:U,p:U.reduce((s,l)=>s*l.p,1),rough:U.some(l=>!l.g.odds)};
}
// 1 richtig, 0 falsch, null zählt nicht (Verlängerung, Gleichstand mit der Linie)
function grade(c,g){
  if(!g.done||(g.sport==='soccer'&&g.period>2))return null;
  const h=g.hs,a=g.as,t=h+a,x=+c.slice(1),R={h:h>a,a:a>h,'1x':h>=a,x2:a>=h,by:h&&a,bn:!(h&&a)};
  if(c in R)return R[c]?1:0;return t===x?null:(c[0]==='o'?t>x:t<x)?1:0;
}
return{TOP,MINQ,rest,next,scores,winner,group,same,ss,detail,market,parse,grade,fair,coreOdds,boardOdds,rates,grid,over,picks,slips,best,model};
})();
if(typeof module!=='undefined')module.exports=ScheineEngine;
