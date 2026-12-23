// The shed M333K, built board by board from the part list in the assembly manual. Units: metres.
// x = width (doors look towards +z), y = up. House stands on y = 0; main.js lifts it when the floor kit is chosen.
import * as THREE from './vendor/three.min.js';

export const W = 4.01, L = 4.93, H = 1.90, RISE = .50, ROOF_W = 4.18, ROOF_L = 5.22, FLOOR = .057;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const A = Math.atan2(RISE, 2.005), SLOPE = ROOF_W / 2 / Math.cos(A), T = .017, ZF = L / 2, XF = W / 2;
const lineY = x => H + RISE - Math.abs(x) * Math.tan(A);          // top edge of the gables

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Collects boards into one mesh. UVs are laid so that every board gets its own piece of the pine texture.
class Boards {
  p = []; n = []; t = []; c = [];
  quad(a, b, c, d, want, uv, shade = 1) {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); let q = [a, b, c, a, c, d], w = [0, 1, 2, 0, 2, 3];
    if (n.dot(want) < 0) { n.negate(); q = [a, c, b, a, d, c]; w = [0, 2, 1, 0, 3, 2]; }
    q.forEach((v, i) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.t.push(...uv[w[i]]); const s = Array.isArray(shade) ? shade[w[i]] : shade; this.c.push(s, s, s); });
  }
  static piece() { return { u: rnd(), s: Math.floor(rnd() * 8), tint: .93 + rnd() * .12 }; }
  // a planed timber, grain along its longest side; rot turns it round its centre
  box(x, y, z, sx, sy, sz, rot, shade = 1) {
    const s = [sx, sy, sz], g = s.indexOf(Math.max(...s)), k = Boards.piece(), at = V(x, y, z), e = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(v => rot ? v.applyMatrix4(rot) : v);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      let u = (ax + 1) % 3, v = (ax + 2) % 3; if (v === g) [u, v] = [v, u];
      const pt = (i, j) => at.clone().addScaledVector(e[ax], sg * s[ax] / 2).addScaledVector(e[u], i * s[u] / 2).addScaledVector(e[v], j * s[v] / 2);
      const m = (i, j) => [k.u + i * s[u] / (ax === g ? 40 : 4), (k.s + .5 + (ax * .13) + j * s[v] / 2 / .096) / 8];
      this.quad(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), e[ax].clone().multiplyScalar(sg), [m(-1, -1), m(1, -1), m(1, 1), m(-1, 1)], k.tint * shade * (ax === g ? .82 : 1));
    }
  }
  // profiled boards: stacked along S, running along D, facing N. ends(s) gives start and end of a board at height s
  siding(O, S, D, N, total, cover, ends, inner, shadeAt = () => 1) {
    const at = (s, l, n) => O.clone().addScaledVector(S, s).addScaledVector(D, l).addScaledVector(N, n), g = .013, d = .008, back = N.clone().negate();
    for (let s0 = 0; s0 < total - .004; s0 += cover) {
      const s2 = Math.min(s0 + cover, total), s1 = Math.max(s0 + .002, Math.min(s2, s0 + cover - g)), k = Boards.piece();
      const strip = (b, sa, na, sb, nb, want, sh) => {
        const [a0, a1] = ends(sa), [b0, b1] = ends(sb), m = (l, s) => [k.u + l / 2, (k.s + .06 + (s - s0) / .11) / 8], f = k.tint * sh;
        b.quad(at(sa, a0, na), at(sa, a1, na), at(sb, b1, nb), at(sb, b0, nb), want, [m(a0, sa), m(a1, sa), m(b1, sb), m(b0, sb)], [f * shadeAt(sa), f * shadeAt(sa), f * shadeAt(sb), f * shadeAt(sb)]);
      };
      strip(this, s0, T - .0015, s0 + .003, T, N, .97); strip(this, s0 + .003, T, s1 - .002, T, N, 1); strip(this, s1 - .002, T, s1 + .002, T - d, N, .8);
      strip(this, s1 + .002, T - d, s2, T - d, N, .66); strip(this, s2, T - d, s2, T, S.clone().negate(), .5);
      if (inner) strip(inner, s0, 0, s2, 0, back, .95);
    }
  }
  // flat board with a free outline in the x/y plane, grain along x
  plank(outline, thick, m) {
    const k = Boards.piece(), P = outline.map(([x, y]) => [V(x, y, thick / 2).applyMatrix4(m), V(x, y, -thick / 2).applyMatrix4(m), [k.u + x / 2, (k.s + .5 + y / .096) / 8]]), N = V(0, 0, 1).transformDirection(m), c = V(0, 0, 0);
    P.forEach(q => c.add(q[0]).add(q[1])); c.divideScalar(P.length * 2);
    for (let i = 1; i < P.length - 1; i++) for (const s of [0, 1]) this.quad(P[0][s], P[i][s], P[i + 1][s], P[i + 1][s], s ? N.clone().negate() : N, [P[0][2], P[i][2], P[i + 1][2], P[i + 1][2]], k.tint);
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], w = a[0].clone().add(b[1]).multiplyScalar(.5).sub(c); w.addScaledVector(N, -w.dot(N)); this.quad(a[0], b[0], b[1], a[1], w, [a[2], b[2], b[2], a[2]], k.tint * .9); });
  }
  mesh(mat, name = '') {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.t, 2)); g.setAttribute('color', f(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; return m;
  }
}
const rotZ = a => new THREE.Matrix4().makeRotationZ(a), rotX = a => new THREE.Matrix4().makeRotationX(a);

// ---------- materials ----------
// stain, dark grain and knots are mixed in the shader, so a colour change is instant and can fade
export function woodMaterial(map, [light, dark, knot]) {
  const u = { uLight: { value: new THREE.Color(light) }, uDark: { value: new THREE.Color(dark) }, uKnot: { value: new THREE.Color(knot) } };
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .78 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uLight, uDark, uKnot;\nvoid main() {')
      .replace('#include <map_fragment>', 'float g = texture2D(map, vMapUv).r; diffuseColor.rgb = g > .35 ? mix(uDark, uLight, (g - .35) / .65) : mix(uKnot, uDark, g / .35);');
  };
  m.customProgramCacheKey = () => 'pine'; m.userData.u = u; return m;
}
export function toneMaterial(map, bumpMap, color, o = {}) {       // grey texture times one colour
  const m = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.6, color, roughness: .95, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= texture2D(map, vMapUv).r * 1.55;'); };
  m.customProgramCacheKey = () => 'tone'; return m;
}

// ---------- the house ----------
export function buildHouse(mat) {
  const house = new THREE.Group(), ext = new Boards(), raw = new Boards(), up = V(0, 1, 0), cover = .095;
  const eave = s => 1 - .30 * THREE.MathUtils.smoothstep(s, H - .30, H);      // soft shade under the eaves
  const full = l => () => [0, l];
  // long walls: 5 panels each, joints covered by strips (19), rail under the eaves (2)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) ext.siding(V(s * (XF - T - .015), 0, -ZF + .015 + i * .98), up, V(0, 0, 1), V(s, 0, 0), H - .02, cover, full(.98), raw, eave);
    for (let i = 1; i < 5; i++) ext.box(s * (XF - .0075), .915, -ZF + .015 + i * .98, .015, 1.83, .035);
    for (let i = 0; i < 3; i++) ext.box(s * (XF - .0065), 1.842, -ZF + L / 6 + i * L / 3, .017, .047, L / 3 - .002, null, .85);
  }
  // back: 4 panels; front: panel, narrow panel, door, narrow panel, panel
  const wall = (x0, w, z, s, top = H) => ext.siding(V(x0, 0, s * (z - T - .015)), up, V(1, 0, 0), V(0, 0, s), top, cover, full(w), raw);
  for (let i = 0; i < 4; i++) wall(-1.96 + i * .98, .98, ZF, -1);
  for (const x of [-1.96, .98]) wall(x, .98, ZF, 1);
  wall(-.98, .2, ZF, 1, 1.811); wall(.78, .2, ZF, 1, 1.811);
  for (const x of [-.98, 0, .98]) ext.box(x, .95, -ZF + .0075, .035, H, .015);
  for (const x of [-.98, .98]) ext.box(x, .95, ZF - .0075, .035, H, .015);
  ext.box(0, 1.8555, ZF - .0235, 1.925, .089, .019);                          // lintel (24)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) ext.box(sx * (XF - .0235), H / 2, sz * (ZF - .0085), .047, H, .017);   // corners (20)
  raw.box(0, .03, ZF - .06, 1.56, .06, .03);                                  // threshold (9)

  // gables with standing boards (8, 8.1) and middle strip (21)
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) ext.siding(V(0, H, sz * (ZF - T - .015)), V(sx, 0, 0), up, V(0, 0, sz), 2.0, .092, s => [0, Math.max(.001, lineY(s) - H)], raw);
    ext.box(0, H + .24, sz * (ZF - .0075), .035, .48, .015);
  }

  // frame inside: posts, rails, rafters with collar (10), struts (29), purlins (11, 18), ridge beam (27, 28)
  const xi = XF - T - .015 - .0225, zi = ZF - T - .015 - .0225, inside = V(0, 0, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 5; i++) raw.box(s * xi, H / 2, THREE.MathUtils.clamp(-ZF + .015 + i * .98, -zi, zi), .045, H - .01, .058);
    for (const y of [.0225, H - .0225]) raw.box(s * xi, y, 0, .044, .045, 2 * zi);
    for (const x of [-.98, 0, .98]) if (s < 0 || x) raw.box(x, H / 2, s * zi, .058, H - .01, .045);
    raw.box(0, H - .0225, s * zi, 2 * xi, .045, .044); if (s < 0) raw.box(0, .0225, s * zi, 2 * xi, .045, .044);
    if (s > 0) for (const x of [-.8, .8]) raw.box(x, .9, zi, .04, 1.8, .045);
    for (const sz of [-1, 1]) raw.box(s * .97, H + RISE / 2 - .035, sz * zi, 1.98, .045, .035, rotZ(-s * A));
  }
  const purlins = new Boards(), rafter = .09, drop = .06 + rafter / 2;
  for (let i = 1; i < 5; i++) {
    const z = -ZF + .015 + i * .98;
    for (const s of [-1, 1]) {
      raw.box(s * .965, lineY(.965) - drop / Math.cos(A), z, 1.95 / Math.cos(A), rafter, .038, rotZ(-s * A));
      raw.box(s * (xi - .11), H - .20, z, .275, .058, .03, rotZ(s * -.9));
    }
    raw.box(0, H + .16, z + .034, 1.7, .09, .03); raw.box(0, H + .25, z, .06, .2, .036);
  }
  for (const s of [-1, 1]) for (const d of [.373, .947, 1.521]) purlins.box(s * d * Math.cos(A), H + RISE - d * Math.sin(A) - .03 / Math.cos(A), 0, .04, .06, L - .07, rotZ(-s * A));
  purlins.box(0, H + RISE - .035, 0, .04, .06, L - .07);
  house.add(ext.mesh(mat.ext, 'walls'), raw.mesh(mat.raw, 'frame'));

  // ---------- doors (5): 8 boards, ledges and braces inside, hinges on the outside ----------
  const doors = [];
  for (const s of [-1, 1]) {
    const door = new THREE.Group(), e = new Boards(), r = new Boards(), m = new Boards(), w = .772, h = 1.76;
    e.siding(V(0, 0, -T), V(-s, 0, 0), up, V(0, 0, 1), w, w / 8, full(h), r);
    for (const [x, d] of [[0, 1], [w, -1]]) e.box(-s * (x + d * .0008), h / 2, -T / 2, .0015, h, T);
    for (const y of [0, h]) e.box(-s * w / 2, y, -T / 2, w, .0015, T);
    for (const y of [.12, h / 2, h - .12]) r.box(-s * w / 2, y, -T - .0095, w - .03, .09, .019);
    const dy = h / 2 - .21, ang = Math.atan2(dy, w - .1);
    for (const [y, q] of [[.12 + dy / 2 + .045, 1], [h / 2 + dy / 2 + .045, -1]]) r.box(-s * w / 2, y, -T - .0095, Math.hypot(dy, w - .1) - .06, .07, .018, rotZ(ang * q * -s));
    if (s > 0) for (const y of [.45, 1.32]) e.box(-w - .001, y, .0075, .035, .855, .015);                    // cover strip (22)
    for (const y of [.13, h / 2, h - .13]) {                                                                 // T hinges (34)
      m.plank([[0, -.017], [.15, -.011], [.158, 0], [.15, .011], [0, .017]].map(([a, b]) => [-s * a, b]), .003, new THREE.Matrix4().makeTranslation(0, y, .002));
      m.box(s * .024, y, .002, .034, .085, .003); m.box(s * .003, y, .005, .009, .085, .009);
    }
    if (s > 0) { m.box(-w + .02, .10, .006, .02, .15, .012); m.box(-w + .02, .06, .013, .012, .17, .012); m.box(-w + .02, .16, .022, .03, .009, .009); }       // bolt (35)
    else { m.box(w + .01, h / 2, .019, .125, .034, .004); m.box(w + .055, h / 2, .028, .014, .02, .022); m.box(w - .04, h / 2, .01, .03, .045, .02); }         // hasp (36)
    door.add(e.mesh(mat.ext), r.mesh(mat.raw), m.mesh(mat.metal)); door.position.set(s * .776, .045, ZF - .015); doors.push({ g: door, s }); house.add(door);
  }

  // ---------- roof: OSB, verge boards (17), diamonds (23); the covering is added by buildCover ----------
  const roof = new THREE.Group(), ob = new Boards(), trim = new Boards();
  for (const s of [-1, 1]) {
    ob.box(s * ROOF_W / 4, lineY(ROOF_W / 4) + .006 / Math.cos(A), 0, SLOPE, .012, ROOF_L - .03, rotZ(-s * A));
    ob.box(s * (ROOF_W / 2 - .008), lineY(ROOF_W / 2) - .014, 0, .012, .035, ROOF_L - .03, rotZ(-s * A));
    for (const sz of [-1, 1]) {
      const m = new THREE.Matrix4().makeTranslation(0, H + RISE + .016, sz * (ROOF_L / 2 - .0065)), c = Math.tan(A), X = ROOF_W / 2 + .004, y = x => -x * c, d = .092 / Math.cos(A);
      trim.plank([[0, 0], [s * X, y(X)], [s * X, y(X) - d * .62], [s * (X - .035), y(X - .035) - d], [0, -d]], .013, m);
    }
  }
  const uv = ob.t; for (let i = 0, j = 0; i < uv.length; i += 2, j += 3) { uv[i] = ob.p[j + 2] / .9; uv[i + 1] = ob.p[j] / .9; }
  ob.c.fill(1);
  for (const sz of [-1, 1]) trim.plank([[0, -.0725], [.0375, 0], [0, .0725], [-.0375, 0]], .015, new THREE.Matrix4().makeTranslation(0, H + RISE - .005 + .0525, sz * (ROOF_L / 2 + .0075)));
  roof.add(purlins.mesh(mat.raw, 'purlins'), ob.mesh(mat.osb, 'osb'), trim.mesh(mat.ext, 'verge')); house.add(roof);
  return { house, roof, doors };
}

// roof covering. roll: 5 lengths of bitumen felt as in the manual (30); shingles: textured slopes with real ridge caps
export function buildCover(kind, mat) {
  const b = new Boards(), Z = ROOF_L / 2 - .010, base = H + RISE + .012 / Math.cos(A), dir = s => V(s * Math.cos(A), -Math.sin(A), 0), nor = s => V(s * Math.sin(A), Math.cos(A), 0);
  const sheet = (s, d0, d1, z0, z1, h0, h1, thick = .003, off = 0) => {       // from the ridge down: d0 to d1, height above the OSB
    const at = (d, z, h) => V(0, base, z).addScaledVector(dir(s), d).addScaledVector(nor(s), h), m = (d, z) => [z * s + off, SLOPE - d], n = nor(s);
    b.quad(at(d0, z0, h0), at(d0, z1, h0), at(d1, z1, h1), at(d1, z0, h1), n, [m(d0, z0), m(d0, z1), m(d1, z1), m(d1, z0)]);
    b.quad(at(d1, z0, h1), at(d1, z1, h1), at(d1, z1, h1 - thick), at(d1, z0, h1 - thick), dir(s), [m(d1, z0), m(d1, z1), m(d1, z1), m(d1, z0)], .55);
    for (const [z, q] of [[z0, -1], [z1, 1]]) b.quad(at(d0, z, h0), at(d1, z, h1), at(d1, z, h1 - thick), at(d0, z, h0 - thick), V(0, 0, q), [m(d0, z), m(d1, z), m(d1, z), m(d0, z)], .7);
  };
  for (const s of [-1, 1]) {
    b.quad(V(s * (ROOF_W / 2 + .008), lineY(ROOF_W / 2) + .014, -Z), V(s * (ROOF_W / 2 + .008), lineY(ROOF_W / 2) + .014, Z), V(s * (ROOF_W / 2 + .002), lineY(ROOF_W / 2) - .034, Z), V(s * (ROOF_W / 2 + .002), lineY(ROOF_W / 2) - .034, -Z), V(s, 0, 0), [[0, 0], [5, 0], [5, .05], [0, .05]], .8);
    if (kind === 'roll') {
      sheet(s, SLOPE - 1, SLOPE + .008, -Z, Z, .002, .003, .035); sheet(s, SLOPE - 1.9, SLOPE - .9, -Z, Z, .0045, .0065, .004, .3); sheet(s, 0, .5, -Z, Z, .008, .009, .004, .6);
    } else {
      sheet(s, 0, SLOPE + .018, -Z, Z, .007, .008, .007);
      const n = 36, st = 2 * Z / n; for (let i = 0; i < n; i++) sheet(s, 0, .15, -Z + i * st - (i ? .02 : 0), -Z + (i + 1) * st, .013 + (i % 2) * .0012, .011 + (i % 2) * .0012, .004, i * .37);
    }
  }
  const m = b.mesh(mat, 'cover');
  return m;
}
export function buildFloor(mat) {                                            // floor kit: battens 38 x 38, boards 19 x 92
  const b = new Boards(), n = Math.round(4.936 / .092), c = 4.936 / n;
  for (let i = 0; i < n; i++) for (const [x, w] of i % 2 ? [[-1.01, 1.996], [.99, 2.02]] : [[-1.534, .944], [-.06, 2.0], [1.474, 1.066]]) b.box(x, .0475, -2.468 + (i + .5) * c, w - .001, .019, c - .002);
  for (const s of [-1, 1]) { b.box(s * 1.988, .019, 0, .038, .038, 4.93, null, .8); b.box(0, .019, s * 2.446, 3.93, .038, .038, null, .8); }
  return b.mesh(mat, 'floor');
}
