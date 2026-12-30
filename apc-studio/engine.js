// ---------- simulation engine (plain JavaScript, no libraries) ----------
const dly=(T,dt,v0=0)=>{const n=Math.round(T/dt),b=Array(n).fill(v0);let i=0;return x=>{if(!n)return x;const o=b[i];b[i]=x;i=(i+1)%n;return o}};
const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
// PI/PID with derivative on measurement and back-calculated integral
const pid=(Kc,Ti,Td,dt,lo=-1e9,hi=1e9)=>{let I=0,yo=null,df=0;return(e,y=0,ff=0)=>{if(yo===null)yo=y;const a=Td?Math.min(1,dt/(0.1*Td+dt)):1;df+=a*((y-yo)/dt-df);yo=y;const v=Kc*(e-Td*df)+I+ff+Kc*e*dt/Ti;const u=clip(v,lo,hi);I+=Kc*e*dt/Ti+(u-v);return u}};
const iae=(e,dt)=>e.reduce((s,x)=>s+Math.abs(x)*dt,0);
const bad=a=>a.some(x=>!isFinite(x)||Math.abs(x)>1e5);
const inv=M=>{const n=M.length,A=M.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let i=0;i<n;i++){let p=i;for(let k=i;k<n;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;[A[i],A[p]]=[A[p],A[i]];const d=A[i][i];A[i]=A[i].map(x=>x/d);for(let k=0;k<n;k++)if(k!==i){const f=A[k][i];A[k]=A[k].map((x,j)=>x-f*A[i][j])}}return A.map(r=>r.slice(n))};
const mv=(M,v)=>M.map(r=>r.reduce((s,x,j)=>s+x*v[j],0));
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const SIM={};

// 1. Jacketed heater: feedback, cascade, feedforward (deviation variables)
SIM.heater=p=>{const dt=.05,N=80/dt,run=s=>{const cas=/cascade/.test(s),ff=/feedforward/.test(s);
 const fb=pid(7,10,0,dt,-50,50),outer=pid(6.5,10,0,dt,-60,60),inner=pid(5,1,0,dt,-50,50),dm=dly(1,dt);let T=0,J=0;const r={t:[],T:[],J:[],u:[]};
 for(let i=0;i<=N;i++){const t=i*dt,ds=t>=5?p.steam:0,df=t>=40?p.feed:0,ym=dm(T),f=ff?-(0.4/0.6)*df:0;
  let u=cas?inner(outer(-ym,ym,f)-J,J):fb(-ym,ym,f/0.8);
  if(i%4===0){r.t.push(t);r.T.push(T);r.J.push(J);r.u.push(u)}
  J+=dt*(-J+.8*u+ds)/1;T+=dt*(-T+.6*J+.4*df)/10}
 r.iae=iae(r.T,dt*4);return r};
 const all={};for(const s of['feedback','cascade','feedback + feedforward','cascade + feedforward'])all[s]=run(s);return all};

// 2. Dead time and inverse response with a Smith-type predictor
SIM.deadtime=p=>{const dt=.05,end=120,inverse=p.type==='inverse response',run=smith=>{
 const tp=p.theta,tm=p.theta*(1+p.err/100),Kc=smith?10/p.lam:10/(p.lam+tp),c=pid(Kc,10,0,dt);
 const D=dly(inverse?0:tp,dt),Dm=dly(inverse?0:tm,dt);let a=0,b=0,am=0,bm=0;const L=inverse?2:0;const r={t:[],y:[],u:[]};let u=0,y=0,E=[];
 for(let i=0;i<=end/dt;i++){const t=i*dt,sp=t>=5?1:0,ld=t>=65?-.3:0;
  const db=inverse?(a-b)/L:0,dbm=inverse?(am-bm)/L:0;
  y=inverse?b-tp*db:D(a);const ym=inverse?bm-tm*dbm:Dm(am),yf=inverse?bm:am;
  const e=sp-(smith?y+yf-ym:y);u=c(e);if(Math.abs(u)>1e4){r.bad=1;break}
  if(i%5===0){r.t.push(t);r.y.push(y);r.u.push(u);E.push(sp-y)}
  a+=dt*(-a+u+ld)/10;am+=dt*(-am+u)/10;if(inverse){b+=dt*db;bm+=dt*dbm}}
 r.iae=iae(E,dt*5);r.Kc=Kc;r.min=Math.min(...r.y);r.max=Math.max(...r.y);return r};return{pi:run(false),smith:run(true)}};

// 3. Exothermic CSTR at an open-loop unstable operating point (nonlinear)
SIM.cstr=p=>{const dt=.002,end=20,k0=7.2e10,ER=8750;const run=on=>{let C=.5,T=350;const c=pid(p.Kc,p.Ti,0,dt,280-300,p.umax-300),r={t:[],T:[],C:[],u:[]},E=[];
 for(let i=0;i<=end/dt;i++){const t=i*dt,sp=350+(t>=2?p.sp:0),Tf=350+(t>=11?p.dist:0),u=300+(on?c(sp-T):(t>=2?p.bump:0));
  if(i%25===0){r.t.push(t);r.T.push(T);r.C.push(C);r.u.push(u);E.push(sp-T)}
  const k=k0*Math.exp(-ER/T)*C;C+=dt*((1-C)-k);T+=dt*((Tf-T)+k*(5e4/239)+(5e4/(100*239))*(u-T))}
 r.iae=iae(E,dt*25);r.max=Math.max(...r.T);r.end=T;return r};return{open:run(false),closed:run(true)}};

// 4. Direct synthesis and IMC with model error
SIM.imc=p=>{const K=1.5,tau=8,th=2,dt=.02,end=80,Kp=K*(1+p.kerr/100),tp=th*(1+p.terr/100);
 const tune={DS:{Kc:tau/(K*(p.lam+th)),Ti:tau,Td:0},IMC:{Kc:(tau+th/2)/(K*(p.lam+th/2)),Ti:tau+th/2,Td:tau*th/(2*tau+th)}};
 const run=c=>{const f=pid(c.Kc,c.Ti,c.Td,dt),D=dly(tp,dt);let x=0,u=0;const r={t:[],y:[],u:[],...c},E=[];
  for(let i=0;i<=end/dt;i++){const t=i*dt,sp=t>=2?1:0,y=D(x);u=f(sp-y,y);if(Math.abs(u)>1e4){r.bad=1;break}
   if(i%10===0){r.t.push(t);r.y.push(y);r.u.push(u);E.push(sp-y)}x+=dt*(-x+Kp*(u+(t>=42?-.3:0)))/tau}
  let Ms=0;for(let k=0;k<600;k++){const w=10**(-3+4*k/600);// L = C G
   const cr=c.Kc,ci=c.Kc*(c.Td*w/(1+(.1*c.Td*w)**2)-1/(c.Ti*w)),g=Kp/Math.hypot(1,tau*w),ph=-Math.atan(tau*w)-tp*w,gr=g*Math.cos(ph),gi=g*Math.sin(ph);
   Ms=Math.max(Ms,1/Math.hypot(1+cr*gr-ci*gi,cr*gi+ci*gr))}
  r.Ms=Ms;r.iae=iae(E,dt*10);r.over=Math.max(...r.y.slice(0,200))-1;
  const tail=a=>Math.max(...a.map(Math.abs));if(!r.bad&&tail(r.y.slice(150,200).map(y=>y-1))>.6*tail(r.y.slice(60,110).map(y=>y-1))&&tail(r.y.slice(150,200).map(y=>y-1))>.2)r.osc=1;return r};
 return{DS:run(tune.DS),IMC:run(tune.IMC)}};

// 5. Model predictive control (DMC form) with input and rate limits, against PI
SIM.mpc=p=>{const dt=.1,n=10,end=130,G=1.2,Gm=G*(1+p.merr/100),t1=8,t2=2,th=2,P=p.P,M=Math.min(p.M,p.P),u0=30,y0=40;
 const spf=t=>t>=10?p.sp:40;
 const step=(s,u,g)=>{for(let j=0;j<n;j++){s[1]+=dt*(s[0]-s[1])/t2;s[0]+=dt*(g*(u-u0)-s[0])/t1}};
 const S=(()=>{const s=[0,0],o=[];for(let k=0;k<P;k++){if(k>=th)step(s,u0+1,Gm);o.push(s[1])}return o})(); // S[k]: response k+1 steps after a unit move
 const Phi=[...Array(P)].map((_,i)=>[...Array(M)].map((_,j)=>i>=j?S[i-j]:0));
 const H=[...Array(M)].map((_,a)=>[...Array(M)].map((_,b)=>Phi.reduce((s,r)=>s+r[a]*r[b],0)+(a===b?p.w:0))),Hi=inv(H);
 const A=[];for(let j=0;j<M;j++){const c=[...Array(M)].map((_,k)=>+(k<=j)),e=[...Array(M)].map((_,k)=>+(k===j));A.push(c,c.map(x=>-x),e,e.map(x=>-x))}
 const AH=A.map(r=>mv(Hi,r)),PP=AH.map(r=>A.map(q=>r.reduce((s,x,k)=>s+x*q[k],0)));
 const run=mpc=>{let s=[0,0],m=[0,0],u=u0,past=Array(th).fill(u0),I=0,eo=0;const r={t:[],y:[],u:[],sp:[]},E=[];
  for(let k=0;k<=end;k++){const d=k>=75?p.dist:0,y=y0+s[1]+d,sp=spf(k);
   if(mpc){const bias=y-(y0+m[1]),f=[...m],q=[...past],e=[];for(let i=0;i<P;i++){step(f,q.length?q.shift():u,Gm);e.push((p.preview==='yes'?spf(k+i+1):sp)-(y0+f[1]+bias))}
    const g=[...Array(M)].map((_,a)=>Phi.reduce((z,row,i)=>z+row[a]*e[i],0)),b=[];for(let j=0;j<M;j++)b.push(p.umax-u,u,p.rate,p.rate);
    const x0=mv(Hi,g),dd=b.map((x,i)=>x-A[i].reduce((z,a,j)=>z+a*x0[j],0)),l=b.map(()=>0);
    for(let it=0;it<150;it++){let ch=0;for(let i=0;i<l.length;i++){let w=dd[i];for(let j=0;j<l.length;j++)if(j!==i)w+=PP[i][j]*l[j];const v=Math.max(0,-w/PP[i][i]);ch=Math.max(ch,Math.abs(v-l[i]));l[i]=v}if(ch<1e-7)break}
    const du=x0[0]-AH.reduce((z,r,i)=>z+r[0]*l[i],0);u=clip(u+clip(du,-p.rate,p.rate),0,p.umax)}
   else{const e=sp-y;if(k===0)eo=e;const du=1.25*(e-eo+e/9);eo=e;u=clip(u+clip(du,-p.rate,p.rate),0,p.umax)}
   r.t.push(k);r.y.push(y);r.u.push(u);r.sp.push(sp);E.push(sp-y);
   past.push(u);const a=past.shift();step(s,a,G);step(m,a,Gm)}
  r.iae=iae(E,1);r.moves=r.u.slice(1).reduce((z,x,i)=>z+Math.abs(x-r.u[i]),0);r.max=Math.max(...r.y);return r};
 return{pi:run(false),mpc:run(true)}};

// 6. Batch reactor: split-range jacket and high-temperature override
SIM.batch=p=>{const dt=.02,end=150,run=(split,ov)=>{let T=25,J=25,X=0;const r={t:[],T:[],J:[],X:[],vs:[],vc:[],act:0},c=pid(p.Kc,p.Ti,0,dt,-50,50);
 for(let i=0;i<=end/dt;i++){const t=i*dt,sp=Math.min(p.sp,25+p.ramp*t);let m=50+c(sp-T);
  if(ov){const o=50+12*(p.lim-T);if(o<m){m=clip(o,0,100);if(t>1)r.act+=dt}}
  const vs=split?clip((m-50)/50,0,1):clip(m/100,0,1),vc=split?clip((50-m)/50,0,1):0;
  if(i%25===0){r.t.push(t);r.T.push(T);r.J.push(J);r.X.push(X*100);r.vs.push(vs*100);r.vc.push(vc*100)}
  const k=.03*Math.exp(9000*(1/353.15-1/(T+273.15)));const rx=k*(1-X);
  J+=dt*(.8*vs*(140-J)+.8*vc*(15-J)+.08*(T-J)*.3);T+=dt*(.08*(J-T)+p.heat*rx);X=Math.min(1,X+dt*rx)}
 r.max=Math.max(...r.T);r.x=X*100;return r};
 return run(p.valves==='split range',p.over==='on')};

// 7. Wood and Berry distillation column (2 x 2)
const WB={K:[[12.8,-18.9],[6.6,-19.4]],T:[[16.7,21],[10.9,14.4]],D:[[1,3],[7,3]],Kd:[3.8,4.9],Td:[14.9,13.2],Dd:[8.1,3.4]};
SIM.column=p=>{const dt=.05,end=200,straight=p.pair==='R–xD, S–xB',dec=p.dec==='on'&&straight;
 const l11=1/(1-WB.K[0][1]*WB.K[1][0]/(WB.K[0][0]*WB.K[1][1])),F=p.F;
 const c1=straight?pid(.96/F,3.25*F,0,dt):pid(-(21/(18.9*6))/F*2,21*F/2,0,dt),c2=straight?pid(-.19/F,9.2*F,0,dt):pid(10.9/(6.6*14)/F*2,10.9*F/2,0,dt);
 const x=[[0,0],[0,0]],xd=[0,0],D=WB.D.map(r=>r.map(d=>dly(d,dt))),Dd=WB.Dd.map(d=>dly(d,dt)),d12=dly(2,dt),d21=dly(4,dt);let z1=0,z2=0;
 const r={t:[],y1:[],y2:[],R:[],S:[],l11},E1=[],E2=[];
 for(let i=0;i<=end/dt;i++){const t=i*dt,s1=t>=5?p.s1:0,s2=t>=5?p.s2:0,f=t>=110?p.dist:0,y=[0,1].map(a=>D[a][0](x[a][0])+D[a][1](x[a][1])+Dd[a](xd[a]));
  if(Math.abs(y[0])+Math.abs(y[1])>60){r.bad=t;break}
  const v1=c1(s1-y[0]),v2=p.loop2==='manual'?0:c2(s2-y[1]);let R=straight?v1:v2,S=straight?v2:v1;
  if(dec){const a=d12(v2),b=d21(v1);const n1=18.9/12.8*(z1+16.7/21*(a-z1)),n2=6.6/19.4*(z2+14.4/10.9*(b-z2));z1+=dt*(a-z1)/21;z2+=dt*(b-z2)/10.9;R=v1+n1;S=v2+n2}
  if(i%10===0){r.t.push(t);r.y1.push(y[0]);r.y2.push(y[1]);r.R.push(R);r.S.push(S);E1.push(s1-y[0]);E2.push(s2-y[1])}
  for(const a of[0,1]){x[a][0]+=dt*(WB.K[a][0]*R-x[a][0])/WB.T[a][0];x[a][1]+=dt*(WB.K[a][1]*S-x[a][1])/WB.T[a][1];xd[a]+=dt*(WB.Kd[a]*f-xd[a])/WB.Td[a]}}
 r.i1=iae(E1,dt*10);r.i2=iae(E2,dt*10);return r};

// 8. Process identification: hidden second-order plant, FOPDT fit
const plant=seed=>{const r=rng(seed*7919+13);return{K:1.2+r()*1.6,a:6+r()*8,b:1+r()*3,th:1+r()*3}};
const so=(q,t)=>{t-=q.th;return t<=0?0:q.K*(1-(q.a*Math.exp(-t/q.a)-q.b*Math.exp(-t/q.b))/(q.a-q.b))};
const soi=(q,t)=>{t-=q.th;return t<=0?0:q.K*(Math.exp(-t/q.a)-Math.exp(-t/q.b))/(q.a-q.b)};
const fo=(m,t)=>{t-=m.th;return t<=0?0:m.K*(1-Math.exp(-t/m.tau))},foi=(m,t)=>{t-=m.th;return t<=0?0:m.K/m.tau*Math.exp(-t/m.tau)};
SIM.ident=p=>{const q=plant(p.seed),r=rng(p.seed*31+7),g=()=>Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.283185*r()),m={K:p.K,tau:p.tau,th:p.th};
 const out={};
 if(p.test==='frequency'){const w=[...Array(16)].map((_,i)=>10**(-2+i*.12));const A=w.map(x=>q.K/Math.hypot(1,q.a*x)/Math.hypot(1,q.b*x)*(1+g()*p.noise/100)),F=w.map(x=>-(Math.atan(q.a*x)+Math.atan(q.b*x)+q.th*x)*57.2958+g()*p.noise*.6);
  const cost=m=>w.reduce((s,x,i)=>s+Math.log(A[i]/(m.K/Math.hypot(1,m.tau*x)))**2+((F[i]+(Math.atan(m.tau*x)+m.th*x)*57.2958)/57.3)**2,0);
  Object.assign(out,{w,A,F,Am:w.map(x=>m.K/Math.hypot(1,m.tau*x)),Fm:w.map(x=>-(Math.atan(m.tau*x)+m.th*x)*57.2958),cost})}
 else{const im=p.test==='impulse',tr=im?soi:so,md=im?foi:fo,t=[...Array(121)].map((_,i)=>i*.5),sc=im?q.K/q.a*.7:q.K,y=t.map(x=>tr(q,x)+sc*g()*p.noise/100);
  const cost=m=>t.reduce((s,x,i)=>s+((y[i]-md(m,x))/sc)**2,0);Object.assign(out,{t,y,ym:t.map(x=>md(m,x)),cost})}
 out.sse=out.cost(m);out.fit=()=>{let b={K:p.K,tau:p.tau,th:p.th},c=out.cost(b),st={K:.5,tau:3,th:1};for(let i=0;i<400;i++){let ok=0;for(const k of['K','tau','th'])for(const s of[1,-1]){const n={...b,[k]:b[k]+s*st[k]};if(n.K<.1||n.tau<.5||n.th<0)continue;const v=out.cost(n);if(v<c){b=n;c=v;ok=1}}if(!ok)for(const k in st)st[k]*=.6}return{...b,cost:c}};
 return out};

// 9. Reactor, column and recycle: steady-state snowball effect
SIM.recycle=p=>{const F0=100,z=p.z/100,kV=F0/z,F=F0/(1-z),f=F0*(1+p.dF/100),A=x=>x>=kV?NaN:x*x/(kV-x),B=x=>x>=F?NaN:F-x;
 const xs=[...Array(81)].map((_,i)=>60+i),VB=x=>x>=F?NaN:x*x/x/(1-x/F)/kV*100;
 return{f,xs,a:xs.map(A),b:xs.map(B),R0:F0*z/(1-z),Ra:A(f),Rb:B(f),Va:100,Vb:VB(f),va:xs.map(()=>100),vb:xs.map(VB),kV,F}};
