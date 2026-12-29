// The opening: a dark hall, a walk into the machine, and a block that a finger can cut.
import * as THREE from "three";
import { ROOT, still as calm } from "../config.js";
import { Mill } from "./cutter.js";
import { TONE } from "./light.glsl.js";

const $ = (/** @type {string} */ s) =>
  /** @type {HTMLElement} */ (document.querySelector(`[data-${s}]`));
const clamp = (/** @type {number} */ x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** The same shot twice: tall for a phone held upright, wide for everything else. */
const TALL = {
  shape: 0.5,
  low: 0.52,
  az: 13,
  lens: 22,
  last: 42,
  shift: 0,
  left: -36,
  right: 34,
  dir: "walk",
  hall: "hall",
};
const WIDE = {
  shape: 16 / 9,
  low: 0.5,
  az: 23.7,
  lens: 26,
  last: 40,
  shift: -0.17,
  left: -28,
  right: 7,
  dir: "walk-wide",
  hall: "hall-wide",
};

export function startShop() {
  const root = $("shop");
  const stage = $("stage");
  const V = stage.clientWidth / stage.clientHeight < 0.95 ? TALL : WIDE;
  stage.dataset.shape = V === TALL ? "tall" : "wide";
  const track = $("track");
  const base = `${ROOT}look/`;
  const FRAMES = 56;
  const RAD = Math.PI / 180;

  const done = () => {
    document.documentElement.classList.add("shown");
    dispatchEvent(new Event("shown"));
    try {
      sessionStorage.seen = "1";
    } catch {
      // Private windows may refuse. The lamps simply come on again.
    }
  };
  // Without 3D the page still shows its picture and its words.
  if (!document.createElement("canvas").getContext("webgl2")) {
    root.classList.add("is-open", "is-read", "is-plain");
    stage.style.backgroundImage = `url(${base}still-${V === TALL ? "tall" : "wide"}.webp)`;
    return done();
  }
  const gl = new THREE.WebGLRenderer({
    canvas: $("view"),
    antialias: true,
    powerPreference: "high-performance",
  });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  gl.autoClear = false;
  const load = async (/** @type {string} */ n) => {
    const im = new Image();
    im.src = `${base}${n}.webp`;
    await im.decode();
    return im;
  };
  const texture = (/** @type {HTMLImageElement|undefined} */ im) => {
    const t = new THREE.Texture(im);
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = Boolean(im);
    return t;
  };

  // How bright the hall is once its lamps are on. The film starts from the very same value.
  const HALL = 0.78;
  /** Panes of the hall at night: darker and quieter than the scan's daylight. */
  const NIGHT = /* glsl */ `
vec3 night(vec3 c){ float k = c.b/max(c.r,.0008); float m = smoothstep(1.8,3.0,k)*smoothstep(.004,.012,c.b)*(1.-smoothstep(7.,11.,k))*step(c.r,.2); return c*mix(vec3(1.), vec3(.55,.46,.34), m); }`;
  // ---------- the hall. Seven pictures of light, each for one bank of lamps, added up on the screen
  const blank = texture(undefined);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VS = `out vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy,0.,1.); }`;
  const hall = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    vertexShader: VS,
    fragmentShader: `precision highp float; in vec2 q; out vec4 o; uniform sampler2D t0,t1,t2,t3,t4,t5,t6; uniform float on[7]; uniform vec2 turn, half_; uniform float open;
  ${TONE}
  ${NIGHT}
  vec3 lit(sampler2D t, vec2 u){ vec3 v = texture(t,u).rgb; return v*v*4.; }
  void main(){
    vec3 d = normalize(vec3((q.x*2.-1.)*half_.x, 1., (q.y*2.-1.)*half_.y));
    float c = cos(turn.y), s = sin(turn.y); d = vec3(d.x, d.y*c-d.z*s, d.y*s+d.z*c);
    c = cos(turn.x); s = sin(turn.x); d = vec3(d.x*c+d.y*s, -d.x*s+d.y*c, d.z);
    vec2 u = vec2((degrees(atan(d.x,d.y))+42.)/110., (degrees(asin(d.z))+42.)/90.);
    vec3 x = night(lit(t0,u)*on[0]+lit(t6,u)*on[6]+(lit(t1,u)*on[1]+lit(t2,u)*on[2]+lit(t3,u)*on[3]+lit(t4,u)*on[4]+lit(t5,u)*on[5]));
    vec2 k = q-.5; o = vec4(tone(x*open*(1.-dot(k,k)*.4)), 1.);
  }`,
    uniforms: {
      ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [`t${i}`, { value: blank }])),
      on: { value: [1, 0, 0, 0, 0, 0, 0] },
      turn: { value: new THREE.Vector2() },
      half_: { value: new THREE.Vector2() },
      open: { value: 0 },
    },
  });
  // ---------- the walk, a film of light values
  const walk = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    vertexShader: VS,
    fragmentShader: `precision highp float; in vec2 q; out vec4 o; uniform sampler2D film; uniform vec4 fit; uniform float dim; ${TONE} ${NIGHT}
  void main(){ vec3 v = texture(film, fit.xy+q*fit.zw).rgb; vec2 k = q-.5; o = vec4(tone(night(v*v*4.)*dim*(1.-dot(k,k)*.4)),1.); }`,
    uniforms: {
      film: { value: blank },
      fit: { value: new THREE.Vector4(0, 0, 1, 1) },
      dim: { value: 0.55 },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hall);
  quad.frustumCulled = false;
  const back = new THREE.Scene();
  back.add(quad);
  const mill = new Mill(gl);

  /** @type {(HTMLImageElement|undefined)[]} */
  const pics = new Array(FRAMES + 1);
  const film = texture(undefined);
  /** @type {HTMLImageElement|undefined} */
  let shown;
  const frame = (/** @type {number} */ i) => {
    for (let d = 0; d < FRAMES; d++) {
      const p = pics[i - d] || (i + d < FRAMES ? pics[i + d] : undefined);
      if (p) return p;
    }
    return undefined;
  };

  let w = 0;
  let h = 0;
  /** where the film sits: share of the picture the screen shows, and where that share starts, from the bottom */
  const fit = { x: 0, y: 0, sx: 1, sy: 1 };
  function size() {
    const nw = stage.clientWidth;
    const nh = $("view").clientHeight;
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    gl.setSize(w, h, false);
    const r = w / h;
    fit.sx = Math.min(1, r / V.shape);
    fit.sy = Math.min(1, V.shape / r);
    fit.x = (1 - fit.sx) / 2;
    fit.y = (1 - fit.sy) * V.low;
    walk.uniforms.fit.value.set(fit.x, fit.y, fit.sx, fit.sy);
    // both 3D views use the very same window into the picture, so the change of scene cannot be seen
    const H = h / fit.sy;
    const W = w / fit.sx;
    mill.cam.fov = (Math.atan(18 / V.last / Math.max(1, V.shape)) * 360) / Math.PI;
    mill.cam.aspect = W / H;
    mill.cam.setViewOffset(W, H, (fit.x + V.shift) * W, (1 - fit.y - fit.sy) * H, w, h);
    mill.cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage);

  const s = {
    born: 0,
    read: false,
    yaw: 0,
    yawTo: 0,
    hold: 0,
    down: false,
    wasAt: 0,
    auto: -1,
    over: false,
    idle: 0,
    demo: 0,
    spin: 0,
    spinTo: 0,
    spun: false,
    low: 0,
  };
  // each bank of lamps flickers, then catches
  const flick = (/** @type {number} */ t) =>
    t < 0
      ? 0
      : t < 0.06
        ? 0.7
        : t < 0.12
          ? 0.05
          : t < 0.26
            ? 0.12
            : t < 0.31
              ? 0.9
              : t < 0.36
                ? 0.3
                : 0.86 + 0.14 * clamp((t - 0.36) / 0.5);
  const LAMPS = [1.5, 2.05, 2.5, 2.9, 3.2];

  // ---------- fingers
  /** @type {{id:number,x:number,y:number,yaw:number,lift:number}|null} */
  let hand = null;
  const ray = new THREE.Raycaster();
  const table = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const spot = new THREE.Vector3();
  /** @param {number} x @param {number} y */
  function aim(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), mill.cam);
    return ray.ray.intersectPlane(table, spot);
  }
  const two = () => root.classList.contains("is-two");
  stage.addEventListener("pointerdown", (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest("a,button")) return;
    const b = stage.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    // the cutter runs just above a fingertip, so the finger never hides the cut
    hand = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: s.over ? s.spinTo : s.yawTo,
      lift: e.pointerType === "touch" ? 30 : 0,
    };
    if (e.pointerType === "mouse") stage.setPointerCapture(e.pointerId);
    if (two() && s.auto < 0 && !s.over) {
      const p = aim(x, y - hand.lift);
      if (p && Math.abs(p.x) < 88 && Math.abs(p.y) < 66) {
        s.down = true;
        s.demo = -1;
        mill.want.set(clamp(p.x, -78, 78), clamp(p.y, -53, 53), 0);
        if (mill.at.z > 20) mill.at.set(mill.want.x, mill.want.y, 26);
      }
    }
  });
  // On the block, a finger cuts in every direction. Anywhere else it still scrolls the page.
  stage.addEventListener(
    "touchstart",
    (e) => {
      if (!two() || s.over || s.auto >= 0) return;
      const b = stage.getBoundingClientRect();
      const t = e.touches[0];
      const p = aim(t.clientX - b.left, t.clientY - b.top - 30);
      if (p && Math.abs(p.x) < 84 && Math.abs(p.y) < 60 && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  stage.addEventListener("pointermove", (e) => {
    if (!hand || hand.id !== e.pointerId) return;
    const b = stage.getBoundingClientRect();
    if (s.down) {
      for (const q of e.getCoalescedEvents?.() || [e]) {
        const p = aim(q.clientX - b.left, q.clientY - b.top - hand.lift);
        if (p) mill.want.set(clamp(p.x, -80, 80), clamp(p.y, -55, 55), 0);
      }
    } else if (two() && s.over) {
      s.spinTo = hand.yaw - ((e.clientX - hand.x) / w) * 2.6;
      s.spun = true;
    } else if (!two() && s.read) {
      s.yawTo = clamp(
        hand.yaw - ((e.clientX - hand.x) / w) * 46 * RAD,
        V.left * RAD,
        V.right * RAD,
      );
      if (Math.abs(e.clientX - hand.x) > 40) root.classList.add("is-looked");
    }
  });
  for (const n of ["pointerup", "pointercancel"])
    stage.addEventListener(n, () => {
      hand = null;
      s.down = false;
    });
  $("auto").addEventListener("click", () => {
    if (s.over) {
      mill.fresh();
      s.over = false;
      s.spun = false;
      s.spinTo = Math.atan2(Math.sin(s.spinTo), Math.cos(s.spinTo));
      s.spin = s.spinTo;
      s.spinTo = 0;
      say("Rub the block.", "There is a finished part inside it.");
      $("auto").textContent = "Cut it for me";
    } else s.auto = 0;
  });
  function say(/** @type {string} */ a, /** @type {string} */ b) {
    const t = document.createElement("h2");
    const p = document.createElement("p");
    t.id = "two-h";
    t.textContent = a;
    p.textContent = b;
    $("say").replaceChildren(t, p);
  }
  const nums = [$("x"), $("y"), $("z")];

  let then = 0;
  let out = 0;
  function loop(/** @type {number} */ now) {
    requestAnimationFrame(loop);
    const real = (now - then) / 1000 || 0.016;
    const dt = Math.min(0.05, real);
    then = now;
    if (document.hidden || !w) return;
    if (!s.born) {
      if (hall.uniforms.t6.value === blank || hall.uniforms.t0.value === blank) return;
      // Seen once already, or in a hurry: the lamps are on.
      s.born = document.documentElement.classList.contains("shown") ? now - 5000 : now;
    }
    const t = (now - s.born) / 1000;
    const y = -track.getBoundingClientRect().top;
    const full = stage.offsetHeight;
    if (y > track.offsetHeight - full + 40) return;
    // the walk follows the thumb with a little weight
    const goal = clamp(y / (full * 2.1));
    out += (goal - out) * (1 - Math.exp(-dt * 11));
    if (Math.abs(goal - out) < 0.0004) out = goal;
    if (t > 0.4) root.classList.add("is-open");

    const v = hall.uniforms;
    v.open.value = clamp(t / 1.1);
    if (out > 0.004 && !s.read) s.born = Math.min(s.born, now - 5000);
    LAMPS.forEach((a, i) => (v.on.value[i + 1] = HALL * (calm ? 1 : flick(t - a))));
    // before the lamps, the eye is used to the dark
    const lit = calm ? 1 : clamp((t - 1.5) / 1.9);
    v.on.value[0] = 1.7 + (HALL - 1.7) * lit;
    v.on.value[6] = 1 + (HALL - 1) * lit;
    if (!s.read && t > 3.7) {
      s.read = true;
      root.classList.add("is-read");
      done();
    }
    // looking around springs back before the walk begins
    if (out > 0.002) s.yawTo *= Math.exp(-dt * 9);
    s.yaw += (s.yawTo - s.yaw) * (1 - Math.exp(-dt * 9));
    const drift = calm ? 0 : Math.sin(t * 0.35) * 0.012 * (1 - clamp(out * 40));

    const here = out >= 0.995;
    root.classList.toggle("is-two", here);
    root.classList.toggle("is-made", s.over);
    $("two").inert = !here;
    const gone = clamp(out / 0.13);
    $("one").style.opacity = String(1 - gone);
    $("one").style.transform = `translateY(${-gone * 40}px)`;
    $("one").inert = gone > 0.5;

    if (out < 0.004 || !pics[0]) {
      quad.material = hall;
      const near = clamp(out / 0.004);
      v.turn.value.set(V.az * RAD + (s.yaw + drift) * (1 - near), -3 * RAD);
      // the film's own lens, on a picture 36 mm along its longer side
      const half = 18 / V.lens / Math.max(1, V.shape);
      const H = half * fit.sy;
      v.half_.value.set((H * w) / h, H);
      // the screen shows a slice of the tall picture, so the eye tilts by the same amount
      const mid = (fit.y + fit.sy / 2) * 2 - 1;
      v.turn.value.y = -3 * RAD + Math.atan(mid * half);
    } else {
      quad.material = walk;
      const im = here ? pics[FRAMES] || frame(FRAMES - 1) : frame(Math.round(out * (FRAMES - 1)));
      if (im && im !== shown) {
        if (film.image && (film.image.width !== im.width || film.image.height !== im.height))
          film.dispose();
        film.image = im;
        film.needsUpdate = true;
        shown = im;
        walk.uniforms.film.value = film;
      }
      // the hall is dimmed, the inside of the machine is not
      walk.uniforms.dim.value =
        (HALL + (1 - HALL) * clamp((out - 0.3) / 0.35)) * (here ? 1 - 0.94 * s.low : 1);
    }
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(back, flat);

    if (here) {
      let down = s.down;
      if (s.auto >= 0) {
        // Nine seconds on every device: a slow one takes several small cuts for each picture it shows.
        const cuts = Math.max(1, Math.min(12, Math.ceil(real / 0.05)));
        const bit = Math.min(real / cuts, 0.05);
        const cut = (/** @type {number} */ a) =>
          mill.want.set(Math.asin(Math.sin(a * 60)) * 52, 53 - a * 106, 0);
        for (let i = 1; i < cuts; i++) {
          s.auto += bit / 9;
          cut(s.auto);
          mill.step(bit, true);
        }
        s.auto += bit / 9;
        const a = s.auto;
        cut(a);
        down = true;
        if (a >= 1) {
          s.auto = -1;
          mill.rest();
        }
      } else if (s.demo >= 0 && !calm) {
        // it makes the first cut itself, to show what a finger can do
        s.demo += dt;
        const a = clamp((s.demo - 0.7) / 1.7);
        if (a > 0 && a < 1) {
          mill.want.set(-46 + a * 58, 8 + Math.sin(a * 6.5) * 20, 0);
          if (a < 0.05) mill.at.set(mill.want.x, mill.want.y, Math.min(mill.at.z, 24));
          down = true;
        }
      }
      mill.step(dt, down);
      if (s.over && !s.spun && !calm) s.spinTo += dt * 0.22;
      s.spin += (s.spinTo - s.spin) * (1 - Math.exp(-dt * 7));
      s.low += ((s.over ? 1 : 0) - s.low) * (1 - Math.exp(-dt * 2.4));
      mill.look(s.spin, s.low);
      if (!s.over && s.auto < 0 && mill.done > 0.86) {
        s.over = true;
        s.down = false;
        mill.rest();
        mill.away = true;
        say("There it is.", "Drag to turn it. We measure yours before it ships.");
        $("auto").textContent = "New block";
      }
      const at = mill.at;
      [at.x, at.y, at.z].forEach((n, i) => (nums[i].textContent = n.toFixed(2)));
      gl.clearDepth();
      gl.render(mill.scene, mill.cam);
    }
  }
  requestAnimationFrame(loop);

  (async () => {
    const put = async (/** @type {number} */ i, /** @type {string} */ n) => {
      const t = texture(await load(`${V.hall}/${n}`));
      hall.uniforms[`t${i}`].value = t;
      gl.initTexture(t);
    };
    await Promise.all([put(0, "d"), put(6, "5")]);
    await Promise.all([put(1, "0"), put(2, "1"), put(3, "2"), put(4, "3"), put(5, "4")]);
    /** @type {number[]} */
    const order = [0, FRAMES, FRAMES - 1];
    for (const k of [8, 4, 2, 1])
      for (let i = 0; i < FRAMES; i += k) if (!order.includes(i)) order.push(i);
    const lane = async () => {
      for (let i = order.shift(); i !== undefined; i = order.shift())
        pics[i] = await load(
          i === FRAMES ? `${V.dir}/plate` : `${V.dir}/${String(i).padStart(3, "0")}`,
        ).catch(() => undefined);
    };
    await Promise.all([lane(), lane(), lane(), lane(), lane()]);
  })();
}
