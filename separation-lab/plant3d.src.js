/* 3D plant, true to scale. Built into plant3d.js with: esbuild plant3d.src.js --bundle --minify --format=esm --outfile=plant3d.js */
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
export function mount(host, spec) {
  const ren = new T.WebGLRenderer({antialias:true}); ren.setPixelRatio(Math.min(2,devicePixelRatio)); host.appendChild(ren.domElement);
  const sc = new T.Scene(); sc.background = new T.Color('#eef2f8'); const cam = new T.PerspectiveCamera(35,1,.1,3000), oc = new OrbitControls(cam,ren.domElement); oc.maxPolarAngle = Math.PI*.495; oc.enablePan = true;
  sc.add(new T.HemisphereLight('#ffffff','#aab4c8',2.4)); const sun = new T.DirectionalLight('#ffffff',2.2); sun.position.set(30,60,40); sc.add(sun);
  let g = new T.Group(), key = '', trays = [], ring; sc.add(g);
  const mat = (c,o={}) => new T.MeshStandardMaterial({color:c,roughness:.5,metalness:.15,...o}), mesh = (geo,m,x,y,z) => { const k = new T.Mesh(geo,m); k.position.set(x,y,z); g.add(k); return k; };
  const pipe = (pts,r,c) => { for (let i = 1; i < pts.length; i++) { const a = new T.Vector3(...pts[i-1]), b = new T.Vector3(...pts[i]), d = b.clone().sub(a), k = mesh(new T.CylinderGeometry(r,r,d.length(),12),mat(c),...a.clone().add(b).multiplyScalar(.5).toArray()); k.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()); mesh(new T.SphereGeometry(r,12,8),mat(c),...pts[i]); } };
  const clear = () => { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); g.clear(); trays = []; };
  function build(s) {
    clear(); const {H,D} = s, R = D/2, n = s.cols.length, base = 1.5, top = base+H, y = i => top-2-(H-4)*(i+.5)/n, pr = Math.max(.06,Math.min(.18,D*.08)), off = R+Math.max(3,D*1.6), steel = '#8c98b0';
    mesh(new T.CylinderGeometry(R,R,H,40,1,true),mat('#c9d6ea',{transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false}),0,base+H/2,0);
    [[top,0],[base,Math.PI]].forEach(([yy,rx]) => { const c = mesh(new T.SphereGeometry(R,32,12,0,Math.PI*2,0,Math.PI/2),mat(steel),0,yy,0); c.scale.y = .5; c.rotation.x = rx; });
    mesh(new T.CylinderGeometry(R*1.02,R*1.1,base,32,1,true),mat('#56607c',{side:T.DoubleSide}),0,base/2,0);
    const th = Math.min(.25,(H-4)/n*.45); for (let i = 0; i < n; i++) trays.push(mesh(new T.CylinderGeometry(R*.96,R*.96,th,32),mat(s.cols[i]),0,y(i),0));
    mesh(new T.CylinderGeometry(R*.97,R*.97,1.4,32),mat(s.bot),0,base+.7,0);
    ring = mesh(new T.TorusGeometry(R*1.12,Math.max(.07,D*.05),10,40),mat('#f0a500',{emissive:'#7a5200'}),0,0,0); ring.rotation.x = Math.PI/2;
    /* overhead: condenser above the reflux drum on a rack */
    const dy = Math.min(top-1.5,Math.max(5,H*.42)), L = Math.max(2,D*1.6), rr = Math.max(.35,D*.28), hx = (yy,c) => { const k = mesh(new T.CylinderGeometry(rr,rr,L,24),mat(c),off+L/2,yy,0); k.rotation.z = Math.PI/2; };
    hx(dy+2.2,'#3f6fc4'); hx(dy,s.dist); pipe([[0,top+R*.45,0],[0,top+R*.45+1,0],[off+L*.5,top+R*.45+1,0],[off+L*.5,dy+2.2,0]],pr,steel); pipe([[off+L*.5,dy+2.2,0],[off+L*.5,dy,0]],pr*.8,s.dist); pipe([[off,dy,0],[off-1,dy,0],[off-1,Math.max(dy,y(0)),0],[R,Math.max(dy,y(0)),0]],pr*.7,s.dist); pipe([[off+L,dy,0],[off+L+2.5,dy,0],[off+L+2.5,.5,0],[off+L+6,.5,0]],pr*.8,s.dist);
    [[off+.3,-1],[off+.3,1],[off+L-.3,-1],[off+L-.3,1]].forEach(([x,z]) => mesh(new T.BoxGeometry(.18,dy-rr,.18),mat('#56607c'),x,(dy-rr)/2,z*rr)); mesh(new T.BoxGeometry(L+.6,.14,rr*2+.5),mat('#56607c'),off+L/2,dy-rr,0);
    /* reboiler on the other side in z */
    const ry = base+.9, z0 = off; const rb = mesh(new T.CylinderGeometry(rr*1.15,rr*1.15,L,24),mat('#a3251c'),0,ry,z0+L/2); rb.rotation.x = Math.PI/2; pipe([[0,base+.3,R],[0,base+.3,z0+L*.3],[0,ry,z0+L*.3]],pr*.8,s.bot); pipe([[0,ry,z0+L*.7],[0,ry+rr+1.2,z0+L*.7],[0,ry+rr+1.2,R]],pr,steel); pipe([[0,ry,z0+L],[0,ry,z0+L+1],[0,.5,z0+L+1],[0,.5,z0+L+5]],pr*.8,s.bot);
    const fy = top-2-(H-4)*s.feed; pipe([[-R,fy,0],[-R-2,fy,0],[-R-2,.5,0],[-R-7,.5,0]],pr*.8,s.fcol);
    /* 1.7 m person */
    const px = off*.75, pz = off*.75; mesh(new T.CapsuleGeometry(.22,.95,6,12),mat('#1b2440'),px,.72,pz); mesh(new T.SphereGeometry(.15,16,12),mat('#e2b08c'),px,1.55,pz);
    const ext = Math.max(40,H*1.2), gr = new T.GridHelper(ext*2,Math.round(ext/2.5),'#b9c2d6','#d3d9e6'); g.add(gr);
  }
  const fit = s => { const dist = Math.max(s.H*1.5,20)/Math.tan(17.5*Math.PI/180)/2*Math.max(1,1/cam.aspect*.8), c = s.H*.5+1; oc.target.set(1.5,c,1.5); cam.position.set(dist*.72,c+dist*.2,dist*.72); oc.update(); };
  const draw = () => ren.render(sc,cam); oc.addEventListener('change',draw);
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w) return; ren.setSize(w,h); cam.aspect = w/h; cam.updateProjectionMatrix(); draw(); };
  const ro = new ResizeObserver(size); let lastH = 0;
  function update(s) { const k = JSON.stringify({...s,sel:0}); if (k !== key) { key = k; build(s); if (Math.abs(s.H-lastH) > lastH*.35) { lastH = s.H; fit(s); } } const t = trays[s.sel-1]; if (t) ring.position.y = t.position.y; draw(); }
  size(); update(spec); ro.observe(host);
  return {host,update,dispose(){ ro.disconnect(); oc.dispose(); clear(); ren.dispose(); ren.forceContextLoss(); ren.domElement.remove(); }};
}
