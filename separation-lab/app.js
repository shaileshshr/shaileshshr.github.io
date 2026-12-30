(function () {
'use strict';
const S = window.SEP, {C,M,COST} = S, $ = (q,e=document) => e.querySelector(q), $$ = (q,e=document) => [...e.querySelectorAll(q)];
const fx = (v,n=2) => v==null||!isFinite(v) ? 'n/a' : v.toFixed(n).replace(/^-(0\.?0*)$/,'$1'), pc = (v,n=1) => v==null?'n/a':fx(v*100,n)+'%', oC = (T,n=1) => fx(T-273.15,n)+' °C', th = v => Math.round(v).toLocaleString('en-IN');
const rs = v => v >= 1e7 ? '₹'+fx(v/1e7,2)+' crore' : '₹'+fx(v/1e5,1)+' lakh';
const low = s => s.replace(/(^|-)[A-Z](?=[a-z])/,c=>c.toLowerCase());
/* composition colour: heavy component plum, light component green */
const ramp = [[0,106,44,145],[.34,63,111,196],[.67,31,166,184],[1,143,220,155]];
const col = x => { x = Math.max(0,Math.min(1,x)); let i = 1; while (i < 3 && ramp[i][0] < x) i++; const a = ramp[i-1], b = ramp[i], t = (x-a[0])/(b[0]-a[0]); return 'rgb('+[1,2,3].map(k=>Math.round(a[k]+(b[k]-a[k])*t))+')'; };

/* ---------- state ---------- */
const dset = (m,o={}) => ({m,P:M[m].Ps.includes(1.013)?1.013:M[m].Ps[M[m].Ps.length-1],z:M[m].z,xD:M[m].xD,xB:M[m].xB,q:1,rr:1.3,mode:'design',R:0,fix:null,sel:3,...o});
const st = {tab:'distillation', d:dset('bt'),
  a:{unit:'abs',sol:'acetone',yin:.03,L:200,T:298.15,Pa:1.013,N:5,pair:'aw',S:8,xin:.03,Ps:1.013,Ns:4,sel:1},
  e:{xf:.3,K:1.5,S:700,N:3,mode:'counter',sel:1}, f:{m:'bh',P:1.013,z:.45,psi:.4}, x:{}, view:'2d', zoom:'all'};
let TABS = [['distillation','Distillation'],['compare','Compare columns'],['flash','Flash'],['absorption','Absorption and stripping'],['extraction','Liquid–liquid extraction']], LAB = null;
let pins = []; try { pins = JSON.parse(localStorage.getItem('sep-lab-pins')||'null')||[]; } catch (e) {}
if (!pins.length) pins = [dset('bt'),dset('pp')];
const savePins = () => { try { localStorage.setItem('sep-lab-pins',JSON.stringify(pins)); } catch (e) {} };
const F = 100, dIn = d => ({m:d.m,P:d.P,z:d.z,xD:d.xD,xB:d.xB,q:d.q,rr:d.rr,R:d.R,F});
const solve = d => d.mode==='rate'&&d.fix ? S.rate(dIn(d),d.fix) : S.design(dIn(d));

/* ---------- link that restores a setup ---------- */
const KEYS = {distillation:['d',['m','P','z','xD','xB','q','rr']],absorption:['a',['unit','sol','yin','L','T','Pa','N','pair','S','xin','Ps','Ns']],extraction:['e',['xf','K','S','N','mode']],flash:['f',['m','P','z','psi']]};
const link = () => { if (LAB.views[st.tab]) return location.href.split('#')[0]+'#'+st.tab+'?'+LAB.save(st.tab); const k = KEYS[st.tab]; return location.href.split('#')[0]+'#'+st.tab+(k?'?'+k[1].map(p=>p+'='+st[k[0]][p]).join('&'):''); };
const LIM = {z:[.01,.99],xD:[.02,.999],xB:[.001,.98],q:[-.3,1.5],rr:[1.01,4],yin:[.005,.08],L:[20,400],T:[278,323],N:[1,12],S:[1,3000],xin:[.005,.06],Ns:[1,10],xf:[.05,.5],K:[.2,5],psi:[.01,.99]};
function readHash() {
  const [t,q] = location.hash.slice(1).split('?'); if (!TABS.some(x=>x[0]===t)) return; st.tab = t; if (q&&LAB.views[t]) { st.x[t] = LAB.parse(t,new URLSearchParams(q)); return; } const k = KEYS[t]; if (!q||!k) return;
  const p = new URLSearchParams(q), o = {}; for (const n of k[1]) { const v = p.get(n); if (v===null) continue;
    if (n==='m') { if (Object.hasOwn(M,v)&&!M[v].hidden) o.m = v; } else if (n==='pair') { if (['aw','ew','mw'].includes(v)) o.pair = v; } else if (n==='sol') { if (['acetone','ethanol'].includes(v)) o.sol = v; }
    else if (n==='unit') o.unit = v==='str'?'str':'abs'; else if (n==='mode') o.mode = v==='cross'?'cross':'counter';
    else { let w = parseFloat(v); if (!isFinite(w)) continue; if (LIM[n]) w = Math.max(LIM[n][0],Math.min(LIM[n][1],w)); if (['N','Ns'].includes(n)) w = Math.round(w); o[n] = w; } }
  if (t==='distillation') { const m = o.m||'bt'; if (!M[m].Ps.includes(o.P)) delete o.P; st.d = dset(m,o); }
  else { Object.assign(st[k[0]],o); if (t==='flash'&&!M[st.f.m].Ps.includes(st.f.P)) st.f.P = M[st.f.m].Ps[0]; if (![1.013,2,3,5].includes(st.a.Pa)) st.a.Pa = 1.013; if (![1.013,2,3].includes(st.a.Ps)) st.a.Ps = 1.013; }
}

/* ---------- small building blocks ---------- */
const rng = (id,label,min,max,step,val,out) => `<label class="f"><span>${label}</span><output id="o-${id}">${out(val)}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const seg = (id,label,opts,val) => `<div class="f" role="group" aria-label="${label}"><span>${label}</span><div class="seg" id="${id}">${opts.map(([v,t])=>`<button data-v="${v}" aria-pressed="${v===val}">${t}</button>`).join('')}</div></div>`;
const plain = (id,opts,val,lab) => `<div class="seg" id="${id}" role="group" aria-label="${lab}">${opts.map(([v,t])=>`<button data-v="${v}" aria-pressed="${v===val}">${t}</button>`).join('')}</div>`;
const T = (x,y,s,c='',a='start') => `<text x="${fx(x,1)}" y="${fx(y,1)}" class="${c}" text-anchor="${a}">${s}</text>`;
const Ln = (x1,y1,x2,y2,c,w=2,ex='') => `<line x1="${fx(x1,1)}" y1="${fx(y1,1)}" x2="${fx(x2,1)}" y2="${fx(y2,1)}" stroke="${c}" stroke-width="${w}" ${ex}/>`;
const path = (p,c,w=2,ex='') => `<path d="M${p.map(q=>fx(q[0],1)+' '+fx(q[1],1)).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${ex}/>`;
const pipe = (p,c,arrow=true) => { const e = p[p.length-1], b = p[p.length-2], an = Math.atan2(e[1]-b[1],e[0]-b[0])*180/Math.PI;
  return path(p,c,7)+path(p,'#fff',2,'class="run"')+(arrow?`<path d="M0 -8L13 0L0 8Z" fill="${c}" transform="translate(${e[0]} ${e[1]}) rotate(${an})"/>`:''); };
const nice = (a,b,n=5) => { const r = (b-a)/n, p = 10**Math.floor(Math.log10(r)), s = [1,2,5,10].find(k=>k*p>=r)*p, o = []; for (let v = Math.ceil(a/s-1e-9)*s; v <= b+s*1e-6; v += s) o.push(+v.toPrecision(10)); return o; };
function axes(w,h,X,Y,xl,yl,xf,yf,n=5) {
  const L = 54, B = 44, R = 12, Tp = 24, x = v => L+(v-X[0])/(X[1]-X[0])*(w-L-R), y = v => h-B-(v-Y[0])/(Y[1]-Y[0])*(h-B-Tp);
  let g = ''; nice(X[0],X[1],n).forEach(v => { g += Ln(x(v),Tp,x(v),h-B,'#e6eaf2',1)+T(x(v),h-B+17,xf(v),'s','middle'); }); nice(Y[0],Y[1],5).forEach(v => { g += Ln(L,y(v),w-R,y(v),'#e6eaf2',1)+T(L-7,y(v)+4,yf(v),'s','end'); });
  return {x,y,g:g+T((L+w-R)/2,h-5,xl,'s','middle')+T(2,13,yl,'s'),box:[L,Tp,w-L-R,h-B-Tp]};
}
let cid = 0; const svg = (w,h,body,label) => `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${label}">${body}</svg>`;
const clip = (b,s) => { const i = 'clip-'+(++cid); return `<clipPath id="${i}"><rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}"/></clipPath><g clip-path="url(#${i})">${s}</g>`; };
const person = (x,y,m) => { const h = 1.7*m; return `<g fill="#1b2440"><circle cx="${x}" cy="${y-h*.9}" r="${h*.11}"/><rect x="${x-h*.11}" y="${y-h*.77}" width="${h*.22}" height="${h*.77}" rx="${h*.08}"/></g>`; };
const wid = e => Math.max(290,Math.round(e.clientWidth-(parseFloat(getComputedStyle(e).paddingLeft)||0)*2));
const res = a => `<dl class="res">${a.map(([k,v,s])=>`<div><dt>${k}</dt><dd>${v}${s?`<small>${s}</small>`:''}</dd></div>`).join('')}</dl>`;
const key = (a,b) => `<div class="key">${a}<i></i>${b}</div>`;
/* a tower with coloured liquid on each stage; returns svg text and geometry */
function tower(x,y,w,h,xs,sel,scale) {
  const n = xs.length, k = Math.min(n,48), top = 26, bot = 30, bh = (h-top-bot)/k; let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#f7f9fc"/>`; const g = i => y+top+bh*i;
  s += `<path d="M${x} ${y+h-bot}h${w}v8a22 22 0 0 1 -22 22h${-(w-44)}a22 22 0 0 1 -22 -22z" fill="${col(scale(xs[n-1]))}"/>`;
  const pick = Math.min(k-1,Math.floor((sel-1)*k/n));
  for (let i = 0; i < k; i++) { const j = Math.min(n-1,Math.round((i+.5)*n/k-.5)), yy = g(i)+bh*.45, c = col(scale(xs[j])), l = i%2===0, on = i===pick, hh = Math.max(2.5,bh*.42);
    s += `<g class="stg" data-i="${j+1}"><rect x="${x+2}" y="${g(i)}" width="${w-4}" height="${bh}" fill="transparent"/><rect x="${l?x+2:x+w*.14}" y="${yy}" width="${w*.86-2}" height="${hh}" fill="${c}"/><rect x="${l?x+w*.86-2:x+w*.14-3}" y="${yy-bh*.18}" width="3" height="${Math.min(bh*.95,hh+bh*.4)}" fill="#8390ad"/>${on?`<rect x="${x-5}" y="${g(i)+bh*.12}" width="${w+10}" height="${Math.max(7,bh*.9)}" rx="3" fill="none" stroke="#f0a500" stroke-width="3.5"/>`:''}</g>`; }
  return {s:s+`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="none" stroke="#1b2440" stroke-width="2.5"/>`,g};
}

/* ---------- 3D plant ---------- */
let p3 = null, p3load = null;
function mount3d(host,spec) {
  if (p3&&p3.host===host) { p3.update(spec); return; }
  if (!p3load) p3load = import('./plant3d.js');
  p3load.then(m => { if (!host.isConnected) return; if (p3) p3.dispose(); host.textContent = ''; p3 = m.mount(host,st3spec); }).catch(() => { host.innerHTML = '<p style="padding:20px">The 3D view needs WebGL, which this browser has switched off. Use the 2D view instead.</p>'; });
}
let st3spec = null; const drop3d = () => { if (p3) { p3.dispose(); p3 = null; } };

/* ---------- distillation ---------- */
const WHY = {
  azD:r => `The distillate target of ${pc(r.s.xD)} is beyond the azeotrope at ${pc(r.v.az)} ${low(C[r.v.m.a].n)}. The equilibrium curve crosses the diagonal there, so no number of stages or amount of reflux will reach it. Lower the distillate purity.`,
  azB:r => `The bottoms target of ${pc(r.s.xB)} ${low(C[r.v.m.a].n)} is on the far side of the azeotrope at ${pc(r.v.az)}. Raise the bottoms composition above ${pc(r.v.az)}.`,
  azF:r => `The feed is almost exactly at the azeotrope (${pc(r.v.az)}). Vapour and liquid have the same composition, so distillation cannot start. Move the feed composition away from it.`,
  range:() => 'These specifications do not fit together. The feed composition must lie between the bottoms and the distillate, and the feed must not be so superheated that the stripping section runs out of vapour.',
  many:() => 'This needs more than 600 stages. Raise the reflux ratio or relax the purity.',
  dry:() => 'At this reflux the existing column has no stable operating point. Raise the reflux or make the feed more liquid.' };
function distillation(el) {
  const d = st.d, m = M[d.m];
  el.innerHTML = `<div class="chips" role="group" aria-label="Mixture">${Object.values(M).filter(k=>!k.hidden).map(k=>`<button data-m="${k.id}" aria-pressed="${k.id===d.m}">${k.name}</button>`).join('')}</div>
  <p class="note">${m.note} Feed is 100 kmol/h. All compositions are mole % of ${low(C[m.a].n)}, the light component.</p>
  <div class="bench"><div class="ctl">${seg('mode','This column',[['design','Design it'],['rate','Operate it']],d.mode)}
  ${d.mode==='design'?rng('rr','Reflux, times the minimum',1.02,3,.01,d.rr,v=>fx(+v,2)+' ×'):rng('R','Reflux ratio',+(d.fix.R0*.4).toFixed(3),+(d.fix.R0*2).toFixed(3),d.fix.R0/200,d.R,v=>fx(+v,2))}
  <button id="play">Sweep the reflux</button>
  ${seg('P','Pressure, bar',m.Ps.map(p=>[String(p),p]),String(d.P))}
  ${rng('z','Feed composition',.05,.95,.01,d.z,v=>pc(+v,0))}
  ${d.mode==='design'?rng('xD','Distillate target',.5,.995,.005,d.xD,v=>pc(+v))+rng('xB','Bottoms target',.005,.6,.005,d.xB,v=>pc(+v)):`<p class="mut" style="font-size:15px">Fixed: ${d.fix.N} stages, feed on stage ${d.fix.feed}, distillate ${fx(d.fix.D0,1)} kmol/h, diameter ${fx(d.fix.dia)} m. Purity is now a result.</p>`}
  ${rng('q','Feed q',-.2,1.4,.05,d.q,v=>{v=+v;return fx(v,2)+(Math.abs(v-1)<.001?', boiling liquid':v>1?', cold liquid':Math.abs(v)<.001?', dew-point vapour':v<0?', superheated':', part vapour')})}
  </div><div class="eq"><div class="head"><h3>${m.name}</h3>${plain('view',[['2d','2D'],['3d','3D plant']],st.view,'Column view')}</div><div id="eq"></div></div>
  <div class="dg"><div class="head"><h3>McCabe–Thiele diagram</h3>${plain('zoom',[['all','All'],['top','Top end'],['bot','Bottom end']],st.zoom,'Diagram zoom')}</div><div id="dg"></div></div>
  <div class="pick"><label for="sel">Inspect a stage</label><input type="range" id="sel" min="1" max="10" value="${d.sel}"><p id="stage" aria-live="polite"></p></div></div>
  <div id="msg"></div><div id="res"></div><div class="act"><button class="go" id="pin">Pin for comparison</button><button id="copy">Copy link to this setup</button><button id="reset">Reset</button><span id="said" role="status" class="mut"></span></div>
  <div class="two"><div class="cht" id="c1"></div><div class="cht" id="c2"></div></div><details id="tab"><summary>Show every stage as a table</summary><div class="tw"></div></details>
  <section class="ask" id="ask"></section>`;
  let r, timer, playing = null;
  const draw = () => {
    r = solve(d); const bad = r.bad, v = r.v, w1 = wid($('.eq',el)), w2 = wid($('.dg',el));
    $('#msg',el).innerHTML = bad ? `<p class="msg" role="status"><b>No design at these conditions.</b> ${WHY[r.why](r)}</p>` : r.flood>1 ? `<p class="msg" role="status"><b>The column floods.</b> Vapour is at ${pc(r.flood,0)} of the flooding velocity, so liquid can no longer fall. Purity shown here would not be reached in practice.</p>` : r.trays*0.6>90 ? `<p class="msg ok">At ${fx(r.H,0)} m this would normally be built as two columns in series.</p>` : '';
    const N = bad?1:r.st.length, sel = $('#sel',el); sel.max = N; d.sel = Math.min(d.sel,N); sel.value = d.sel; sel.disabled = bad;
    if (bad) { $('#eq',el).innerHTML = `<p style="padding:40px 10px" class="mut">No column to draw yet.</p>`; drop3d(); }
    else if (st.view==='3d') { let h = $('#eq .v3',el); if (!h) { $('#eq',el).innerHTML = `<div class="v3"><p style="padding:20px">Loading the 3D plant…</p></div><p class="mut" style="font-size:14px;padding:6px 0">Drawn to scale with a 1.7 m person. Drag to turn, scroll to zoom.</p>`; h = $('#eq .v3',el); }
      st3spec = {H:r.H,D:r.dia,cols:r.st.map(q=>col(q.x)),feed:(r.feed-.5)/N,sel:d.sel,dist:col(r.xD),bot:col(r.xB),fcol:col(d.z)}; mount3d(h,st3spec); }
    else { drop3d(); $('#eq',el).innerHTML = colSvg(r,d,w1)+key(C[v.m.b].n,C[v.m.a].n); $$('.stg',el).forEach(g=>g.onclick=()=>{d.sel=+g.dataset.i;draw();}); }
    $('#dg',el).innerHTML = mccabe(r,d,v,w2); 
    if (bad) { $('#stage',el).textContent = ''; $('#res',el).innerHTML = ''; }
    else { const q = r.st[d.sel-1]; $('#stage',el).innerHTML = `<b>Stage ${d.sel}${d.sel===r.feed?', the feed stage':''}${d.sel===N?', the reboiler':''}.</b> ${oC(q.T)}. Liquid leaving is ${pc(q.x)} ${low(C[v.m.a].n)}, vapour leaving is ${pc(q.y)}.`;
      $('#res',el).innerHTML = res([['Reflux ratio',fx(r.R,2),r.mode==='design'?`minimum is ${fx(r.Rmin)}`:`design value ${fx(d.fix.R0)}`],['Equilibrium stages',r.N,r.mode==='design'?`${fx(r.Nmin,1)} at total reflux`:'fixed'],['Column',`${fx(r.H,0)} m × ${fx(r.dia)} m`,`${r.trays} real trays at ${COST.eff*100}% efficiency`],['Vapour load',pc(r.flood,0)+' of flooding',r.mode==='design'?'design basis':'80% is the design value'],
        ['Reboiler duty',th(r.Qr)+' kW',`${r.heat}, ${fx(r.steamT,2)} t/h`],['Condenser duty',th(r.Qc)+' kW',r.cool],[C[v.m.a].n+' recovered',pc(r.rec)],['Equipment cost',rs(r.cap)],['Steam and cooling',rs(r.util),'per year'],['Total annual cost',rs(r.tac),`equipment paid back in ${COST.years} years`]]); }
    $('#tab .tw',el).innerHTML = bad?'':`<table><thead><tr><th>Stage</th><th>Temperature, °C</th><th>Liquid x, %</th><th>Vapour y, %</th></tr></thead><tbody>${r.st.map((q,i)=>`<tr><td>${i+1}${i+1===r.feed?' (feed)':i+1===N?' (reboiler)':''}</td><td>${fx(q.T-273.15,1)}</td><td>${fx(q.x*100,2)}</td><td>${fx(q.y*100,2)}</td></tr>`).join('')}</tbody></table>`;
    $('#c2',el).innerHTML = bad?'':profile(r,d,wid($('#c2',el)));
    clearTimeout(timer); timer = setTimeout(()=>{ if (el.isConnected&&$('#c1',el)) $('#c1',el).innerHTML = bad?'':d.mode==='design'?trade(r,d,wid($('#c1',el))):rating(r,d,wid($('#c1',el))); },playing?0:60);
  };
  const stop = () => { if (playing) { cancelAnimationFrame(playing); playing = null; const b = $('#play',el); if (b) b.textContent = 'Sweep the reflux'; } };
  const bind = (id,f) => { const e = $('#'+id,el); if (!e) return; const fmt = {rr:v=>fx(+v)+' ×',R:v=>fx(+v),z:v=>pc(+v,0),xD:v=>pc(+v),xB:v=>pc(+v),q:v=>{v=+v;return fx(v,2)+(Math.abs(v-1)<.001?', boiling liquid':v>1?', cold liquid':Math.abs(v)<.001?', dew-point vapour':v<0?', superheated':', part vapour')}}[id];
    e.oninput = () => { stop(); d[id] = +e.value; $('#o-'+id,el).textContent = fmt(e.value); draw(); }; };
  ['rr','R','z','xD','xB','q'].forEach(i=>bind(i)); $('#sel',el).oninput = e => { d.sel = +e.target.value; draw(); };
  $$('[data-m]',el).forEach(b=>b.onclick=()=>{stop();st.d=dset(b.dataset.m);render();});
  $$('#P button',el).forEach(b=>b.onclick=()=>{stop();d.P=+b.dataset.v;$$('#P button',el).forEach(k=>k.setAttribute('aria-pressed',k===b));draw();});
  $$('#mode button',el).forEach(b=>b.onclick=()=>{ if (b.dataset.v===d.mode) return; stop(); if (b.dataset.v==='rate') { const q = S.design(dIn(d)); if (q.bad) { $('#said',el).textContent = 'Find a working design first, then run it.'; return; } d.fix = {N:q.N,feed:q.feed,D0:q.D,dia:q.dia,H:q.H,trays:q.trays,R0:q.R}; d.R = q.R; d.mode = 'rate'; } else d.mode = 'design'; render(); });
  $$('#view button',el).forEach(b=>b.onclick=()=>{st.view=b.dataset.v;$$('#view button',el).forEach(k=>k.setAttribute('aria-pressed',k===b));draw();});
  $$('#zoom button',el).forEach(b=>b.onclick=()=>{st.zoom=b.dataset.v;$$('#zoom button',el).forEach(k=>k.setAttribute('aria-pressed',k===b));draw();});
  $('#play',el).onclick = () => { if (playing) return stop(); const id = d.mode==='design'?'rr':'R', e = $('#'+id,el), a = id==='rr'?1.03:+e.min, b = +e.max; let t0; $('#play',el).textContent = 'Stop';
    const f = t => { if (!el.isConnected||!e.isConnected) { playing = null; return; } t0 = t0||t; const k = Math.min(1,(t-t0)/9000); d[id] = a+(b-a)*k; e.value = d[id]; $('#o-'+id,el).textContent = fx(d[id])+(id==='rr'?' ×':''); draw(); if (k<1) playing = requestAnimationFrame(f); else stop(); }; playing = requestAnimationFrame(f); };
  $('#pin',el).onclick = () => { if (r.bad) { $('#said',el).textContent = 'Only a working design can be pinned.'; return; } pins.push(JSON.parse(JSON.stringify(d))); while (pins.length>4) pins.shift(); savePins(); $('#said',el).innerHTML = 'Pinned. <a href="#compare">Open Compare</a>'; };
  $('#copy',el).onclick = () => copy($('#said',el)); $('#reset',el).onclick = () => { stop(); st.d = dset(d.m); render(); };
  ask($('#ask',el),QD); draw(); return draw;
}
function copy(o) { const u = link(); const ok = () => o.textContent = 'Link copied.'; navigator.clipboard ? navigator.clipboard.writeText(u).then(ok,()=>{o.textContent = u;}) : o.textContent = u; }
function colSvg(r,d,w) {
  const h = 470, cw = Math.min(112,w*.3), x = Math.max(98,w*.33-cw/2+14), y = 56, ch = 350, t = tower(x,y,cw,ch,r.st.map(q=>q.x),d.sel,v=>v), N = r.st.length, k = Math.min(N,48), fy = t.g((r.feed-.5)*k/N), a = low(C[r.v.m.a].n), cx = x+cw/2, rx = Math.min(w-30,x+cw+Math.max(78,w*.26)), cD = col(r.xD), cB = col(r.xB);
  let s = pipe([[2,fy],[x-14,fy]],col(d.z))+pipe([[cx,y],[cx,22],[rx,22],[rx,92]],cD,false)+pipe([[rx,92],[x+cw+13,92]],cD)+pipe([[rx,104],[w-14,104]],cD)+
    `<circle cx="${rx}" cy="50" r="17" fill="#fff" stroke="#1b2440" stroke-width="2.5"/><path d="M${rx-24} 62L${rx-6} 46L${rx+4} 56L${rx+24} 36" fill="none" stroke="#3f6fc4" stroke-width="3"/><rect x="${rx-26}" y="86" width="52" height="24" rx="12" fill="${cD}" stroke="#1b2440" stroke-width="2.5"/>`+
    pipe([[cx,y+ch],[cx,y+ch+28],[rx,y+ch+28]],cB,false)+pipe([[rx,y+ch+18],[rx,y+ch-34],[x+cw+13,y+ch-34]],cB)+pipe([[rx,y+ch+28],[w-14,y+ch+28]],cB)+
    `<rect x="${rx-28}" y="${y+ch+13}" width="56" height="28" rx="14" fill="${cB}" stroke="#1b2440" stroke-width="2.5"/><path d="M${rx-16} ${y+ch+22}h30v10h-30" fill="none" stroke="#fff" stroke-width="2.5"/>`+t.s;
  const tx = x+cw+16;
  s += T(2,fy-44,'Feed '+pc(d.z,0),'b')+T(2,fy-27,a,'s')+T(2,fy-12,'100 kmol/h','s');
  s += T(tx,140,'Distillate '+pc(r.xD),'b')+T(tx,158,fx(r.D,1)+' kmol/h, '+oC(r.Ttop),'s')+T(tx,176,'Condenser '+th(r.Qc)+' kW','s');
  s += T(tx,300,'Bottoms '+pc(1-r.xB),'b')+T(tx,318,low(C[r.v.m.b].n)+', '+fx(r.B,1)+' kmol/h','s')+T(tx,336,oC(r.Tbot),'s')+T(tx,354,'Reboiler '+th(r.Qr)+' kW','s');
  s += T(2,h-6,N>48?`${N} stages, 48 drawn`:`${N} equilibrium stages, not to scale`,'s');
  return svg(w,h,s,`Column with ${N} stages, feed on stage ${r.feed}`);
}
function mccabe(r,d,v,w) {
  const h = Math.min(500,Math.max(360,w*.92)), xD = r.bad?r.s.xD:r.xD, xB = r.bad?r.s.xB:r.xB, X = st.zoom==='top'?[Math.max(0,xD-.2),Math.min(1,xD+.03)]:st.zoom==='bot'?[Math.max(0,xB-.02),Math.min(1,xB+.18)]:[0,1];
  const Y = st.zoom==='bot'?[X[0],Math.min(1,Math.max(X[1],v.Y(X[1]))+.02)]:X, A = axes(w,h,X,Y,`Liquid, mole % ${low(C[v.m.a].n)}`,`Vapour, mole % ${low(C[v.m.a].n)}`,q=>fx(q*100,X[1]-X[0]<.3?1:0),q=>fx(q*100,Y[1]-Y[0]<.3?1:0)), P = (a,b)=>[A.x(a),A.y(b)];
  let s = path([P(0,0),P(1,1)],'#9aa5be',1.5);
  if (!r.bad) { const q = [P(xD,xD)]; r.st.forEach((k,i)=>{ q.push(P(k.x,k.y)); if (i<r.st.length-1) q.push(P(k.x,r.st[i+1].y)); else q.push(P(k.x,k.x)); }); s += path(q,'#6a2c91',r.st.length>60?1:1.8);
    s += path([P(xD,xD),P(r.xi,r.yi)],'#3f6fc4',2.6)+path([P(r.xi,r.yi),P(xB,xB)],'#1a8d9d',2.6)+path([P(r.s.z,r.s.z),P(r.xi,r.yi)],'#56607c',2,'stroke-dasharray="6 4"'); }
  s += path(v.x.map((a,i)=>P(a,v.y[i])),'#1b2440',2.8);
  if (v.az) s += `<circle cx="${A.x(v.az)}" cy="${A.y(v.az)}" r="5" fill="#fff" stroke="#a3251c" stroke-width="3"/>`+T(A.x(v.az)+(v.az>.6?-10:12),A.y(v.az)+(v.az>.6?-12:18),'Azeotrope '+pc(v.az),'b',v.az>.6?'end':'start');
  if (!r.bad) { const k = r.st[d.sel-1]; s += path([P(k.x,Y[0]),P(k.x,k.y),P(X[0],k.y)],'#f0a500',1.6,'stroke-dasharray="4 4"')+`<circle cx="${A.x(k.x)}" cy="${A.y(k.y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`; }
  for (const [n,q] of [['xB',xB],['z',r.s.z],['xD',xD]]) s += `<circle cx="${A.x(q)}" cy="${A.y(q)}" r="4" fill="#1b2440"/>`;
  const L = (x,y,c,t,ds='') => Ln(x,y-4,x+22,y-4,c,3,ds)+T(x+28,y,t,'s'), bx = A.box[0]+A.box[2]*.52, by = A.box[1]+A.box[3]*.66;
  const leg = st.zoom==='all' ? `<rect x="${bx-8}" y="${by-18}" width="${A.box[2]*.48+8}" height="104" fill="#fff" opacity=".92"/>`+L(bx,by,'#1b2440','Equilibrium')+L(bx,by+20,'#3f6fc4','Rectifying line')+L(bx,by+40,'#1a8d9d','Stripping line')+L(bx,by+60,'#56607c','Feed line','stroke-dasharray="6 4"')+L(bx,by+80,'#6a2c91','Stages') : '';
  return svg(w,h,A.g+clip(A.box,s)+leg,'McCabe-Thiele diagram');
}
function trade(r,d,w) {
  const lo = 1.03, a = S.sweep(dIn(d),null,lo,3,26); if (!a.length) return ''; const h1 = 180, h2 = 230, nm = Math.max(...a.map(q=>q.n))*1.08, cm = Math.max(...a.map(q=>q.tac))/1e7*1.1, b = a.reduce((p,q)=>q.tac<p.tac?q:p);
  const A = axes(w,h1,[1,3],[0,nm],'','Stages',q=>fx(q,1),q=>fx(q,0)), B = axes(w,h2,[1,3],[0,cm],'Reflux ratio divided by minimum','₹ crore per year',q=>fx(q,1),q=>fx(q,cm<1.5?1:0)); const p = (k,g)=>a.map(q=>[k.x(q.r),k.y(g(q))]);
  const at = (K,y)=>`<circle cx="${K.x(Math.min(3,r.s.rr))}" cy="${K.y(y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`, e = a[a.length-1];
  return `<h3>Reflux trade-off</h3><p>More reflux saves stages but costs steam. The cheapest design here is near ${fx(b.r,2)} times the minimum, at ${rs(b.tac)} per year.</p>`+svg(w,h1,A.g+path(p(A,q=>q.n),'#6a2c91',2.6)+at(A,Math.min(nm,r.n)),'Stages against reflux')+
   svg(w,h2,B.g+path(p(B,q=>q.tac/1e7),'#1b2440',2.8)+path(p(B,q=>q.util/1e7),'#1a8d9d',2.2)+path(p(B,q=>q.cap/1e7),'#3f6fc4',2.2)+at(B,r.tac/1e7)+T(w-16,B.y(e.tac/1e7)-9,'Total','b','end')+T(w-16,B.y(e.util/1e7)-8,'Steam and cooling','s','end')+T(w-16,B.y(e.cap/1e7)+(e.cap>e.util?-8:17),'Equipment','s','end'),'Annual cost against reflux');
}
function rating(r,d,w) {
  const f = d.fix, a = []; for (let i = 0; i <= 28; i++) { const R = f.R0*(.4+1.6*i/28), q = S.rate({...dIn(d),R},f); if (!q.bad) a.push({R,x:q.xD,b:q.xB,f:q.flood}); } if (a.length<3) return '';
  const lo = Math.min(...a.map(q=>q.x)), A = axes(w,220,[f.R0*.4,f.R0*2],[Math.max(0,lo-.03),1],'','Distillate purity, %',q=>fx(q,1),q=>fx(q*100,0)), B = axes(w,210,[f.R0*.4,f.R0*2],[0,Math.max(1.2,...a.map(q=>q.f))*1.05],'Reflux ratio','Vapour load, % of flooding',q=>fx(q,1),q=>fx(q*100,0));
  const at = (K,y)=>`<circle cx="${K.x(d.R)}" cy="${K.y(y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`;
  return `<h3>What this column can do</h3><p>With the stages already built, reflux is the handle that buys purity, until the column floods.</p>`+svg(w,220,A.g+path(a.map(q=>[A.x(q.R),A.y(q.x)]),'#6a2c91',2.6)+(r.bad?'':at(A,r.xD)),'Purity against reflux')+svg(w,210,B.g+Ln(B.box[0],B.y(1),w-12,B.y(1),'#a3251c',2,'stroke-dasharray="6 4"')+T(B.box[0]+6,B.y(1)-6,'Flooding','s')+path(a.map(q=>[B.x(q.R),B.y(q.f)]),'#1b2440',2.6)+(r.bad?'':at(B,r.flood)),'Flooding against reflux');
}
function profile(r,d,w) {
  const N = r.st.length, Ts = r.st.map(q=>q.T-273.15), lo = Math.min(...Ts), hi = Math.max(...Ts), pad = Math.max(1,(hi-lo)*.08), X = [1,Math.max(2,N)], I = q=>Number.isInteger(q)?q:'';
  const A = axes(w,205,X,[lo-pad,hi+pad],'','Temperature, °C',I,q=>fx(q,hi-lo<8?1:0)), B = axes(w,205,X,[0,1],'Stage, counted from the top',`${C[r.v.m.a].n}, mole %`,I,q=>fx(q*100,0)), k = r.st[d.sel-1];
  const v = K => Ln(K.x(d.sel),K.box[1],K.x(d.sel),K.box[1]+K.box[3],'#f0a500',3)+Ln(K.x(r.feed),K.box[1],K.x(r.feed),K.box[1]+K.box[3],'#56607c',1.5,'stroke-dasharray="6 4"');
  return `<h3>Inside the column</h3><p>The amber line marks your selected stage. The dashed line is the feed stage.</p>`+svg(w,205,A.g+v(A)+path(Ts.map((q,i)=>[A.x(i+1),A.y(q)]),'#1b2440',2.6),'Temperature profile')+svg(w,205,B.g+v(B)+path(r.st.map((q,i)=>[B.x(i+1),B.y(q.y)]),'#3f6fc4',2.4)+path(r.st.map((q,i)=>[B.x(i+1),B.y(q.x)]),'#6a2c91',2.4)+T(w-16,B.box[1]+14,'Vapour','s','end')+Ln(w-86,B.box[1]+10,w-66,B.box[1]+10,'#3f6fc4',3)+T(w-16,B.box[1]+32,'Liquid','s','end')+Ln(w-86,B.box[1]+28,w-66,B.box[1]+28,'#6a2c91',3),'Composition profile');
}

/* ---------- absorption and stripping ---------- */
function absorption(el) {
  const a = st.a, abs = a.unit==='abs', solN = abs?C[a.sol].n:C[M[a.pair].a].n;
  el.innerHTML = `<div class="chips" role="group" aria-label="Unit"><button data-u="abs" aria-pressed="${abs}">Absorber: water washes a vapour out of gas</button><button data-u="str" aria-pressed="${!abs}">Stripper (desorption): steam drives it back out</button></div>
  <p class="note">${abs?'100 kmol/h of gas enters at the bottom and clean water enters at the top. The tower is treated as isothermal.':'100 kmol/h of boiling liquid enters at the top and open steam enters at the bottom.'}</p>
  <div class="bench"><div class="ctl">${abs?seg('sol','Solute',[['acetone','Acetone'],['ethanol','Ethanol']],a.sol)+rng('L','Water flow, kmol/h',20,400,5,a.L,v=>v)+rng('N','Equilibrium stages',1,12,1,a.N,v=>v)+rng('T','Temperature',278.15,323.15,1,a.T,v=>oC(+v,0))+seg('Pa','Pressure, bar',[1.013,2,3,5].map(p=>[String(p),p]),String(a.Pa))+rng('yin','Solute in the gas',.005,.08,.005,a.yin,v=>pc(+v)):
    seg('pair','Solute',[['aw','Acetone'],['ew','Ethanol'],['mw','Methanol']],a.pair)+rng('S','Steam flow, kmol/h',1,40,.5,a.S,v=>fx(+v,1))+rng('Ns','Equilibrium stages',1,10,1,a.Ns,v=>v)+seg('Ps','Pressure, bar',[1.013,2,3].map(p=>[String(p),p]),String(a.Ps))+rng('xin','Solute in the feed',.005,.06,.005,a.xin,v=>pc(+v))}</div>
  <div class="eq"><div class="head"><h3>${abs?'Absorber':'Steam stripper'}</h3></div><div id="eq"></div></div><div class="dg"><div class="head"><h3>Operating diagram</h3></div><div id="dg"></div></div>
  <div class="pick"><label for="sel">Inspect a stage</label><input type="range" id="sel" min="1" max="${abs?a.N:a.Ns}" value="${a.sel}"><p id="stage" aria-live="polite"></p></div></div><div id="msg"></div><div id="res"></div>
  <div class="act"><button id="copy">Copy link to this setup</button><span id="said" role="status" class="mut"></span></div><div class="two"><div class="cht" id="c1"></div><div class="cht" id="c2"></div></div><section class="ask" id="ask"></section>`;
  const run = o => abs ? S.absorber({sol:a.sol,G:100,L:a.L,yin:a.yin,T:a.T,P:a.Pa,N:a.N,...o}) : S.stripper({pair:a.pair,L:100,S:a.S,xin:a.xin,P:a.Ps,N:a.Ns,...o});
  const draw = () => {
    const r = run({}), N = abs?a.N:a.Ns, w = wid($('.eq',el)), w2 = wid($('.dg',el)), h = 430, sel = $('#sel',el); sel.max = N; a.sel = Math.min(a.sel,N); sel.value = a.sel;
    const xs = abs?r.st.map(q=>q.X/(1+q.X)):r.st.map(q=>q.x), mx = abs?Math.max(...xs):a.xin, cw = Math.min(130,w*.32), x = w/2-cw/2, t = tower(x,46,cw,320,xs,a.sel,v=>v/mx), cTop = abs?col(0):col(1), g = '#8390ad';
    const solL = low(solN); let s = pipe([[2,80],[x-14,80]],cTop)+pipe([[2,350],[x-14,350]],g)+pipe([[w/2,46],[w/2,18],[w-14,18]],g)+pipe([[w/2,366],[w/2,394],[w-14,394]],col(xs[N-1]/mx))+t.s, X = x+cw+14;
    if (abs) s += T(2,104,'Water in','b')+T(2,122,a.L+' kmol/h','s')+T(2,304,'Gas in','b')+T(2,322,pc(a.yin)+' '+solL,'s')+T(X,44,'Clean gas','b')+T(X,62,pc(r.yout,r.yout<.001?3:2)+' '+solL,'s')+T(X,360,'Water out','b')+T(X,378,pc(r.xN,2)+' '+solL,'s');
    else s += T(2,104,'Feed in','b')+T(2,122,pc(a.xin)+' '+solL,'s')+T(2,304,'Steam in','b')+T(2,322,fx(a.S,1)+' kmol/h','s')+T(X,44,'Overhead vapour','b')+T(X,62,pc(r.ytop)+' '+solL,'s')+T(X,360,'Water out','b')+T(X,378,pc(r.xN,r.xN<.001?4:2)+' '+solL,'s');
    $('#eq',el).innerHTML = svg(w,h,s,'Tower')+key('Least solute','Most solute'); $$('.stg',el).forEach(k=>k.onclick=()=>{a.sel=+k.dataset.i;draw();});
    const H = Math.min(460,Math.max(340,w2*.8)); let q, D;
    if (abs) { const Xm = Math.max(r.XN*1.35,.002), Ym = r.Yin*1.18; D = axes(w2,H,[0,Xm],[0,Ym],`Water, kmol ${solL} per kmol water`,`Gas, kmol ${solL} per kmol carrier`,v=>fx(v,Xm<.02?3:Xm<.1?3:2),v=>fx(v,Ym<.02?4:3)); const P=(x,y)=>[D.x(x),D.y(y)];
      const p = [P(0,r.Yout)]; r.st.forEach((k,i)=>{p.push(P(k.X,k.Y));p.push(P(k.X,r.Yout+r.r*k.X));}); q = path(p,'#6a2c91',1.8)+path([P(0,r.Yout),P(r.XN,r.Yin)],'#3f6fc4',2.8)+path(Array.from({length:60},(_,i)=>P(Xm*i/59,r.Ye(Xm*i/59))),'#1b2440',2.8); const k = r.st[a.sel-1]; q += `<circle cx="${D.x(k.X)}" cy="${D.y(k.Y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`; }
    else { const Xm = a.xin*1.15, Ym = Math.min(1,Math.max(r.v.Y(a.xin)*1.1,r.ytop*1.2)); D = axes(w2,H,[0,Xm],[0,Ym],`Liquid, mole % ${solL}`,`Vapour, mole % ${solL}`,v=>fx(v*100,1),v=>fx(v*100,0)); const P=(x,y)=>[D.x(x),D.y(y)], op = x=>(x-r.xN)/r.r;
      const p = [P(a.xin,r.st[0].y)]; r.st.forEach((k,i)=>{p.push(P(k.x,k.y)); p.push(P(k.x,i<N-1?r.st[i+1].y:0));}); q = path(p,'#6a2c91',1.8)+path([P(r.xN,0),P(a.xin,op(a.xin))],'#3f6fc4',2.8)+path(Array.from({length:80},(_,i)=>P(Xm*i/79,r.v.Y(Xm*i/79))),'#1b2440',2.8); const k = r.st[a.sel-1]; q += `<circle cx="${D.x(k.x)}" cy="${D.y(k.y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`; }
    const lx = D.box[0]+(abs?12:D.box[2]-150), ly = abs?D.box[1]+16:D.box[1]+D.box[3]-52, L=(y,c,t)=>Ln(lx,y-4,lx+22,y-4,c,3)+T(lx+28,y,t,'s');
    $('#dg',el).innerHTML = svg(w2,H,D.g+clip(D.box,q)+`<rect x="${lx-6}" y="${ly-15}" width="152" height="60" fill="#fff" opacity=".9"/>`+L(ly,'#1b2440','Equilibrium')+L(ly+19,'#3f6fc4','Operating line')+L(ly+38,'#6a2c91','Stages'),'Operating diagram');
    const k = r.st[a.sel-1], fac = abs?r.A:r.SF, nm = abs?'Absorption factor L/mG':'Stripping factor KS/L';
    $('#stage',el).innerHTML = `<b>Stage ${a.sel} from the top.</b> `+(abs?`Water leaving holds ${pc(k.X/(1+k.X),2)} ${solL}, gas leaving holds ${pc(k.Y/(1+k.Y),3)}.`:`${oC(k.T)}. Liquid leaving is ${pc(k.x,3)} ${solL}, vapour leaving is ${pc(k.y)}.`);
    $('#msg',el).innerHTML = fac<1?`<p class="msg ok"><b>The ${abs?'absorption':'stripping'} factor is below 1.</b> ${abs?'The water saturates before it can take everything up':'There is not enough steam to carry the solute away'}, so extra stages cannot push recovery much beyond ${pc(fac,0)}.</p>`:'';
    $('#res',el).innerHTML = res([[`${solN} ${abs?'recovered':'stripped'}`,pc(r.rec,r.rec>.99?2:1)],[nm,fx(fac)],[abs?'Equilibrium slope m':'Dilute K value',fx(abs?r.m:r.K),abs?'y = m x':'y = K x near x = 0'],abs?['Kremser equation gives',pc(r.kr,r.kr>.99?2:1),'dilute-limit check']:['Steam used',fx(a.S*18.015/1000*1000,0)+' kg/h'],abs?['Outlet water',pc(r.xN,2),'mole % solute']:['Overhead vapour',pc(r.ytop),'mole % solute']]);
    const W = wid($('#c1',el)), line = (xs,f,X,xl,cur,xf) => { const A = axes(W,240,X,[0,1],xl,`${abs?'Recovered':'Stripped'}, %`,xf,v=>fx(v*100,0)); return svg(W,240,A.g+path(xs.map(v=>[A.x(v),A.y(f(v))]),'#6a2c91',2.8)+`<circle cx="${A.x(cur)}" cy="${A.y(f(cur))}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`,xl); };
    const nmx = abs?12:10, X2 = abs?[20,400]:[1,40]; const flow = v=>run(abs?{L:v}:{S:v}).rec;
    $('#c1',el).innerHTML = `<h3>${abs?'More water':'More steam'}</h3><p>Same tower, changing only the ${abs?'water':'steam'} flow.</p>`+line(Array.from({length:40},(_,i)=>X2[0]+(X2[1]-X2[0])*i/39),flow,X2,abs?'Water, kmol/h':'Steam, kmol/h',abs?a.L:a.S,v=>v);
    $('#c2',el).innerHTML = `<h3>More stages</h3><p>Same flows, taller tower.</p>`+line(Array.from({length:nmx},(_,i)=>i+1),n=>run({N:n}).rec,[1,nmx],'Equilibrium stages',N,v=>Number.isInteger(v)?v:'');
  };
  const fm = {L:v=>v,N:v=>v,T:v=>oC(+v,0),yin:v=>pc(+v),S:v=>fx(+v,1),Ns:v=>v,xin:v=>pc(+v)};
  Object.keys(fm).forEach(i=>{const e=$('#'+i,el);if(e&&e.type==='range')e.oninput=()=>{a[i]=+e.value;$('#o-'+i,el).textContent=fm[i](e.value);draw();};});
  $('#sel',el).oninput = e=>{a.sel=+e.target.value;draw();}; $$('[data-u]',el).forEach(b=>b.onclick=()=>{a.unit=b.dataset.u;render();});
  ['sol','pair','Pa','Ps'].forEach(i=>$$('#'+i+' button',el).forEach(b=>b.onclick=()=>{a[i]=i[0]==='P'?+b.dataset.v:b.dataset.v;render();}));
  $('#copy',el).onclick = ()=>copy($('#said',el)); ask($('#ask',el),QA); draw(); return draw;
}

/* ---------- extraction ---------- */
function extraction(el) {
  const e = st.e, cc = e.mode==='counter';
  el.innerHTML = `<div class="chips" role="group" aria-label="Arrangement"><button data-u="counter" aria-pressed="${cc}">Countercurrent: solvent and feed meet head-on</button><button data-u="cross" aria-pressed="${!cc}">Crossflow: fresh solvent split over every tank</button></div>
  <p class="note">1,000 kg/h of water carrying a solute meets a solvent that does not mix with water. Compositions are mass ratios. Read K from your own tie-line data.</p>
  <div class="bench"><div class="ctl">${rng('S','Total solvent, kg/h',50,3000,25,e.S,v=>th(+v))}${rng('N','Equilibrium stages',1,10,1,e.N,v=>v)}${rng('K','Distribution ratio K = Y/X',.2,5,.05,e.K,v=>fx(+v))}${rng('xf','Solute in the feed, mass',.05,.5,.01,e.xf,v=>pc(+v,0))}</div>
  <div class="eq"><div class="head"><h3>${cc?'Countercurrent cascade':'Crossflow cascade'}</h3></div><div id="eq"></div></div><div class="dg"><div class="head"><h3>Operating diagram</h3></div><div id="dg"></div></div>
  <div class="pick"><label for="sel">Inspect a stage</label><input type="range" id="sel" min="1" max="${e.N}" value="${e.sel}"><p id="stage" aria-live="polite"></p></div></div><div id="msg"></div><div id="res"></div>
  <div class="act"><button id="copy">Copy link to this setup</button><span id="said" role="status" class="mut"></span></div><div class="two"><div class="cht" id="c1"></div><div class="cht" id="c2"></div></div><section class="ask" id="ask"></section>`;
  const run = o=>S.extract({F:1000,...e,...o});
  const draw = () => {
    const r = run({}), N = e.N, w = wid($('.eq',el)), w2 = wid($('.dg',el)), sel = $('#sel',el); sel.max = N; e.sel = Math.min(e.sel,N); sel.value = e.sel; const h = 430, c = X=>col(X/r.Xf), t0 = 30, bh = Math.min(62,340/N), cw = Math.min(150,w*.36), x = w/2-cw/2, sv = '#8390ad'; let s = '';
    r.st.forEach((q,i)=>{ const y = t0+i*(340/N)+(340/N-bh)/2, in0 = i?r.st[i-1].X:r.Xf, b = bh-10, my = y+b/2; const nx = t0+(i+1)*(340/N)+(340/N-bh)/2;
      if (i<N-1) s += Ln(x+cw*.3,y+b,x+cw*.3,nx,c(q.X),6);
      if (cc&&i<N-1) s += Ln(x+cw*.7,y+b,x+cw*.7,nx,'#8390ad',6);
      if (!cc) s += pipe([[2,my],[x-13,my]],sv)+pipe([[x+cw,my],[w-14,my]],c(q.Y/e.K));
      s += `<g class="stg" data-i="${i+1}"><rect x="${x}" y="${y}" width="${cw}" height="${b}" rx="6" fill="${c(q.X)}"/><rect x="${x}" y="${y}" width="${cw}" height="${b/2}" rx="6" fill="#fff" opacity=".45"/><rect x="${x}" y="${y}" width="${cw}" height="${b}" rx="6" fill="none" stroke="${i+1===e.sel?'#f0a500':'#1b2440'}" stroke-width="${i+1===e.sel?4:2}"/>${b>18?`<rect x="${x+cw/2-15}" y="${my-10}" width="30" height="20" rx="10" fill="#fff"/>`+T(x+cw/2,my+5,i+1,'b','middle'):''}</g>`; });
    const f1 = t0+(340/N-bh)/2+(bh-10)/2, yN = t0+(N-1)*(340/N)+(340/N-bh)/2+(bh-10)/2;
    if (cc) s = pipe([[2,f1],[x-13,f1]],c(r.Xf))+pipe([[x+cw,f1],[w-14,f1]],sv)+pipe([[w-2,yN+(N===1?14:0)],[x+cw+13,yN+(N===1?14:0)]],sv)+s+T(2,f1-14,'Feed','b')+T(2,f1+24,pc(e.xf,0)+' solute','s')+T(w,f1-14,'Extract out','b','end')+T(w,f1+24,fx(r.sol,0)+' kg/h solute','s','end')+T(w,yN+(N===1?36:-14),'Solvent in','b','end')+T(w,yN+(N===1?54:24),th(e.S)+' kg/h','s','end');
    else s += pipe([[x+cw*.5,6],[x+cw*.5,f1-(bh-10)/2-13]],c(r.Xf))+T(x+cw*.5-12,16,'Feed','b','end')+T(2,h-34,'Solvent in, '+fx(e.S/N,0)+' kg/h each','s')+T(w,h-34,'Extracts out','s','end');
    s += pipe([[x+cw*.3,yN+(bh-10)/2],[x+cw*.3,h-30]],c(r.Xn))+T(x+cw*.3+18,h-(cc?36:52),'Water out','b')+T(x+cw*.3+18,h-(cc?18:12),pc(r.Xn/(1+r.Xn),2)+' solute','s');
    $('#eq',el).innerHTML = svg(w,h,s,'Extraction cascade')+key('No solute','As rich as the feed'); $$('.stg',el).forEach(k=>k.onclick=()=>{e.sel=+k.dataset.i;draw();});
    const Xm = r.Xf*1.08, Ym = Math.max(...r.st.map(q=>q.Y))*1.25, H = Math.min(460,Math.max(340,w2*.8)), D = axes(w2,H,[0,Xm],[0,Ym],'Water phase, kg solute per kg water','Solvent phase, kg solute per kg solvent',v=>fx(v,2),v=>fx(v,2)), P=(x,y)=>[D.x(x),D.y(y)]; let q = path([P(0,0),P(Xm,e.K*Xm)],'#1b2440',2.8);
    if (cc) { q += path([P(r.Xn,0),P(r.Xf,r.st[0].Y)],'#3f6fc4',2.8); const p = [P(r.Xf,r.st[0].Y)]; r.st.forEach((k,i)=>{p.push(P(k.X,k.Y));p.push(P(k.X,i<N-1?r.st[i+1].Y:0));}); q += path(p,'#6a2c91',1.8); }
    else r.st.forEach(k=>q+=path([P(k.X0,0),P(k.X,k.Y)],'#3f6fc4',2.4)+path([P(k.X,k.Y),P(k.X,0)],'#6a2c91',1.8));
    const k = r.st[e.sel-1]; q += `<circle cx="${D.x(k.X)}" cy="${D.y(k.Y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`; const lx = D.box[0]+D.box[2]-170, ly = D.box[1]+16, L=(y,c,t)=>Ln(lx,y-4,lx+22,y-4,c,3)+T(lx+28,y,t,'s');
    $('#dg',el).innerHTML = svg(w2,H,D.g+clip(D.box,q)+`<rect x="${lx-6}" y="${ly-15}" width="172" height="60" fill="#fff" opacity=".9"/>`+L(ly,'#1b2440','Equilibrium, Y = K X')+L(ly+19,'#3f6fc4',cc?'Operating line':'Balance on each tank')+L(ly+38,'#6a2c91','Stages'),'Operating diagram');
    $('#stage',el).innerHTML = `<b>Stage ${e.sel}.</b> Water leaves with ${fx(k.X,3)} kg solute per kg water. Solvent leaves with ${fx(k.Y,3)} kg per kg solvent.`;
    $('#msg',el).innerHTML = cc&&r.E<1?`<p class="msg ok"><b>The extraction factor is below 1.</b> Even with unlimited stages, recovery cannot pass ${pc(r.E,0)}. Add solvent or find one with a higher K.</p>`:'';
    $('#res',el).innerHTML = res([['Solute extracted',pc(r.rec),fx(r.sol,0)+' kg/h'],['Extraction factor KS/F',fx(r.E),'F is solute-free water'],['Left in the water',pc(r.Xn/(1+r.Xn),2),'by mass'],['Countercurrent, same solvent',pc(r.recC)],['Crossflow, same solvent',pc(r.recX)],['Average extract',fx(r.Yavg,3),'kg solute per kg solvent']]);
    const W = wid($('#c1',el)), A = axes(W,260,[1,10],[0,1],'Equilibrium stages','Extracted, %',v=>Number.isInteger(v)?v:'',v=>fx(v*100,0)), B = axes(W,260,[0,3000],[0,1],'Total solvent, kg/h','Extracted, %',v=>th(v),v=>fx(v*100,0)), dot=(K,x)=>`<circle cx="${K.x(x)}" cy="${K.y(r.rec)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`, sw=Array.from({length:50},(_,i)=>3000*(i+.02)/49).map(v=>({v:Math.min(3000,v),r:run({S:Math.min(3000,v)})}));
    const lg=K=>Ln(W-150,K.box[1]+K.box[3]-34,W-128,K.box[1]+K.box[3]-34,'#6a2c91',3)+T(W-122,K.box[1]+K.box[3]-30,'Countercurrent','s')+Ln(W-150,K.box[1]+K.box[3]-14,W-128,K.box[1]+K.box[3]-14,'#1a8d9d',3)+T(W-122,K.box[1]+K.box[3]-10,'Crossflow','s');
    $('#c1',el).innerHTML = `<h3>More stages</h3><p>With the same total solvent, crossflow can never pass ${pc(r.ceil)}.</p>`+svg(W,260,A.g+path(r.curve.map(q=>[A.x(q.n),A.y(q.c)]),'#6a2c91',2.8)+path(r.curve.map(q=>[A.x(q.n),A.y(q.x)]),'#1a8d9d',2.8)+dot(A,N)+lg(A),'Recovery against stages');
    $('#c2',el).innerHTML = `<h3>More solvent</h3><p>All of this solvent has to be recovered later, usually by distillation.</p>`+svg(W,260,B.g+path(sw.map(q=>[B.x(q.v),B.y(q.r.recC)]),'#6a2c91',2.8)+path(sw.map(q=>[B.x(q.v),B.y(q.r.recX)]),'#1a8d9d',2.8)+dot(B,e.S)+lg(B),'Recovery against solvent');
  };
  const fm = {S:v=>th(+v),N:v=>v,K:v=>fx(+v),xf:v=>pc(+v,0)}; Object.keys(fm).forEach(i=>{const k=$('#'+i,el);k.oninput=()=>{e[i]=+k.value;$('#o-'+i,el).textContent=fm[i](k.value);draw();};});
  $('#sel',el).oninput = k=>{e.sel=+k.target.value;draw();}; $$('[data-u]',el).forEach(b=>b.onclick=()=>{e.mode=b.dataset.u;render();}); $('#copy',el).onclick=()=>copy($('#said',el)); ask($('#ask',el),QE); draw(); return draw;
}

/* ---------- flash ---------- */
function flashTab(el) {
  const f = st.f, m = M[f.m], A0 = low(C[m.a].n);
  el.innerHTML = `<div class="chips" role="group" aria-label="Mixture">${Object.values(M).filter(k=>!k.hidden).map(k=>`<button data-m="${k.id}" aria-pressed="${k.id===f.m}">${k.name}</button>`).join('')}</div>
  <p class="note">One equilibrium stage. 100 kmol/h of boiling liquid is heated until part of it is vapour, then the two phases separate in a drum.</p>
  <div class="bench"><div class="ctl">${rng('psi','Share of the feed vaporised',.02,.98,.01,f.psi,v=>pc(+v,0))}${rng('z','Feed composition',.05,.95,.01,f.z,v=>pc(+v,0))}${seg('P','Drum pressure, bar',m.Ps.map(p=>[String(p),p]),String(f.P))}</div>
  <div class="eq"><div class="head"><h3>Flash drum</h3></div><div id="eq"></div></div><div class="dg"><div class="head"><h3>Temperature–composition diagram</h3></div><div id="dg"></div></div></div><div id="res"></div>
  <div class="act"><button id="copy">Copy link to this setup</button><span id="said" role="status" class="mut"></span></div><div class="two"><div class="cht" id="c1"></div><div class="cht" id="c2"></div></div><section class="ask" id="ask"></section>`;
  const run=o=>S.flash({F:100,...f,...o});
  const draw = () => {
    const r = run({}), w = wid($('.eq',el)), w2 = wid($('.dg',el)), h = 420, dw = Math.min(130,w*.3), x = w*.5-dw/2, y = 84, dh = 230, cy = y+dh*.45, lev = y+dh*(.78-.42*(1-f.psi));
    let s = pipe([[2,cy],[x-14,cy]],col(f.z))+`<circle cx="${x*.5}" cy="${cy}" r="17" fill="#fff" stroke="#1b2440" stroke-width="2.5"/><path d="M${x*.5-24} ${cy+12}l18 -16l10 10l20 -20" fill="none" stroke="#a3251c" stroke-width="3"/>`+pipe([[w*.5,y],[w*.5,44],[w-14,44]],col(r.y))+pipe([[w*.5,y+dh],[w*.5,y+dh+40],[w-14,y+dh+40]],col(r.x));
    const i='drum-'+(++cid); s += `<clipPath id="${i}"><rect x="${x}" y="${y}" width="${dw}" height="${dh}" rx="30"/></clipPath><g clip-path="url(#${i})"><rect x="${x}" y="${y}" width="${dw}" height="${dh}" fill="${col(r.y)}" opacity=".35"/><rect x="${x}" y="${lev}" width="${dw}" height="${dh}" fill="${col(r.x)}"/></g><rect x="${x}" y="${y}" width="${dw}" height="${dh}" rx="30" fill="none" stroke="#1b2440" stroke-width="2.5"/>`;
    const X = x+dw+14; s += T(2,cy-58,'Feed','b')+T(2,cy-40,pc(f.z,0)+' '+A0,'s')+T(2,cy+46,th(r.Q)+' kW','b')+T(2,cy+64,'heat in','s')+T(X,y,'Vapour '+pc(r.y),'b')+T(X,y+18,fx(r.V,0)+' kmol/h','s')+T(X,y+dh,'Liquid '+pc(r.x),'b')+T(X,y+dh+18,fx(r.L,0)+' kmol/h','s')+T(2,h-6,`Drum about ${fx(r.H,1)} m tall, ${fx(r.D)} m wide`,'s');
    $('#eq',el).innerHTML = svg(w,h,s,'Flash drum')+key(C[m.b].n,C[m.a].n);
    const v = r.v, lo = Math.min(...v.T)-273.15, hi = Math.max(...v.T)-273.15, pd=(hi-lo)*.07, H=Math.min(480,Math.max(350,w2*.85)), D=axes(w2,H,[0,1],[lo-pd,hi+pd],`Mole % ${A0}`,'Temperature, °C',q=>fx(q*100,0),q=>fx(q,hi-lo<10?1:0)), P=(a,b)=>[D.x(a),D.y(b-273.15)];
    const q = `<path d="M${v.x.map((a,i)=>P(a,v.T[i]).map(n=>fx(n,1)).join(' ')).join('L')}L${v.y.map((a,i)=>P(a,v.T[i]).map(n=>fx(n,1)).join(' ')).reverse().join('L')}Z" fill="#eef2f8"/>`+path(v.x.map((a,i)=>P(a,v.T[i])),'#6a2c91',2.8)+path(v.y.map((a,i)=>P(a,v.T[i])),'#3f6fc4',2.8)+path([P(f.z,lo-pd+273.15),P(f.z,hi+pd+273.15)],'#56607c',1.5,'stroke-dasharray="6 4"')+path([P(r.x,r.T),P(r.y,r.T)],'#f0a500',5)+[[r.x,'#6a2c91'],[r.y,'#3f6fc4'],[f.z,'#1b2440']].map(([a,c])=>`<circle cx="${D.x(a)}" cy="${D.y(r.T-273.15)}" r="6" fill="${c}" stroke="#fff" stroke-width="2"/>`).join('');
    const mx=f.m==='ac'||f.m==='es'?[D.box[0]+D.box[2]-130,D.box[1]+16]:[D.box[0]+D.box[2]-130,D.box[1]+16], L=(y,c,t)=>Ln(mx[0],y-4,mx[0]+22,y-4,c,3)+T(mx[0]+28,y,t,'s');
    $('#dg',el).innerHTML = svg(w2,H,D.g+q+`<rect x="${mx[0]-6}" y="${mx[1]-15}" width="134" height="62" fill="#fff" opacity=".9"/>`+L(mx[1],'#3f6fc4','Dew curve')+L(mx[1]+19,'#6a2c91','Bubble curve')+L(mx[1]+38,'#f0a500','Tie line'),'T-x-y diagram')+`<p class="mut" style="font-size:15px;padding-bottom:10px">Lever rule: the part of the tie line left of the feed is ${pc((f.z-r.x)/(r.y-r.x),0)} of its length, which is the share vaporised.</p>`;
    $('#res',el).innerHTML = res([['Drum temperature',oC(r.T),`feed boils at ${oC(r.Tb)}`],['Vapour purity',pc(r.y),A0],['Liquid purity',pc(1-r.x),low(C[m.b].n)],[C[m.a].n+' recovered',pc(r.rec),'in the vapour'],['Heat needed',th(r.Q)+' kW'],['Relative volatility',fx(r.alpha),'at the drum condition']]);
    const W=wid($('#c1',el)), ps=Array.from({length:49},(_,i)=>.02+.02*i), rr=ps.map(p=>run({psi:p})), A=axes(W,260,[0,1],[0,1],'Share of the feed vaporised, %',`${C[m.a].n}, %`,q=>fx(q*100,0),q=>fx(q*100,0)), B=axes(W,260,[0,1],[0,Math.max(...rr.map(q=>q.Q))*1.05],'Share of the feed vaporised, %','Heat, kW',q=>fx(q*100,0),q=>th(q));
    const at=(K,y)=>`<circle cx="${K.x(f.psi)}" cy="${K.y(y)}" r="7" fill="#f0a500" stroke="#1b2440" stroke-width="2"/>`;
    $('#c1',el).innerHTML=`<h3>Purity against recovery</h3><p>Vaporise more and you recover more, but the vapour gets less pure.</p>`+svg(W,260,A.g+path(rr.map((q,i)=>[A.x(ps[i]),A.y(q.y)]),'#3f6fc4',2.8)+path(rr.map((q,i)=>[A.x(ps[i]),A.y(q.rec)]),'#6a2c91',2.8)+at(A,r.y)+at(A,r.rec)+Ln(W-160,A.box[1]+A.box[3]-34,W-138,A.box[1]+A.box[3]-34,'#3f6fc4',3)+T(W-132,A.box[1]+A.box[3]-30,'Vapour purity','s')+Ln(W-160,A.box[1]+A.box[3]-14,W-138,A.box[1]+A.box[3]-14,'#6a2c91',3)+T(W-132,A.box[1]+A.box[3]-10,'Recovery','s'),'Purity and recovery');
    $('#c2',el).innerHTML=`<h3>Heat needed</h3><p>Latent heat of the vapour plus the small rise from bubble point to drum temperature.</p>`+svg(W,260,B.g+path(rr.map((q,i)=>[B.x(ps[i]),B.y(q.Q)]),'#1b2440',2.8)+at(B,r.Q),'Heat duty');
  };
  $$('[data-m]',el).forEach(b=>b.onclick=()=>{const k=M[b.dataset.m];st.f={m:k.id,P:k.Ps.includes(1.013)?1.013:k.Ps[0],z:k.z,psi:.4};render();}); $$('#P button',el).forEach(b=>b.onclick=()=>{f.P=+b.dataset.v;render();});
  ['psi','z'].forEach(i=>{const k=$('#'+i,el);k.oninput=()=>{f[i]=+k.value;$('#o-'+i,el).textContent=pc(+k.value,0);draw();};}); $('#copy',el).onclick=()=>copy($('#said',el)); ask($('#ask',el),QF); draw(); return draw;
}

/* ---------- compare ---------- */
const PRE = [['Low or high reflux',()=>[dset('bt',{rr:1.05}),dset('bt',{rr:2.5})]],['Low or high pressure',()=>[dset('bt',{P:.5}),dset('bt',{P:3.5})]],['Easy or hard mixture',()=>[dset('bt'),dset('pp')]],['Liquid or vapour feed',()=>[dset('bt',{q:1}),dset('bt',{q:0})]],['Fair or strict purity',()=>[dset('bt',{xD:.95,xB:.05}),dset('bt',{xD:.995,xB:.005})]]];
function compare(el) {
  const R = pins.map(solve), ok = R.map((r,i)=>[r,pins[i],i]).filter(q=>!q[0].bad), nm = i=>'ABCD'[i];
  el.innerHTML = `<div class="chips">${PRE.map((p,i)=>`<button data-p="${i}">${p[0]}</button>`).join('')}</div><p class="note">Pick a ready-made pair, or pin up to four of your own designs from the Distillation tab.</p>
  <div id="sil"></div><div class="tw" style="margin-top:18px"><table id="ct"></table></div><p id="verdict" style="margin-top:20px;font-size:18px"></p>`;
  const w = Math.max(290,el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)*2), h = 400, mH = Math.max(...ok.map(q=>q[0].H)), sc = Math.min(310/mH,40), slot = w/ok.length; let s = nice(0,340/sc,5).filter(v=>v>0).map(v=>Ln(0,h-34-v*sc,w,h-34-v*sc,'#e6eaf2',1)+T(0,h-38-v*sc,v+' m','s')).join('')+Ln(0,h-34,w,h-34,'#1b2440',2);
  ok.forEach(([r,d],j)=>{ const cx = slot*(j+.5), H = r.H*sc, W = Math.max(3,r.dia*sc), i='grad-'+(++cid); s += `<linearGradient id="${i}" x1="0" y1="0" x2="0" y2="1">${Array.from({length:9},(_,k)=>`<stop offset="${k/8}" stop-color="${col(r.st[Math.round(k/8*(r.st.length-1))].x)}"/>`).join('')}</linearGradient><rect x="${cx-W/2}" y="${h-34-H}" width="${W}" height="${H}" rx="${W/2}" fill="url(#${i})" stroke="#1b2440" stroke-width="1.5"/>`+(slot<330?T(cx,h-34-H-26,nm(j),'b','middle')+T(cx,h-34-H-9,fx(r.H,0)+' m','s','middle'):T(cx+W/2+12,h-34-H+16,`${nm(j)}. ${M[d.m].name}`,'b')+T(cx+W/2+12,h-34-H+34,`${fx(r.H,0)} m × ${fx(r.dia)} m`,'s'))+(sc>6?person(cx-W/2-Math.max(10,2*sc),h-34,sc):''); });
  $('#sil',el).innerHTML = svg(w,h,s+T(0,h-10,'Heights and widths share one true scale.'+(sc>6?' The figure beside each column is 1.7 m tall.':''),'s'),'Columns drawn to scale');
  const row=(t,f)=>`<tr><td>${t}</td>${ok.map(q=>`<td>${f(...q)}</td>`).join('')}</tr>`, t1=(r,v)=>v/(r.D*(r.xD*C[r.v.m.a].mw+(1-r.xD)*C[r.v.m.b].mw)*COST.hours/1000);
  $('#ct',el).innerHTML = `<thead><tr><th></th>${ok.map((q,j)=>`<th>${nm(j)}. ${M[q[1].m].name}</th>`).join('')}</tr></thead><tbody>`+row('Pressure, bar',(r,d)=>d.P)+row('Feed composition and q',(r,d)=>pc(d.z,0)+', '+fx(d.q,2))+row('Distillate, bottoms (light component)',r=>pc(r.xD)+', '+pc(r.xB))+row('Reflux ratio',r=>fx(r.R))+row('Equilibrium stages',r=>r.N)+row('Real trays',r=>r.trays)+row('Top and bottom temperature',r=>oC(r.Ttop,0)+', '+oC(r.Tbot,0))+row('Reboiler duty, kW',r=>th(r.Qr))+row('Condenser cooled by',r=>r.cool)+row('Equipment cost',r=>rs(r.cap))+row('Steam and cooling, per year',r=>rs(r.util))+row('Total annual cost',r=>rs(r.tac))+row('Cost per tonne of distillate',r=>'₹'+th(t1(r,r.tac)))+row('',(r,d,i)=>`<button data-o="${i}">Open</button> <button data-x="${i}">Remove</button>`)+'</tbody>';
  if (ok.length>1) { const c = ok.map((q,j)=>[t1(q[0],q[0].tac),j]).sort((a,b)=>a[0]-b[0]), e = c[c.length-1]; $('#verdict',el).innerHTML = `<b>${nm(c[0][1])} is the cheapest per tonne of distillate.</b> ${nm(e[1])} costs ${fx(e[0]/c[0][0],1)} times as much.`; }
  $$('[data-p]',el).forEach(b=>b.onclick=()=>{pins=PRE[+b.dataset.p][1]();savePins();render();}); $$('[data-x]',el).forEach(b=>b.onclick=()=>{pins.splice(+b.dataset.x,1);if(!pins.length)pins=[dset('bt')];savePins();render();}); $$('[data-o]',el).forEach(b=>b.onclick=()=>{st.d=JSON.parse(JSON.stringify(pins[+b.dataset.o]));location.hash='distillation';});
  return () => compare(el);
}

/* ---------- questions: answers are computed, so they always match the page ---------- */
const D = (m,o) => S.design(dIn(dset(m,o)));
const QD = [
 ['Raise the reflux from 1.05 to 2 times the minimum for benzene / toluene. What do you gain, and what do you pay?',()=>st.d=dset('bt',{rr:1.05}),()=>{const a=D('bt',{rr:1.05}),b=D('bt',{rr:2});return `Stages fall from ${a.N} to ${b.N}, so the column is shorter. Reboiler duty rises from ${th(a.Qr)} to ${th(b.Qr)} kW, and that is paid every year. Close to the minimum, stages rise steeply for almost no steam saving. Far above it, steam rises for almost no stage saving. The cheapest point sits between.`;}],
 ['Why does the same benzene / toluene split need more stages at 3.5 bar than at 0.5 bar?',()=>st.d=dset('bt',{P:3.5}),()=>{const a=D('bt',{P:.5}),b=D('bt',{P:3.5});return `It needs ${a.N} stages at 0.5 bar and ${b.N} at 3.5 bar. Higher pressure means higher boiling temperatures, where the two vapour pressures are closer together. The equilibrium curve moves towards the diagonal and each step becomes smaller. The diameter still drops from ${fx(a.dia)} to ${fx(b.dia)} m because the vapour is denser.`;}],
 ['Ask for 90% ethanol from ethanol / water at 1.013 bar. Why does no column work?',()=>st.d=dset('ew',{xD:.9}),()=>`The equilibrium curve meets the diagonal at ${pc(S.vle('ew',1.013).az)} ethanol. Vapour and liquid are identical there, so a stage does nothing. Plants get past it with molecular sieves, an added entrainer or solvent, or two columns at different pressures.`],
 ['Look closely at the ethanol / water diagram. Where does the operating line come nearest to the equilibrium curve, and why does it matter?',()=>{st.d=dset('ew',{rr:1.05});},()=>'It pinches near the top of the curve, not at the feed. This is a tangent pinch. If you find minimum reflux from the feed point alone, as you would for benzene / toluene, the answer comes out too low and the column cannot work.'],
 ['Change the benzene / toluene feed from boiling liquid to dew-point vapour. Which duty falls, and which cost rises?',()=>st.d=dset('bt',{q:0}),()=>{const a=D('bt'),b=D('bt',{q:0});return `Reboiler duty falls from ${th(a.Qr)} to ${th(b.Qr)} kW because the feed already carries vapour. Minimum reflux rises from ${fx(a.Rmin)} to ${fx(b.Rmin)}, so condenser duty rises from ${th(a.Qc)} to ${th(b.Qc)} kW. Somebody also paid to vaporise the feed upstream, and this page does not count that.`;}],
 ['The column is already built. Switch to “Operate it” and raise the reflux. How far can you go?',()=>{const q=D('bt');st.d=dset('bt',{mode:'rate',R:q.R*1.2,fix:{N:q.N,feed:q.feed,D0:q.D,dia:q.dia,H:q.H,trays:q.trays,R0:q.R}});},()=>{const q=D('bt'),f={N:q.N,feed:q.feed,D0:q.D,dia:q.dia,H:q.H,trays:q.trays};let k=1;while(k<2&&S.rate({...dIn(dset('bt')),R:q.R*k},f).flood<1)k+=.01;const e=S.rate({...dIn(dset('bt')),R:q.R*k},f);return `Purity climbs from ${pc(q.xD)} towards ${pc(e.xD,2)}, but vapour flow climbs too. The column floods at a reflux of about ${fx(q.R*k)}, which is ${fx(k)} times the design value. The 80% design margin is what gives you that room.`;}]];
const ab=o=>S.absorber({sol:'acetone',G:100,L:200,yin:.03,T:298.15,P:1.013,N:5,...o}), A0={unit:'abs',sol:'acetone',yin:.03,L:200,T:298.15,Pa:1.013,N:5,sel:1};
const QA = [
 ['Set the water to 150 kmol/h and add stages. Why does acetone recovery stop improving?',()=>Object.assign(st.a,A0,{L:150,N:12}),()=>`The absorption factor is ${fx(ab({L:150}).A)}, below 1. Recovery is ${pc(ab({L:150,N:5}).rec)} with 5 stages and only ${pc(ab({L:150,N:12}).rec)} with 12. The water leaving is already nearly saturated by the incoming gas, so only more water, colder water or higher pressure will help.`],
 ['Which helps more here: cooling from 40 to 10 °C, or raising the pressure from 1 to 3 bar?',()=>Object.assign(st.a,A0,{T:313.15}),()=>{const b=ab({T:313.15}),c=ab({T:283.15}),d=ab({T:313.15,P:3});return `At 40 °C and 1.013 bar, recovery is ${pc(b.rec)}. Cooling to 10 °C gives ${pc(c.rec)}. Compressing to 3 bar at 40 °C gives ${pc(d.rec)}. Both work by lowering the slope m, from ${fx(b.m)} to ${fx(c.m)} or ${fx(d.m)}. Compressing the whole gas stream usually costs far more than chilling the water.`;}],
 ['Why is the operating line above the equilibrium curve in the absorber and below it in the stripper?',()=>Object.assign(st.a,{unit:'str',pair:'aw',S:8,xin:.03,Ps:1.013,Ns:4,sel:1}),()=>'In an absorber the gas must be richer than equilibrium so that solute moves into the liquid. In a stripper the liquid must be richer so that solute moves into the vapour. The side the operating line sits on tells you the direction of transfer.'],
 ['Strip acetone, then ethanol, with the same steam. Which is harder?',()=>Object.assign(st.a,{unit:'str',pair:'ew',S:8,xin:.03,Ps:1.013,Ns:4,sel:1}),()=>{const f=p=>S.stripper({pair:p,L:100,S:8,xin:.03,P:1.013,N:4}),a=f('aw'),e=f('ew');return `Ethanol. With 8 kmol/h of steam and 4 stages, ${pc(a.rec)} of the acetone leaves but only ${pc(e.rec)} of the ethanol. Dilute acetone has a K value near ${fx(a.K,0)}, ethanol near ${fx(e.K,0)}, so ethanol needs several times more steam.`;}]];
const ex=o=>S.extract({F:1000,xf:.3,K:1.5,S:700,N:3,mode:'counter',...o}), E0={xf:.3,K:1.5,S:700,N:3,sel:1};
const QE = [
 ['Same solvent, same three stages. Why does countercurrent beat crossflow?',()=>Object.assign(st.e,E0,{mode:'cross'}),()=>{const r=ex();return `Countercurrent extracts ${pc(r.recC)}, crossflow ${pc(r.recX)}. In countercurrent the freshest solvent meets the leanest water and the richest solvent meets the feed, so there is a driving force everywhere and the solvent leaves loaded. In crossflow the later tanks discard solvent that is almost empty.`;}],
 ['Cut the solvent to 300 kg/h and use 10 countercurrent stages. What is the limit?',()=>Object.assign(st.e,E0,{mode:'counter',S:300,N:10}),()=>{const r=ex({S:300,N:10});return `The extraction factor is ${fx(r.E)}, so recovery cannot pass ${pc(r.E)}. Ten stages reach ${pc(r.rec)}. On the diagram the operating line is steeper than the equilibrium line and the two pinch at the feed end.`;}],
 ['One large washing or several small ones: how much does splitting the solvent help?',()=>Object.assign(st.e,E0,{mode:'cross',N:1}),()=>{const f=n=>pc(ex({mode:'cross',N:n}).rec);return `One washing with 700 kg extracts ${f(1)}. Three washings with a third each extract ${f(3)}, and ten extract ${f(10)}. The limit is ${pc(ex().ceil)}, which is 1 − exp(−E). This is why you wash a separating funnel three times in the lab and rarely more.`;}]];
const fl=o=>S.flash({m:'bh',P:1.013,z:.45,psi:.4,F:100,...o});
const QF = [
 ['Can one flash give you butane that is both pure and well recovered?',()=>st.f={m:'bh',P:1.013,z:.45,psi:.1},()=>{const a=fl({psi:.1}),b=fl({psi:.7});return `No. Vaporising 10% gives ${pc(a.y)} butane but recovers only ${pc(a.rec)}. Vaporising 70% recovers ${pc(b.rec)} at ${pc(b.y)} purity. A single stage always trades one for the other, which is why columns stack many stages.`;}],
 ['Raise the butane / hexane drum from 1.013 to 4 bar at the same share vaporised. What happens to the lens on the diagram?',()=>st.f={m:'bh',P:4,z:.45,psi:.4},()=>{const a=fl(),b=fl({P:4});return `It moves to higher temperature and gets thinner. Vapour purity drops from ${pc(a.y)} to ${pc(b.y)} and relative volatility from ${fx(a.alpha,1)} to ${fx(b.alpha,1)}. The drum also runs at ${oC(b.T,0)} instead of ${oC(a.T,0)}.`;}],
 ['Flash acetone / chloroform with a 34% acetone feed. Why does nothing separate?',()=>st.f={m:'ac',P:1.013,z:.34,psi:.4},()=>`The feed sits at the azeotrope, ${pc(S.vle('ac',1.013).az)} acetone, where the bubble and dew curves touch. Vapour and liquid leave with the same composition. Move the feed either side and the tie line opens again, but the vapour is richer in acetone on one side and richer in chloroform on the other.`]];
function ask(el,Q) {
  el.innerHTML = `<h2>Work it out</h2><p class="mut">Set up each case, predict what will happen, then check. The numbers in the answers come from the same calculation as the page.</p>`+Q.map((q,i)=>`<div class="q"><p>${q[0]}</p><button data-q="${i}">Set this up</button><details data-a="${i}"><summary>Check the answer</summary><p></p></details></div>`).join('');
  $$('[data-q]',el).forEach(b=>b.onclick=()=>{Q[+b.dataset.q][1]();st.zoom='all';render();const y=$('.bench').getBoundingClientRect().top+scrollY-14;scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});});
  $$('[data-a]',el).forEach(d=>d.ontoggle=()=>{if(d.open)$('p',d).innerHTML=Q[+d.dataset.a][2]();});
}

/* ---------- method ---------- */
function method() {
  const ck = [['bt',.5,.99,.01,1.6,24,1115,1129,1.12],['mw',.4,.99,.01,1,19,783,813,.63],['ew',.1,.84,.005,2,32,371,396,.44],['ac',.6,.98,.4,4.8,28,1627,1634,1.21]].map(([m,z,xD,xB,R,...a])=>{const s={m,P:1.013,z,xD,xB,q:1,F:100},r=S.design({...s,rr:R/S.minReflux(s,S.vle(m,1.013))});return `<tr><td>${M[m].name}, R = ${fx(R,1)}</td><td>${r.N} / ${a[0]}</td><td>${th(r.Qr)} / ${th(a[2])}</td><td>${th(r.Qc)} / ${th(a[1])}</td><td>${fx(r.dia)} / ${fx(a[3])}</td></tr>`;}).join('');
  $('#method').innerHTML = `<h2>How the numbers are worked out</h2><div class="mg">
  <div><h3>Equilibrium</h3><p>Vapour pressures use the five-constant equation from Perry's handbook. Liquid non-ideality uses NRTL with the ChemSep parameter set. The two hydrocarbon pairs, propylene / propane and butane / hexane, use the Peng–Robinson equation of state.</p></div>
  <div><h3>Distillation</h3><p>McCabe–Thiele with constant molar overflow, a total condenser and a partial reboiler that counts as a stage. Minimum reflux is found by checking the whole curve, so tangent pinches are caught. Pressure drop over the trays is ignored, which matters for the vacuum column.</p></div>
  <div><h3>Size</h3><p>Diameter comes from the Fair flooding chart at 80% of flooding with 0.6 m tray spacing. Real trays are equilibrium stages divided by an overall efficiency. Height adds 4 m for the top and the sump.</p></div>
  <div><h3>Absorber and stripper</h3><p>The absorber uses y = mx, scaled with vapour pressure from two textbook lines: acetone, m = 2.53 at 300 K and 1 atm (Geankoplis), and ethanol, m = 0.57 at 30 °C and 110 kPa (Seader). Real absorbers warm up, which lowers recovery. The stripper uses the full NRTL curve.</p></div>
  <div><h3>Extraction</h3><p>Water and solvent are treated as completely immiscible, and K as constant. Real systems need a ternary diagram once the solute makes the two phases dissolve in each other.</p></div>
  <div><h3>Diffusion</h3><p>Diffusivity in air comes from the Fuller equation. The tube uses the exact stagnant-film result, and the slab uses the series solution of Fick's second law. Air movement inside the tube is ignored.</p></div>
  <div><h3>Drying</h3><p>Heat transfer to the tray uses h = 14.3 G<sup>0.8</sup> for air flowing along the surface. The falling rate is taken as a straight line down to the equilibrium moisture. Real solids need a measured drying curve.</p></div>
  <div><h3>Leaching</h3><p>All the oil dissolves, the solid is inert, and it holds the same weight of solution in every stage. If solids drain differently as the oil changes, use a Ponchon-type diagram instead.</p></div>
  <div><h3>Crystallisation</h3><p>Solubilities are handbook values every 10 °C, with straight lines between. Yield is a salt and water balance, including water of crystallisation. Size uses the ideal mixed-suspension model with constant growth.</p></div>
  <div><h3>Membranes</h3><p>Both units are treated as fully mixed. Reverse osmosis uses the solution–diffusion model, 0.79 bar of osmotic pressure per g/L of salt, and film theory at the wall. Gas permeabilities are typical polysulfone values.</p></div>
  <div><h3>Adsorption and desorption</h3><p>Plug flow, a Langmuir isotherm and a linear driving force, solved over 90 slices of a bed with 450 kg/m³ bulk density. Desorption lowers only the affinity.</p></div>
  <div><h3>Distillation cost</h3><p>Equipment cost uses the Luyben column and exchanger correlations. The prices below are teaching assumptions, not quotations. Use them to compare designs, never as an estimate for a real plant.</p></div></div>
  <h3>Change the cost assumptions</h3><div class="cost">${[['steam','Low-pressure steam, ₹ per tonne',100,20000],['cw','Cooling water, ₹ per GJ',1,1000],['fx','Rupees per US dollar',40,200],['esc','Cost index multiplier on the base correlation',.5,4],['eff','Overall tray efficiency, fraction',.3,1],['years','Payback period, years',1,15]].map(([k,t,a,b])=>`<label>${t}<input type="number" data-c="${k}" value="${COST[k]}" min="${a}" max="${b}" step="any"></label>`).join('')}</div>
  <h3 style="margin-top:22px">How close is it to a rigorous simulator?</h3><p style="margin:6px 0 10px">The second number in each pair is the Aspen Plus V15 result shown on Angel Mora's page for the same split at 1.01 bar. The differences come from constant molar overflow, different NRTL parameters and different sizing rules. A process simulator should be your tool for real design work.</p>
  <div class="tw"><table><thead><tr><th>This page / Aspen Plus</th><th>Stages</th><th>Reboiler, kW</th><th>Condenser, kW</th><th>Diameter, m</th></tr></thead><tbody>${ck}</tbody></table></div>`;
  $$('[data-c]').forEach(i=>i.onchange=()=>{let v=parseFloat(i.value);if(!isFinite(v))v=COST[i.dataset.c];v=Math.max(+i.min,Math.min(+i.max,v));i.value=v;COST[i.dataset.c]=v;if(redraw)redraw();});
}

/* ---------- routing ---------- */
let redraw = null; const VIEW = {distillation,absorption,extraction,flash:flashTab,compare};
LAB = window.LAB_TABS({st,$,$$,fx,pc,oC,th,low,T,Ln,path,pipe,axes,svg,clip,col,wid,rng,seg,plain,res,ask,key,copy,render:()=>render()}); Object.assign(VIEW,LAB.views); TABS = [...TABS,...LAB.tabs];
function render() { drop3d(); $('#tabs').innerHTML = TABS.map(([k,t])=>`<a href="#${k}" ${k===st.tab?'aria-current="page"':''}>${t}</a>`).join(''); const m = $('#main'), n = m.cloneNode(false); m.replaceWith(n); redraw = VIEW[st.tab](n); }
addEventListener('hashchange',()=>{readHash();render();}); let rz, lw = innerWidth; addEventListener('resize',()=>{if(innerWidth===lw)return;lw=innerWidth;clearTimeout(rz);rz=setTimeout(()=>redraw&&redraw(),120);});
readHash(); render(); method(); document.fonts&&document.fonts.ready.then(()=>redraw&&redraw());
})();
