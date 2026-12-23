// Things that give scale: the person, a little garden furniture, and example contents.
import * as THREE from './vendor/three.min.js';

const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder), cache = {};
const load = n => cache[n] ??= loader.loadAsync(`assets/models/${n}.glb`).then(g => {
  const b = new THREE.Box3().setFromObject(g.scene), c = b.getCenter(new THREE.Vector3()), o = new THREE.Group();
  g.scene.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); o.add(g.scene); o.userData.size = b.getSize(new THREE.Vector3());
  o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (m.material.alphaTest || m.material.transparent) { m.material.transparent = false; m.material.alphaTest = .4; } } });
  return o;
});
const ray = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
async function place(group, list) {                                          // [model, x, z, turn, drop height, scale, tilt x, tilt z]
  await Promise.all(list.map(i => load(i[0])));
  for (const [n, x, z, ry = 0, from = 0, k = 1, rx = 0, rz = 0] of list) {
    const o = (await load(n)).clone(); o.scale.setScalar(k); o.rotation.set(rx, ry, rz, 'YXZ'); o.position.set(x, 0, z);
    if (from) { group.updateMatrixWorld(true); ray.set(new THREE.Vector3(x, from, z).applyMatrix4(group.matrixWorld), DOWN); const h = ray.intersectObjects(group.children, true)[0]; if (h) o.position.y = group.worldToLocal(h.point.clone()).y; }
    if (rx || rz) { o.updateMatrixWorld(true); o.position.y -= new THREE.Box3().setFromObject(o).min.y; }
    group.add(o);
  }
  return group;
}

const std = (color, roughness = .5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = { rubber: std('#1b1c1e', .9), steel: std('#b9bdc2', .35, .9), black: std('#25272a', .45), green: std('#2f7d3c', .35), red: std('#a3231f', .3), blue: std('#2b5578', .3), grass: std('#3a3d3f', .85), tan: std('#7b4e2e', .7) };
const G = {};                                                                // geometry per material, merged at the end
const add = (mat, g, m) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); (G[mat] ??= []).push(g); };
const tube = (mat, r, ...pts) => { for (let i = 1; i < pts.length; i++) { const a = new THREE.Vector3(...pts[i - 1]), b = new THREE.Vector3(...pts[i]), d = b.clone().sub(a), g = r < .003 ? new THREE.CylinderGeometry(r, r, d.length(), 3, 1, true) : new THREE.CapsuleGeometry(r, d.length(), 2, 7); add(mat, g, new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); } };
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const flush = () => { const o = new THREE.Group(); for (const k in G) { const m = new THREE.Mesh(THREE.mergeGeometries(G[k]), M[k]); m.castShadow = m.receiveShadow = true; o.add(m); delete G[k]; } return o; };

function bicycle(paint, r = .345) {                                          // runs along x, upright
  const B = [-.42, r], F = [.62, r], C = [.02, .29], S = [-.14, .80], Hd = [.42, .84];
  for (const [x, y] of [B, F]) {
    add('rubber', new THREE.TorusGeometry(r - .02, .02, 7, 36), at(x, y, 0)); add('steel', new THREE.TorusGeometry(r - .045, .010, 5, 36), at(x, y, 0)); add('steel', new THREE.CylinderGeometry(.022, .022, .09, 12), at(x, y, 0, Math.PI / 2));
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, z = i % 2 ? .03 : -.03; tube('steel', .0011, [x, y, z], [x + Math.cos(a) * (r - .05), y + Math.sin(a) * (r - .05), 0]); }
    add('black', new THREE.TorusGeometry(r + .018, .022, 4, 24, 2.2), at(x, y, 0, 0, 0, x < 0 ? .9 : .35));
  }
  tube(paint, .017, [...C, 0], [...Hd, 0]); tube(paint, .015, [S[0] + .03, S[1] - .1, 0], [Hd[0] - .01, Hd[1] + .02, 0]); tube(paint, .016, [...C, 0], [...S, 0]); tube(paint, .018, [Hd[0] + .015, Hd[1] - .06, 0], [Hd[0] - .015, Hd[1] + .07, 0]);
  for (const z of [-.05, .05]) { tube(paint, .009, [B[0], B[1], z], [C[0], C[1], z * .6]); tube(paint, .008, [B[0], B[1], z], [S[0] + .02, S[1] - .1, z * .3]); tube(paint, .011, [F[0], F[1], z], [Hd[0] + .02, Hd[1] - .06, z * .7]); }
  tube('steel', .013, [...S, 0], [-.18, .93, 0]); add('black', new THREE.CapsuleGeometry(.055, .17, 4, 10).scale(1, 1, .55), at(-.17, .955, 0, 0, 0, Math.PI / 2).scale(new THREE.Vector3(.6, 1, 1.6)));
  tube('steel', .011, [.40, .90, 0], [.37, 1.02, 0]); tube('steel', .011, [.27, 1.04, -.29], [.38, 1.03, -.12], [.38, 1.03, .12], [.27, 1.04, .29]);
  for (const z of [-1, 1]) { tube('black', .016, [.27, 1.04, z * .29], [.17, 1.035, z * .305]); tube('steel', .008, [C[0], C[1], z * .07], [C[0] + z * .11, C[1] - z * .13, z * .08]); add('black', new THREE.BoxGeometry(.09, .02, .08), at(C[0] + z * .11, C[1] - z * .13, z * .13)); }
  add('steel', new THREE.TorusGeometry(.09, .006, 6, 28), at(C[0], C[1], .05)); tube('black', .004, [B[0], B[1] + .035, .05], [C[0], C[1] + .09, .05]); tube('black', .004, [B[0], B[1] - .035, .05], [C[0], C[1] - .09, .05]);
  for (const z of [-.06, .06]) tube('steel', .006, [B[0], B[1], z], [-.55, .74, z], [-.15, .74, z]); add('black', new THREE.BoxGeometry(.38, .012, .12), at(-.36, .745, 0));
  tube('steel', .008, [-.1, .25, -.05], [-.16, .02, -.2]);
  return flush();
}
function mower() {                                                           // front towards +x
  const s = new THREE.Shape(); s.moveTo(-.36, -.24); s.lineTo(.22, -.24); s.quadraticCurveTo(.42, -.2, .42, 0); s.quadraticCurveTo(.42, .2, .22, .24); s.lineTo(-.36, .24); s.closePath();
  add('green', new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .025, bevelThickness: .035, bevelSegments: 4, curveSegments: 16 }), at(0, .11, 0, -Math.PI / 2));
  add('black', new THREE.CylinderGeometry(.12, .15, .12, 28), at(.05, .30, 0)); add('green', new THREE.CylinderGeometry(.10, .125, .07, 28), at(.05, .395, 0)); add('black', new THREE.BoxGeometry(.16, .1, .12), at(.05, .32, .16)); add('steel', new THREE.CylinderGeometry(.03, .03, .03, 16), at(-.07, .38, .1));
  for (const [x, r] of [[-.33, .11], [.3, .09]]) for (const z of [-.3, .3]) { add('rubber', new THREE.CylinderGeometry(r, r, .045, 28), at(x, r, z, Math.PI / 2)); add('steel', new THREE.CylinderGeometry(r * .5, r * .5, .05, 20), at(x, r, z, Math.PI / 2)); }
  for (const z of [-.2, .2]) tube('black', .012, [-.3, .2, z], [-.72, .72, z], [-1.0, 1.02, z]); tube('black', .013, [-1.0, 1.02, -.2], [-1.0, 1.02, .2]); tube('black', .009, [-.72, .72, -.2], [-.72, .72, .2]);
  const bag = new THREE.CapsuleGeometry(.17, .22, 6, 14); add('grass', bag, new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeScale(1.35, .85, 1)).setPosition(-.62, .34, 0));
  return flush();
}

export async function person() { const o = (await load('person')).clone(); return o; }
export const garden = () => place(new THREE.Group(), [['outdoor_table_chair_set_01', 4.35, 1.5, -.5], ['potted_plant_02', 1.42, 2.86, .4, 0, .85]]);
export async function contents() {
  const g = new THREE.Group(); let o;
  o = bicycle('red'); o.position.set(-1.50, 0, .55); o.rotation.set(0, Math.PI / 2, 0); o.rotation.order = 'YXZ'; o.rotation.x = -.05; g.add(o);
  o = bicycle('blue'); o.position.set(-.98, 0, .30); o.rotation.order = 'YXZ'; o.rotation.set(-.08, Math.PI / 2, 0); g.add(o);
  o = mower(); o.position.set(.95, 0, .75); o.rotation.y = Math.PI / 2 + .12; g.add(o);
  await place(g, [
    ['steel_frame_shelves_03', -.95, -1.98, 0, 0, .74], ['steel_frame_shelves_01', .52, -2.10, 0, 0, .087], ['compost_bags', 1.45, -.75, -Math.PI / 2],
    ['wooden_ladder_02', 1.36, -1.95, .1], ['hand_truck', 1.60, 1.80, -Math.PI / 2], ['metal_tool_chest', -.15, -1.32, .15], ['plastic_crate_02', .62, -1.45, -.2],
    ['wicker_basket_01', -1.45, -1.98, .05, 2.2, 1.2], ['wicker_basket_01', -.95, -1.98, -.08, 2.2, 1.2], ['cardboard_box_01', -.42, -1.98, 1.5, 2.2, .85], ['cardboard_box_01', .50, -2.10, 1.6, 2.2, .75],
    ['metal_toolbox', .50, -2.10, 0, 1.2, .9], ['watering_can_metal_01', .40, -2.08, 1.3, .8], ['metal_jerrycan_green', -.62, -1.42, .4],
    ['rusted_spade_01', 1.78, .35, -Math.PI / 2, 0, 1, -.10], ['wooden_broom', 1.74, .02, -Math.PI / 2, 0, 1, -.10],
  ]);
  return g;
}
