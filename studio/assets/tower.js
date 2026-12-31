// The studio's tower: cubes you can knock down, which then build themselves up again.
// The last cube to go back is the lit one at the top. Same shape as EMBLEM in build.js.
import * as V from './vendor.js';

const stage = document.getElementById('stage'), button = document.getElementById('knock');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const NIGHT = '#0b0f10', PIXEL = 2, WAIT = 3500; // PIXEL: size of a drawn pixel. WAIT: rest before rebuilding, in ms.

// ---- The cubes, course by course ----
const cubes = [], gone = new Set(['4,4,5', '4,3,5', '3,4,5', '4,2,5']);
for (const [n, z0] of [[7, 0], [5, 2], [3, 4]]) for (let z = z0; z < z0 + 2; z++)
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
    const o = (7 - n) / 2, key = [x + o, y + o, z].join();
    if (!gone.has(key)) cubes.push({ key, z, lit: key === '3,3,5', home: new V.Vector3(x + o - 3, z + .5, y + o - 3), p: new V.Vector3(), q: new V.Quaternion() });
  }
// Back in place from the ground up, round each course, the lit cube last.
cubes.sort((a, b) => a.lit - b.lit || a.z - b.z || Math.atan2(a.home.z, a.home.x) - Math.atan2(b.home.z, b.home.x));
const byKey = new Map(cubes.map(c => [c.key, c])), lit = cubes.at(-1);
for (const c of cubes) c.above = byKey.get(c.key.replace(/\d$/, d => +d + 1));

// ---- Weight and falling ----
const world = new V.World({ gravity: new V.Vec3(0, -24, 0), allowSleep: true });
world.broadphase = new V.SAPBroadphase(world); world.solver.iterations = 8;
const stone = new V.Material(); world.addContactMaterial(new V.ContactMaterial(stone, stone, { friction: .45, restitution: .12 }));
const floor = new V.Body({ mass: 0, material: stone, shape: new V.Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(floor);
// Unseen walls keep fallen cubes in view and off the words: left, right, front. fit() places them.
const walls3 = [[1, -1], [-1, 1], [-1, -1]].map(([x, z]) => { const b = new V.Body({ mass: 0, material: stone, shape: new V.Plane() }), n = new V.Vec3(x, 0, z).unit();
  b.quaternion.setFromVectors(new V.Vec3(0, 0, 1), n); world.addBody(b); return d => { b.position.set(-n.x * d, 0, -n.z * d); b.aabbNeedsUpdate = true; }; });
const box = new V.Box(new V.Vec3(.485, .5, .485));
for (const c of cubes) {
  c.body = new V.Body({ mass: 1, material: stone, shape: box, linearDamping: .06, angularDamping: .12, sleepSpeedLimit: .35, sleepTimeLimit: .35 });
  world.addBody(c.body); settle(c);
}
function settle(c) {
  const b = c.body; b.velocity.setZero(); b.angularVelocity.setZero(); b.force.setZero(); b.torque.setZero();
  b.position.copy(c.home); b.quaternion.set(0, 0, 0, 1); b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position); b.interpolatedQuaternion.copy(b.quaternion);
  b.aabbNeedsUpdate = true; b.sleep(); c.loose = false;
}

// ---- Drawing ----
let renderer; try { renderer = new V.WebGLRenderer({ alpha: true }); } catch { stage.classList.add('still'); button.hidden = true; }
if (renderer) start();

function start() {
  const scene = new V.Scene(), camera = new V.OrthographicCamera(-1, 1, 1, -1, 1, 160), middle = new V.Vector3(0, 2.3, 0);
  camera.position.set(40, 34, 40).add(middle); camera.lookAt(middle);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = V.PCFShadowMap; stage.append(renderer.domElement);
  scene.add(new V.HemisphereLight('#cfe3de', '#46565a', 1.35));
  const moon = new V.DirectionalLight('#fff6e6', 2.7); moon.position.set(3, 16, 11); moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 }); moon.shadow.mapSize.set(1024, 1024); moon.shadow.normalBias = .03; scene.add(moon);
  const lamp = new V.PointLight('#f0892e', 0, 14, 1.5); scene.add(lamp);

  // Light in steps and dark joints between cubes, like the game's pixel art.
  const paint = (options, end) => { const m = new V.MeshLambertMaterial(options); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vFace; varying vec3 vAt;\nvoid main() { vFace = uv; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vFace; varying vec3 vAt;\nvoid main() {').replace('#include <dithering_fragment>', end); }; m.customProgramCacheKey = () => end; return m; };
  const steps = 'float l = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b) + .001; float dot2 = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) * .5 + .25; gl_FragColor.rgb *= (floor(l * 11. + dot2) / 11.) / l;';
  const joint = steps + 'vec2 e = min(vFace, 1. - vFace); if (min(e.x, e.y) < .045) gl_FragColor.rgb *= .3;';
  const cube = new V.BoxGeometry(1, 1, 1), walls = new V.InstancedMesh(cube, paint({ color: '#e6e0d0' }, joint), cubes.length - 1);
  const flame = new V.Mesh(cube, paint({ color: '#f0892e', emissive: '#f0892e' }, joint));
  for (const m of [walls, flame]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  cubes.forEach((c, i) => c.lit || walls.setColorAt(i, new V.Color('#e6e0d0').multiplyScalar(.86 + .14 * ((i * 37 % 11) / 10))));
  const n = new V.Color(NIGHT), ground = new V.Mesh(new V.CircleGeometry(60, 48), paint({ color: '#1d2725' }, `gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${n.clone().convertLinearToSRGB().toArray().map(v => v.toFixed(4))}), smoothstep(5., 17., length(vAt.xy)));`));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const textRight = () => { const g = document.createRange(); g.selectNodeContents(stage.nextElementSibling.querySelector('h1')); return g.getBoundingClientRect().right; };
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight, phone = w < 760, fx = phone ? .5 : .7, fy = phone ? .34 : .5;
    const unit = phone ? 11.4 / w : Math.max(10.4 / (w * .44), 9.6 / (h * .74)), W = w * unit, H = h * unit;
    Object.assign(camera, { left: -fx * W, right: (1 - fx) * W, top: fy * H, bottom: (fy - 1) * H }); camera.updateProjectionMatrix();
    const words = stage.nextElementSibling.querySelector('h1').getBoundingClientRect(), at = stage.getBoundingClientRect();
    walls3[0](phone ? fx * W : fx * W - (textRight() - at.left) * unit - 1); walls3[1]((1 - fx) * W); walls3[2](phone ? ((words.top - at.top) * unit - fy * H - 1.97) / .515 - 1.2 : 11);
    renderer.setPixelRatio(1 / PIXEL); renderer.setSize(w, h); draw(0);
  }

  // ---- What happens ----
  let state = 'whole', touched = 0, glow = 1, built = 0, last = 0, carry = 0, seen = true, drawn = 0;
  const say = s => { state = s; button.textContent = s === 'whole' ? 'Knock it down' : 'Build it again'; button.disabled = s === 'building'; };
  const wake = c => { c.loose = true; c.body.wakeUp(); };
  function burst(at, reach, force) { // Cubes near the point fly out from it.
    if (state === 'building') return;
    for (const c of cubes) {
      const b = c.body, dx = b.position.x - at.x, dy = b.position.y - at.y, dz = b.position.z - at.z, d = Math.hypot(dx, dy, dz) || .1; if (d > reach) continue;
      const f = force * (1 - d / reach * .75); wake(c);
      b.velocity.x += dx / d * f; b.velocity.y += dy / d * f * .6 + f * .4; b.velocity.z += dz / d * f;
      b.angularVelocity.set((Math.random() - .5) * f, (Math.random() - .5) * f, (Math.random() - .5) * f);
    }
    touched = performance.now(); say('down'); go();
  }
  function rebuild() { say('building'); built = performance.now(); cubes.forEach((c, i) => {
    c.p.copy(c.body.position); c.q.copy(c.body.quaternion); c.t = c.p.distanceTo(c.home) < .02 ? 0 : i * 11 + (c.lit ? 420 : 0); c.in = false; }); go(); }
  function build(now) {
    let done = true;
    for (const c of cubes) { if (c.in) continue;
      const k = calm.matches ? 1 : Math.min(1, Math.max(0, (now - built - c.t) / 520)), s = k * k * (3 - 2 * k), b = c.body;
      b.position.set(c.p.x + (c.home.x - c.p.x) * s, c.p.y + (c.home.y - c.p.y) * s + Math.sin(Math.PI * s) * 2.4, c.p.z + (c.home.z - c.p.z) * s);
      const q = c.q.clone().slerp(new V.Quaternion(), s); b.quaternion.set(q.x, q.y, q.z, q.w);
      if (k === 1) { settle(c); c.in = true; } else done = false; }
    if (done) say('whole');
  }
  function fall(dt) {
    carry = Math.min(carry + dt, .05);
    while (carry >= 1 / 60) { carry -= 1 / 60; world.step(1 / 60);
      for (const c of cubes) if (c.body.position.distanceTo(c.home) > .16) { c.loose = true; if (c.above && !c.above.loose) wake(c.above); } }
  }
  const m4 = new V.Matrix4(), one = new V.Vector3(1, 1, 1), pos = new V.Vector3(), rot = new V.Quaternion();
  function draw(now) {
    cubes.forEach((c, i) => { const b = c.body; pos.copy(b.position); rot.copy(b.quaternion); if (c.lit) { flame.position.copy(pos); flame.quaternion.copy(rot); } else walls.setMatrixAt(i, m4.compose(pos, rot, one)); });
    walls.instanceMatrix.needsUpdate = true;
    const waver = calm.matches ? 1 : .93 + .05 * Math.sin(now / 170) + .04 * Math.sin(now / 67);
    lamp.position.copy(flame.position); lamp.position.y += .9; lamp.intensity = 24 * glow * waver; flame.material.emissiveIntensity = glow * .95 * waver; flame.material.color.set('#f0892e').multiplyScalar(.2);
    renderer.render(scene, camera);
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (state === 'down') { fall(dt); if (now - touched > WAIT && !held) rebuild(); } else if (state === 'building') build(now);
    const on = lit.body.position.distanceTo(lit.home) < .3 && state !== 'building'; // It goes out as it falls, and comes back on last.
    glow += ((on ? 1 : 0) - glow) * Math.min(1, dt * (on ? 7 : 3)); if (!on && glow > .15 && glow < .7 && Math.random() < .2) glow *= .5;
    const busy = state !== 'whole' || Math.abs(1 - glow) > .02;
    if (busy || now - drawn > 90) { draw(now); drawn = now; }
    running = seen && (busy || !calm.matches); if (running) requestAnimationFrame(frame);
  }
  let running = false; function go() { if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  // ---- Mouse, finger, button ----
  const ray = new V.Raycaster(), spot = new V.Vector2(); let held = false, hitAt = 0;
  function find(e) { const r = renderer.domElement.getBoundingClientRect(); spot.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(spot, camera); walls.boundingSphere = null; return ray.intersectObjects([walls, flame])[0]; }
  const strike = e => { const h = find(e); if (h) { hitAt = performance.now(); burst(h.point.addScaledVector(ray.ray.direction, .9), 2.6, 15); } };
  stage.addEventListener('pointerdown', e => { held = true; strike(e); });
  stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (held && performance.now() - hitAt > 90) strike(e); else if (!held) stage.style.cursor = find(e) ? 'pointer' : ''; } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { held = false; });
  button.addEventListener('click', () => state === 'whole' ? burst(new V.Vector3(.8, .4, .8), 8, 12) : rebuild());

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(stage);
  new ResizeObserver(fit).observe(stage); document.fonts.ready.then(fit);
  window.tower = { get state() { return state; }, get glow() { return glow; } };
  button.disabled = false; go();
}
