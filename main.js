import * as THREE from './vendor/three.min.js';
import { buildHouse, buildCover, buildFloor, woodMaterial, toneMaterial, FLOOR, W, L } from './house.js';
import * as props from './props.js';

const $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NATURAL = ['#f0d0ab', '#d4a276', '#7d4a2b'];
// light grain, dark grain, knots; matched by eye to Timbela's own colour samples
const WOOD = { natural: ['Untreated', NATURAL], lightoak: ['Light oak', ['#fbdd90', '#e6b85f', '#a4662c']], teak: ['Teak', ['#d57f3e', '#ad5a23', '#63290c']], mahogany: ['Mahogany', ['#c0663f', '#964225', '#4a1a0c']], richoak: ['Rich oak', ['#b58152', '#895730', '#432512']], darkoak: ['Dark oak', ['#9f6f42', '#694224', '#2f190b']], olive: ['Olive', ['#b2a45c', '#857636', '#43391a']], moss: ['Moss', ['#6f7863', '#48513f', '#22261d']], grey: ['Grey', ['#c4b7a8', '#a09284', '#665850']], black: ['Black', ['#85705a', '#50412f', '#221a12']] };
const SHEET = ['black', 'grey', 'lightoak', 'mahogany', 'richoak', 'teak', 'darkoak', 'moss', 'olive'];
const ROOF = { roll: ['Bitumen felt', 'included', 1], hex: ['Hexagonal Rock', '', 1.12], beaver: ['Beaver', '', 1.0], trio: ['Trio', '', 1.12] };
const TILE = { black: ['Black', '#4b4b4d'], grey: ['Grey', '#6d7584'], brown: ['Brown', '#685a58'], green: ['Green', '#5a7a5e'], red: ['Red', '#8d4640'] };
const state = { wood: 'natural', roof: 'roll', tile: 'black', floor: 'yes', dims: false, person: false, inside: false };
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (k in state) { const list = { wood: WOOD, roof: ROOF, tile: TILE, floor: { yes: 1, no: 1 } }[k]; if (list ? Object.hasOwn(list, v) : true) state[k] = list ? v : v === 'true'; }

// ---------- renderer ----------
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .3, 120), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const texLoader = new THREE.TextureLoader(), tex = async (n, color) => { const t = await texLoader.loadAsync(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };

// drawing happens only when something changes: smooth on small laptops, and no battery drain at rest
let frame = 0, last = 0, idle = 0; const anims = new Set();
const wake = () => { idle = 0; if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
const shadows = () => { renderer.shadowMap.needsUpdate = true; wake(); };
function animate(ms, fn, ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) {
  if (still) ms = 1; return new Promise(done => { const a = { t: 0, step(dt) { a.t = Math.min(1, a.t + dt * 1000 / ms); fn(ease(a.t)); if (a.t === 1) { anims.delete(a); done(); } } }; anims.add(a); wake(); });
}

// ---------- camera: every input moves a goal, the camera glides after it ----------
const cam = { a: -.95, e: .2, d: 14, y: 1.12 }, goal = { ...cam }, spin = { a: 0, e: 0 };
const VIEWS = { start: [-.62, .13, 12.3, 1.15], front: [0, .06, 11.6, 1.15], side: [-Math.PI / 2, .08, 12.2, 1.15], back: [-Math.PI + .55, .15, 12.3, 1.1], eye: [-.33, .012, 11.4, 1.45], inside: [-.52, .66, 12.6, .6] };
const fit = () => Math.max(1, 1.18 / camera.aspect);                       // wider angle on narrow screens
function look(name) {
  const v = VIEWS[name], turn = Math.PI * 2; goal.a = v[0] + Math.round((goal.a - v[0]) / turn) * turn; [, goal.e, goal.d, goal.y] = v; spin.a = spin.e = 0;
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name)); wake();
}
const free = () => { document.querySelectorAll('#views [aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', false)); $('#hint').classList.remove('on'); };
const limit = () => { goal.e = THREE.MathUtils.clamp(goal.e, -.03, 1.35); goal.d = THREE.MathUtils.clamp(goal.d, 4.6, 13.5); };
const pts = new Map(); let pinch = 0, moved = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); spin.a = spin.e = 0; pinch = 0; free(); });
canvas.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) { const k = 4.2 / Math.max(500, canvas.clientWidth), dt = Math.max(4, e.timeStamp - moved); goal.a -= dx * k; goal.e += dy * k; spin.a = spin.a * .6 - dx * k / dt * 400; spin.e = spin.e * .6 + dy * k / dt * 400; moved = e.timeStamp; }
  else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) goal.d *= pinch / d; pinch = d; spin.a = spin.e = 0; }
  limit(); wake();
});
const up = e => { if (!pts.delete(e.pointerId)) return; pinch = 0; if (e.timeStamp - moved > 60 || still) spin.a = spin.e = 0; wake(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); goal.d *= Math.exp(THREE.MathUtils.clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * .0014); limit(); free(); wake(); }, { passive: false });
canvas.addEventListener('keydown', e => {
  const k = { ArrowLeft: ['a', -.25], ArrowRight: ['a', .25], ArrowUp: ['e', .12], ArrowDown: ['e', -.12], '+': ['d', -.8], '-': ['d', .8] }[e.key]; if (!k) return;
  e.preventDefault(); goal[k[0]] += k[1]; limit(); free(); wake();
});
document.querySelectorAll('#views button').forEach(b => b.onclick = () => { look(b.dataset.view); $('#hint').classList.remove('on'); });

// ---------- drawing ----------
let slow = 0, scale = 1, settled = Infinity; const times = []; const fullRes = () => Math.min(devicePixelRatio || 1, 2);
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; camera.aspect = w / h; camera.fov = 2 * Math.atan(Math.tan(17 * Math.PI / 180) * fit()) * 180 / Math.PI; camera.updateProjectionMatrix(); renderer.setPixelRatio(fullRes() * scale); renderer.setSize(w, h, false); render(); }
new ResizeObserver(() => { resize(); wake(); }).observe($('#stage'));
let ready = false;
function render() {
  if (!ready) return;
  const d = cam.d, c = Math.cos(cam.e); camera.position.set(Math.sin(cam.a) * c * d, Math.max(.35, cam.y + Math.sin(cam.e) * d), Math.cos(cam.a) * c * d); camera.lookAt(0, cam.y, 0);
  camera.updateMatrixWorld(); if (dims) dims.update(); renderer.render(scene, camera);
}
function tick(now) {
  const raw = now - last, dt = Math.min(.05, Math.max(.001, raw / 1000)); last = now; frame = 0;
  for (const a of [...anims]) a.step(dt);
  if (!pts.size && (spin.a || spin.e)) { goal.a += spin.a * dt; goal.e += spin.e * dt; const f = Math.exp(-dt * 5); spin.a *= f; spin.e *= f; if (Math.abs(spin.a) + Math.abs(spin.e) < .002) spin.a = spin.e = 0; limit(); }
  const k = still && !pts.size ? 1 : 1 - Math.exp(-dt * (pts.size ? 22 : 6)); let rest = 0;
  for (const i in cam) { const g = goal[i] - cam[i]; cam[i] += g * k; rest = Math.max(rest, Math.abs(g)); }
  // a weak graphics chip draws fewer pixels while moving and all of them at rest
  if (anims.size) times.length = 0; else if (now > settled && raw < 200) { times.push(raw); if (times.length === 24) { slow = times.sort((a, b) => a - b)[12]; times.length = 0; if (slow > 23 && scale > .55) { scale = Math.max(.55, scale * .82); resize(); } } }
  render();
  idle = rest < .0004 && !anims.size && !spin.a && !spin.e ? idle + 1 : 0;
  if (idle < 3) frame = requestAnimationFrame(tick); else if (scale < 1) { const keep = scale; scale = 1; resize(); scale = keep; restore = keep; }
}
let restore = 0; canvas.addEventListener('pointerdown', () => { if (restore) { scale = restore; restore = 0; resize(); } });

// ---------- garden and light ----------
const SUN = V(.70, .80, .60).normalize(), sun = new THREE.DirectionalLight('#fff3e2', 3.1);
sun.position.copy(SUN).multiplyScalar(16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; sun.shadow.radius = 2.2;
Object.assign(sun.shadow.camera, { left: -6.8, right: 6.8, top: 5.2, bottom: -5.6, near: 4, far: 28 }); scene.add(sun);
const HEIGHT = 3.2, RADIUS = 19;
function makeGarden(map) {                                                  // the photo is projected onto the lawn and a dome round it
  const g = new THREE.SphereGeometry(RADIUS, 160, 100).scale(1, 1, -1), p = g.attributes.position, v = V(0, 0, 0), y1 = -HEIGHT * 1.5;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y < 0) { v.multiplyScalar(v.y < y1 ? -HEIGHT / v.y : 1 - v.y * v.y / (3 * y1 * y1)); p.setXYZ(i, v.x, v.y, v.z); } }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, depthWrite: false, toneMapped: false })); m.position.y = HEIGHT; m.renderOrder = -2; return m;
}
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: '#0d1a08', opacity: .56, depthWrite: false })); catcher.position.y = .004; catcher.receiveShadow = true; catcher.renderOrder = -1; scene.add(catcher);
{ // soft contact shade round the walls
  const c = document.createElement('canvas'); c.width = 256; c.height = 296; const x = c.getContext('2d'); x.filter = 'blur(13px)'; x.fillStyle = '#0a1206'; x.fillRect(42, 42, 172, 212);
  const t = new THREE.CanvasTexture(c), k = 172 / W; const m = new THREE.Mesh(new THREE.PlaneGeometry(256 / k, 296 / k).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .72, depthWrite: false })); m.position.y = .006; m.renderOrder = -1; scene.add(m);
}

{ // grass tips along the walls, so the shed stands in the lawn and not on it
  const N = 5200, g = new THREE.BufferGeometry(), p = new Float32Array(N * 9), c = new Float32Array(N * 9), q = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = Math.random() * 2 * (W + L), out = .004 + .16 * Math.random() ** 2; let x, z;
    if (r < 2 * W) { x = (r % W) - W / 2; z = (r < W ? 1 : -1) * (L / 2 + out); } else { const k = r - 2 * W; z = (k % L) - L / 2; x = (k < L ? 1 : -1) * (W / 2 + out); }
    const h = .025 + .05 * Math.random() * (1 - out * 3), a = Math.random() * 6.3, w = .0035, dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (Math.random() - .5) * .04, lz = (Math.random() - .5) * .04;
    p.set([x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz], i * 9);
    const sh = (x < 0 && r >= 2 * W) || (z < 0 && r < 2 * W) ? .5 : 1; q.setHSL(.235 + Math.random() * .035, .42, (.19 + Math.random() * .1) * sh); c.set([q.r * .6, q.g * .6, q.b * .6, q.r * .6, q.g * .6, q.b * .6, q.r * 1.5, q.g * 1.5, q.b * 1.4], i * 9);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })));
}

// ---------- dimensions ----------
let dims = null;
function makeDims(base) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), items = [];
  const bar = (a, b, r = .011) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.BoxGeometry(r, r, d.length()), mat); m.position.copy(a).add(b).multiplyScalar(.5); m.lookAt(b.clone().add(g.position)); return m; };
  const add = (text, a, b, tick, show, small) => { const o = new THREE.Group(); o.add(bar(a, b, small ? .008 : .012)); for (const p of [a, b]) o.add(bar(p.clone().addScaledVector(tick, -.09), p.clone().addScaledVector(tick, .09))); g.add(o); const el = document.createElement('span'); el.textContent = text; if (small) el.className = 'small'; $('#labels').append(el); items.push({ o, el, show, at: a.clone().add(b).multiplyScalar(.5) }); };
  const x = W / 2, z = L / 2, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), y = .03, top = 2.52 + base;
  const front = () => Math.cos(cam.a) >= 0, left = () => Math.sin(cam.a) < 0;
  for (const s of [1, -1]) {
    add('401 cm', V(-x, y, s * (z + .55)), V(x, y, s * (z + .55)), Z, () => front() === s > 0 && Math.abs(Math.cos(cam.a)) > .2);
    add('493 cm', V(-s * (x + .5), y, -z), V(-s * (x + .5), y, z), X, () => left() === s > 0 && Math.abs(Math.sin(cam.a)) > .2);
    for (const q of [1, -1]) add('252 cm', V(-s * (x + .35), base, q * (z + .3)), V(-s * (x + .35), top, q * (z + .3)), X, () => left() === s > 0 && front() === q < 0 !== Math.abs(Math.sin(cam.a)) < .5);
  }
  const d = z + .07; add('155 cm', V(-.775, 1.5 + base, d), V(.775, 1.5 + base, d), Y, () => Math.cos(cam.a) > .45 && !state.inside, true); add('176 cm', V(.5, .045 + base, d), V(.5, 1.805 + base, d), X, () => Math.cos(cam.a) > .45 && !state.inside, true);
  const p = V(0, 0, 0);
  return {
    g, update() { for (const i of items) { const on = state.dims && i.show(); i.o.visible = on; i.el.style.display = on ? '' : 'none'; if (!on) continue; p.copy(i.at).project(camera); i.el.style.transform = `translate(${((p.x + 1) / 2 * canvas.clientWidth).toFixed(1)}px, ${((1 - p.y) / 2 * canvas.clientHeight).toFixed(1)}px) translate(-50%, -50%)`; } },
    dispose() { scene.remove(g); g.traverse(m => m.geometry?.dispose()); items.forEach(i => i.el.remove()); },
  };
}

// ---------- start ----------
async function start() {
  const light = new THREE.HDRLoader().loadAsync('assets/tex/light.hdr'), [pine, garden, env, cover] = await Promise.all([tex('pine'), tex('garden_s', true), light, coverTextures(state.roof)]);
  env.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; scene.environmentIntensity = 5.2; env.dispose(); pm.dispose();
  const dome = makeGarden(garden); scene.add(dome);
  const osbMat = toneMaterial(null, null, '#c49a62'); osbMat.onBeforeCompile = () => {}; osbMat.customProgramCacheKey = () => 'osb0';
  const mat = { ext: woodMaterial(pine, WOOD[state.wood][1]), raw: woodMaterial(pine, NATURAL), metal: new THREE.MeshStandardMaterial({ color: '#e2e3e2', metalness: .25, roughness: .42 }), osb: osbMat };
  const { house, roof, doors } = buildHouse(mat), floor = buildFloor(mat.raw), body = new THREE.Group(); body.add(house, floor); scene.add(body);
  const roofMat = toneMaterial(cover[0], cover[1], roofColor()); let sheet = null;
  const uni = mat.ext.userData.u;

  const setCover = kind => { if (sheet) { roof.remove(sheet); sheet.geometry.dispose(); } sheet = buildCover(kind, roofMat); const r = ROOF[kind][2]; for (const t of [roofMat.map, roofMat.bumpMap]) t.repeat.set(1, 1 / r); roof.add(sheet); };
  const setFloor = on => { floor.visible = on; house.position.y = on ? FLOOR : 0; if (dims) dims.dispose(); dims = makeDims(on ? FLOOR : 0); scene.add(dims.g); if (inside) inside.position.y = on ? FLOOR : .006; shadows(); };
  let inside = null, man = null; setCover(state.roof); setFloor(state.floor === 'yes'); resize();
  await renderer.compileAsync(scene, camera); ready = true; shadows();
  $('#load').classList.add('done'); look('start'); $('#hint').classList.add('on'); setTimeout(() => $('#hint').classList.remove('on'), 7000);

  // the rest arrives while the customer already looks around
  tex('garden', true).then(async t => { await new Promise(d => setTimeout(d, 700)); return t; }).then(t => { renderer.initTexture(t); dome.material.map = t; garden.dispose(); wake(); });
  tex('osb').then(t => { const n = toneMaterial(t, null, '#d0a468'); roof.traverse(m => { if (m.material === osbMat) m.material = n; }); wake(); });
  props.garden().then(async g => { await renderer.compileAsync(g, camera, scene); scene.add(g); shadows(); });
  const getMan = once(async () => { man = await props.person(); man.position.set(2.5, 0, 2.95); man.rotation.y = -.35; man.visible = false; await renderer.compileAsync(man, camera, scene); scene.add(man); });
  const getInside = once(async () => { inside = await props.contents(); inside.position.y = state.floor === 'yes' ? FLOOR : .006; inside.visible = false; await renderer.compileAsync(inside, camera, scene); scene.add(inside); });
  // hidden things are sent to the graphics card in small steps while nobody is moving anything, so the first click is instant
  const pause = ms => new Promise(done => setTimeout(done, ms)), calm = async () => { do await pause(60); while (frame || pts.size); };
  const warm = async o => {
    const maps = new Set(); o.traverse(m => { if (m.isMesh) for (const k in m.material) if (m.material[k]?.isTexture) maps.add(m.material[k]); });
    for (const t of maps) { await calm(); renderer.initTexture(t); }
    const parts = []; o.traverse(m => { if (m.isMesh) parts.push(m); }); if (o.visible) return;
    parts.forEach(m => { m.visible = false; });
    for (let i = 0; i < parts.length; i += 3) { await calm(); if (o.visible) break; const p = parts.slice(i, i + 3); p.forEach(m => { m.visible = true; m.frustumCulled = false; }); o.visible = true; renderer.shadowMap.needsUpdate = true; render(); o.visible = false; p.forEach(m => { m.visible = false; m.frustumCulled = true; }); }
    parts.forEach(m => { m.visible = true; }); renderer.shadowMap.needsUpdate = true; render();
  };
  pause(2600).then(async () => { await getInside(); await warm(inside); await getMan(); await warm(man); }).catch(() => {});

  // ---------- options ----------
  const api = {
    async wood() { const to = WOOD[state.wood][1].map(c => new THREE.Color(c)), us = [uni.uLight, uni.uDark, uni.uKnot], from = us.map(u => u.value.clone()), id = api.w = {}; await animate(380, t => { if (api.w === id) us.forEach((u, i) => u.value.lerpColors(from[i], to[i], t)); }); },
    async roof() { const want = state.roof, [a, b] = await coverTextures(want); if (want !== state.roof) return; roofMat.map = a; roofMat.bumpMap = b; setCover(want); roofMat.color.set(roofColor()); shadows(); },
    async tile() { const from = roofMat.color.clone(), to = new THREE.Color(roofColor()), id = api.c = {}; await animate(320, t => { if (api.c === id) roofMat.color.lerpColors(from, to, t); }); },
    floor() { setFloor(state.floor === 'yes'); },
    dims() { wake(); },
    async person() { await getMan(); man.visible = state.person; shadows(); },
    async inside(first) {
      if (state.inside) await getInside(); const open = state.inside; if (open) inside.visible = true; if (!first || open) look(open ? 'inside' : 'start');
      let n = 0; const y0 = roof.position.y, d0 = doors[0].g.rotation.y, id = api.i = {}, o0 = 1 - y0 / 2.4; roof.visible = true; const ms = [...new Set([...roof.children].map(m => m.material))];
      await animate(1250, t => {
        if (api.i !== id) return; roof.position.y = THREE.MathUtils.lerp(y0, open ? 2.4 : 0, t); const o = THREE.MathUtils.lerp(o0, open ? 0 : 1, t);
        roof.children.forEach(m => { if (m.material !== mat.ext && m.material !== mat.raw) { m.material.transparent = o < .995; m.material.opacity = o; } else m.visible = o > .5; });
        doors.forEach(d => { d.g.rotation.y = THREE.MathUtils.lerp(Math.abs(d0), open ? 1.95 : 0, t) * d.s; }); if (n++ % 5 === 0) renderer.shadowMap.needsUpdate = true;
      });
      if (api.i === id) { roof.visible = !open; if (!open && inside) inside.visible = false; if (!open) { scale = 1; restore = 0; times.length = 0; resize(); } shadows(); }
    },
  };
  bindUI(api); settled = performance.now() + 4000;
  if (state.person) api.person(); if (state.inside) api.inside(true);
  if (location.search.includes('debug')) window.__app = { scene, camera, renderer, cam, goal, state, look, wake, api, info: () => ({ ...renderer.info.render, scale, slow }) };
}
const once = f => { let p; return () => p ??= f().catch(e => { p = null; throw e; }); };
const roofColor = () => state.roof === 'roll' ? '#73777b' : TILE[state.tile][1];
const covers = {}; const coverTextures = k => covers[k] ??= Promise.all([tex(k), tex(k + '_h')]);

// ---------- panel ----------
function bindUI(api) {
  const save = () => history.replaceState(null, '', '#' + new URLSearchParams(state));
  const group = (id, key, list, html) => {
    const el = $(id); el.innerHTML = Object.entries(list).map(([k, v]) => html(k, v)).join(''); const bs = [...el.children];
    const mark = () => bs.forEach(b => { const on = b.dataset.v === state[key]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    const pick = b => { if (state[key] === b.dataset.v) return; state[key] = b.dataset.v; mark(); text(); save(); api[key](); };
    bs.forEach((b, i) => { b.onclick = () => pick(b); b.onkeydown = e => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (s) { e.preventDefault(); const n = bs[(i + s + bs.length) % bs.length]; n.focus(); pick(n); } }; }); mark();
  };
  const text = () => { $('#o-wood').textContent = WOOD[state.wood][0]; $('#o-tile').textContent = TILE[state.tile][0]; $('#tilecolor').hidden = state.roof === 'roll'; };
  group('#wood', 'wood', WOOD, (k, [n, c]) => `<button role="radio" data-v="${k}" title="${n}" aria-label="${n}" style="${k === 'natural' ? `background:linear-gradient(100deg, ${c[0]} 46%, ${c[1]} 48%, ${c[0]} 52%)` : `background-image:url(assets/stains.webp);background-position:${SHEET.indexOf(k) / 8 * 100}% 0`}"></button>`);
  group('#roof', 'roof', ROOF, (k, [n, s]) => `<button role="radio" data-v="${k}"><i style="background-image:url(assets/tex/${k}_s.webp)"></i><span>${n}${s ? `<small>${s}</small>` : ''}</span></button>`);
  group('#tile', 'tile', TILE, (k, [n, c]) => `<button role="radio" data-v="${k}" title="${n}" aria-label="${n}" style="background:${c}"></button>`);
  group('#floor', 'floor', { yes: 'With floor', no: 'Without floor' }, (k, n) => `<button role="radio" data-v="${k}">${n}</button>`);
  for (const k of ['dims', 'person', 'inside']) { const i = $('#t-' + k), l = i.parentElement; i.checked = state[k]; i.onchange = async () => { state[k] = i.checked; save(); l.classList.add('busy'); try { await api[k](); } catch { i.checked = state[k] = false; } l.classList.remove('busy'); }; }
  text();
}
start().catch(e => { console.error(e); $('#load').classList.add('error'); $('#load p').textContent = 'The 3D view could not be loaded. Please reload the page, or try another browser.'; });
