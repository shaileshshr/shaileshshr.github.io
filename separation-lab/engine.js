/* Separation Lab calculation engine.
   Every number on the page is computed here, in the browser. No simulator output is stored.
   Units: K, bar, mole fraction, kmol/h, kW, m unless a comment says otherwise. */
(function (root) {
'use strict';
const Rg = 8.314462618;

/* Pure components. Vapour pressure: ln P[Pa] = a + b/T + c ln T + d T^e (Perry's Table 2-8 form).
   hv kJ/kmol and rho kg/m3 at the normal boiling point; cp kJ/kmol K (liquid). */
const C = {
  benzene:   {n:'Benzene',   mw:78.112, tb:353.22,tc:562.02, pc:49.073,w:0.211, hv:30752,rho:813.9,p:[83.107,-6486.2,-9.2194,6.9844e-6,2]},
  toluene:   {n:'Toluene',   mw:92.138, tb:383.75,tc:591.75, pc:41.263,w:0.2657,hv:33234,rho:779.2,p:[76.945,-6729.8,-8.179,5.3017e-6,2]},
  methanol:  {n:'Methanol',  mw:32.042, tb:337.63,tc:513.38, pc:82.159,w:0.5625,hv:35281,rho:748.4,p:[82.718,-6904.5,-8.8622,7.4664e-6,2]},
  ethanol:   {n:'Ethanol',   mw:46.068, tb:351.57,tc:514.71, pc:62.68, w:0.646, hv:39140,rho:736.4,p:[73.304,-7122.3,-7.1424,2.8853e-6,2]},
  water:     {n:'Water',     mw:18.015, tb:373.12,tc:647.096,pc:220.64,w:0.3443,hv:40651,rho:958.4,p:[73.649,-7258.2,-7.3037,4.1653e-6,2]},
  acetone:   {n:'Acetone',   mw:58.079, tb:329.22,tc:508.1,  pc:46.924,w:0.3071,hv:29122,rho:749.0,p:[69.006,-5599.6,-7.0985,6.2237e-6,2]},
  chloroform:{n:'Chloroform',mw:119.378,tb:334.35,tc:536.2,  pc:53.3,  w:0.216, hv:29500,rho:1413.5,cp:0,p:[146.43,-7792.3,-20.614,0.024578,1]},
  ethylbenzene:{n:'Ethylbenzene',mw:106.165,tb:409.31,tc:617.12,pc:36.224,w:0.305,hv:35597,rho:760.3,cp:0,p:[89.063,-7733.7,-9.917,5.986e-6,2]},
  styrene:   {n:'Styrene',   mw:104.149,tb:418.45,tc:635.0,  pc:39.0,  w:0.3007,hv:37062,rho:784.3,p:[105.93,-8685.9,-12.42,7.5583e-6,2]},
  propylene: {n:'Propylene', mw:42.080, tb:225.53,tc:364.211,pc:45.55, w:0.146, hv:18468,rho:610.1,p:[43.905,-3097.8,-3.4425,9.9989e-17,6]},
  propane:   {n:'Propane',   mw:44.096, tb:231.04,tc:369.89, pc:42.512,w:0.1521,hv:18767,rho:580.9,p:[59.078,-3492.6,-6.0669,1.0919e-5,2]},
  butane:    {n:'n-Butane',  mw:58.122, tb:272.66,tc:425.125,pc:37.96, w:0.201, hv:22418,rho:601.3,p:[66.343,-4363.2,-7.046,9.4509e-6,2]},
  hexane:    {n:'n-Hexane',  mw:86.175, tb:341.87,tc:507.82, pc:30.441,w:0.3,   hv:28881,rho:613.4,p:[104.65,-6995.5,-12.702,1.2381e-5,2]}
};
const CP = {benzene:149,toluene:185,methanol:90.5,ethanol:135,water:75.9,acetone:129.5,chloroform:117,ethylbenzene:227,styrene:221,propylene:92,propane:99,butane:134,hexane:213};
for (const k in CP) C[k].cp = CP[k];

/* Binary pairs, light component first. NRTL: tau_ij = b_ij / T. PR: k12. */
const M = {
  bt:{a:'benzene',b:'toluene',     nrtl:[55.9156,-61.0122,0.3033],  Ps:[0.5,1.013,2,3.5], z:0.5, xD:0.99,xB:0.01, note:'Nearly ideal. Start here.'},
  mw:{a:'methanol',b:'water',      nrtl:[-95.1321,398.9535,0.2999], Ps:[0.5,1.013,2,3.5], z:0.4, xD:0.98,xB:0.01, note:'Large volatility difference, no azeotrope.'},
  ew:{a:'ethanol',b:'water',       nrtl:[-29.1667,624.8676,0.2937], Ps:[0.5,1.013,2,3.5], z:0.1, xD:0.82,xB:0.005,note:'Minimum-boiling azeotrope limits the distillate.'},
  ac:{a:'acetone',b:'chloroform',  nrtl:[-327.692,151.8912,0.3054], Ps:[0.5,1.013,2],     z:0.6, xD:0.97,xB:0.42, note:'Maximum-boiling azeotrope limits the bottoms.'},
  es:{a:'ethylbenzene',b:'styrene',nrtl:[-271.6338,409.6186,0.3466],Ps:[0.05,0.1,0.2],    z:0.5, xD:0.97,xB:0.01, note:'Styrene polymerises when hot, so run under vacuum.'},
  pp:{a:'propylene',b:'propane',   pr:0.0078,                       Ps:[12,16,20],        z:0.7, xD:0.99,xB:0.05, note:'Boiling points about 6 K apart. A very tall column.'},
  bh:{a:'butane',b:'hexane',       pr:-0.0056,                      Ps:[1.013,2,4],       z:0.45,xD:0.98,xB:0.02, note:'Wide-boiling pair, well suited to a flash.'},
  aw:{a:'acetone',b:'water',       nrtl:[409.6929,666.7542,0.5663], Ps:[1.013,1.5,2,3],   z:0.05,xD:0.9, xB:0.01, hidden:true}
};
for (const k in M) { M[k].id = k; M[k].name = C[M[k].a].n + ' / ' + C[M[k].b].n.toLowerCase(); }

const psat = (c, T) => { const p = C[c].p; return Math.exp(p[0] + p[1]/T + p[2]*Math.log(T) + p[3]*Math.pow(T, p[4])) / 1e5; };
function tsat(c, P) { let lo = 150, hi = C[c].tc; for (let i = 0; i < 60; i++) { const m = (lo+hi)/2; psat(c,m) > P ? hi = m : lo = m; } return (lo+hi)/2; }
function gamma(m, x, T) {
  const [b12,b21,al] = m.nrtl, t12 = b12/T, t21 = b21/T, G12 = Math.exp(-al*t12), G21 = Math.exp(-al*t21), y = 1-x;
  return [Math.exp(y*y*(t21*(G21/(x+y*G21))**2 + t12*G12/(y+x*G12)**2)),
          Math.exp(x*x*(t12*(G12/(y+x*G12))**2 + t21*G21/(x+y*G21)**2))];
}
/* Peng-Robinson fugacity coefficients of a binary */
function prPhi(m, z, T, P, liquid) {
  const cs = [C[m.a], C[m.b]]; /* units: bar, m3/kmol */
  const Rb = 0.08314462618, a = [], b = [];
  cs.forEach((c,i) => { const k = 0.37464+1.54226*c.w-0.26992*c.w*c.w;
    a[i] = 0.45724*Rb*Rb*c.tc*c.tc/c.pc*(1+k*(1-Math.sqrt(T/c.tc)))**2; b[i] = 0.0778*Rb*c.tc/c.pc; });
  const a12 = Math.sqrt(a[0]*a[1])*(1-m.pr), am = z[0]*z[0]*a[0]+2*z[0]*z[1]*a12+z[1]*z[1]*a[1], bm = z[0]*b[0]+z[1]*b[1];
  const A = am*P/(Rb*T)**2, B = bm*P/(Rb*T);
  const c2 = -(1-B), c1 = A-3*B*B-2*B, c0 = -(A*B-B*B-B*B*B);
  const q = (3*c1-c2*c2)/9, r = (9*c2*c1-27*c0-2*c2**3)/54, d = q**3+r*r; let Z;
  if (d > 0) { const s = Math.cbrt(r+Math.sqrt(d)), t = Math.cbrt(r-Math.sqrt(d)); Z = s+t-c2/3; }
  else { const th = Math.acos(r/Math.sqrt(-(q**3))), k = 2*Math.sqrt(-q);
    const rs = [0,2,4].map(j => k*Math.cos((th+j*Math.PI)/3)-c2/3).filter(v => v > B); Z = liquid ? Math.min(...rs) : Math.max(...rs); }
  const S = [z[0]*a[0]+z[1]*a12, z[0]*a12+z[1]*a[1]], s2 = Math.SQRT2;
  return [0,1].map(i => Math.exp(b[i]/bm*(Z-1)-Math.log(Z-B)-A/(2*s2*B)*(2*S[i]/am-b[i]/bm)*Math.log((Z+(1+s2)*B)/(Z+(1-s2)*B))));
}
function bubble(m, x, P) {
  if (m.nrtl) {
    let lo = Math.min(tsat(m.a,P),tsat(m.b,P))-25, hi = Math.max(tsat(m.a,P),tsat(m.b,P))+25, T;
    for (let i = 0; i < 50; i++) { T = (lo+hi)/2; const g = gamma(m,x,T); x*g[0]*psat(m.a,T)+(1-x)*g[1]*psat(m.b,T) > P ? hi = T : lo = T; }
    return {T, y: x*gamma(m,x,T)[0]*psat(m.a,T)/P};
  }
  let T = x*tsat(m.a,P)+(1-x)*tsat(m.b,P), y = [x*psat(m.a,T)/P, (1-x)*psat(m.b,T)/P], s = y[0]+y[1]; y = [y[0]/s,y[1]/s];
  const f = (T) => { let sum = 1; for (let k = 0; k < 40; k++) { const l = prPhi(m,[x,1-x],T,P,true), v = prPhi(m,y,T,P,false);
      const u = [x*l[0]/v[0],(1-x)*l[1]/v[1]], n = u[0]+u[1]; y = [u[0]/n,u[1]/n]; if (Math.abs(n-sum) < 1e-11) { sum = n; break; } sum = n; } return Math.log(sum); };
  let T1 = T+0.5, f0 = f(T), f1 = f(T1);
  for (let i = 0; i < 40 && Math.abs(f1) > 1e-10; i++) { let d = f1*(T1-T)/(f1-f0); d = Math.max(-8,Math.min(8,d)); T = T1; f0 = f1; T1 -= d; f1 = f(T1); }
  return {T:T1, y:y[0]};
}
function interp(X, Y, v) {
  if (v <= X[0]) return Y[0]; const n = X.length-1; if (v >= X[n]) return Y[n];
  let a = 0, b = n; while (b-a > 1) { const c = (a+b)>>1; X[c] > v ? b = c : a = c; }
  return Y[a]+(Y[b]-Y[a])*(v-X[a])/(X[b]-X[a]);
}
const cache = {};
/* Equilibrium curve of a pair at pressure P, tabulated once then interpolated */
function vle(id, P) {
  const key = id+P; if (cache[key]) return cache[key];
  const m = M[id], n = 600, x = [], y = [], T = [];
  for (let i = 0; i <= n; i++) { const v = (1-Math.cos(Math.PI*i/n))/2, r = bubble(m,v,P); x.push(v); y.push(i===0?0:i===n?1:r.y); T.push(r.T); }
  let az = null; for (let i = 3; i < n-3; i++) { const d0 = y[i]-x[i], d1 = y[i+1]-x[i+1]; if (d0*d1 < 0) az = x[i]+(x[i+1]-x[i])*d0/(d0-d1); }
  return cache[key] = {id, P, m, x, y, T, az, Y:v=>interp(x,y,v), X:v=>interp(y,x,v), Tx:v=>interp(x,T,v)};
}
/* Property estimates */
const hvap = (c,T) => C[c].hv*Math.pow(Math.max(0.01,(C[c].tc-T)/(C[c].tc-C[c].tb)),0.38);
function rhoL(c,T) { const k = C[c], z = 0.29056-0.08775*k.w, e = t => Math.pow(1-Math.min(0.995,t/k.tc),2/7); return k.rho*Math.pow(z,e(k.tb)-e(T)); }
const mixHv = (m,x,T) => x*hvap(m.a,T)+(1-x)*hvap(m.b,T);
const mixMw = (m,x) => x*C[m.a].mw+(1-x)*C[m.b].mw;
function mixRhoL(m,x,T) { return mixMw(m,x)/(x*C[m.a].mw/rhoL(m.a,T)+(1-x)*C[m.b].mw/rhoL(m.b,T)); }
function rhoV(m,y,T,P) { let B = 0; [[m.a,y],[m.b,1-y]].forEach(([c,f]) => { const k = C[c], t = T/k.tc; B += f*Rg*k.tc/(k.pc*100)*((0.083-0.422/t**1.6)+k.w*(0.139-0.172/t**4.2)); });
  const Z = Math.max(0.5,1+B*P*100/(Rg*T)); return P*100*mixMw(m,y)/(Z*Rg*T); }
/* Column diameter at 80% of flooding, 0.6 m tray spacing (Fair chart, Lygeros-Magoulas fit), 88% net area */
function diameter(Lkmol, Vkmol, m, x, y, T, P) {
  const rl = mixRhoL(m,x,T), rv = rhoV(m,y,T,P), Lm = Lkmol*mixMw(m,x), Vm = Vkmol*mixMw(m,y);
  const flv = Lm/Vm*Math.sqrt(rv/rl), csb = 0.0105+8.127e-4*Math.pow(600,0.755)*Math.exp(-1.463*Math.pow(flv,0.842));
  const u = 0.8*csb*Math.sqrt((rl-rv)/rv); return Math.sqrt(4*(Vm/3600/rv)/(0.88*Math.PI*u));
}
const COST = {steam:2500, cw:30, fx:90, esc:1.7, eff:0.6, years:3, hours:8000};
/* Luyben-type capital correlations (US$ base), scaled by esc and converted with fx */
function money(o, k) {
  k = k||COST; const Tc = o.Ttop-273.15;
  /* cooling water 32 to 40 C if the overhead is warm enough, otherwise chilled water or refrigerant at a 8 K mean difference */
  const cool = Tc >= 45 ? 'cooling water' : Tc >= 15 ? 'chilled water' : 'refrigerant', cwF = Tc >= 45 ? 1 : Tc >= 15 ? 13 : 26;
  const lm = Tc >= 45 ? 8/Math.log((Tc-32)/(Tc-40)) : 8, hot = o.Tbot-273.15 > 145;
  const Ac = o.Qc/(0.85*lm), Ar = o.Qr/(0.57*34.8);
  const cap = (17640*Math.pow(o.dia,1.066)*Math.pow(o.H,0.802)+7296*(Math.pow(Ac,0.65)+Math.pow(Ar,0.65)))*k.esc*k.fx;
  const steamT = o.Qr*3600/2085/1000, steam = steamT*k.steam*(hot?1.15:1)*k.hours, cw = o.Qc*3600/1e6*k.cw*cwF*k.hours;
  return {cap, steam, cw, steamT, cool, heat:hot?'medium-pressure steam':'low-pressure steam', util:steam+cw, tac:cap/k.years+steam+cw, Ac, Ar};
}
/* Operating line pieces */
function lines(s, v, R) {
  const D = s.F*(s.z-s.xB)/(s.xD-s.xB), B = s.F-D, L = R*D, V = (R+1)*D, Ls = L+s.q*s.F, Vs = V-(1-s.q)*s.F;
  let xi; if (Math.abs(s.q-1) < 1e-9) xi = s.z; else { const mq = s.q/(s.q-1), bq = -s.z/(s.q-1), mr = R/(R+1), br = s.xD/(R+1); xi = (br-bq)/(mq-mr); }
  const rect = x => L/V*x+D*s.xD/V, strip = x => Ls/Vs*x-B*s.xB/Vs;
  return {D,B,L,V,Ls,Vs,xi,yi:rect(xi),rect,strip,op:x => x >= xi ? rect(x) : strip(x)};
}
function feasible(s, v, R) {
  const l = lines(s,v,R); if (l.Vs <= 0 || l.xi <= s.xB || l.xi >= s.xD) return false;
  for (let i = 0; i < 240; i++) { const t = (1-Math.cos(Math.PI*(i+0.5)/240))/2, x = s.xB+(s.xD-s.xB)*t; if (l.op(x) >= v.Y(x)) return false; }
  return l.yi < v.Y(l.xi);
}
function minReflux(s, v) {
  if (!feasible(s,v,1e4)) return null; let lo = 0, hi = 1e4;
  for (let i = 0; i < 60; i++) { const m = i < 25 ? Math.sqrt((lo+1e-3)*hi) : (lo+hi)/2; feasible(s,v,m) ? hi = m : lo = m; } return hi;
}
function step(s, v, l) {
  let y = s.xD, prev = s.xD, st = [], feed = 0, n = 0;
  for (let i = 0; i < 600; i++) {
    const x = v.X(y); st.push({x,y,T:v.Tx(x)}); if (!feed && x < l.xi) feed = i+1;
    if (x <= s.xB) { n = i+(prev-s.xB)/(prev-x); return {st,n,feed:feed||i+1}; }
    prev = x; y = l.op(x);
  } return null;
}
function minStages(s, v) { let y = s.xD, p = s.xD; for (let i = 0; i < 600; i++) { const x = v.X(y); if (x <= s.xB) return i+(p-s.xB)/(p-x); p = x; y = x; } return null; }
function size(s, v, l, n, eff, prof) {
  const m = v.m, top = prof[0], bot = prof[prof.length-1], xD = top.y;
  const trays = Math.max(1,Math.ceil((n-1)/eff-1e-6)), Ttop = v.Tx(xD), Tbot = bot.T;
  const d = Math.max(diameter(l.L,l.V,m,xD,xD,Ttop,v.P), diameter(l.Ls,l.Vs,m,bot.x,bot.y,Tbot,v.P));
  return {trays, H:trays*0.6+4, dia:d, Ttop, Tbot, Qc:l.V*mixHv(m,xD,Ttop)/3600, Qr:l.Vs*mixHv(m,bot.x,Tbot)/3600};
}
/* Design: purities given, find the column */
function design(s, k) {
  k = k||COST; const v = vle(s.m,s.P), out = {s,v,mode:'design'};
  const Rmin = minReflux(s,v); if (Rmin === null) return {...out, bad:true, why: v.az && (s.xD >= v.az && s.z < v.az) ? 'azD' : v.az && s.xB <= v.az && s.z > v.az ? 'azB' : v.az && Math.abs(s.z-v.az)<.02 ? 'azF':'range'};
  const R = Rmin*s.rr, l = lines(s,v,R), t = step(s,v,l); if (!t) return {...out,bad:true,why:'many',Rmin};
  const z = size(s,v,l,t.n,k.eff,t.st), c = money(z,k);
  return {...out,...l,...z,...c,Rmin,R,n:t.n,N:t.st.length,Nmin:minStages(s,v),feed:t.feed,st:t.st,xD:s.xD,xB:s.xB,rec:l.D*s.xD/(s.F*s.z),flood:0.8};
}
/* Rating: stages, feed stage, distillate rate and diameter fixed; find the purities */
function rate(s, fix, k) {
  k = k||COST; const v = vle(s.m,s.P), D = fix.D0, R = s.R;
  let lo = s.z, hi = Math.min(1,s.F*s.z/D), best = null;
  const run = xD => { const xB = (s.F*s.z-D*xD)/(s.F-D), q = {...s,xD,xB}, l = lines(q,v,R), st = []; let y = xD;
    for (let i = 1; i <= fix.N; i++) { const x = v.X(Math.max(0,Math.min(1,y))); st.push({x,y,T:v.Tx(x)}); y = i < fix.feed ? l.rect(x) : l.strip(x); }
    return {l,st,xD,xB,e:st[st.length-1].x-xB}; };
  for (let i = 0; i < 70; i++) { const m = (lo+hi)/2; best = run(m); best.e > 0 ? hi = m : lo = m; }
  if (best.l.Vs <= 0 || Math.abs(best.e) > 2e-3) return {s,v,mode:'rate',bad:true,why:'dry'};
  const z = size(s,v,best.l,fix.N,k.eff,best.st), need = z.dia, c = money({...z,H:fix.H,dia:fix.dia},k);
  return {s:{...s,xD:best.xD,xB:best.xB},v,mode:'rate',...best.l,...z,...c,H:fix.H,trays:fix.trays,dia:fix.dia,need,R,n:fix.N,N:fix.N,feed:fix.feed,st:best.st,xD:best.xD,xB:best.xB,rec:D*best.xD/(s.F*s.z),flood:0.8*(need/fix.dia)**2};
}
function sweep(s, k, lo, hi, n) { k = k||COST; const v = vle(s.m,s.P), Rmin = minReflux(s,v), a = []; if (Rmin === null) return a;
  for (let i = 0; i <= n; i++) { const r = lo+(hi-lo)*(i/n)**1.6, l = lines(s,v,Rmin*r), t = step(s,v,l); if (!t) continue; const z = size(s,v,l,t.n,k.eff,t.st); /* smooth height for the curve */ z.H = (t.n-1)/k.eff*0.6+4; const c = money(z,k); a.push({r,n:t.n,tac:c.tac,cap:c.cap/k.years,util:c.util}); } return a; }

/* Absorber: dilute equilibrium y = m x with m = ginf Psat(T)/P, isothermal, pure water in, N equilibrium stages.
   ginf is back-calculated from published textbook lines: acetone y = 2.53x (300 K, 1 atm, Geankoplis),
   ethanol y = 0.57x (30 C, 110 kPa, Seader). */
const GINF = {acetone:2.53*1.01325/psat('acetone',300), ethanol:0.57*1.10/psat('ethanol',303.15)};
function absorber(s) {
  const m = GINF[s.sol]*psat(s.sol,s.T)/s.P, Gs = s.G*(1-s.yin), Yin = s.yin/(1-s.yin), r = s.L/Gs;
  const Ye = X => { const y = Math.min(0.98,m*X/(1+X)); return y/(1-y); }, Xe = Y => { const x = Y/(1+Y)/m; return x >= 0.98 ? 49 : x/(1-x); };
  let lo = 0, hi = Yin, st; const run = Y1 => { let Y = Y1; st = []; for (let j = 0; j < s.N; j++) { const X = Xe(Y); st.push({X,Y}); Y = Y1+r*X; if (Y > Yin && j < s.N-1) return Infinity; } return Y; };
  for (let i = 0; i < 70; i++) { const c = (lo+hi)/2; run(c) > Yin ? hi = c : lo = c; } run(lo);
  const Yout = lo, XN = (Yin-Yout)/r, A = s.L/(m*s.G), rec = 1-Yout/Yin;
  const kr = Math.abs(A-1) < 1e-6 ? s.N/(s.N+1) : (Math.pow(A,s.N+1)-A)/(Math.pow(A,s.N+1)-1);
  return {Yin,Yout,yout:Yout/(1+Yout),XN,xN:XN/(1+XN),rec,m,A,kr,st,Ye,Xe,r,Gs};
}
/* Open-steam stripper: constant molar overflow, saturated feed, N equilibrium stages */
function stripper(s) {
  const v = vle(s.pair,s.P), r = s.S/s.L; let lo = 0, hi = s.xin, st;
  for (let i = 0; i < 80; i++) { const xN = (lo+hi)/2; let x = xN; st = []; for (let j = 0; j < s.N; j++) { const y = v.Y(x); st.unshift({x,y,T:v.Tx(x)}); x = xN+r*y; if (x > s.xin && j < s.N-1) { x = 2; break; } } x > s.xin ? hi = xN : lo = xN; }
  const xN = (lo+hi)/2; { let x = xN; st = []; for (let j = 0; j < s.N; j++) { const y = v.Y(x); st.unshift({x,y,T:v.Tx(x)}); x = Math.min(s.xin,xN+r*y); } }
  const K = v.Y(1e-5)/1e-5; return {xN,ytop:st[0].y,rec:1-xN/s.xin,K,SF:K*r,st,v,r};
}
/* Extraction: insoluble carrier and solvent, Y = K X in mass ratios */
function extract(s) {
  const Xf = s.xf/(1-s.xf), Fc = s.F*(1-s.xf), E = s.K*s.S/Fc, N = s.N;
  const cc = n => Math.abs(E-1) < 1e-9 ? 1/(n+1) : (E-1)/(Math.pow(E,n+1)-1), cr = n => Math.pow(1+E/n,-n);
  const XnC = Xf*cc(N), XnX = Xf*cr(N), st = []; let X = Xf;
  if (s.mode === 'counter') { let Y = Fc*(Xf-XnC)/s.S; for (let j = 0; j < N; j++) { const Xj = Y/s.K; st.push({X:Xj,Y}); Y = s.S ? Y-Fc/s.S*((j?st[j-1].X:Xf)-Xj) : 0; } }
  else for (let j = 0; j < N; j++) { const Xj = X/(1+E/N); st.push({X0:X,X:Xj,Y:s.K*Xj}); X = Xj; }
  const Xn = s.mode === 'counter' ? XnC : XnX, sol = Fc*(Xf-Xn);
  return {Xf,Fc,E,Xn,rec:1-Xn/Xf,recC:1-cc(N),recX:1-cr(N),st,sol,Yavg:sol/s.S,curve:[1,2,3,4,5,6,7,8,9,10].map(n => ({n,c:1-cc(n),x:1-cr(n)})),ceil:1-Math.exp(-E),lim:Math.min(1,E)};
}
/* Flash of a saturated-liquid feed at drum pressure, vapour fraction given */
function flash(s) {
  const v = vle(s.m,s.P), m = v.m; let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const x = (lo+hi)/2; s.psi*v.Y(x)+(1-s.psi)*x > s.z ? hi = x : lo = x; }
  const x = (lo+hi)/2, y = v.Y(x), T = v.Tx(x), Tb = v.Tx(s.z), Vk = s.F*s.psi, cp = s.z*C[m.a].cp+(1-s.z)*C[m.b].cp;
  const Q = (Vk*mixHv(m,y,T)+s.F*cp*(T-Tb))/3600, rl = mixRhoL(m,x,T), rv = rhoV(m,y,T,s.P), Vm = Vk*mixMw(m,y)/3600/rv;
  const D = Math.max(0.5,Math.sqrt(4*Vm/(Math.PI*0.07*Math.sqrt((rl-rv)/rv))));
  return {x,y,T,Tb,V:Vk,L:s.F-Vk,Q,D,H:Math.max(1.8,3*D),rec:Vk*y/(s.F*s.z),v,alpha:y*(1-x)/(x*(1-y))};
}
root.SEP = {rhoL,C,M,COST,psat,tsat,gamma,bubble,vle,design,rate,sweep,minReflux,absorber,stripper,extract,flash,lines,mixHv};
})(typeof window === 'undefined' ? module.exports : window);
