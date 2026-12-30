/* Process Dynamics and Control: calculations only. Time in minutes unless a lesson says otherwise. */
(function (root) {
'use strict';
const C = {add:(a,b)=>[a[0]+b[0],a[1]+b[1]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1]],mul:(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],div:(a,b)=>{const d=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];},abs:a=>Math.hypot(a[0],a[1])};
const pmul = (a,b) => { const r = Array(a.length+b.length-1).fill(0); a.forEach((x,i)=>b.forEach((y,j)=>r[i+j]+=x*y)); return r; }; /* highest power first */
const padd = (a,b) => { const n = Math.max(a.length,b.length), r = Array(n).fill(0); a.forEach((x,i)=>r[n-a.length+i]+=x); b.forEach((x,i)=>r[n-b.length+i]+=x); return r; };
function roots(p) { /* Durand-Kerner */
  p = p.slice(); while (p.length > 1 && Math.abs(p[0]) < 1e-12) p.shift(); const n = p.length-1; if (n < 1) return []; const c = p.map(v=>v/p[0]), R = 1+Math.max(...c.slice(1).map(Math.abs)); let z = Array.from({length:n},(_,i)=>[R*.5*Math.cos(2*Math.PI*i/n+.4),R*.5*Math.sin(2*Math.PI*i/n+.4)]);
  for (let k = 0; k < 400; k++) { let m = 0; z = z.map((r,i)=>{ let v = [1,0]; for (let j = 1; j <= n; j++) v = C.add(C.mul(v,r),[c[j],0]); let d = [1,0]; z.forEach((q,j)=>{ if (j!==i) d = C.mul(d,C.sub(r,q)); }); if (C.abs(d) < 1e-14) d = [1e-14,0]; const e = C.div(v,d); m = Math.max(m,C.abs(e)); return C.sub(r,e); }); if (m < 1e-10) break; }
  return z.map(r=>[r[0],Math.abs(r[1])<1e-6?0:r[1]]);
}
/* response of num/den to input u(t), polynomials highest power first */
function tf(num, den, u, T, n = 401) {
  const a0 = den[0], a = den.slice(1).map(v=>v/a0), m = a.length, b = Array(m+1-num.length).fill(0).concat(num).map(v=>v/a0), d = b[0], c = b.slice(1).map((v,i)=>v-a[i]*d), sub = 12, h = T/(n-1)/sub; let x = Array(m).fill(0); const t = [], y = [];
  const f = (x,uu) => { const r = Array(m); r[0] = uu; for (let i = 0; i < m; i++) r[0] -= a[i]*x[i]; for (let i = 1; i < m; i++) r[i] = x[i-1]; return r; };
  for (let k = 0; k < n; k++) { const tt = k*T/(n-1); t.push(tt); y.push(c.reduce((q,v,i)=>q+v*x[i],0)+d*u(tt)); for (let j = 0; j < sub; j++) { const s = tt+j*h, k1 = f(x,u(s)), k2 = f(x.map((v,i)=>v+h/2*k1[i]),u(s+h/2)), k3 = f(x.map((v,i)=>v+h/2*k2[i]),u(s+h/2)), k4 = f(x.map((v,i)=>v+h*k3[i]),u(s+h)); x = x.map((v,i)=>Math.max(-1e9,Math.min(1e9,v+h/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i])))); } }
  return {t,y};
}
/* feedback loop in deviation variables: process K e^(-delay s)/prod(tau s+1), optional unstable first lag */
function loop(o) {
  o = {K:1,taus:[5],delay:0,Kc:0,Ti:1e9,Td:0,T:60,sp:0,tsp:2,d:0,td:1e9,Kd:1,taud:0,lo:-1e6,hi:1e6,Ts:0,unstable:false,onoff:0,noise:0,n:401,...o};
  const N = 4800, dt = o.T/N, dn = Math.round(o.delay/dt), buf = new Float64Array(N+1), x = Array(o.taus.length).fill(0), skip = Math.round(N/(o.n-1)); let xd = 0, I = 0, u = 0, last = 0, ym1 = 0, yf = 0, next = 0, P = 0, Dv = 0, on = 1, seed = 7;
  const rnd = () => { seed = (seed*16807)%2147483647; return seed/2147483647-.5; }, r = {t:[],y:[],u:[],sp:[],P:[],I:[],D:[],e:[]}; const tf = Math.max(.1*o.Td,dt*2); let ue = 0;
  for (let k = 0; k <= N; k++) { const t = k*dt, sp = t >= o.tsp ? o.sp : 0, dist = t >= o.td ? o.d : 0; xd = o.taud ? xd+dt*(o.Kd*dist-xd)/o.taud : o.Kd*dist; const y = x[x.length-1]+xd, ys = y+(o.noise?o.noise*rnd():0);
    if (o.Kc && (o.Ts ? t >= next-1e-9 : true)) { const h = o.Ts||dt; next += o.Ts||0; const e = sp-ys;
      if (o.onoff) { if (e > o.onoff/2) on = 1; else if (e < -o.onoff/2) on = 0; u = on ? o.hi : o.lo; }
      else { P = o.Kc*e; const Inew = I+o.Kc*h*e/o.Ti; if (o.Ts) Dv = o.Td ? -o.Kc*o.Td*(k?(ys-last):0)/h : 0; else { yf += dt*(ys-yf)/tf; Dv = o.Td ? -o.Kc*o.Td*(ys-yf)/tf : 0; } const v = P+Inew+Dv; if (v > o.hi) { u = o.hi; if (e*o.Kc < 0) I = Inew; } else if (v < o.lo) { u = o.lo; if (e*o.Kc > 0) I = Inew; } else { u = v; I = Inew; } last = ys; } }
    if (!o.Kc && o.open) u = t >= o.tsp ? o.open : 0;
    ue = o.uff ? u+o.uff(t) : u; buf[k] = Math.max(o.lo,Math.min(o.hi,ue)); if (k%skip === 0) { r.t.push(t); r.y.push(y); r.u.push(buf[k]); r.sp.push(sp); r.P.push(P); r.I.push(I); r.D.push(Dv); r.e.push(sp-y); }
    let q = o.K*(k-dn >= 0 ? buf[k-dn] : 0); for (let i = 0; i < x.length; i++) { const p = x[i]; x[i] += dt*(q+(i===0&&o.unstable?p:-p))/o.taus[i]; if (Math.abs(x[i]) > 1e7) x[i] = Math.sign(x[i])*1e7; q = p; } }
  return r;
}
/* open-loop frequency response of controller x process, phase built from known terms so it never jumps */
function freq(o, w) { let m = Math.abs(o.K)*(o.Kc??1), ph = 0; for (const t of o.taus) { m /= Math.hypot(1,w*t); ph -= Math.atan(w*t); } ph -= w*(o.delay||0); if (o.Ti && o.Ti < 1e6) { m *= Math.hypot(1,1/(w*o.Ti)); ph -= Math.atan(1/(w*o.Ti)); } if (o.Td) { m *= Math.hypot(1,w*o.Td); ph += Math.atan(w*o.Td); } return {m,ph}; }
const bis = (f,a,b,n=80) => { const s = Math.sign(f(a)); for (let i = 0; i < n; i++) { const c = Math.sqrt(a*b); Math.sign(f(c)) === s ? a = c : b = c; } return Math.sqrt(a*b); };
function margins(o) { const wc = (() => { if (freq(o,1e4).ph > -Math.PI) return null; let a = 1e-4; if (freq(o,a).ph <= -Math.PI) return null; return bis(w=>freq(o,w).ph+Math.PI,a,1e4); })(), wg = (() => { if (freq(o,1e-5).m < 1) return null; return bis(w=>freq(o,w).m-1,1e-5,1e5); })(); return {wc,wg,GM:wc?1/freq(o,wc).m:Infinity,PM:wg?180+freq(o,wg).ph*180/Math.PI:Infinity}; }
function ultimate(o) { const m = margins({...o,Kc:1,Ti:0,Td:0}); return {Ku:m.GM,Pu:2*Math.PI/m.wc}; }
/* closed-loop characteristic polynomial for lags only (no dead time) */
function charPoly(o) { let den = o.taus.reduce((p,t)=>pmul(p,[t,1]),[1]); const KK = o.K*o.Kc; return o.Ti && o.Ti < 1e6 ? padd(pmul(den,[o.Ti,0]),[KK*o.Ti,KK]) : padd(den,[KK]); }
function measures(r, sp, t0) { const e = r.t.map((t,i)=>t>=t0?sp-r.y[i]:0), dt = r.t[1]; let pk = 0, tp = 0; r.y.forEach((y,i)=>{ if (y*Math.sign(sp) > pk) { pk = y*Math.sign(sp); tp = r.t[i]; } }); const a = Math.abs(sp); let st = null; for (let i = r.t.length-1; i >= 0; i--) if (Math.abs(sp-r.y[i]) > .05*a) { st = i === r.t.length-1 ? null : r.t[i+1]-t0; break; } const ri = r.y.findIndex(y=>y*Math.sign(sp) >= .9*a);
  const S = f => e.reduce((q,v,i)=>q+f(v,r.t[i]-t0)*dt,0); return {os:Math.max(0,pk/a-1),tp:tp-t0,settle:st,rise:ri<0?null:r.t[ri]-t0,IAE:S(Math.abs),ISE:S(v=>v*v),ITAE:S((v,t)=>Math.abs(v)*Math.max(0,t))}; }
const tune = { /* FOPDT rules, PI unless noted */
  zn:(o)=>{const u=ultimate(o);return {Kc:.45*u.Ku,Ti:u.Pu/1.2,Td:0};}, znpid:(o)=>{const u=ultimate(o);return {Kc:.6*u.Ku,Ti:u.Pu/2,Td:u.Pu/8};}, tl:(o)=>{const u=ultimate(o);return {Kc:u.Ku/3.2,Ti:2.2*u.Pu,Td:0};},
  cc:(o)=>{const t=o.taus[0],q=o.delay;return {Kc:t/(o.K*q)*(.9+q/(12*t)),Ti:q*(30+3*q/t)/(9+20*q/t),Td:0};}, imc:(o,l)=>({Kc:o.taus[0]/(o.K*(l+o.delay)),Ti:o.taus[0],Td:0}) };
root.PC = {C,pmul,padd,roots,tf,loop,freq,margins,ultimate,charPoly,measures,tune};
})(typeof window === 'undefined' ? module.exports : window);
