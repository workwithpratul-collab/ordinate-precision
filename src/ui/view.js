// A small 3D view of one part. It draws only when something moves.
import {
  ACESFilmicToneMapping,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { still } from "../config.js";

/** @param {HTMLCanvasElement} canvas */
export function startView(canvas) {
  const gl = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 0.8;
  const scene = new Scene();
  const make = new PMREMGenerator(gl);
  scene.environment = make.fromScene(new RoomEnvironment(), 0.03).texture;
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(-3, 5, 4);
  scene.add(sun);
  const cam = new PerspectiveCamera(28, 1, 0.01, 100);
  const turn = new OrbitControls(cam, canvas);
  turn.enableDamping = !still;
  turn.enablePan = false;
  turn.enableZoom = false;
  turn.autoRotate = !still;
  turn.autoRotateSpeed = 1.1;
  // Sideways turns the part, up and down still scrolls the page. A short swipe turns it well round.
  canvas.style.touchAction = "pan-y";
  if (matchMedia("(pointer: coarse)").matches) turn.rotateSpeed = 0.55;
  const holder = new Group();
  scene.add(holder);
  const metal = new MeshStandardMaterial({
    color: new Color("#bcc4c8"),
    metalness: 1,
    roughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const ink = new LineBasicMaterial({ color: 0x1546b8, transparent: true, opacity: 0.85 });
  let live = true;
  let awake = 0;
  let seen = true;
  const wake = (n = 90) => {
    const asleep = awake <= 0;
    awake = Math.max(awake, n);
    if (asleep && live) requestAnimationFrame(frame);
  };
  function frame() {
    if (!live || !seen) {
      awake = 0;
      return;
    }
    const moved = turn.update();
    gl.render(scene, cam);
    awake = turn.autoRotate || moved ? Math.max(awake - 1, 2) : awake - 1;
    if (awake > 0) requestAnimationFrame(frame);
  }
  const fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    // Any part, any way round, always fits: the camera stands back far enough for its whole ball.
    const v = (cam.fov * Math.PI) / 360;
    const a = Math.min(v, Math.atan(Math.tan(v) * cam.aspect));
    const far = 0.5 / Math.sin(a) / (a < v ? 0.96 : 1.03);
    cam.position.setLength(far);
    turn.minDistance = turn.maxDistance = far;
    wake();
  };
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) wake();
  }).observe(canvas);
  turn.addEventListener("start", () => {
    turn.autoRotate = false;
    canvas.dispatchEvent(new Event("turned"));
    wake();
  });
  turn.addEventListener("change", () => wake(40));
  return {
    /** @param {Float32Array} tri @param {boolean} [flat] parts are drawn with Z up, as machinists do */
    show(tri, flat = true) {
      holder.traverse((o) => /** @type {any} */ (o).geometry?.dispose());
      holder.clear();
      let geo = new BufferGeometry();
      geo.setAttribute("position", new BufferAttribute(tri.slice(), 3));
      if (flat) geo.rotateX(-Math.PI / 2);
      const box = new Box3().setFromBufferAttribute(
        /** @type {BufferAttribute} */ (geo.getAttribute("position")),
      );
      const mid = box.getCenter(new Vector3());
      const across = box.getSize(new Vector3()).length() || 1;
      geo.translate(-mid.x, -mid.y, -mid.z);
      geo.scale(1 / across, 1 / across, 1 / across);
      geo = toCreasedNormals(geo, 0.5);
      holder.add(new Mesh(geo, metal));
      if (tri.length < 9e5) holder.add(new LineSegments(new EdgesGeometry(geo, 34), ink));
      cam.position.set(-0.62, 0.72, 1.05);
      turn.target.set(0, 0, 0);
      if (!still) turn.autoRotate = true;
      fit();
    },
    picture() {
      gl.render(scene, cam);
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 360;
      const p = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
      p.fillStyle = "#d5dde0";
      p.fillRect(0, 0, 480, 360);
      const s = Math.max(480 / canvas.width, 360 / canvas.height);
      p.drawImage(
        canvas,
        (480 - canvas.width * s) / 2,
        (360 - canvas.height * s) / 2,
        canvas.width * s,
        canvas.height * s,
      );
      return c.toDataURL("image/jpeg", 0.8);
    },
    stop() {
      live = false;
      gl.dispose();
    },
  };
}
