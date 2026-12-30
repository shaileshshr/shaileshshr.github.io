/* The opening game: you are the controller of a shower */
window.SHOWER = (el,calm) => {
'use strict';
const K = window.KIT, $ = q => el.querySelector(q), want = 38, dt = .05;
el.innerHTML = `<div class="sh-pic" id="sh-pic"></div><p class="sh-say" id="sh-say" role="status"></p>
<label class="sh-tap"><span>Hot tap</span><output id="sh-u"></output><input id="sh-tap" type="range" min="0" max="100" value="30"></label>
<div class="sh-btn"><button id="sh-cold">Someone opens another tap</button><button id="sh-auto" aria-pressed="false">Let a controller do it</button></div>`;
let u = 30, T = 28.5, dist = 0, auto = false, I = 0, q = Array(40).fill(30), hist = [], t = 0, acc = 0, last = 0, ph = 0, raf = 0, vis = true, said = '', tick = 0, moved = false;
const tap = $('#sh-tap');
const step = () => { if (auto) { const e = want-T; I = K.cl(I+.5*e*dt/1.6,0,100); u = K.cl(I+.45*e,0,100); } q.push(u); const d = q.shift(); T += dt*((15+.45*d+dist)-T)/1; t += dt; if (++tick%4===0) { hist.push(T); if (hist.length>150) hist.shift(); } };
function face(c) { const x = 232, y = 158, col = c<0?K.mix([244,196,160],[138,176,214],-c):K.mix([244,196,160],[226,96,70],c), sx = Math.abs(c)>.55&&!calm?Math.sin(ph*34)*1.6*Math.abs(c):0;
 const ink = '#22304a', ey = Math.abs(c)<.3?`<path d="M-15 -4q5 -7 10 0M5 -4q5 -7 10 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`:`<circle cx="-10" cy="-4" r="3.6" fill="${ink}"/><circle cx="10" cy="-4" r="3.6" fill="${ink}"/>`;
 const mo = Math.abs(c)<.3?'<path d="M-11 9q11 12 22 0" ':c<0?'<path d="M-12 13l5 -5l5 5l5 -5l5 5l5 -5" ':'<path d="M-8 15q8 -12 16 0z" ';
 return `<g transform="translate(${x+sx} ${y})"><path d="M-46 88V66q0 -28 46 -28t46 28V88Z" fill="${col}"/><circle r="35" fill="${col}"/><path d="M-36 -4q-2 -34 36 -34t36 34q-14 -20 -36 -20t-36 20Z" fill="#2b2f45"/>${ey}${mo}fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
function draw() {
 const c = K.cl((T-want)/9,-1,1), col = K.mix([72,150,222],[232,86,52],(T-22)/30); let s = '';
 s += K.pipe([[20,66],[150,66],[150,26],[232,26],[232,48]],u/100,ph,'#e4572e',false)+K.pipe([[440,66],[314,66],[314,26],[232,26]],.55,ph,'#3b8fd9',false);
 s += K.valve(84,66,u)+K.T(20,98,'Hot','b')+K.T(440,98,'Cold','b','end')+`<path d="M192 62q40 -26 80 0Z" fill="var(--metal)"/>`;
 s += face(c);
 for (let i = 0; i < 26; i++) { const y = ((i*47+ (calm?0:ph*210))%172), x = 198+(i*29%70)+(i%2?1:-1)*y*.09; s += `<line x1="${x.toFixed(1)}" y1="${(66+y).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(76+y).toFixed(1)}" stroke="${col}" stroke-width="3" stroke-linecap="round" opacity=".8"/>`; }
 s += `<path d="M104 226H360q-4 52 -46 52H150q-42 0 -46 -52Z" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><path d="M94 226H370" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/>`+K.T(232,258,T.toFixed(0)+' °C','big','middle');
 $('#sh-pic').innerHTML = K.board(s,'A person in a shower whose water is '+(c<-.3?'too cold':c>.3?'too hot':'just right'),'',286);
 $('#sh-u').textContent = Math.round(u)+'% open'; if (auto) tap.value = u;
 const w = auto?(Math.abs(T-want)<2?'The controller holds it. Disturb it and watch the hot tap move by itself.':'The controller sees the error and moves the tap. You do nothing.'):Math.abs(T-want)<2?(moved?'Just right. You measured, compared and corrected. That is feedback control.':'Just right.'):T<want?'Too cold. Open the hot tap, then wait: the water needs 2 seconds to arrive.':'Too hot. Close the tap a little, and be patient.';
 if (w!==said) { said = w; $('#sh-say').textContent = w; } }
const loop = n => { const d = Math.min(.1,(n-last)/1000||0); last = n; ph += d; acc += d; while (acc>=dt) { step(); acc -= dt; } draw(); raf = vis&&el.isConnected&&!document.hidden?requestAnimationFrame(loop):0; };
const run = () => { if (!raf&&el.isConnected) { last = performance.now(); raf = requestAnimationFrame(loop); } };
tap.oninput = () => { if (auto) { auto = false; $('#sh-auto').setAttribute('aria-pressed',false); $('#sh-auto').textContent = 'Let a controller do it'; } moved = true; u = +tap.value; };
$('#sh-cold').onclick = () => { dist = dist?0:-8; $('#sh-cold').textContent = dist?'They close it again':'Someone opens another tap'; };
$('#sh-auto').onclick = e => { auto = !auto; I = u-.45*(want-T); e.target.setAttribute('aria-pressed',auto); e.target.textContent = auto?'I will do it myself':'Let a controller do it'; };
new IntersectionObserver(e=>{ vis = e[0].isIntersecting; if (vis) run(); }).observe(el); document.addEventListener('visibilitychange',()=>{ if (!document.hidden&&vis) run(); }); draw(); run();
};
