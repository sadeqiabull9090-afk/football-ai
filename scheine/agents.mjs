// 100 Agents: jeder bewertet die Teams auf seine eigene Art und lernt nach jedem Spiel dazu.
const A=[],add=(f,name,o)=>A.push({id:A.length,f,name,...o});
for(const lr of[.005,.008,.012,.017,.023,.032])for(const cap of[3,4,6,9,99])add('Tore','Tor-Analyst',{lr,cap});
for(const K of[14,22,32,45,60])for(const mg of[0,.5,1,1.6])add('Elo','Stärke-Rechner',{K,mg});
for(const al of[.02,.035,.06,.1,.18])for(const sh of[3,8,16])add('Form','Form-Beobachter',{al,sh});
for(const lr of[.004,.007,.011,.016,.024])for(const sp of[.25,.5,.75])add('Heim','Heimspiel-Kenner',{lr,sp,cap:5});
for(const lr of[.006,.01,.015,.022,.032])for(const cap of[4,7])add('Pause','Fitness-Wächter',{lr,cap});
for(const lr of[.012,.022])for(const rs of[.98,.95,.9,.8,.7])add('Saison','Saison-Experte',{lr,rs,cap:5});
// Anteil, mit dem ein Agent auf Torschüsse und Ecken schaut statt nur auf Tore
const MIX=[0,.35,.6,.8];A.forEach((g,i)=>g.sx=MIX[i%MIX.length]);
export const AGENTS=A,N=A.length;
const raw=(sh,ot,co)=>.25*ot+.04*Math.max(0,sh-ot)+.015*Math.max(0,co);
const clip=(x,a,b)=>x<a?a:x>b?b:x;
export class Team100{
  constructor(){this.t=new Map();this.l=new Map();this.c=new Float64Array(N).fill(.0016);this.rest=new Float64Array(N)}
  team(id){let s=this.t.get(id);if(!s)this.t.set(id,s={n:0,last:0,a:new Float64Array(N),d:new Float64Array(N),x:new Float64Array(N),y:new Float64Array(N)});return s}
  league(id){let s=this.l.get(id);if(!s)this.l.set(id,s={n:0,h:1.5,a:1.2,r:1,k:0});return s}
  // Abweichung jedes Agents vom Liga-Schnitt, als Logarithmus
  predict(m,uh,ua){
    const[t,l,hi,ai,,,,neu]=m,H=this.team(hi),G=this.team(ai),L=this.league(l),av=(L.h+L.a)/2;
    const bh=Math.log(neu?av:L.h),ba=Math.log(neu?av:L.a),rd=H.n&&G.n?(Math.min(10,(t-H.last)/1440)-Math.min(10,(t-G.last)/1440))/10:0;
    for(let i=0;i<N;i++){const g=A[i];let x,y;
      if(g.f==='Elo'){const d=(H.a[i]-G.a[i])*this.c[i];x=d;y=-d}
      else if(g.f==='Form'){const r=(s,k)=>Math.log((s[k][i]*s.n2+g.sh)/(s.n2+g.sh));H.n2=Math.min(H.n,1/g.al);G.n2=Math.min(G.n,1/g.al);x=r(H,'a')+r(G,'d');y=r(G,'a')+r(H,'d')}
      else{let ah=H.a[i],dh=H.d[i],aa=G.a[i],da=G.d[i];
        if(g.rs){if(t-H.last>64800){ah*=g.rs;dh*=g.rs}if(t-G.last>64800){aa*=g.rs;da*=g.rs}}
        x=ah+da;y=aa+dh;if(g.sp){x+=H.x[i]+G.y[i];y+=G.x[i]+H.y[i]}if(g.f==='Pause'){x+=this.rest[i]*rd;y-=this.rest[i]*rd}}
      uh[i]=clip(x,-1.8,1.8);ua[i]=clip(y,-1.8,1.8)}
    return{bh,ba,n:Math.min(H.n,G.n),rd,H,G,L};
  }
  learn(m,uh,ua,p){
    const[t,,,,hs,as]=m,{bh,ba,rd,H,G,L}=p,eh=Math.exp(bh),ea=Math.exp(ba),fh=1+6/(H.n+2),fa=1+6/(G.n+2),W0=hs>as?1:hs<as?0:.5,S=m.length>8;
    // Torchancen auf das Tor-Niveau der Liga umrechnen
    let xh=0,xa=0;if(S){xh=raw(m[8],m[10],m[12]);xa=raw(m[9],m[11],m[13]);const q=Math.max(.004,1/(L.k+30));L.r+=q*((Math.min(hs,7)+Math.min(as,7)+1)/(xh+xa+1)-L.r);L.k++;xh*=L.r;xa*=L.r}
    for(let i=0;i<N;i++){const g=A[i],s=S?g.sx:0,c=g.cap||6,yh=(1-s)*Math.min(hs,c)+s*xh,ya=(1-s)*Math.min(as,c)+s*xa;
      if(g.f==='Elo'){const d=H.a[i]-G.a[i],h=m[7]?0:60,e=1/(1+10**(-(d+h)/400)),k=g.K*(1+g.mg*Math.log(1+Math.max(0,Math.abs(hs-as)-1)))*((1-s)*W0+s/(1+Math.exp(-1.1*(xh-xa)))-e);H.a[i]+=k*fh**.5;G.a[i]-=k*fa**.5;
        const gr=(Math.min(hs,6)-eh*Math.exp(uh[i])-Math.min(as,6)+ea*Math.exp(ua[i]))*d;this.c[i]=clip(this.c[i]+gr*2e-9,.0005,.005)}
      else if(g.f==='Form'){const u=(t,k,v)=>{const q=Math.max(g.al,1/(t.n+1));t[k][i]+=q*(v-t[k][i])};
        // Tore im Verhältnis zu dem, was gegen diesen Gegner normal ist
        const adj=(s,k)=>clip((s[k][i]*Math.min(s.n,1/g.al)+g.sh)/(Math.min(s.n,1/g.al)+g.sh),.4,2.5),hd=adj(G,'d'),ha=adj(G,'a'),ad=adj(H,'d'),aa=adj(H,'a');
        u(H,'a',yh/eh/hd);u(H,'d',ya/ea/ha);u(G,'a',ya/ea/ad);u(G,'d',yh/eh/aa)}
      else{
        if(g.rs){if(t-H.last>64800){H.a[i]*=g.rs;H.d[i]*=g.rs}if(t-G.last>64800){G.a[i]*=g.rs;G.d[i]*=g.rs}}
        const rh=clip(yh-eh*Math.exp(uh[i]),-3,5)*g.lr,ra=clip(ya-ea*Math.exp(ua[i]),-3,5)*g.lr;
        H.a[i]+=rh*fh;G.d[i]+=rh*fa;G.a[i]+=ra*fa;H.d[i]+=ra*fh;
        if(g.sp){H.x[i]+=rh*g.sp;G.y[i]+=rh*g.sp;G.x[i]+=ra*g.sp;H.y[i]+=ra*g.sp;for(const s of[H,G]){s.x[i]*=.985;s.y[i]*=.985}}
        if(g.f==='Pause')this.rest[i]+=(rh-ra)/g.lr*rd*2e-4}
    }
    const q=Math.max(.004,1/(L.n+20));if(!m[7]){L.h+=q*(Math.min(hs,7)-L.h);L.a+=q*(Math.min(as,7)-L.a)}L.n++;H.n++;G.n++;H.last=G.last=t;
  }
}
