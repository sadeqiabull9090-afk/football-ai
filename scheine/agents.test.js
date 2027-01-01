import test from 'node:test';import assert from 'node:assert/strict';import{N,Team100}from'./agents.mjs';
test('100 Agents lernen, dass Team 1 stärker ist als Team 2',()=>{
  assert.equal(N,100);const T=new Team100(),h=new Float64Array(N),a=new Float64Array(N);
  for(let i=0;i<30;i++){const m=i%2?[i*1e4,1,1,2,3,0,0,0]:[i*1e4,1,2,1,0,3,0,0];T.learn(m,h,a,T.predict(m,h,a))}
  T.predict([31e4,1,1,2,0,0,0,0],h,a);
  for(let i=0;i<N;i++){assert.ok(Number.isFinite(h[i])&&Number.isFinite(a[i]));assert.ok(h[i]>a[i],'Agent '+i)}
});
