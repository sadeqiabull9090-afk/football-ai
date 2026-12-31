import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mod={exports:{}};
new Function('module',fs.readFileSync(new URL('./engine.js',import.meta.url),'utf8'))(mod);
const {unique}=mod.exports,H=36e5;
const g=(n,l,t=0,r)=>({s:'basketball',n,l,t:t*H,r});
const A='National Collegiate Athletic Association',B="NCAA Division I Men's Basketball";

test('dasselbe Spiel zählt einmal, der früheste geprüfte Tipp bleibt',()=>{
  const first=g('Tennessee-Martin – Morehead State',A,0,'84:67');
  assert.deepEqual(unique([g('UT Martin Skyhawks – Morehead State Eagles',B,2.5),g(first.n,A,2.5,'84:67'),first]),[first]);
});
test('ein geprüfter Eintrag geht vor einem offenen',()=>{
  const done=g('X Town – Y Town',A,3,'70:60');
  assert.deepEqual(unique([g(done.n,A,0),done]),[done]);
});
test('verschiedene Spiele bleiben erhalten',()=>{
  for(const [x,y] of [
    [g('Lakers – Suns',A,0),g('Lakers – Suns',A,24)],
    [g('Lakers – Suns',A,0,'90:80'),g('Lakers – Suns',A,2,'91:80')],
    [g('Michigan – Ohio',A),g('Michigan State – Ohio State',B)],
    [g('Kansas – Baylor',A),g('Kansas Women – Baylor Women',"Women's "+A)],
    [g('Kansas – Baylor',A),g('Kansas – Baylor',"Women's "+A)],
    [g('Eastern Illinois – Lindenwood',A),g('Eastern Kentucky – Lipscomb',B)],
  ])assert.equal(unique([x,y]).length,2,x.n+' / '+y.n);
});
