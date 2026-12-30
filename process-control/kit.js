/* Drawing kit: charts and moving pieces of plant */
window.KIT = (() => {
'use strict';
const f1 = v => Math.round(v*10)/10, fx = (v,n=1) => v==null||!isFinite(v)?'none':v.toFixed(n).replace(/^-(0\.?0*)$/,'$1'), cl = (v,a,b) => Math.max(a,Math.min(b,v));
const T = (x,y,s,c='',a='start') => `<text x="${f1(x)}" y="${f1(y)}" class="${c}" text-anchor="${a}">${s}</text>`;
const L = (x1,y1,x2,y2,c='var(--ink)',w=2,e='') => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" ${e}/>`;
const path = (p,c,w=2,e='') => p.length<2?'':`<path d="M${p.map(q=>f1(q[0])+' '+f1(q[1])).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${e}/>`;
const R = (x,y,w,h,f,e='') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(0,w))}" height="${f1(Math.max(0,h))}" fill="${f}" ${e}/>`, dot = (x,y,r,f,e='') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${f}" ${e}/>`;
const fr = (a,b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
const nice = (a,b,n) => { const r = (b-a)/n, p = 10**Math.floor(Math.log10(r)), s = [1,2,5,10].find(k=>k*p>=r*.999)*p, o = []; for (let v = Math.ceil(a/s-1e-9)*s; v <= b+s*1e-6; v += s) o.push(+v.toPrecision(8)); return o; };
let id = 0;
/* o: w,h,X,Y,xl,yl, lines[{x,y,c,n,d,w,still}], head, ghosts[{x,y,l}], under, over, log, xt, yt, leg */
function plot(o) {
  const w = o.w, h = o.h||230, lf = 48, rt = 12, tp = 28, bt = 38, lx = o.log?Math.log10:v=>v, X = o.X.map(lx), x = v => lf+(lx(v)-X[0])/(X[1]-X[0])*(w-lf-rt), y = v => h-bt-(v-o.Y[0])/(o.Y[1]-o.Y[0])*(h-bt-tp), A = {x,y,w,h,l:lf,r:w-rt,t:tp,b:h-bt};
  const num = v => +v.toPrecision(4)+'', xt = o.xt||(o.log?Array.from({length:Math.round(X[1]-X[0])+1},(_,i)=>10**(Math.ceil(X[0])+i)).filter(v=>lx(v)<=X[1]+1e-9):nice(o.X[0],o.X[1],w<420?4:6)), yt = o.yt||nice(o.Y[0],o.Y[1],h<190?3:4), yc = v => cl(y(v),-4000,4000), i = 'k'+(++id);
  let s = xt.map(v=>L(x(v),tp,x(v),h-bt,'var(--grid)',1)+T(x(v),h-bt+16,num(v),'s','middle')).join('')+yt.map(v=>L(lf,y(v),w-rt,y(v),'var(--grid)',1)+T(lf-6,y(v)+4,num(v),'s','end')).join('');
  if (o.Y[0]<0&&o.Y[1]>0) s += L(lf,y(0),w-rt,y(0),'var(--ghost)',1.2);
  const pts = (l,to) => { const p = []; for (let k = 0; k < l.x.length; k++) { if (to!=null && l.x[k] > to) break; p.push([x(l.x[k]),yc(l.y[k])]); } return p; };
  let g = o.under?o.under(A):''; (o.ghosts||[]).forEach(q => { const p = pts(q); g += path(p,'var(--ghost)',2); });
  for (const l of o.lines) { const c = l.c||'var(--c1)', d = l.d?'stroke-dasharray="6 5"':''; if (l.fill) g += l.fill(A,o.head); if (o.head==null||l.still) g += path(pts(l),c,l.w||2.6,d); else { g += path(pts(l),c,l.w||2,`opacity=".22" ${d}`); const p = pts(l,o.head+1e-9); g += path(p,c,l.w||2.8,d); } }
  s += `<clipPath id="${i}"><rect x="${lf}" y="${tp}" width="${w-lf-rt}" height="${h-bt-tp}"/></clipPath><g clip-path="url(#${i})">${g}</g>`;
  if (o.head!=null) { const hx = x(Math.min(o.head,o.X[1])); s += L(hx,tp,hx,h-bt,'var(--c2)',1.2,'opacity=".6"'); for (const l of o.lines) if (!l.still&&!l.d) { let k = 0; while (k<l.x.length-1&&l.x[k+1]<=o.head+1e-9) k++; const v = l.y[k]; if (v>=o.Y[0]&&v<=o.Y[1]) s += dot(hx,y(v),5,l.c||'var(--c1)','stroke="var(--bg)" stroke-width="2"'); } }
  (o.ghosts||[]).forEach(q => { if (q.l) { const k = Math.floor(q.x.length*(q.at||.55)), yy = q.y[k]; if (yy>o.Y[0]&&yy<o.Y[1]) s += T(x(q.x[k]),y(yy)-7,q.l,'s','middle'); } });
  if (o.over) s += o.over(A);
  const nm = o.lines.filter(l=>l.n); if (nm.length) { let xx = w-rt; for (const l of nm.slice().reverse()) { const W = l.n.length*7.6+30; xx -= W; s += L(xx+4,11,xx+20,11,l.c||'var(--c1)',3,l.d?'stroke-dasharray="5 3"':'')+T(xx+25,15,l.n,'s'); } }
  s += T(4,15,o.yl||'','s')+T((lf+w-rt)/2,h-4,o.xl||'','s','middle');
  return `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${(o.yl||'').replace(/<[^>]+>/g,'')} against ${(o.xl||'').replace(/<[^>]+>/g,'')}">${s}</svg>`;
}
/* ---- plant pieces, drawn on a 460 x 300 board ---- */
const board = (s,label,cls='',h=300) => `<svg viewBox="0 0 460 ${h}" role="img" aria-label="${label}" class="${cls}">${s}</svg>`;
const mix = (a,b,t) => 'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*cl(t,0,1))).join(',')+')', heat = T => T < 50 ? mix([79,159,208],[224,178,90],(T-15)/35) : mix([224,178,90],[204,72,42],(T-50)/50), tint = c => mix([196,222,236],[128,62,140],c);
/* pipe with fluid; q 0..1 sets thickness and speed, ph is the animation clock */
const pipe = (p,q,ph,c='var(--water)',arrow=true) => { const e = p[p.length-1], b = p[p.length-2], an = Math.atan2(e[1]-b[1],e[0]-b[0])*180/Math.PI, w = 3+7*cl(q,0,1.3); return path(p,'var(--metal)',14,'opacity=".28"')+(q>.004?path(p,c,w)+path(p,'#fff',Math.min(3,w*.4),`stroke-dasharray="4 14" stroke-dashoffset="${f1(-ph*(8+46*q)%18)}" opacity=".9"`):'')+(arrow?`<path d="M-2 -9L12 0L-2 9Z" fill="${c}" transform="translate(${e[0]} ${e[1]}) rotate(${an})"/>`:''); };
const valve = (x,y,op,lab='') => `<path d="M${x-15} ${y-10}L${x+15} ${y+10}V${y-10}L${x-15} ${y+10}Z" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>`+L(x,y,x,y-20)+`<path d="M${x-13} ${y-20}a13 13 0 0 1 26 0Z" fill="var(--c4)" stroke="var(--ink)" stroke-width="2"/>`+(op!=null?T(x,y-38,Math.round(op)+'%','b','middle'):'')+(lab?T(x,y+28,lab,'s','middle'):'');
const tank = (x,y,w,h,fr,c='var(--water)',ph=0,wave=2) => { const top = y+h*(1-cl(fr,0,1)); let d = `M${x} ${y+h}V${f1(top)}`; for (let i = 0; i <= 12; i++) d += `L${f1(x+w*i/12)} ${f1(top+(fr>.01&&fr<.99?wave*Math.sin(i*1.1+ph*3):0))}`; return `<path d="${d}V${y+h}Z" fill="${c}"/>`+`<path d="M${x} ${y-6}V${y+h}H${x+w}V${y-6}" fill="none" stroke="var(--ink)" stroke-width="3"/>`; };
const therm = (x,y,h,fr,lab) => R(x-6,y,12,h,'var(--bg)','rx="6" stroke="var(--ink)" stroke-width="2"')+R(x-3,y+h-h*cl(fr,.02,.98),6,h*cl(fr,.02,.98),'var(--c2)')+dot(x,y+h+6,10,'var(--c2)','stroke="var(--ink)" stroke-width="2"')+(lab?T(x,y-9,lab,'b','middle'):'');
const bubble = (x,y,s,c='var(--bg)') => dot(x,y,20,c,'stroke="var(--ink)" stroke-width="2"')+T(x,y+5,s,'b','middle');
const wire = (p,on=true) => path(p,'var(--c3)',2,`stroke-dasharray="6 5" ${on?'':'opacity=".25"'}`);
const box = (x,y,w,h,s,sub='') => R(x,y,w,h,'var(--bg)','rx="6" stroke="var(--ink)" stroke-width="2"')+T(x+w/2,y+h/2+(sub?-2:5),s,'b','middle')+(sub?T(x+w/2,y+h/2+17,sub,'s','middle'):'');
const stir = (x,y,h,ph) => L(x,y,x,y+h)+`<ellipse cx="${x}" cy="${y+h}" rx="${f1(18*Math.abs(Math.cos(ph*6))+4)}" ry="5" fill="var(--ink)"/>`;
/* stirred heater used through the control lessons */
function heater(o) { const T0 = o.T, u = o.u, on = o.ctl!==false; let s = pipe([[6,70],[104,70],[104,96]],o.fin??.5,o.ph,heat(o.Tin??20))+T(6,52,o.inl||'Cold water in','s')+tank(104,104,150,140,.8,heat(T0),o.ph,1.5)+stir(150,84,110,o.ph)+pipe([[254,222],[336,222]],o.fin??.5,o.ph,heat(T0))+T(262,248,'Warm water out','s');
  s += pipe([[6,284],[86,284],[86,232],[104,232]],u/100*.9,o.ph,'#cf7a55',false)+`<path d="M108 232H232M232 232q12 0 0 -12H126" fill="none" stroke="${mix([150,150,150],[214,92,50],u/100)}" stroke-width="7" stroke-linecap="round"/>`+valve(46,284,u)+T(4,246,'Steam','s');
  s += therm(214,120,72,(T0-10)/90)+T(300,100,fx(T0,1)+' °C','b')+(o.sp!=null?T(300,120,'Target '+fx(o.sp,0)+' °C','s'):'');
  if (o.loop) s += wire([[214,112],[214,30],[330,30]],on)+wire([[370,30],[440,30],[440,292],[70,292]],on)+bubble(350,30,o.loop)+(on?'':T(350,68,'switched off','s','middle')); return s; }
return {f1,fx,cl,T,L,path,R,dot,fr,plot,board,pipe,valve,tank,therm,bubble,wire,box,stir,heater,heat,tint,mix,nice};
})();
window.LESSONS = [];
