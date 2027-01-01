// Merkmale für die Entscheidungsbäume: Meinung der Agents in 20 Gruppen, Form, Heim/Auswärts, Pause, direkte Duelle.
// Benutzt nur, was vor dem Anpfiff bekannt war: erst zeile(), danach merken().
import{N}from'./agents.mjs';
const G=20,mean=(L,k,f)=>{const q=L.slice(-k);return q.length?q.reduce((a,x)=>a+f(x),0)/q.length:NaN};
export class Merkmale{
  constructor(){this.t=new Map();this.d=new Map()}
  team(id){let s=this.t.get(id);if(!s)this.t.set(id,s={r:[],hm:[],aw:[]});return s}
  zeile(m,p,uh,ua){
    const H=this.team(m[2]),A=this.team(m[3]),r=[p.bh,p.ba,p.n,p.H.n,p.G.n,p.rd],S=N/G;
    for(const u of[uh,ua])for(let g=0;g<G;g++){let s=0;for(let i=0;i<S;i++)s+=u[g*S+i]/S;r.push(s)}
    for(const[s,v]of[[H,'hm'],[A,'aw']]){
      for(const k of[5,15])for(const i of[1,2,3])r.push(mean(s.r,k,x=>x[i]));
      for(const i of[1,2,3])r.push(mean(s[v],10,x=>x[i]));
      r.push(mean(s.r,10,x=>x[4]),mean(s.r,10,x=>x[5]));
      const l=s.r.at(-1);r.push(l?Math.min(60,(m[0]-l[0])/1440):NaN,s.r.filter(x=>m[0]-x[0]<20160).length)}
    const h=this.d.get(this.key(m));r.push(h?h.reduce((a,x)=>a+(x[0]===m[2]?x[1]:-x[1]),0)/h.length:NaN,h?h.length:0);
    return r;
  }
  key(m){return Math.min(m[2],m[3])+'|'+Math.max(m[2],m[3])}
  merken(m){
    const s=m.length>8,z=(a,b,i,j)=>[m[0],a,b,Math.sign(a-b),s?m[i]:NaN,s?m[j]:NaN];
    for(const[id,v,x]of[[m[2],'hm',z(m[4],m[5],10,11)],[m[3],'aw',z(m[5],m[4],11,10)]]){const t=this.team(id);t.r.push(x);if(t.r.length>15)t.r.shift();t[v].push(x);if(t[v].length>10)t[v].shift()}
    const k=this.key(m),q=this.d.get(k)||[];q.push([m[2],m[4]-m[5]]);if(q.length>6)q.shift();this.d.set(k,q);
  }
}
