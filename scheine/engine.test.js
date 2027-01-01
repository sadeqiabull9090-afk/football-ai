import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const mod={exports:{}};new Function('module',fs.readFileSync(new URL('./engine.js',import.meta.url),'utf8'))(mod);const E=mod.exports;
test('Kein Tipp unter der Mindestquote 1,20',()=>{
  for(const h of[.35,.5,.65,.8,.92]){const g={sport:'soccer',state:'pre',home:'A',away:'B',hs:0,as:0,red:[0,0],rec:[],odds:{h,d:(1-h)*.6,a:(1-h)*.4,line:2.5,over:.55}},L=E.slips(g);
    assert.ok(L.length,'Tipp bei '+h);for(const p of L)assert.ok(.94/p.p>=E.MINQ-1e-9,p.text+' '+p.p)}
});
