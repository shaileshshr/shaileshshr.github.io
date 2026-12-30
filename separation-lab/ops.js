/* Separation Lab: diffusion, drying, leaching, crystallisation, membranes, adsorption. Calculations only. */
(function (root) {
'use strict';
const S = root.SEP, R = 8.314462618, bis = (f,a,b,n=60) => { for (let i = 0; i < n; i++) { const m = (a+b)/2; f(m) > 0 ? b = m : a = m; } return (a+b)/2; };

/* ---- diffusion ---- Fuller diffusion volumes, binary with air */
const FV = {water:13.1,ethanol:51.77,acetone:67.67,benzene:90.96};
const dAir = (c,T,P) => { const M = 2/(1/S.C[c].mw+1/28.97); return 0.00143*Math.pow(T,1.75)/(P*Math.sqrt(M)*(Math.cbrt(FV[c])+Math.cbrt(19.7))**2)*1e-4; }; /* m2/s */
function stefan(s) { /* A evaporates through stagnant air over z (m); P bar */
  const D = dAir(s.liq,s.T,s.P), p1 = S.psat(s.liq,s.T), z = s.z/1000; if (p1 >= s.P*0.995) return {bad:true,p1};
  const c = s.P*1e5/(R*s.T), N = D*c/z*Math.log(s.P/(s.P-p1)), Ne = D*c/z*p1/s.P, mw = S.C[s.liq].mw, rho = S.rhoL(s.liq,s.T);
  return {D,p1,N,Ne,fac:N/Ne,g:N*mw*3600,rate:N*mw/1000/rho*3.6e6,prof:Array.from({length:41},(_,i)=>{const f=i/40;return {f,p:s.P-(s.P-p1)*Math.pow(s.P/(s.P-p1),f),e:p1*(1-f)};})};
}
function slab(s) { /* both faces held at 1, slab initially 0; thickness mm, time h */
  const D = Math.pow(10,s.lD), l = s.L/2000, Fo = h => D*h*3600/(l*l), prof = h => Array.from({length:61},(_,i)=>{const x=i/30-1,F=Fo(h);let c=1;for(let n=0;n<200;n++){const k=(2*n+1)*Math.PI/2,t=4*(n%2?-1:1)/((2*n+1)*Math.PI)*Math.exp(-k*k*F)*Math.cos(k*x);c-=t;if(k*k*F>40)break;}return {x:(x+1)/2,c:Math.max(0,Math.min(1,c))};});
  const up = h => { const F = Fo(h); if (F < 1e-3) return Math.min(1,2*Math.sqrt(F/Math.PI)); let m = 1; for (let n = 0; n < 200; n++) { const k = (2*n+1)*Math.PI/2; m -= 2/(k*k)*Math.exp(-k*k*F); } return m; };
  const t90 = bis(f=>f-0.848,0,1)*l*l/D/3600, h = Math.pow(10,s.lt); return {D,h,Fo:Fo(h),up:up(h),upF:up,prof,mid:prof(h)[30].c,t90};
}
/* ---- drying ---- */
const lam = T => (2501-2.361*(T-273.15)), ysat = T => { const p = S.psat('water',T); return p >= 1.013 ? Infinity : 0.622*p/(1.01325-p); };
function drying(s) {
  const Tw = bis(T => ysat(T)-s.Y-(1.005+1.88*s.Y)*(s.T-T)/lam(T),273.2,Math.min(s.T,372)), rho = (1+s.Y)/((2.83e-3+4.56e-3*s.Y)*s.T), G = s.v*rho;
  const h = 14.3*Math.pow(G,0.8), Rc = h*(s.T-Tw)/(lam(Tw)*1000)*3600, sat = s.Y >= ysat(s.T)*0.98; if (sat) return {bad:true,why:'sat'}; if (s.X2 <= s.Xe+.002) return {bad:true,why:'eq'}; if (s.X1 <= s.X2) return {bad:true,why:'order'};
  const rate = X => X >= s.Xc ? Rc : Math.max(0,Rc*(X-s.Xe)/(s.Xc-s.Xe)), Xb = Math.max(s.X2,Math.min(s.X1,s.Xc)), tc = s.Ls*(s.X1-Math.max(s.X2,Math.min(s.X1,s.Xc)))/Rc, k = s.Ls*(s.Xc-s.Xe)/Rc, a0 = Math.min(s.X1,s.Xc);
  const tf = s.X2 < a0 ? k*Math.log((a0-s.Xe)/(s.X2-s.Xe)) : 0, t = tc+tf, X = q => q <= tc ? s.X1-q*Rc/s.Ls : s.Xe+(a0-s.Xe)*Math.exp(-(q-tc)/k);
  return {Tw,h,G,Rc,tc,tf,t,rate,X,Xb,water:s.Ls*(s.X1-s.X2)};
}
/* ---- leaching ---- 1000 kg/h inert solid, oil only in the feed, underflow keeps k kg solution per kg inert */
function leach(s) {
  const B = 1000, A0 = B*s.oil/(1-s.oil), L = s.k*B, N = s.N;
  if (s.mode === 'counter') { const V1 = s.S+A0-L; if (V1 <= 0) return {bad:true,need:L-A0}; const r = s.S/L, x = Array(N+2).fill(0); x[N] = 1; for (let n = N; n > 1; n--) x[n-1] = x[n]*(1+r)-r*x[n+1];
    const F = (L+V1)*x[1]-s.S*(N>1?x[2]:0), st = []; for (let n = 1; n <= N; n++) st.push({x:x[n]/F*A0,L,V:n===1?V1:s.S}); return {A0,L,st,V1,ext:st[0].x,rec:1-L*st[N-1].x/A0,r}; }
  const v = s.S/N, st = []; let l = A0, x = 1, out = 0; for (let n = 0; n < N; n++) { const tot = l+v; x = l*x/tot; const keep = Math.min(L,tot); out += (tot-keep)*x; st.push({x,L:keep,V:tot-keep}); l = keep; }
  const vol = st.reduce((a,q)=>a+q.V,0); return {A0,L,st,V1:vol,ext:vol?out/vol:0,rec:out/A0,r:v/L};
}
/* ---- crystallisation ---- solubility, g anhydrous salt per 100 g water, every 10 C */
const SALT = {
  kno3:{n:'Potassium nitrate',f:'KNO₃',s:[13.3,20.9,31.6,45.8,63.9,85.5,110,138,169,202,246],h:1},
  kcl:{n:'Potassium chloride',f:'KCl',s:[27.6,31,34,37,40,42.6,45.5,48.3,51.1,54,56.7],h:1},
  nacl:{n:'Common salt',f:'NaCl',s:[35.7,35.8,36,36.3,36.6,37,37.3,37.8,38.4,39,39.8],h:1},
  cuso4:{n:'Copper sulphate',f:'CuSO₄·5H₂O',s:[14.3,17.4,20.7,25,28.5,33.3,40,47,55],h:249.69/159.61}};
const sol = (k,t) => { const a = SALT[k].s, i = Math.max(0,Math.min(a.length-2,Math.floor(t/10))); return a[i]+(a[i+1]-a[i])*(t/10-i); };
function crystal(s) { /* 1000 kg/h water in feed; feed concentration = sat fraction of solubility at T1 */
  const k = SALT[s.salt], T1 = Math.min(s.T1,(k.s.length-1)*10), T2 = Math.min(s.T2,T1), X1 = sol(s.salt,T1)/100*s.sat, X2 = sol(s.salt,T2)/100, E = s.ev*1000, P = k.h*(1000*X1-X2*(1000-E))/(1-X2*(k.h-1));
  const none = P <= 0, p = Math.max(0,P), an = p/k.h, W = 1000-E-(p-an), Ld = 3*s.G*s.tau, tcl = X1*100/(1-s.ev);
  const mass = z => z*z*z*Math.exp(-z)/6, f = L => mass(L/(s.G*s.tau)); /* relative weight density */
  const under = L => { const z = L/(s.G*s.tau); return 1-Math.exp(-z)*(1+z+z*z/2+z*z*z/6); };
  return {T1,T2,X1,X2,E,P:p,an,W,none,yield:an/(1000*X1),Ld,f,under,med:3.672*s.G*s.tau,X2real:none?X1*1000/(1000-E):X2,tcl,k,maxT:(k.s.length-1)*10,Q:(1000*4.18+1000*X1*0.9)*(T1-T2)/3600,Qe:E*2300/3600};
}
/* ---- membranes ---- */
const PI = 0.79; /* bar per g/L NaCl near 25 C */
function ro(s) { /* feed 100 m3/h, completely mixed retentate */
  const run = Cp => { const Cr = (s.Cf-s.rec*Cp)/(1-s.rec); let J = bis(j => j-s.A*(s.dP-PI*((Cr-Cp)*Math.exp(j/s.km))),0,s.A*s.dP+1e-9); const Cm = Cp+(Cr-Cp)*Math.exp(J/s.km); return {Cr,J,Cm,Cp2:s.B*Cm/(J+s.B)}; };
  const Cp = bis(c => c-run(c).Cp2,0,s.Cf), q = run(Cp); const dpi = PI*(q.Cm-Cp), bad = q.J < 0.05; return {...q,Cp,dpi,bad,rej:1-Cp/s.Cf,area:s.rec*100*1000/q.J,kwh:s.dP/36/s.rec/0.8,pif:PI*s.Cf,pir:PI*q.Cr,cp:Math.exp(q.J/s.km)};
}
const GAS = {on:{a:'Oxygen',b:'Nitrogen',Pa:1.4,Pb:.25,xf:.21},cm:{a:'Carbon dioxide',b:'Methane',Pa:5.6,Pb:.25,xf:.3},hn:{a:'Hydrogen',b:'Nitrogen',Pa:14,Pb:.25,xf:.6}};
function gas(s) { /* complete mixing on both sides; feed 100 kmol/h; layer thickness um */
  const g = GAS[s.pair], al = g.Pa/g.Pb, r = s.pl/s.ph, x = y => (g.xf-s.th*y)/(1-s.th), hi = Math.min(1,g.xf/s.th);
  const y = bis(y => { const X = x(y); return y*((1-X)-r*(1-y))-al*(X-r*y)*(1-y); },g.xf,hi), X = x(y), perm = g.Pa/s.um*3.35e-10, area = s.th*1e5/3600*y/(perm*(s.ph*X-s.pl*y)*1e5);
  return {g,al,r,y,x:X,area,rec:s.th*y/g.xf,resB:(1-s.th)*(1-X)/(1-g.xf),lim:Math.min(1,g.xf/r)};
}
/* ---- fixed bed ---- Langmuir isotherm, linear driving force, plug flow; adsorption or desorption */
function bed(s) {
  const n = 90, rhob = 450, des = s.mode === 'des', K = des?s.K/s.weak:s.K, q0 = s.qm*s.K*s.Cf/(1+s.K*s.Cf), qe = c => s.qm*K*c/(1+K*c), Cin = des?0:s.Cf;
  const tst = s.H*rhob*q0/(s.u*s.Cf), tend = tst*(des?4:2.2), nt = 440, dt = tend/nt, phi = (1-Math.exp(-s.kl*dt))/dt, dz = s.H/n, a = rhob*phi*dz/s.u, q = Array(n).fill(des?q0:0), out = [{t:0,c:des?null:0}], prof = [q.slice()];
  for (let j = 1; j <= nt; j++) { let c = Cin; for (let i = 0; i < n; i++) { /* c_in - c = a (qe(c)-q) : quadratic in c */
      const m = c+a*q[i], B = 1+a*s.qm*K-m*K, cc = (-B+Math.sqrt(B*B+4*K*m))/(2*K); q[i] += (c-cc)*s.u/(rhob*dz)*dt; c = cc; } out.push({t:j*dt,c}); if (j%11===0) prof.push(q.slice()); }
  out[0].c = out[1].c*(des?1:0); const cross = f => { const i = out.findIndex(o => des?o.c<=f*s.Cf:o.c>=f*s.Cf); return i < 0 ? null : out[i].t; }; const tb = cross(.05), avg = q => q.reduce((p,v)=>p+v,0)/n/q0;
  let used = null; if (!des&&tb) { let m = 0; for (const o of out) { if (o.t > tb) break; m += (s.Cf-o.c)*dt; } used = m*s.u/(s.H*rhob*q0); }
  return {q0,qe,tst,tend,out,prof,avg,tb,t95:cross(.95),used,ebct:s.H/s.u*60,vol:tb?tb*s.u/s.H:null,des,cmax:Math.max(...out.map(o=>o.c))};
}
root.OPS = {dAir,stefan,slab,drying,ysat,leach,SALT,sol,crystal,ro,gas,GAS,bed,PI};
})(typeof window === 'undefined' ? module.exports : window);
