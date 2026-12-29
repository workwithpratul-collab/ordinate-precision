// A block of aluminium under a cutter that follows a finger. Nothing here is a film: every pass is cut as it happens.
import * as THREE from "three";
import { LIGHT } from "./light.glsl.js";
import { part, W, H, DEEP } from "./part.js";

export const R = 6; // cutter radius, mm
const K = 7; // cut map, points per mm

/** @param {string} v @param {string} f @param {Record<string, any>} u @param {object} [more] */
const paint = (v, f, u, more) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.fromEntries(
      Object.entries(u).map(([k, value]) => [k, value?.isShared ? value : { value }]),
    ),
    vertexShader: v,
    fragmentShader: f,
    ...more,
  });

export class Mill {
  /** @param {THREE.WebGLRenderer} gl */
  constructor(gl) {
    this.gl = gl;
    this.scene = new THREE.Scene();
    // The same eye as the last picture of the film: 42 mm lens, picture twice as tall as wide.
    this.cam = new THREE.PerspectiveCamera((Math.atan(18 / 42) * 360) / Math.PI, 0.5, 20, 4000);
    this.cam.up.set(0, 0, 1);
    this.cam.position.set(0, -250, 350);
    this.cam.lookAt(0, 6, -20);
    this.now = 0;
    this.at = new THREE.Vector3(0, 0, 60); // the tip of the cutter
    this.want = new THREE.Vector3(0, 0, 60);
    this.path = 0;
    this.done = 0;
    this.speed = 0;
    this.cutting = 0;
    this.away = false; // the tool has left
    const map = part();
    this.map = map;
    const t = new THREE.CanvasTexture(map);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    this.goal = t;
    // coarse copy to count what is left
    this.left = new Uint8Array(75 * 50).fill(1);
    const m = /** @type {CanvasRenderingContext2D} */ (map.getContext("2d")).getImageData(
      0,
      0,
      map.width,
      map.height,
    ).data;
    this.depth = (/** @type {number} */ x, /** @type {number} */ y) => {
      const i = Math.min(map.width - 1, Math.max(0, Math.round((x / W + 0.5) * map.width)));
      const j = Math.min(map.height - 1, Math.max(0, Math.round((0.5 - y / H) * map.height)));
      return (1 - m[(j * map.width + i) * 4] / 255) * DEEP;
    };
    this.cuts();
    this.block();
    this.tool();
    this.bits();
  }

  /** The map of what has been cut: r = cut or not, g = how far the cutter had travelled, b = when. */
  cuts() {
    this.rt = new THREE.WebGLRenderTarget(W * K, H * K, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    this.flat = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1);
    this.N = 260;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.spots = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4);
    g.setAttribute("spot", this.spots);
    g.instanceCount = 0;
    this.stamps = new THREE.Mesh(
      g,
      paint(
        `in vec4 spot; out vec2 q; out vec2 s; void main(){ q = position.xy*${R + 0.4}; s = spot.zw; gl_Position = projectionMatrix*vec4(position.xy*${R + 0.4}+spot.xy,0.,1.); }`,
        `precision highp float; in vec2 q; in vec2 s; out vec4 o; void main(){ float d = length(q); if (d > ${R}.0) discard; o = vec4(1., s.x, s.y, 1.); }`,
        {},
        { depthTest: false, depthWrite: false },
      ),
    );
    this.stamps.frustumCulled = false;
    this.pad = new THREE.Scene();
    this.pad.add(this.stamps);
    const old = this.gl.getRenderTarget();
    this.gl.setRenderTarget(this.rt);
    this.gl.setClearColor(0x000000, 0);
    this.gl.clear();
    this.gl.setRenderTarget(old);
    /** @type {number[][]} */
    this.queue = [];
  }

  block() {
    const u = {
      goal: this.goal,
      cut: this.rt?.texture,
      now: 0,
      tip: this.at,
      wet: 0,
      show: 1,
      px: new THREE.Vector2(1 / (W * K), 1 / (H * K)),
      rinse: 0,
      free: 0,
    };
    const GET = `
uniform sampler2D goal, cut; uniform vec2 px;
float deep(vec2 u){ return (1.-textureLod(goal,u,0.).r)*${DEEP}.0; }
float dug(vec2 u){ return textureLod(cut,u,0.).r; }`;
    const VS = `
out vec3 at0; flat out float front; flat out vec3 face;
void main(){ at0 = position; face = normal; front = abs(normal.z) > .5 ? 0. : 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
    const FS = `
precision highp float;
${GET}
${LIGHT}
in vec3 at0; flat in float front; flat in vec3 face; out vec4 o; uniform mat4 vp;
uniform float now, wet, show, rinse, free; uniform vec3 tip;
float hash(vec2 q){ return fract(sin(dot(q, vec2(41.3,289.1)))*43758.5453); }
float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float zed(vec2 q){ return -deep(q)*smoothstep(.25,.75,dug(q)); }
vec2 at(vec2 q){ return q/vec2(150.,100.)+.5; }
float under(vec2 q){ return -deep(at(q))*smoothstep(.42,.58,dug(at(q))); }
void main(){
  // walk along the line of sight until it meets the metal
  vec3 eye = normalize(at0-cameraPosition), p = at0; float top = under(p.xy);
  if (p.z > top+.02) {
    float span = min((p.z+15.)/max(-eye.z,.05), 60.), step_ = span/34.; vec3 a = p, b = p; bool hit = false;
    for (int i=0;i<34;i++){ b = a+eye*step_; if (abs(b.x) > 75. || abs(b.y) > 50.) break; if (b.z < under(b.xy)) { hit = true; break; } a = b; }
    if (!hit) discard;
    for (int i=0;i<7;i++){ vec3 m = (a+b)*.5; if (m.z < under(m.xy)) b = m; else a = m; }
    p = b;
  } else if (front > .5) {
    if (free > 0.) discard;
    vec3 n = normalize(face+vec3((fract(sin(floor(p.z*9.)*12.9)*437.)-.5)*.05, 0., (fract(sin(floor(p.z*9.)*78.2)*437.)-.5)*.12)); vec3 r = reflect(eye,n);
    vec3 c = (room(p,r,.3)+room(p,normalize(r+vec3(.3,0.,0.)),.4)+room(p,normalize(r-vec3(.3,0.,0.)),.4))/3.*2.3+.10;
    c *= mix(.35,1.,smoothstep(-31.,-20.,p.z)); o = vec4(tone(c*show),1.); gl_FragDepth = gl_FragCoord.z; return;
  }
  if (p.z < -14. && length(p.xy) > (1.-free)*100.) discard; // the last cut sets the part free
  vec4 clip = vp*vec4(p,1.); gl_FragDepth = clip.z/clip.w*.5+.5;
  vec2 u = at(p.xy);
  vec4 c = textureLod(cut, u, 0.);
  float is = max(smoothstep(.35,.65,c.r), smoothstep(-.05,-.2,p.z)); c.b = mix(c.b, now-9., step(c.r,.35));
  vec2 e = px*1.1;
  float mm = ${K}.0;
  // the shape itself
  vec3 n = normalize(vec3((zed(u-vec2(e.x,0.))-zed(u+vec2(e.x,0.)))*mm/2.2, (zed(u-vec2(0.,e.y))-zed(u+vec2(0.,e.y)))*mm/2.2, 1.));
  float wall = 1.-smoothstep(.55,.93,n.z);
  // the arcs every cutter leaves: lines of equal travel
  vec2 g = vec2(textureLod(cut,u+vec2(px.x,0.),0.).g-textureLod(cut,u-vec2(px.x,0.),0.).g, textureLod(cut,u+vec2(0.,px.y),0.).g-textureLod(cut,u-vec2(0.,px.y),0.).g);
  float gl = length(g); vec2 dir = gl > 1e-4 && gl < 9. ? g/gl : vec2(0.);
  float calm = is*(1.-wall);
  float ring = sin(c.g*6.2831/.95), fine = sin(c.g*6.2831/.31);
  n.xy += dir*(ring*.050+fine*.022)*calm*(1.-.62*free);
  // blue dye, brushed on by hand
  float brush = noise(p.xy*vec2(.05,.9)+3.)*.6+noise(p.xy*vec2(.12,2.6))*.4;
  if (is < .5) n.xy += (vec2(noise(p.xy*2.1),noise(p.xy*2.1+9.))-.5)*.05;
  // coolant
  float age = now-c.b, near = length(p.xy-tip.xy);
  float w = wet*max(exp(-near*near/900.), is*exp(-age*.32))*(1.-wall*.6)+rinse;
  vec2 fl = p.xy*.22+vec2(0.,now*1.6);
  vec2 rip = vec2(noise(fl*1.7+now*1.1)-noise(fl*1.7+vec2(.35,0.)+now*1.1), noise(fl*1.7+now*1.1)-noise(fl*1.7+vec2(0.,.35)+now*1.1));
  n.xy += rip*clamp(w,0.,1.)*.55;
  n = normalize(n);
  vec3 v = normalize(cameraPosition-p), r = reflect(-v, n);
  float ndv = max(dot(n,v),0.);
  // how open the spot is to the light
  float oc = 0.; float z0 = p.z;
  for (int i=0;i<10;i++){ float a = float(i)*2.4, d = 1.2+float(i)*.62; vec2 q = u+vec2(cos(a),sin(a))*d/vec2(${W}.,${H}.); oc += clamp((zed(q)-z0)/(d*1.15),0.,1.); }
  float ao = 1.-oc*.082;
  float tool = 1.-.55*exp(-pow(near/9.,2.))*step(tip.z, 12.);
  // metal: the light stretched across the cutter's arcs
  vec3 m = vec3(0.); float s = mix(.17,.07,free);
  for (int i=-2;i<=2;i++){ vec3 rr = normalize(r+vec3(dir,0.)*float(i)*.11*calm); m += room(p, rr, s); }
  m *= .2*vec3(.95,.96,.97)*1.75;
  m = mix(m, m*.62, wall*.35);
  // dye
  vec3 base = mix(vec3(.003,.022,.23), vec3(.005,.050,.42), brush);
  float fr = .04+.96*pow(1.-ndv,5.);
  vec3 dif = room(p, normalize(n+vec3(0.,-.2,.3)), 1.)*1.6+.30;
  vec3 dye = base*dif*1.9+room(p,r,.12+.1*brush)*fr*.9;
  vec3 col = mix(dye, m, is);
  col = mix(col, col*.93+room(p, r, .03)*(.03+.5*pow(1.-ndv,4.)), clamp(w,0.,1.));
  float burr = is*(1.-is)*4.; col += burr*.10;
  col = mix(col, col*col*2.6+col*.25, .7*free); // under one light, once it is free
  col *= ao*tool*show;
  o = vec4(tone(col), 1.);
}`;
    const g = new THREE.BoxGeometry(W, H, 31);
    g.translate(0, 0, -15.5);
    this.vp = new THREE.Matrix4();
    this.top = new THREE.Mesh(g, paint(VS, FS, { ...u, vp: this.vp }));
    this.top.frustumCulled = false;
    this.top.onBeforeRender = () =>
      this.vp?.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    this.scene.add(this.top);
    this.u = this.top.material.uniforms;
  }

  tool() {
    this.hand = new THREE.Group();
    const steel = (/** @type {number[]} */ c, /** @type {number} */ s) =>
      paint(
        `out vec3 p; out vec3 n; void main(){ vec4 w = modelMatrix*vec4(position,1.); p = w.xyz; n = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
        `precision highp float; ${LIGHT} in vec3 p; in vec3 n; out vec4 o; uniform vec3 tint; uniform float s, show;
         void main(){ vec3 m = normalize(n), v = normalize(cameraPosition-p); vec3 r = reflect(-v,m); vec3 c = room(p,r,s)*tint; c += room(p,m,1.)*tint*.35; float a = atan(m.x,-m.y); c += tint*(2.6*bar(a,-1.0,-.74,.07)+.55*bar(a,-.62,-.1,.25)+1.1*bar(a,.86,1.12,.12)); c = max(c, vec3(.055)*tint); c *= .82+.18*max(dot(m,v),0.); o = vec4(tone(c*show),1.); }`,
        { tint: new THREE.Vector3(...c), s, show: 1 },
      );
    const turn = (/** @type {number[][]} */ prof, /** @type {THREE.Material} */ m) => {
      const o = new THREE.Mesh(
        new THREE.LatheGeometry(
          prof.map(([r, z]) => new THREE.Vector2(r, z)),
          64,
        ),
        m,
      );
      o.rotation.x = Math.PI / 2;
      this.hand?.add(o);
      return o;
    };
    const dark = steel([0.62, 0.63, 0.65], 0.07);
    turn(
      [
        [6.05, 50],
        [8.2, 50],
        [9.2, 51.2],
        [11.2, 122],
        [12.4, 123.4],
        [12.4, 131],
        [17, 132.5],
        [17, 143],
        [15.4, 144],
        [15.4, 149],
        [17, 150],
        [17, 161],
        [14, 163],
        [14, 420],
      ],
      dark,
    );
    // the cutter turns too fast to see its edges, only a shimmer
    this.edge = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 51, 48, 1, true),
      paint(
        `out vec3 p; out vec3 n; out float h; void main(){ vec4 w = modelMatrix*vec4(position,1.); h = position.y+25.5; p = w.xyz; n = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
        `precision highp float; ${LIGHT} in vec3 p; in vec3 n; in float h; out vec4 o; uniform float now, show;
         void main(){ vec3 m = normalize(n), v = normalize(cameraPosition-p); vec3 r = reflect(-v,m); float a = atan(m.y,m.x);
         float tw = sin(a*3.+h*.62-now*61.)*.5+.5; float cutp = 1.-smoothstep(29.,32.,h);
         vec3 g = room(p,r,.22)*vec3(.80,.56,.26)+room(p,m,1.)*vec3(.5,.34,.14)*.25;
         vec3 st = room(p,r,.12)*vec3(.62,.63,.65);
         vec3 c = mix(st, g*mix(.55,1.15,tw), cutp); float f = max(dot(m,v),0.); o = vec4(tone(c*show), mix(1., mix(.62,.95,f), cutp)); }`,
        { now: 0, show: 1 },
        { transparent: true },
      ),
    );
    this.edge.rotation.x = Math.PI / 2;
    this.edge.position.z = 25.5;
    this.hand.add(this.edge);
    this.scene.add(this.hand);
  }

  /** Chips and coolant. */
  bits() {
    const N = 190;
    this.chipN = N;
    const g = new THREE.InstancedBufferGeometry();
    // a curl: a short strip rolled a little more than half round
    const n = 9;
    const v = [];
    const ix = [];
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * 4.1;
      const r = 1 - i * 0.045;
      v.push(
        Math.cos(a) * r,
        Math.sin(a) * r,
        -0.55 - i * 0.05,
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.55 - i * 0.05,
      );
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.cp = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.cr = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    g.setAttribute("a", this.cp);
    g.setAttribute("b", this.cr);
    this.chips = Array.from({ length: N }, () => ({
      p: [0, 0, -999],
      v: [0, 0, 0],
      s: 0,
      t: 0,
      w: [0, 0, 0],
      still: true,
      blue: 0,
    }));
    this.next = 0;
    this.curls = new THREE.Mesh(
      g,
      paint(
        `in vec4 a; in vec4 b; out vec3 p; out vec3 n; out float bl;
         mat3 rot(vec3 e){ vec3 s = sin(e), c = cos(e); return mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y); }
         void main(){ mat3 m = rot(b.xyz); p = m*position*a.w+a.xyz; n = m*normal; bl = b.w; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
        `precision highp float; ${LIGHT} in vec3 p; in vec3 n; in float bl; out vec4 o; uniform float show;
         void main(){ vec3 v = normalize(cameraPosition-p), m = normalize(n); if (dot(m,v) < 0.) m = -m; vec3 r = reflect(-v,m); vec3 c = room(p,r,.12)*vec3(.95,.955,.97)+.05; if (bl > .5 && !gl_FrontFacing) c = vec3(.01,.06,.5)*(room(p,m,1.)*2.+.3); o = vec4(tone(c*show),1.); }`,
        { show: 1 },
        { side: THREE.DoubleSide },
      ),
    );
    this.curls.frustumCulled = false;
    this.scene.add(this.curls);
    // two thin streams of coolant
    this.jets = [-1, 1].map((s) => {
      const j = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1, 1, 24),
        paint(
          `uniform vec3 from, to; uniform float now; out vec2 q; void main(){ q = uv; float t = 1.-uv.y; vec3 c = mix(from,to,t); c.z += t*(1.-t)*9.; vec3 d = normalize(to-from), v = normalize(cameraPosition-c), x = normalize(cross(d,v)); float w = mix(.95,1.7,t)*(1.+.22*sin(t*24.-now*70.)); gl_Position = projectionMatrix*viewMatrix*vec4(c+x*position.x*2.*w,1.); }`,
          `precision highp float; in vec2 q; out vec4 o; uniform float now, on; void main(){ float x = abs(q.x-.5)*2.; float e = smoothstep(.45,.85,x)*(1.-smoothstep(.9,1.,x)); float c = exp(-pow((q.x-.36)*11.,2.)); float br = .8+.2*sin(q.y*70.+now*90.); o = vec4(vec3(.80,.88,.93)*br, (e*.42+c*.8+.13)*on*(1.-smoothstep(.97,1.,x))); }`,
          { from: new THREE.Vector3(s * 46, -20, 118), to: new THREE.Vector3(), now: 0, on: 0 },
          { transparent: true, depthWrite: false },
        ),
      );
      j.frustumCulled = false;
      j.userData.s = s;
      this.scene.add(j);
      return j;
    });
  }

  /** Cuts whatever is left in one go: the last pass. */
  rest() {
    for (let y = -50; y <= 50; y += 5)
      for (let x = -76; x <= 76; x += 0.95)
        this.queue?.push([x, y, (this.path += 0.95) % 57, this.now + 2]);
    this.done = 1;
    this.left?.fill(0);
  }
  /** A new block. */
  fresh() {
    const old = this.gl.getRenderTarget();
    this.gl.setRenderTarget(this.rt || null);
    this.gl.setClearColor(0x000000, 0);
    this.gl.clear();
    this.gl.setRenderTarget(old);
    this.left?.fill(1);
    this.done = 0;
    this.queue = [];
    this.away = false;
  }
  /** Walks the eye around the part. @param {number} a angle @param {number} low 0 as cut, 1 lower and closer */
  look(a, low) {
    const d = 250 + low * 88;
    this.cam.position.set(Math.sin(a) * d, -Math.cos(a) * d, 350 - low * 66);
    this.cam.lookAt(0, 6 * (1 - low), -20 - low * 12);
    this.cam.updateMatrixWorld();
    if (this.u)
      ((this.u.free.value = Math.max(0, Math.min(1, (low - 0.35) / 0.5))),
        (this.u.show.value = 1 + low * 0.4));
  }
  /** @param {number} dt @param {boolean} down is a finger moving the cutter */
  step(dt, down) {
    this.now += dt;
    const a = this.at;
    const from = a.clone();
    // the machine has weight: it follows, it does not jump
    const k = 1 - Math.exp(-dt * 22);
    a.x += (this.want.x - a.x) * k;
    a.y += (this.want.y - a.y) * k;
    const floor = down ? -Math.min(this.depth(a.x, a.y), 14.5) : this.away ? 460 : 34;
    a.z += (floor - a.z) * (1 - Math.exp(-dt * (down ? 24 : this.away ? 2.2 : 5)));
    const len = Math.hypot(a.x - from.x, a.y - from.y);
    this.speed += (len / Math.max(dt, 0.001) - this.speed) * 0.2;
    let fresh = 0;
    if (down && a.z < 4) {
      const n = Math.max(1, Math.ceil(len / 0.42));
      for (let i = 1; i <= n; i++) {
        this.path += len / n;
        const x = from.x + ((a.x - from.x) * i) / n;
        const y = from.y + ((a.y - from.y) * i) / n;
        this.queue.push([x, y, this.path % 57, this.now]);
        fresh += this.count(x, y);
      }
    }
    this.cutting += ((fresh ? 1 : 0) - this.cutting) * Math.min(1, dt * 9);
    if (this.queue.length > 6000) this.queue.splice(0, this.queue.length - 6000);
    this.stamp();
    this.fly(dt, fresh, a.x - from.x, a.y - from.y);
    this.hand?.position.set(a.x, a.y, a.z);
    if (this.edge) this.edge.material.uniforms.now.value = this.now;
    if (this.u) {
      this.u.now.value = this.now;
      const w = this.u.wet;
      w.value += ((down ? 1 : this.away ? 0.12 : 0.55) - w.value) * Math.min(1, dt * 3);
    }
    for (const j of this.jets || []) {
      const q = j.material.uniforms;
      q.now.value = this.now;
      q.on.value += ((down ? 1 : 0) - q.on.value) * Math.min(1, dt * 8);
      q.from.value.set(a.x + j.userData.s * 40, a.y - 16, a.z + 128);
      q.to.value.set(a.x + j.userData.s * 5, a.y - 5, Math.max(a.z, -12) + 1);
    }
  }
  /** @param {number} x @param {number} y */
  count(x, y) {
    let n = 0;
    const L = /** @type {Uint8Array} */ (this.left);
    for (let j = Math.floor((y - R + 50) / 2); j <= (y + R + 50) / 2; j++)
      for (let i = Math.floor((x - R + 75) / 2); i <= (x + R + 75) / 2; i++) {
        if (i < 0 || j < 0 || i > 74 || j > 49 || !L[j * 75 + i]) continue;
        if (Math.hypot(i * 2 + 1 - 75 - x, j * 2 + 1 - 50 - y) < R) {
          L[j * 75 + i] = 0;
          n++;
        }
      }
    this.done += n / L.length;
    return n;
  }
  stamp() {
    if (!this.queue?.length || !this.spots || !this.stamps || !this.rt || !this.flat || !this.pad)
      return;
    const N = /** @type {number} */ (this.N);
    const old = this.gl.getRenderTarget();
    const auto = this.gl.autoClear;
    this.gl.autoClear = false;
    this.gl.setRenderTarget(this.rt);
    for (let turns = 0; this.queue.length && turns < 6; turns++) {
      const some = this.queue.splice(0, N);
      some.forEach((s, i) => this.spots?.array.set(s, i * 4));
      this.spots.needsUpdate = true;
      /** @type {THREE.InstancedBufferGeometry} */ (this.stamps.geometry).instanceCount =
        some.length;
      this.gl.render(this.pad, this.flat);
    }
    this.gl.setRenderTarget(old);
    this.gl.autoClear = auto;
  }
  /** @param {number} dt @param {number} fresh @param {number} dx @param {number} dy */
  fly(dt, fresh, dx, dy) {
    const C = this.chips || [];
    const L = Math.hypot(dx, dy) || 1;
    let make = Math.min(7, fresh * 0.5 + (fresh ? 1 : 0));
    while (make-- > Math.random()) {
      const c = C[(this.next = ((this.next || 0) + 1) % C.length)];
      const a = Math.random() * 6.28;
      const f = 60 + Math.random() * 190;
      c.p = [this.at.x + Math.cos(a) * R, this.at.y + Math.sin(a) * R, Math.max(this.at.z, -8) + 3];
      c.v = [
        Math.cos(a + 1.2) * f - (dx / L) * 50,
        Math.sin(a + 1.2) * f - (dy / L) * 50,
        70 + Math.random() * 230,
      ];
      c.s = 0.9 + Math.random() * 1.5;
      c.w = [Math.random() * 30 - 15, Math.random() * 30 - 15, Math.random() * 30 - 15];
      c.t = 0;
      c.still = false;
      c.blue = Math.random() < 0.4 ? 1 : 0;
      const r = /** @type {THREE.InstancedBufferAttribute} */ (this.cr);
      r.array.set([a, a * 2, a * 3, c.blue], C.indexOf(c) * 4);
    }
    C.forEach((c, i) => {
      if (c.s <= 0) return;
      c.t += dt;
      if (!c.still) {
        c.v[2] -= 900 * dt;
        for (let k = 0; k < 3; k++) c.p[k] += c.v[k] * dt;
        const on = Math.abs(c.p[0]) < W / 2 && Math.abs(c.p[1]) < H / 2;
        const ground = on
          ? 0.8 -
            (this.left?.[Math.floor((c.p[1] + 50) / 2) * 75 + Math.floor((c.p[0] + 75) / 2)]
              ? 0
              : this.depth(c.p[0], c.p[1]))
          : -300;
        if (c.p[2] < ground && c.v[2] < 0) {
          c.p[2] = ground;
          c.still = Math.abs(c.v[2]) < 90;
          c.v = [c.v[0] * 0.4, c.v[1] * 0.4, -c.v[2] * 0.25];
        }
        const r = /** @type {THREE.InstancedBufferAttribute} */ (this.cr);
        for (let k = 0; k < 3; k++) r.array[i * 4 + k] += c.w[k] * dt;
        if (c.p[2] < -200) c.s = 0;
      } else {
        // coolant washes them off, faster near the cutter
        const d = Math.hypot(c.p[0] - this.at.x, c.p[1] - this.at.y);
        const push = c.t > 2.2 ? 26 : 0;
        const near = d < 26 ? 60 * (1 - d / 26) : 0;
        c.p[0] += ((c.p[0] - this.at.x) / (d || 1)) * near * dt;
        c.p[1] += ((c.p[1] - this.at.y) / (d || 1)) * near * dt - push * dt;
        if (c.t > 5 || Math.abs(c.p[0]) > W / 2 || Math.abs(c.p[1]) > H / 2) c.still = false;
      }
      /** @type {THREE.InstancedBufferAttribute} */ (this.cp).array.set(
        [c.p[0], c.p[1], c.p[2], c.s],
        i * 4,
      );
      if (c.s <= 0) /** @type {THREE.InstancedBufferAttribute} */ (this.cp).array[i * 4 + 2] = -999;
    });
    if (this.cp && this.cr) this.cp.needsUpdate = this.cr.needsUpdate = true;
  }
}
