import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const mod={exports:{}};new Function('module',fs.readFileSync(new URL('./engine.js',import.meta.url),'utf8'))(mod);const E=mod.exports;
test('Kein Tipp unter der Mindestquote 1,20',()=>{
  for(const h of[.35,.5,.65,.8,.92]){const g={sport:'soccer',state:'pre',home:'A',away:'B',hs:0,as:0,red:[0,0],rec:[],odds:{h,d:(1-h)*.6,a:(1-h)*.4,line:2.5,over:.55}},L=E.slips(g);
    assert.ok(L.length,'Tipp bei '+h);for(const p of L)assert.ok(.94/p.p>=E.MINQ-1e-9,p.text+' '+p.p)}
});
const live=(h,a,sec,o)=>({sport:'soccer',state:'in',home:'A',away:'B',hs:h,as:a,period:sec>2700?2:1,sec,red:[0,0],rec:[],odds:{h:.6,d:.23,a:.17,line:2.5,over:.55},...o});
test('Nächstes Tor und Endstand passen zum Spielstand',()=>{
  const m=E.model(live(1,0,3600)),x=m.next;assert.ok(Math.abs(x.h+x.a+x.no-1)<1e-9);assert.ok(x.h>x.a);
  assert.ok(E.model(live(1,0,4800)).next.no>x.no,'spät im Spiel fällt seltener noch ein Tor');
  assert.ok(E.model(live(1,0,3600,{red:[1,0]})).next.h<x.h,'Rot senkt die Chance');
  for(const[s]of E.scores(live(1,0,3600),m)){const[a,b]=s.split(':').map(Number);assert.ok(a>=1&&b>=0)}
});
test('Sieger-Tipp und Ergebnis-Gruppe liegen bei mindestens 50 %',()=>{
  for(const h of[.3,.45,.55,.75]){const g={...live(0,0,0),state:'pre',odds:{h,d:(1-h)*.45,a:(1-h)*.55,line:2.5,over:.5}},m=E.model(g),w=E.winner(m),[L,p]=E.group(g,m);
    assert.equal(!!w,h>=.5);assert.ok(p>=.5&&L.length<12&&new Set(L).size===L.length)}
});
